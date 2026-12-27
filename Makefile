.PHONY: help install up down restart reset logs status dev build clean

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
	@echo "  make reset             - Delete database and restart (wipes all data, also the moved data)"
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
	docker compose down

restart:
	docker compose down && docker compose up -d --wait

reset:
	docker compose down -v && docker compose up -d --wait && bun run db:migrate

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
