.PHONY: help setup up down logs ps infra clean uninstall lock admin check-styles backup backup-config ensure-backup update-data require-env

SHELL := /bin/bash
COMPOSE := docker compose

help:
	@echo "make setup   Create .env from .env.example with random secrets, then ask about backups"
	@echo "make up      Build and start the full stack (http://localhost:3000)"
	@echo "make down    Stop all containers (data is kept)"
	@echo "make logs    Follow logs from all services"
	@echo "make ps      Show container status"
	@echo "make infra   Start only MySQL + SuperTokens (for local npm dev)"
	@echo "make backup  Take a database backup now"
	@echo "make backup-config  Change the backup folder, interval and retention"
	@echo "make clean   DELETE all data and re-seed from database/*.sql"
	@echo "make update-data  Apply database/update.sql to the running database (run it once)"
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

# Asks for backup settings until the folder, schedule and owner IDs are set.
ensure-backup: .env
	@grep -qE '^BACKUP_DIR=.+' .env && grep -qE '^BACKUP_INTERVAL_HOURS=.+' .env && grep -qE '^BACKUP_UID=.+' .env || bash backup/configure.sh

backup-config: .env
	@bash backup/configure.sh

# Stops before .env would be created, so the user runs make setup first.
require-env:
	@test -f .env || { echo "No .env file found. Run make setup first."; exit 1; }

up: require-env ensure-backup check-styles
	$(COMPOSE) up -d --build
	@echo "Frontend: http://localhost:3000  Backend: http://localhost:4000"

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

# Full install in a temp dir: --package-lock-only can produce lockfiles that `npm ci` rejects.
# Runs as the host user so generated lockfiles aren't root-owned on Linux.
lock_dir = docker run --rm --user "$$(id -u):$$(id -g)" -e npm_config_cache=/tmp/.npm \
	-v "$(CURDIR)/$(1):/app:z" -w /tmp node:22-alpine \
	sh -c 'mkdir build && cd build && cp /app/package.json . && npm install --ignore-scripts --no-audit --no-fund && cp package-lock.json /app/'

lock:
	$(call lock_dir,backend)
	$(call lock_dir,frontend)
