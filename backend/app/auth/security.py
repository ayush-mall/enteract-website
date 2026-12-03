import hmac
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import Cookie, Depends, Header, HTTPException, Request, status
from jose import JWTError, jwt
from pwdlib import PasswordHash

from app.config import Settings, get_settings

ADMIN_COOKIE_NAME = "enteract_admin_token"

password_hasher = PasswordHash.recommended()

# Simple sliding-window rate limiter for failed admin login attempts: max 5 per 60s per IP
_LOGIN_ATTEMPTS: dict[str, list[float]] = defaultdict(list)
RATE_LIMIT_MAX_ATTEMPTS = 5
RATE_LIMIT_WINDOW_SECONDS = 60


def check_login_rate_limit(request: Request) -> str:
    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    recent = [
        ts for ts in _LOGIN_ATTEMPTS[client_ip] if now - ts < RATE_LIMIT_WINDOW_SECONDS
    ]
    _LOGIN_ATTEMPTS[client_ip] = recent
    if len(recent) >= RATE_LIMIT_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Please wait 60 seconds and try again.",
        )
    return client_ip


def record_failed_login(client_ip: str) -> None:
    _LOGIN_ATTEMPTS[client_ip].append(time.time())


def clear_failed_logins(client_ip: str) -> None:
    _LOGIN_ATTEMPTS.pop(client_ip, None)


def verify_admin_credentials(username: str, password: str, settings: Settings) -> bool:
    if not settings.admin_password_hash:
        return False
    username_matches = hmac.compare_digest(
        username.strip(), settings.admin_username.strip()
    )
    if not username_matches:
        return False
    try:
        return password_hasher.verify(password, settings.admin_password_hash)
    except Exception:
        return False


def create_access_token(username: str, settings: Settings) -> str:
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.jwt_expire_minutes)
    payload = {
        "sub": username,
        "role": "admin",
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(
        payload, settings.jwt_secret, algorithm=settings.jwt_algorithm
    )


def decode_access_token(token: str, settings: Settings) -> str:
    try:
        payload = jwt.decode(
            token, settings.jwt_secret, algorithms=[settings.jwt_algorithm]
        )
        subject = payload.get("sub")
        role = payload.get("role")
        if not subject or role != "admin":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid admin session",
            )
        return str(subject)
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin session expired or invalid",
        ) from exc


def get_current_admin(
    enteract_admin_token: str | None = Cookie(default=None),
    authorization: str | None = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> str:
    token = enteract_admin_token
    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin authentication required",
        )

    return decode_access_token(token, settings)
