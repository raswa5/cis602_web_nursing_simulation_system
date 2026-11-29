.PHONY: help setup up up-frontend up-backend down logs ps infra clean uninstall lock admin check-styles backup backup-config ensure-backup update-data require-env

SHELL := /bin/bash
COMPOSE := docker compose

help:
	@echo "make setup   Create .env from .env.example with random secrets, then ask about backups"
	@echo "make up      Build and start the full stack (http://localhost:3000)"
	@echo "make up-frontend  Rebuild and restart only the frontend"
	@echo "make up-backend   Rebuild and restart only the backend"
	@echo "make down    Stop all containers (data is kept)"
	@echo "make logs    Follow logs from all services"
	@echo "make ps      Show container status"
	@echo "make infra   Start only MySQL + SuperTokens (for local npm dev)"
	@echo "make backup  Take a database backup now"
	@echo "make backup-config  Change the backup folder, interval and retention"
	@echo "make clean   DELETE all data and re-seed from database/*.sql"
	@echo "make update-data  Run database/update.sql against the running database"
	@echo "make uninstall  DELETE containers, data, images and .env (back to before make setup)"
	@echo "make lock    Regenerate package-lock.json files (test environment only, never in production)"
	@echo "make admin   Create an application admin account (prompts for details)"
	@echo "make check-styles  Fail if a CSS class is defined in more than one stylesheet"

setup: .env ensure-backup

.env:
	@cp .env.example .env
	@for k in DB_ROOT_PASSWORD DB_PASSWORD SUPERTOKENS_API_KEY SUPERTOKENS_DB_PASSWORD; do \
		v=$$(openssl rand -hex 24); \
		sed -i.bak "s/^$$k=$$/$$k=$$v/" .env; \
	done; rm -f .env.bak
	@chmod 600 .env
	@echo "Created .env with generated secrets."

# Prompts for any backup setting missing from .env.
ensure-backup: .env
	@grep -qE '^BACKUP_DIR=.+' .env && grep -qE '^BACKUP_INTERVAL_HOURS=.+' .env && grep -qE '^BACKUP_UID=.+' .env || bash backup/configure.sh

backup-config: .env
	@bash backup/configure.sh

# Runs before .env exists, so make setup has to come first.
require-env:
	@test -f .env || { echo "No .env file found. Run make setup first."; exit 1; }

up: require-env ensure-backup check-styles
	$(COMPOSE) up -d --build
	@echo "Frontend: http://localhost:3000  Backend: http://localhost:4000"

up-frontend: require-env check-styles
	$(COMPOSE) up -d --build frontend

up-backend: require-env
	$(COMPOSE) up -d --build backend

backup: .env
	$(COMPOSE) run --rm backup once
	@echo "Backups written to $$(grep -E '^BACKUP_DIR=' .env | cut -d= -f2-)"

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
	@ids=$$($(COMPOSE) ps -aq); \
	if [ -z "$$ids" ]; then echo "No containers yet. Run make up first."; else \
	docker ps -a $$(for i in $$ids; do printf -- '--filter id=%s ' $$i; done) \
	--format 'table {{.Names}}\t{{.Label "com.docker.compose.service"}}\t{{or (.Label "org.opencontainers.image.base.name") .Image}}\t{{.Status}}\t{{.Ports}}'; fi

infra: .env
	$(COMPOSE) up -d app-db supertokens

clean:
	@read -p "This deletes ALL database and login data. Type 'yes' to continue: " ans; \
	[ "$$ans" = "yes" ] || { echo "Aborted."; exit 1; }
	$(COMPOSE) down -v

update-data:
	@test -f database/update.sql || { echo "database/update.sql not found."; exit 1; }
	$(COMPOSE) exec -T app-db sh -c 'exec mysql -uroot -p"$$MYSQL_ROOT_PASSWORD" "$$MYSQL_DATABASE"' < database/update.sql
	@echo "Applied database/update.sql."
	$(COMPOSE) up -d --build

uninstall:
	@read -p "This deletes ALL containers, database and login data, images and .env. Type 'yes' to continue: " ans; \
	[ "$$ans" = "yes" ] || { echo "Aborted."; exit 1; }
	$(COMPOSE) down -v --rmi all --remove-orphans
	@rm -f .env
	@echo "Uninstalled. Backup files were NOT deleted; remove the BACKUP_DIR folder yourself if you no longer need them."
	@echo "Run 'make setup' and 'make up' to install again."

# Installs in a temp dir; lockfiles from --package-lock-only break npm ci.
# Runs as the host user so the lockfile is not root-owned.
lock_dir = docker run --rm --user "$$(id -u):$$(id -g)" -e npm_config_cache=/tmp/.npm \
	-v "$(CURDIR)/$(1):/app:z" -w /tmp node:22-alpine \
	sh -c 'mkdir build && cd build && cp /app/package.json . && npm install --ignore-scripts --no-audit --no-fund && cp package-lock.json /app/'

lock:
	$(call lock_dir,backend)
	$(call lock_dir,frontend)
