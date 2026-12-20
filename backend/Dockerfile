FROM python:3.13.5-slim AS dependencies
WORKDIR /build
COPY requirements.txt .
# Optional public CA for networks that inspect TLS on the package host.
ARG PIP_PUBLIC_CA_DER_BASE64
RUN set -eu; \
    if [ -n "${PIP_PUBLIC_CA_DER_BASE64:-}" ]; then \
        printf '%s' "$PIP_PUBLIC_CA_DER_BASE64" | base64 -d | openssl x509 -inform DER -out /tmp/public-ca.pem; \
        export PIP_CERT=/tmp/public-ca.pem; \
    fi; \
    pip install --no-cache-dir --prefix=/install -r requirements.txt

FROM python:3.13.5-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8080
COPY --from=dependencies /install/ /usr/local/
RUN useradd -M -u 10001 guardian
COPY app ./app
USER guardian
EXPOSE 8080
HEALTHCHECK --interval=20s --timeout=5s --start-period=10s CMD python -c "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:'+os.environ['PORT']+'/ready',timeout=3)"
CMD ["sh","-c","exec uvicorn app.main:app --host 0.0.0.0 --port \"$PORT\" --no-access-log --proxy-headers --forwarded-allow-ips \"${TRUSTED_PROXY_IPS:-127.0.0.1}\""]
