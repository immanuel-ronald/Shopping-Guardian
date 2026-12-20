"""Single-process cloud entry point. Existing Compose uses app.main directly."""
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.main import app as api


def create_app(root: Path, backend=api):
    site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    index = root / "index.html"
    if not index.is_file() or not any((root / "assets").glob("*.js")):
        raise RuntimeError("Missing web build")

    @site.middleware("http")
    async def secure(request, call_next):
        response = await call_next(request)
        response.headers.update({
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; "
                                       "object-src 'none'; frame-ancestors 'none'; base-uri 'self'",
        })
        return response

    site.mount("/api", backend)
    site.mount("/assets", StaticFiles(directory=root / "assets"))

    @site.get("/{path:path}")
    async def page(path: str):
        if path == "api" or "." in path.split("/")[-1]:
            return JSONResponse({"detail": "Not found"}, 404)
        return FileResponse(index, headers={"Cache-Control": "no-cache"})

    return site


def factory():
    return create_app(Path(__file__).resolve().parents[1] / "dist")
