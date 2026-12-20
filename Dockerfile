FROM node:22-alpine AS ui
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src ./src
RUN VITE_API_URL=/api npm run build

FROM python:3.13.5-slim AS deps
WORKDIR /build
COPY backend/requirements.txt .
ARG PIP_PUBLIC_CA_DER_BASE64
RUN set -eu; \
    if [ -n "${PIP_PUBLIC_CA_DER_BASE64:-}" ]; then \
        printf '%s' "$PIP_PUBLIC_CA_DER_BASE64" | base64 -d | openssl x509 -inform DER -out /tmp/public-ca.pem; \
        export PIP_CERT=/tmp/public-ca.pem; \
    fi; \
    pip install --no-cache-dir --prefix=/install -r requirements.txt

FROM python:3.13.5-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 APP_ENV=production PORT=10000
COPY --from=deps /install/ /usr/local/
COPY backend/app ./app
COPY --from=ui /ui/dist ./dist
USER 10001:10001
EXPOSE 10000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD python -c "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:'+os.environ['PORT']+'/api/ready',timeout=3)"
CMD ["sh","-c","exec uvicorn app.cloud:factory --factory --host 0.0.0.0 --port \"$PORT\" --no-proxy-headers --no-access-log"]
