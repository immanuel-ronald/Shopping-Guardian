"""Check the deployed UI, script, liveness and readiness without invoking Gemini."""
import json
import re
import sys
import time
from urllib.parse import urlsplit
from urllib.request import urlopen


def check(origin):
    origin = origin.rstrip("/")
    url = urlsplit(origin)
    if not url.hostname or url.username or url.path or url.query or url.fragment or not (
        url.scheme == "https" or (url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1"))
    ):
        raise ValueError("Expected a public HTTPS origin or a local HTTP origin")
    start = time.monotonic()

    def get(path, mime):
        with urlopen(origin + path, timeout=90) as response:
            if response.status != 200 or mime not in response.headers.get_content_type():
                raise RuntimeError(f"Unexpected response for {path}")
            return response.read(1024 * 1024)

    page = get("/", "text/html").decode()
    script = re.search(r'src="(/assets/[\w.-]+\.js)"', page)
    if "Shopping Guardian" not in page or not script or not get(script[1], "javascript"):
        raise RuntimeError("Missing application shell or bundle")
    for path, status in [("/api/health", "ok"), ("/api/ready", "ready")]:
        if json.loads(get(path, "application/json")) != {"status": status}:
            raise RuntimeError(f"Failed check for {path}")
    print(json.dumps({"healthy": True, "duration_ms": round((time.monotonic() - start) * 1000)}))


if __name__ == "__main__":
    try:
        check(sys.argv[1])
    except Exception as error:
        print(json.dumps({"healthy": False, "error": type(error).__name__}))
        sys.exit(1)
