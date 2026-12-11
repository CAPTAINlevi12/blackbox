"""Verified learner accounts, revocable opaque sessions and single-use email actions."""

import hashlib
import logging
import secrets
import time
from collections.abc import Iterator
from typing import Annotated, Literal
from urllib.parse import urlsplit

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    FastAPI,
    HTTPException,
    Request,
    Response,
)
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import EmailStr, Field, SecretStr, field_validator
from sqlalchemy import ForeignKey, Integer, String, delete, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column

from . import storage
from .auth_mail import AccountMail, loopback
from .records import Input

GUEST_COOKIE = "blackbox_learner"
LOGIN_COOKIE = "blackbox_session"
DAY = 86400
HASHER = PasswordHasher(time_cost=3, memory_cost=32768, parallelism=1)
DUMMY_HASH = HASHER.hash(secrets.token_urlsafe(32))
router = APIRouter(prefix="/api/auth", tags=["accounts"])
logger = logging.getLogger(__name__)


class Account(storage.Base):
    __tablename__ = "accounts"
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id"), primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column(String(60))
    password_hash: Mapped[str] = mapped_column(String(255))
    verified_at: Mapped[int] = mapped_column(Integer)
    revision: Mapped[int] = mapped_column(Integer, default=1)

    def public(self):
        return {"email": self.email, "name": self.name, "verified": True}


class LoginSession(storage.Base):
    __tablename__ = "login_sessions"
    digest: Mapped[str] = mapped_column(String(64), primary_key=True)
    learner_id: Mapped[str] = mapped_column(ForeignKey("accounts.learner_id"), index=True)
    revision: Mapped[int] = mapped_column(Integer)
    expires: Mapped[int] = mapped_column(Integer, index=True)


class EmailAction(storage.Base):
    __tablename__ = "account_email_actions"
    digest: Mapped[str] = mapped_column(String(64), primary_key=True)
    email: Mapped[str] = mapped_column(String(254))
    purpose: Mapped[str] = mapped_column(String(8))
    revision: Mapped[int | None] = mapped_column(Integer)
    expires: Mapped[int] = mapped_column(Integer, index=True)


class AuthBucket(storage.Base):
    __tablename__ = "auth_buckets"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    count: Mapped[int] = mapped_column(Integer)
    expires: Mapped[int] = mapped_column(Integer, index=True)


class EmailInput(Input):
    email: EmailStr = Field(max_length=254)

    @field_validator("email")
    @classmethod
    def canonical(cls, value: str) -> str:
        return value.lower()


class LoginInput(EmailInput):
    password: SecretStr = Field(min_length=1, max_length=128)
    remember: bool = False


class NewPassword(Input):
    password: SecretStr = Field(min_length=15, max_length=128)


class FinishLink(NewPassword):
    token: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$", min_length=43, max_length=43)


class RegisterInput(FinishLink):
    name: str = Field(min_length=1, max_length=60)
    keep_notebook: bool = True

    @field_validator("name")
    @classmethod
    def not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Enter a name.")
        return value.strip()


class ChangeInput(NewPassword):
    current_password: SecretStr = Field(min_length=1, max_length=128)


def connect(request: Request) -> Iterator[Session]:
    with Session(request.app.state.engine, expire_on_commit=False) as db:
        yield db


Db = Annotated[Session, Depends(connect)]


def digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def current_account(request: Request, db: Session) -> Account | None:
    value = request.cookies.get(LOGIN_COOKIE, "")
    if len(value) != 43:
        return None
    return db.scalar(
        select(Account)
        .join(LoginSession)
        .where(
            LoginSession.digest == digest(value),
            LoginSession.expires > int(time.time()),
            LoginSession.revision == Account.revision,
        )
    )


def guest(request: Request, db: Session) -> storage.Learner | None:
    learner = storage.learner_for(db, request.cookies.get(GUEST_COOKIE))
    # Once claimed, a legacy guest token can never be used as an account credential.
    return learner if learner is not None and db.get(Account, learner.id) is None else None


def profile_key(learner: storage.Learner) -> str:
    return digest("workbench-profile:" + learner.id)[:32]


def require_learner(request: Request, db: Db) -> storage.Learner:
    if request.cookies.get(LOGIN_COOKIE):
        account = current_account(request, db)
        learner = db.get(storage.Learner, account.learner_id) if account else None
    else:
        learner = guest(request, db)
    if learner is None:
        raise HTTPException(401, "Your session has ended. Reload the workbench or sign in again.")
    expected = request.headers.get("x-blackbox-profile")
    if expected and expected != profile_key(learner):
        raise HTTPException(409, "Your profile changed in another tab. Reload the workbench.")
    return learner


def set_cookie(request: Request, response: Response, name: str, value: str, age: int | None):
    response.set_cookie(
        name,
        value,
        max_age=age,
        httponly=True,
        samesite="strict",
        path="/api",
        secure=request.app.state.account_mail.origin.startswith("https://")
        or request.url.scheme == "https",
    )


def open_profile(request: Request, response: Response, db: Session):
    account = current_account(request, db)
    if account is not None:
        return db.get_one(storage.Learner, account.learner_id), account
    if request.cookies.get(LOGIN_COOKIE):
        response.delete_cookie(LOGIN_COOKIE, path="/api")
    learner = guest(request, db)
    if learner is None:
        learner, token = storage.new_learner(db)
        set_cookie(request, response, GUEST_COOKIE, token, 180 * DAY)
    return learner, None


def throttle(
    db: Session,
    request: Request,
    action: str,
    *,
    email: str | None = None,
    window: int = 600,
    per_ip: int = 60,
    per_email: int = 10,
):
    now = int(time.time())
    start = now - now % window
    limits = [("ip", request.client.host if request.client else "local", per_ip)]
    if email is not None:
        limits.append(("email", email, per_email))
    insert = sqlite_insert if db.get_bind().dialect.name == "sqlite" else pg_insert
    db.execute(delete(AuthBucket).where(AuthBucket.expires <= now))
    db.execute(delete(EmailAction).where(EmailAction.expires <= now))
    db.execute(delete(LoginSession).where(LoginSession.expires <= now))
    for scope, subject, maximum in limits:
        key = digest(f"{action}:{scope}:{start}:{subject}")
        stmt = (
            insert(AuthBucket)
            .values(key=key, count=1, expires=start + window)
            .on_conflict_do_update(
                index_elements=[AuthBucket.key],
                set_={"count": AuthBucket.count + 1},
                where=AuthBucket.count < maximum,
            )
        )
        # psycopg need not report rowcount for INSERT ... ON CONFLICT. A returned
        # counter means the insert/increment ran; a capped bucket returns no row.
        if db.scalar(stmt.returning(AuthBucket.count)) is None:
            db.commit()
            raise HTTPException(
                429,
                "Too many requests. Please try again later.",
                headers={"Retry-After": str(start + window - now)},
            )
    db.commit()  # Failed sign-ins must count as well as successful ones.


def good_password(stored: str, supplied: SecretStr) -> bool:
    try:
        return HASHER.verify(stored, supplied.get_secret_value())
    except VerificationError:
        return False


def start_login(
    db: Session, account: Account, request: Request, response: Response, remember: bool
):
    value = secrets.token_urlsafe(32)
    lifetime = 30 * DAY if remember else DAY // 2
    previous = request.cookies.get(LOGIN_COOKIE)
    if previous:
        db.execute(delete(LoginSession).where(LoginSession.digest == digest(previous)))
    db.add(
        LoginSession(
            digest=digest(value),
            learner_id=account.learner_id,
            revision=account.revision,
            expires=int(time.time()) + lifetime,
        )
    )
    db.commit()
    set_cookie(request, response, LOGIN_COOKIE, value, lifetime if remember else None)


def deliver(mail: AccountMail, email: str, purpose: str, token: str):
    try:
        mail.deliver(email, purpose, token)
    except (OSError, ValueError, KeyError, RuntimeError) as error:
        # Never log the address, link, password or SMTP response text.
        logger.error(
            "Account mail delivery failed (%s). Check account mail configuration.",
            type(error).__name__,
        )


def request_link(
    data: EmailInput,
    purpose: Literal["verify", "reset"],
    request: Request,
    tasks: BackgroundTasks,
    db: Session,
):
    throttle(db, request, purpose, email=data.email, window=3600, per_ip=30, per_email=5)
    account = db.scalar(select(Account).where(Account.email == data.email))
    preview = None
    if (purpose == "verify" and account is None) or (purpose == "reset" and account is not None):
        secret = secrets.token_urlsafe(32)
        db.add(
            EmailAction(
                digest=digest(secret),
                email=data.email,
                purpose=purpose,
                revision=account.revision if account else None,
                expires=int(time.time()) + (DAY if purpose == "verify" else 1800),
            )
        )
        db.commit()
        mail = request.app.state.account_mail.for_browser(str(request.base_url))
        tasks.add_task(deliver, mail, data.email, purpose, secret)
        # A loopback-only preview may return its link directly: there is no inbox.
        if mail.mode == "file" and loopback(getattr(request.client, "host", None)):
            preview = f"{mail.origin}/#{purpose}?token={secret}"
    reply = {"sent": True, "delivery": request.app.state.account_mail.mode}
    if preview:
        reply["preview"] = preview
    return reply


def invalid_link():
    return HTTPException(400, "This link is invalid, expired or already used. Request a new one.")


def take_action(db: Session, token: str, purpose: str) -> EmailAction:
    key = digest(token)
    now = int(time.time())
    action = db.get(EmailAction, key)
    if action is None or action.purpose != purpose or action.expires <= now:
        raise invalid_link()
    taken = db.scalar(
        delete(EmailAction)
        .where(EmailAction.digest == key, EmailAction.purpose == purpose, EmailAction.expires > now)
        .returning(EmailAction.digest)
    )
    if taken is None:
        raise invalid_link()
    return action


@router.post("/register", status_code=202)
def register(data: EmailInput, request: Request, tasks: BackgroundTasks, db: Db):
    return request_link(data, "verify", request, tasks, db)


@router.post("/forgot-password", status_code=202)
def forgot(data: EmailInput, request: Request, tasks: BackgroundTasks, db: Db):
    return request_link(data, "reset", request, tasks, db)


@router.post("/verify", status_code=201)
def verify(data: RegisterInput, request: Request, response: Response, db: Db):
    throttle(db, request, "complete")
    if current_account(request, db):
        raise HTTPException(409, "Sign out before creating a different account.")
    action = take_action(db, data.token, "verify")
    if db.scalar(select(Account.learner_id).where(Account.email == action.email)):
        raise invalid_link()
    learner = guest(request, db) if data.keep_notebook else None
    claimed = learner is not None
    if learner is None:
        learner = storage.Learner(id=secrets.token_hex(32))
        db.add(learner)
        db.flush()
    account = Account(
        learner_id=learner.id,
        email=action.email,
        name=data.name,
        password_hash=HASHER.hash(data.password.get_secret_value()),
        verified_at=int(time.time()),
        revision=1,
    )
    db.add(account)
    try:
        db.flush()
        start_login(db, account, request, response, False)
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            409, "The account or guest notebook was already claimed. Sign in or request a new link."
        ) from error
    if claimed:
        response.delete_cookie(GUEST_COOKIE, path="/api")
    return {"user": account.public()}


@router.post("/login")
def login(data: LoginInput, request: Request, response: Response, db: Db):
    throttle(db, request, "login", email=data.email)
    account = db.scalar(select(Account).where(Account.email == data.email).with_for_update())
    matches = good_password(account.password_hash if account else DUMMY_HASH, data.password)
    if not matches or account is None:
        raise HTTPException(401, "Email or password is incorrect.")
    start_login(db, account, request, response, data.remember)
    return {"user": account.public()}


@router.get("/me")
def me(request: Request, db: Db):
    account = current_account(request, db)
    return {"user": account.public() if account else None}


def replace_password(db: Session, account: Account, version: int, password: SecretStr):
    changed = db.scalar(
        update(Account)
        .where(Account.learner_id == account.learner_id, Account.revision == version)
        .values(password_hash=HASHER.hash(password.get_secret_value()), revision=version + 1)
        .returning(Account.revision)
    )
    if changed is None:
        raise invalid_link()
    db.execute(delete(LoginSession).where(LoginSession.learner_id == account.learner_id))


@router.post("/reset-password")
def reset_password(data: FinishLink, request: Request, db: Db):
    throttle(db, request, "complete")
    action = take_action(db, data.token, "reset")
    account = db.scalar(select(Account).where(Account.email == action.email))
    if account is None or account.revision != action.revision:
        raise invalid_link()
    replace_password(db, account, account.revision, data.password)
    db.commit()
    return {"changed": True}


@router.post("/change-password")
def change_password(data: ChangeInput, request: Request, response: Response, db: Db):
    throttle(db, request, "change")
    account = current_account(request, db)
    if account is None:
        raise HTTPException(401, "Sign in to change your password.")
    if not good_password(account.password_hash, data.current_password):
        raise HTTPException(400, "The current password is incorrect.")
    replace_password(db, account, account.revision, data.password)
    start_login(db, account, request, response, False)
    return {"user": account.public()}


@router.post("/logout")
def logout(request: Request, response: Response, db: Db):
    value = request.cookies.get(LOGIN_COOKIE)
    if value:
        db.execute(delete(LoginSession).where(LoginSession.digest == digest(value)))
        db.commit()
    response.delete_cookie(LOGIN_COOKIE, path="/api")
    return {"signed_out": True}


@router.post("/logout-all")
def logout_all(request: Request, response: Response, db: Db):
    account = current_account(request, db)
    if account is None:
        raise HTTPException(401, "Sign in to manage your sessions.")
    db.execute(
        update(Account)
        .where(Account.learner_id == account.learner_id)
        .values(revision=Account.revision + 1)
    )
    db.execute(delete(LoginSession).where(LoginSession.learner_id == account.learner_id))
    db.commit()
    response.delete_cookie(LOGIN_COOKIE, path="/api")
    return {"signed_out": True}


def install(app: FastAPI, mail: AccountMail):
    app.state.account_mail = mail
    app.include_router(router)

    @app.middleware("http")
    async def protect_browser_requests(request: Request, call_next):
        path = request.url.path
        if path.startswith("/api/") and request.method not in {"GET", "HEAD", "OPTIONS"}:
            origin = request.headers.get("origin")
            local_origin = (
                loopback(urlsplit(mail.origin).hostname)
                and loopback(request.url.hostname)
                and origin == str(request.base_url).rstrip("/")
            )
            if request.headers.get("sec-fetch-site") == "cross-site" or (
                origin and origin != mail.origin and not local_origin
            ):
                return JSONResponse(
                    {"detail": "Cross-origin workbench requests are not allowed."}, status_code=403
                )
        response = await call_next(request)
        if path.startswith("/api/auth/") or path == "/api/session":
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        if request.url.path.startswith("/api/auth/"):
            fields = {str(e["loc"][-1]) for e in exc.errors()}
            detail = "Check the details and try again."
            if "email" in fields:
                detail = "Enter a valid email address."
            elif "token" in fields:
                detail = "Invalid email link. Request a new one."
            elif "password" in fields and request.url.path != "/api/auth/login":
                detail = "Use a password between 15 and 128 characters."
            return JSONResponse({"detail": detail}, status_code=422)
        return await request_validation_exception_handler(request, exc)
