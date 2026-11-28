FROM python:3.12-slim
LABEL org.opencontainers.image.base.name="python:3.12-slim"

# The MySQL and PostgreSQL clients are needed for mysqldump and pg_dump.
RUN apt-get update \
 && apt-get install -y --no-install-recommends default-mysql-client postgresql-client \
 && rm -rf /var/lib/apt/lists/*

COPY backup.py /app/backup.py

ENTRYPOINT ["python", "/app/backup.py"]
