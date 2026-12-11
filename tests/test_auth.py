import hashlib
import re
from concurrent.futures import ThreadPoolExecutor
from email import policy
from email.parser import BytesParser
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from api import auth
from api.auth_mail import AccountMail
from api.main import create_app

EMAIL = "student@example.org"
PASSWORD = "a unique notebook passphrase"
NEW_PASSWORD = "a different notebook passphrase"


@pytest.fixture
def site(tmp_path):
    mail = AccountMail("http://localhost:8174", "file", tmp_path / "mail")
    app = create_app(f"sqlite:///{(tmp_path / 'auth.db').as_posix()}", mail=mail)
    with TestClient(app, base_url=mail.origin) as browser:
        yield browser, mail


def link(browser, mail, purpose="verify", email=EMAIL):
    before = set(mail.outbox.glob("*.eml"))
    endpoint = "register" if purpose == "verify" else "forgot-password"
    reply = browser.post("/api/auth/" + endpoint, json={"email": email})
    assert reply.status_code == 202 and reply.json() == {"sent": True, "delivery": "file"}
    (path,) = set(mail.outbox.glob("*.eml")) - before
    msg = BytesParser(policy=policy.default).parsebytes(path.read_bytes())
    assert msg["To"].lower() == email.lower()
    body = msg.get_body().get_content()
    return re.search(rf"/#{purpose}\?token=([\w-]{{43}})", body).group(1)


def enroll(browser, mail, keep=True):
    token = link(browser, mail)
    r = browser.post(
        "/api/auth/verify",
        json={
            "token": token,
            "name": "  Test learner  ",
            "password": PASSWORD,
            "keep_notebook": keep,
        },
    )
    assert r.status_code == 201, r.text
    assert r.json()["user"] == {"name": "Test learner", "email": EMAIL, "verified": True}
    return token


def login(browser, password=PASSWORD, remember=False):
    return browser.post(
        "/api/auth/login", json={"email": EMAIL.upper(), "password": password, "remember": remember}
    )


def record(browser, **kwargs):
    return browser.post(
        "/api/attempts",
        json={
            "request_id": str(uuid4()),
            "activity": {"module": "explore", "principle": "electromagnetism"},
        },
        **kwargs,
    )


def test_verified_account_keeps_guest_notebook_without_accepting_the_old_cookie(site):
    browser, mail = site
    initial = browser.post("/api/session").json()
    legacy = browser.cookies[auth.GUEST_COOKIE]
    trial = record(browser).json()["attempt"]["id"]
    token = enroll(browser, mail)
    session = browser.post("/api/session").json()
    assert (
        session["profile"] == initial["profile"]
        and session["progress"]["history"][0]["id"] == trial
    )
    raw = browser.cookies[auth.LOGIN_COOKIE]
    with Session(browser.app.state.engine) as db:
        account = db.scalar(select(auth.Account))
        assert account.password_hash.startswith("$argon2id$")
        assert (
            db.scalar(select(auth.LoginSession)).digest == hashlib.sha256(raw.encode()).hexdigest()
        )
        assert not db.get(auth.EmailAction, auth.digest(token))
    with TestClient(browser.app) as other:
        other.cookies.set(auth.GUEST_COOKIE, legacy, path="/api")
        assert record(other).status_code == 401
        assert not other.post("/api/session").json()["progress"]["history"]
        assert login(other).is_success
        assert other.post("/api/session").json()["progress"]["history"][0]["id"] == trial
    browser.post("/api/auth/logout").raise_for_status()
    assert browser.get("/api/auth/me").json() == {"user": None}
    assert (
        browser.post(
            "/api/auth/verify", json={"token": token, "name": "Replay", "password": PASSWORD}
        ).status_code
        == 400
    )


def test_existing_account_and_guest_notebooks_stay_separate_on_shared_device(site):
    c, mail = site
    c.post("/api/session")
    trial = record(c).json()["attempt"]["id"]
    guest_profile = c.post("/api/session").json()["profile"]
    enroll(c, mail, keep=False)
    account = c.post("/api/session").json()
    assert not account["progress"]["history"]
    assert record(c, headers={"X-Blackbox-Profile": guest_profile}).status_code == 409
    record(c).raise_for_status()
    c.post("/api/auth/logout")
    guest = c.post("/api/session").json()
    assert guest["profile"] == guest_profile and guest["progress"]["history"][0]["id"] == trial
    assert record(c, headers={"X-Blackbox-Profile": account["profile"]}).status_code == 409


def test_password_reset_revokes_every_device_and_sibling_links(site):
    c, mail = site
    enroll(c, mail)
    with TestClient(c.app) as other:
        assert login(other).is_success
        first = link(c, mail, "reset")
        second = link(c, mail, "reset")
        assert c.post(
            "/api/auth/reset-password", json={"token": first, "password": NEW_PASSWORD}
        ).is_success
        assert (
            c.get("/api/auth/me").json()["user"] is None
            and other.get("/api/auth/me").json()["user"] is None
        )
        assert record(other).status_code == 401
        for expired in (first, second):
            assert (
                c.post(
                    "/api/auth/reset-password", json={"token": expired, "password": PASSWORD}
                ).status_code
                == 400
            )
        assert login(c).status_code == 401 and login(c, NEW_PASSWORD).is_success


def test_change_password_rotates_current_session_and_logout_all_revokes_others(site):
    c, mail = site
    enroll(c, mail)
    with TestClient(c.app) as other:
        login(other).raise_for_status()
        old = c.cookies[auth.LOGIN_COOKIE]
        assert (
            c.post(
                "/api/auth/change-password",
                json={"current_password": "incorrect", "password": NEW_PASSWORD},
            ).status_code
            == 400
        )
        assert c.post(
            "/api/auth/change-password",
            json={"current_password": PASSWORD, "password": NEW_PASSWORD},
        ).is_success
        assert (
            old != c.cookies[auth.LOGIN_COOKIE] and c.get("/api/auth/me").json()["user"]["verified"]
        )
        assert other.get("/api/auth/me").json()["user"] is None
        login(other, NEW_PASSWORD).raise_for_status()
        c.post("/api/auth/logout-all").raise_for_status()
        assert other.get("/api/auth/me").json()["user"] is None


def test_only_one_concurrent_email_confirmation_succeeds(site):
    c, mail = site
    token = link(c, mail)

    def finish(_):
        with TestClient(c.app) as device:
            return device.post(
                "/api/auth/verify", json={"token": token, "name": "Student", "password": PASSWORD}
            ).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(finish, range(2))) == [201, 400]


def test_expiry_purpose_and_revocation(site):
    c, mail = site
    token = link(c, mail)
    assert (
        c.post("/api/auth/reset-password", json={"token": token, "password": PASSWORD}).status_code
        == 400
    )
    with Session(c.app.state.engine) as db:
        db.execute(update(auth.EmailAction).values(expires=1))
        db.commit()
    assert (
        c.post(
            "/api/auth/verify", json={"token": token, "name": "Late", "password": PASSWORD}
        ).status_code
        == 400
    )
    enroll(c, mail)
    with Session(c.app.state.engine) as db:
        db.execute(update(auth.LoginSession).values(expires=1))
        db.commit()
    assert record(c).status_code == 401 and c.post("/api/session").json()["user"] is None


def test_loopback_file_delivery_returns_a_clickable_link(site, tmp_path):
    _, mail = site
    app = create_app(f"sqlite:///{(tmp_path / 'preview.db').as_posix()}", mail=mail)
    with TestClient(app, base_url=mail.origin, client=("127.0.0.1", 51234)) as local:
        reply = local.post("/api/auth/register", json={"email": EMAIL})
        assert reply.status_code == 202
        body = reply.json()
        assert body["delivery"] == "file"
        assert body["preview"].startswith("http://localhost:8174/#verify?token=")
        token = body["preview"].rsplit("token=", 1)[1]
        finished = local.post(
            "/api/auth/verify",
            json={"token": token, "name": "Preview learner", "password": PASSWORD},
        )
        assert finished.status_code == 201, finished.text


def test_smtp_delivery_never_exposes_the_link(tmp_path, monkeypatch):
    mail = AccountMail("https://learn.example.org", "smtp", tmp_path / "mail")
    app = create_app(f"sqlite:///{(tmp_path / 'smtp.db').as_posix()}", mail=mail)
    monkeypatch.setattr(auth, "deliver", lambda *args: None)
    with TestClient(app, base_url=mail.origin, client=("127.0.0.1", 51234)) as browser:
        reply = browser.post("/api/auth/register", json={"email": EMAIL})
        assert reply.status_code == 202
        assert reply.json() == {"sent": True, "delivery": "smtp"}


def test_generic_responses_and_auth_input_redaction(site):
    c, mail = site
    missing = c.post("/api/auth/forgot-password", json={"email": EMAIL})
    assert not list(mail.outbox.glob("*.eml"))
    enroll(c, mail)
    known = c.post("/api/auth/forgot-password", json={"email": EMAIL})
    assert missing.json() == known.json()
    before = set(mail.outbox.glob("*.eml"))
    assert c.post("/api/auth/register", json={"email": EMAIL}).json() == missing.json()
    assert set(mail.outbox.glob("*.eml")) == before
    a = login(c, "wrong")
    b = c.post("/api/auth/login", json={"email": "nobody@example.org", "password": "wrong"})
    assert a.status_code == b.status_code == 401 and a.json() == b.json()
    bad = c.post(
        "/api/auth/reset-password", json={"token": "invalidlink", "password": "shortsecret"}
    )
    assert (
        bad.status_code == 422 and "shortsecret" not in bad.text and "invalidlink" not in bad.text
    )
    assert c.get("/api/auth/me").headers["cache-control"] == "no-store"


def test_origin_rate_limits_and_cookie_flags(site):
    c, mail = site
    for headers in ({"Origin": "https://different.example.org"}, {"Sec-Fetch-Site": "cross-site"}):
        assert (
            c.post("/api/auth/register", json={"email": EMAIL}, headers=headers).status_code == 403
        )
    assert not list(mail.outbox.glob("*.eml"))
    enroll(c, mail)
    r = login(c, remember=True)
    cookie = r.headers["set-cookie"].lower()
    assert (
        "httponly" in cookie
        and "samesite=strict" in cookie
        and "path=/api" in cookie
        and "max-age=2592000" in cookie
    )
    for _ in range(9):
        assert login(c, "invalid").status_code == 401
    limited = login(c)
    assert limited.status_code == 429 and int(limited.headers["retry-after"]) > 0
    with TestClient(c.app, base_url="https://example.org") as secure:
        assert "secure" in secure.post("/api/session").headers["set-cookie"].lower()


def test_local_alias_links_and_smtp_origin_policy(tmp_path, monkeypatch):
    local = AccountMail("http://localhost:8174", "file", tmp_path)
    assert local.for_browser("http://127.0.0.1:8174/").origin == "http://127.0.0.1:8174"
    for url in ("https://example.org/", "http://127.0.0.1:9999/"):
        assert local.for_browser(url).origin == local.origin
    public = AccountMail("https://learn.example.org", "smtp", tmp_path)
    assert public.for_browser("https://other.example.org/").origin == public.origin
    monkeypatch.setenv("APP_BASE_URL", public.origin)
    monkeypatch.setenv("AUTH_MAIL_MODE", "file")
    with pytest.raises(ValueError):
        AccountMail.configured()


@pytest.mark.parametrize("security,port", [("starttls", 587), ("ssl", 465)])
def test_smtp_verification_links_use_the_configured_origin(monkeypatch, security, port):
    for key, value in {
        "APP_BASE_URL": "https://learn.example.org",
        "AUTH_MAIL_MODE": "smtp",
        "SMTP_HOST": "relay.example.org",
        "SMTP_FROM": "notebooks@example.org",
        "SMTP_PORT": str(port),
        "SMTP_SECURITY": security,
        "SMTP_USERNAME": "mailer",
        "SMTP_PASSWORD": "test-only-mail-credential",
    }.items():
        monkeypatch.setenv(key, value)
    relay = MagicMock()
    constructor = MagicMock(return_value=relay)
    monkeypatch.setattr(
        "api.auth_mail.smtplib." + ("SMTP_SSL" if security == "ssl" else "SMTP"), constructor
    )
    mail = AccountMail.configured()
    mail.for_browser("https://different.example.org/").deliver(EMAIL, "verify", "test-action")
    assert constructor.call_args.args == ("relay.example.org", port)
    if security == "starttls":
        assert relay.starttls.call_args.kwargs["context"].check_hostname
        assert [c[0] for c in relay.method_calls][:2] == ["starttls", "login"]
    else:
        assert constructor.call_args.kwargs["context"].check_hostname
    sent = relay.send_message.call_args.args[0]
    assert (
        sent["To"] == EMAIL
        and "https://learn.example.org/#verify?token=test-action" in sent.get_body().get_content()
    )
