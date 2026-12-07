from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from app.auth.security import (
    ADMIN_COOKIE_NAME,
    check_login_rate_limit,
    clear_failed_logins,
    create_access_token,
    get_current_admin,
    record_failed_login,
    verify_admin_credentials,
)
from app.config import Settings, get_settings
from app.schemas.member import AdminLoginRequest, AdminSessionOut

router = APIRouter(prefix="/api/admin/auth", tags=["Admin Auth"])


@router.post("/login", response_model=AdminSessionOut)
def admin_login(
    payload: AdminLoginRequest,
    request: Request,
    response: Response,
    settings: Settings = Depends(get_settings),
):
    client_ip = check_login_rate_limit(request)

    if not verify_admin_credentials(payload.username, payload.password, settings):
        record_failed_login(client_ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin username or password",
        )

    clear_failed_logins(client_ip)
    token = create_access_token(settings.admin_username, settings)

    forwarded_proto = (
        (request.headers.get("x-forwarded-proto") or "")
        .split(",")[0]
        .strip()
        .lower()
    )
    is_https = request.url.scheme == "https" or forwarded_proto == "https"
    response.set_cookie(
        key=ADMIN_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=is_https,
        samesite="none" if is_https else "lax",
        max_age=settings.jwt_expire_minutes * 60,
        path="/",
    )
    return AdminSessionOut(
        authenticated=True,
        username=settings.admin_username,
        access_token=token,
    )


@router.get("/me", response_model=AdminSessionOut)
def admin_me(admin_username: str = Depends(get_current_admin)):
    return AdminSessionOut(authenticated=True, username=admin_username)


@router.post("/logout")
def admin_logout(response: Response):
    response.delete_cookie(key=ADMIN_COOKIE_NAME, path="/")
    return {"authenticated": False, "message": "Logged out successfully"}
