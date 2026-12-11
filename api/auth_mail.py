"""Deliver account links via SMTP, or a private local outbox for a loopback demo."""

import os
import smtplib
import ssl
from dataclasses import dataclass, replace
from email.message import EmailMessage
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

from .storage import ROOT


def loopback(host: str | None) -> bool:
    return host in {"localhost", "127.0.0.1", "::1"}


@dataclass(frozen=True)
class AccountMail:
    origin: str
    mode: str
    outbox: Path

    @classmethod
    def configured(cls):
        origin = os.getenv("APP_BASE_URL", "http://localhost:8174").rstrip("/")
        url = urlsplit(origin)
        if (
            not url.hostname
            or url.username
            or url.password
            or url.path
            or url.query
            or url.fragment
            or url.scheme not in {"http", "https"}
            or (url.scheme != "https" and not loopback(url.hostname))
        ):
            raise ValueError("APP_BASE_URL must be an HTTPS origin (HTTP is allowed on localhost).")
        mode = os.getenv("AUTH_MAIL_MODE", "smtp" if os.getenv("SMTP_HOST") else "file")
        if mode not in {"smtp", "file"} or (mode == "file" and not loopback(url.hostname)):
            raise ValueError("Use SMTP for non-local account email.")
        if mode == "smtp" and (not os.getenv("SMTP_HOST") or not os.getenv("SMTP_FROM")):
            raise ValueError("SMTP delivery requires SMTP_HOST and SMTP_FROM.")
        if mode == "smtp":
            security = os.getenv("SMTP_SECURITY", "starttls")
            if security not in {"ssl", "starttls"} and not (
                security == "plain" and loopback(os.getenv("SMTP_HOST"))
            ):
                raise ValueError("Configure TLS for the SMTP relay.")
            if not 1 <= int(os.getenv("SMTP_PORT", "465" if security == "ssl" else "587")) <= 65535:
                raise ValueError("SMTP_PORT is not a valid port.")
            if os.getenv("SMTP_USERNAME") and not os.getenv("SMTP_PASSWORD"):
                raise ValueError("SMTP_PASSWORD is required with SMTP_USERNAME.")
        return cls(origin, mode, ROOT / "data" / "mail")

    def for_browser(self, browser_url: str):
        # Localhost and 127.0.0.1 keep separate browser cookies. Preserve the guest that requested the link.
        # Remote SMTP links always use the configured canonical origin, never a request header.
        expected, actual = urlsplit(self.origin), urlsplit(browser_url)
        if (
            self.mode == "file"
            and loopback(expected.hostname)
            and loopback(actual.hostname)
            and expected.scheme == actual.scheme
            and expected.port == actual.port
        ):
            host = f"[{actual.hostname}]" if actual.hostname == "::1" else actual.hostname
            port = f":{expected.port}" if expected.port else ""
            return replace(self, origin=f"{expected.scheme}://{host}{port}")
        return self

    def deliver(self, recipient: str, purpose: str, token: str) -> None:
        verify = purpose == "verify"
        title = "Verify your email" if verify else "Reset your password"
        link = f"{self.origin}/#{purpose}?token={token}"
        msg = EmailMessage()
        msg["From"] = os.getenv("SMTP_FROM") or "BLACKBOX <accounts@localhost>"
        msg["To"] = recipient
        msg["Subject"] = f"BLACKBOX · {title}"
        msg.set_content(
            f"{title} for BLACKBOX:\n\n{link}\n\nThis single-use link expires in "
            f"{'24 hours' if verify else '30 minutes'}. If you didn't request this, ignore this email.\n"
        )
        if self.mode == "file":
            self.outbox.mkdir(mode=0o700, parents=True, exist_ok=True)
            # The outbox is outside the static web root and is never exposed by an API.
            target = self.outbox / f"{uuid4().hex}.eml"
            pending = target.with_suffix(".tmp")
            fd = os.open(pending, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            try:
                with os.fdopen(fd, "wb") as stream:
                    stream.write(msg.as_bytes())
                pending.replace(target)
            finally:
                pending.unlink(missing_ok=True)
            return
        host = os.environ["SMTP_HOST"]
        transport = os.getenv("SMTP_SECURITY", "starttls")
        port = int(os.getenv("SMTP_PORT", "465" if transport == "ssl" else "587"))
        tls = ssl.create_default_context()
        if transport == "ssl":
            client = smtplib.SMTP_SSL(host, port, timeout=10, context=tls)
        elif transport == "starttls" or (transport == "plain" and loopback(host)):
            client = smtplib.SMTP(host, port, timeout=10)
        else:
            raise ValueError("Use SMTP_SECURITY=starttls or ssl (plain is loopback only).")
        with client:
            if transport == "starttls":
                client.starttls(context=tls)
            if username := os.getenv("SMTP_USERNAME"):
                client.login(username, os.environ["SMTP_PASSWORD"])
            client.send_message(msg)
