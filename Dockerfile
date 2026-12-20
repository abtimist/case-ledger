FROM docker.io/library/node:24-bookworm-slim AS web
WORKDIR /build
COPY web/package.json web/package-lock.json ./
RUN --mount=type=secret,id=build_ca \
    if [ -f /run/secrets/build_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/build_ca; fi \
    && npm ci --no-fund --no-audit
COPY web/index.html web/tsconfig.json web/vite.config.ts ./
COPY web/src/ src/
RUN npm run build

FROM docker.io/library/python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 LEDGER_DB=/data/ledger.sqlite
WORKDIR /app
COPY requirements.txt ./
RUN --mount=type=secret,id=build_ca \
    if [ -f /run/secrets/build_ca ]; then export PIP_CERT=/run/secrets/build_ca; fi \
    && python -m pip install --disable-pip-version-check --no-cache-dir -r requirements.txt \
    && mkdir /data && chown 10001:10001 /data
COPY ledger/ ledger/
COPY --from=web /build/dist web/dist/
RUN chmod -R a+rX ledger web/dist
USER 10001:10001
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s --retries=3 \
    CMD ["python","-c","from urllib.request import urlopen; urlopen('http://127.0.0.1:8000/api/cases',timeout=3).close()"]
CMD ["python", "-m", "uvicorn", "ledger.app:app", "--host", "0.0.0.0", "--port", "8000", "--log-config", "ledger/logging.json"]
