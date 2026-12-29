.PHONY: help install up down restart reset pgadmin logs status dev preview preview-stop build start clean

COMPOSE := bun run --silent compose
PREVIEW := docker compose --project-name minomarkt-preview --env-file .env --env-file docker/preview.env --file docker/docker-compose.production.yml --file docker/docker-compose.preview.yml

help:
	@echo "Mino Grill & Pizza Docker & Development Commands"
	@echo ""
	@echo "Setup:"
	@echo "  make install           - First-time setup: .env, deps, databases, tables"
	@echo ""
	@echo "Docker Commands:"
	@echo "  make up                - Start containers + dev server"
	@echo "  make down              - Stop containers"
	@echo "  make restart           - Restart containers"
	@echo "  make reset             - Delete the databases and restart, after a question (also the moved data)"
	@echo "  make pgadmin           - Start pgAdmin to look into the databases"
	@echo "  make logs              - View PostgreSQL logs"
	@echo "  make status            - Show container status"
	@echo ""
	@echo "Development Commands:"
	@echo "  make dev               - Start the whole shop, also the databases"
	@echo "  make preview           - Start the shop as it goes live, with a copy of the local data"
	@echo "  make preview-stop      - Stop that shop and delete its copy"
	@echo "  make build             - Build for production"
	@echo "  make start             - Start what make build made, with the databases"
	@echo "  make clean             - Remove built files"
	@echo ""
	@echo "Quick Setup:"
	@echo "  make install && make dev"

install:
	test -f .env || perl -pe 's/=(pk_)?only.for.this.computer.*/"=" . ($$1 || "") . `openssl rand -hex 32`/e; s/\n+/\n/' .env.example > .env; bun install && $(COMPOSE) up -d --wait && bun run make-files && bun run db:migrate

up:
	bun run dev

down:
	$(COMPOSE) --profile tools down

restart:
	$(COMPOSE) --profile tools down && $(COMPOSE) up -d --wait

reset:
	@printf 'This deletes the local databases and Redis, also the moved data. Type yes to go on: '; \
	read answer; test "$$answer" = yes || { echo 'Nothing was deleted.'; exit 1; }
	$(COMPOSE) --profile tools down -v && $(COMPOSE) up -d --wait && bun run db:migrate

pgadmin:
	$(COMPOSE) --profile tools up -d pgadmin

logs:
	$(COMPOSE) logs -f database

status:
	$(COMPOSE) ps

dev:
	bun run dev

preview:
	$(COMPOSE) up -d --wait
	$(PREVIEW) build
	$(PREVIEW) down --volumes --remove-orphans
	$(PREVIEW) up -d --wait --wait-timeout 300 database redis
	for name in medusa payload; do \
		$(COMPOSE) exec -T database pg_dump --username=minomarkt --format=custom $$name \
			| $(PREVIEW) exec -T database pg_restore --username=minomarkt --dbname=$$name --no-owner --no-acl --single-transaction --exit-on-error \
			|| exit 1; \
	done
	$(PREVIEW) run --rm --no-deps -T migrate
	$(PREVIEW) up -d --wait --wait-timeout 600
	@echo "The shop as it goes live: https://$$(sed -n 's/^PREVIEW_HOST=//p' .env)"

preview-stop:
	$(PREVIEW) down --volumes --remove-orphans

build:
	bun run build

start:
	bun run start

clean:
	rm -rf apps/web/.next apps/medusa/.medusa
