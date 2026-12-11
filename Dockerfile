# syntax=docker/dockerfile:1
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY index.html review.html server.py verify_explanations.py ./
COPY data/reading_answers.json ./data/reading_answers.json
COPY data/reading_text ./data/reading_text
COPY data/explanations ./data/explanations

EXPOSE 8123

CMD ["python", "-m", "uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8123"]
