# EduPlan AI - Docker Multi-Stage Build
# Frontend: JSX pre-compilado (npm run build:frontend) em public/
# Backend: FastAPI + Python

FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends gcc && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && apt-get purge -y --auto-remove gcc

COPY app/ ./app/
# EDU-12/13: frontend pre-compilado gerado de app/static
COPY public/ ./public/
COPY bncc_mcp/ ./bncc_mcp/
# Garante dados curriculares mesmo com .dockerignore restritivo
COPY bncc_mcp/data/ ./bncc_mcp/data/
COPY api/ ./api/
COPY app/static/bncc_all_skills.json ./bncc_all_skills.json
# EDU-05: corpus RAG + rubrica vivem em data/ e precisam ir na imagem,
# senão somem no Fly em silêncio (fallback).
COPY data/rag_corpus/ ./data/rag_corpus/
COPY data/instructional_design_rubrica.json ./data/instructional_design_rubrica.json
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh && mkdir -p /data

# M4: não rodar como root. O entrypoint roda como root só para dar
# posse do volume /data ao usuário eduplan e então executa como ele.
RUN useradd -m -u 10001 eduplan && chown -R eduplan:eduplan /app /data

ENV PORT=7860
EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:7860/api/health')"

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["uvicorn", "app.web_server:app", "--host", "0.0.0.0", "--port", "7860"]
