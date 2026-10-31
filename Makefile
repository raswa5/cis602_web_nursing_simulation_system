.PHONY: help setup up down logs ps infra reset lock admin check-styles

SHELL := /bin/bash
COMPOSE := docker compose

help:
	@echo "make setup   Create .env from .env.example with random secrets"
	@echo "make up      Build and start the full stack (http://localhost:3000)"
	@echo "make down    Stop all containers (data is kept)"
	@echo "make logs    Follow logs from all services"
	@echo "make ps      Show container status"
	@echo "make infra   Start only MySQL + SuperTokens (for local npm dev)"
	@echo "make reset   DELETE all data and re-seed from database/*.sql"
	@echo "make lock    Regenerate package-lock.json files (test environment only, never in production)"
	@echo "make admin   Create an application admin account (prompts for details)"
	@echo "make check-styles  Fail if a CSS class is defined in more than one stylesheet"

setup: .env

.env:
	@cp .env.example .env
	@for k in DB_ROOT_PASSWORD DB_PASSWORD SUPERTOKENS_API_KEY SUPERTOKENS_DB_PASSWORD; do \
		v=$$(openssl rand -hex 24); \
		sed -i.bak "s/^$$k=$$/$$k=$$v/" .env; \
	done; rm -f .env.bak
	@chmod 600 .env
	@echo "Created .env with generated secrets."

up: .env check-styles
	$(COMPOSE) up -d --build
	@echo "Frontend: http://localhost:3000  Backend: http://localhost:4000"

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f

# Password goes to the container via env pass-through, never on a command line.
admin:
	@read -rp "Admin email: " email; \
	read -rp "Full name: " name; \
	read -rsp "Password (min 8 chars, letters and numbers): " pw; echo; \
	read -rsp "Confirm password: " pw2; echo; \
	[ "$$pw" = "$$pw2" ] || { echo "Passwords do not match"; exit 1; }; \
	ADMIN_PASSWORD="$$pw" $(COMPOSE) exec -T -e ADMIN_PASSWORD backend \
		node scripts/createAdmin.js --email "$$email" --name "$$name"

check-styles:
	@perl frontend/scripts/check-styles.pl frontend/src

ps:
	$(COMPOSE) ps

infra: .env
	$(COMPOSE) up -d app-db supertokens

reset:
	@read -p "This deletes ALL database and login data. Type 'yes' to continue: " ans; \
	[ "$$ans" = "yes" ] || { echo "Aborted."; exit 1; }
	$(COMPOSE) down -v
	$(COMPOSE) up -d --build

# Full install in a temp dir: --package-lock-only can produce lockfiles that `npm ci` rejects.
# Runs as the host user so generated lockfiles aren't root-owned on Linux.
lock_dir = docker run --rm --user "$$(id -u):$$(id -g)" -e npm_config_cache=/tmp/.npm \
	-v "$(CURDIR)/$(1):/app:z" -w /tmp node:22-alpine \
	sh -c 'mkdir build && cd build && cp /app/package.json . && npm install --ignore-scripts --no-audit --no-fund && cp package-lock.json /app/'

lock:
	$(call lock_dir,backend)
	$(call lock_dir,frontend)
