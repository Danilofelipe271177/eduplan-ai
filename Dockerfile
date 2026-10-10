# EduPlan AI - Docker Multi-Stage Build
# Frontend: static JSX (no build step)
# Backend: FastAPI + Python

FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends gcc && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && apt-get purge -y --auto-remove gcc

COPY app/ ./app/
COPY bncc_mcp/ ./bncc_mcp/
# Garante dados curriculares mesmo com .dockerignore restritivo
COPY bncc_mcp/data/ ./bncc_mcp/data/
COPY api/ ./api/
COPY app/static/bncc_all_skills.json ./bncc_all_skills.json

# M4: não rodar como root
RUN useradd -m -u 10001 eduplan && chown -R eduplan:eduplan /app
USER eduplan

ENV PORT=7860
EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:7860/api/health')"

CMD ["uvicorn", "app.web_server:app", "--host", "0.0.0.0", "--port", "7860"]
