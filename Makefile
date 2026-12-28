.PHONY: help install up down restart reset pgadmin logs status dev build clean

help:
	@echo "Mino Grill & Toast Docker & Development Commands"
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
	@echo "  make dev               - Start dev server (bun run dev)"
	@echo "  make build             - Build for production"
	@echo "  make clean             - Remove built files"
	@echo ""
	@echo "Quick Setup:"
	@echo "  make install && make dev"

install:
	test -f .env || perl -pe 's/=(pk_)?only.for.this.computer.*/"=" . ($$1 || "") . `openssl rand -hex 32`/e; s/\n+/\n/' .env.example > .env; bun install && docker compose up -d --wait && bun run make-files && bun run db:migrate

up:
	docker compose up -d --wait && bun run dev

down:
	docker compose --profile tools down

restart:
	docker compose --profile tools down && docker compose up -d --wait

reset:
	@printf 'This deletes the local databases and Redis, also the moved data. Type yes to go on: '; \
	read answer; test "$$answer" = yes || { echo 'Nothing was deleted.'; exit 1; }
	docker compose --profile tools down -v && docker compose up -d --wait && bun run db:migrate

pgadmin:
	docker compose --profile tools up -d pgadmin

logs:
	docker compose logs -f postgres

status:
	docker compose ps

dev:
	bun run dev

build:
	bun run build

clean:
	rm -rf apps/web/.next apps/medusa/.medusa
