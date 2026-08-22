FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y gcc && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Hugging Face Spaces default port (7860) & Fallback
ENV PORT=7860
EXPOSE 7860

CMD ["uvicorn", "app.web_server:app", "--host", "0.0.0.0", "--port", "7860"]
