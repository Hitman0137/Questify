from fastapi import APIRouter, Depends
from app.security import require_internal_token

router = APIRouter(
    prefix="/internal",
    dependencies=[Depends(require_internal_token)],
)


@router.get("/ping")
def internal_ping() -> dict[str, object]:
    return {
        "success": True,
        "data": {
            "pong": True,
        },
    }
