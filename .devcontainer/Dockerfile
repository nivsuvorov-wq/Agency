FROM mcr.microsoft.com/devcontainers/typescript-node:1-24-bookworm

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
      build-essential \
      libpq-dev \
      postgresql-client \
      python3 \
    && rm -rf /var/lib/apt/lists/*
