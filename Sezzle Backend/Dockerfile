# syntax=docker/dockerfile:1

FROM python:3.13-alpine

WORKDIR /app

COPY calculator ./calculator

ENV HOST=0.0.0.0 \
    PORT=3001 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

EXPOSE 3001

HEALTHCHECK --interval=10s --timeout=3s --start-period=3s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:3001/health', timeout=2)" || exit 1

CMD ["python", "-m", "calculator.server"]
