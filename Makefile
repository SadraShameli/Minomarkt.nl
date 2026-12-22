.PHONY: install up down restart flush clean migrate-urls lint dev-setup dev-urls dev-ports-reset mails mails-list

DOCKER_COMPOSE = ./docker/development/compose.sh
DEV_BUILD_FLAGS ?= --build
to ?= $(shell git config user.email)
only ?=

install: up
	composer install
	bun i
	bun run build

dev-setup:
	php docker/development/environment.php ensure

dev-urls:
	php docker/development/environment.php urls

dev-ports-reset:
	php docker/development/environment.php reset

up: dev-setup
	docker volume create minomarkt_wordpress
	$(DOCKER_COMPOSE) up -d $(DEV_BUILD_FLAGS)
	$(MAKE) dev-urls

down:
	$(DOCKER_COMPOSE) down

restart: down up

flush:
	$(DOCKER_COMPOSE) restart nginx

clean:
	$(DOCKER_COMPOSE) down -v

migrate-urls:
	$(DOCKER_COMPOSE) exec -T wordpress wp eval-file /var/www/html/wp-content/themes/minomarkt/docker/development/migrate-urls.php
	$(MAKE) flush

mails:
	./deployment/send-test-mails.sh "$(to)" "$(only)"

mails-list:
	$(DOCKER_COMPOSE) exec -T wordpress wp mino mail test --to="$(to)" --list

lint:
	bun run sort
	bun run lint:fix
	bun run typecheck
	composer run lint
