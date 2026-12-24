.PHONY: install up down restart flush clean migrate-urls lint dev-setup dev-urls dev-ports-reset mails mails-list spx load profiles-fetch flamegraph observe observe-stop

DOCKER_COMPOSE = ./docker/development/compose.sh
DEV_BUILD_FLAGS ?= --build
to ?= $(shell git config user.email)
only ?=
requests ?= 10
parallel ?= 3
live ?= minomarkt
live_profiles ?= domains/minomarkt.nl/profiles
run ?=
OBSERVABILITY = MINO_WEB_SERVICE=nginx MINO_METRICS_DB_USER=wp_user $(DOCKER_COMPOSE) -f docker/compose.observability.yaml --profile observability
OBSERVABILITY_SERVICES = grafana prometheus pyroscope node-exporter nginx-exporter mysqld-exporter redis-exporter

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

observe:
	MINO_METRICS=true MINO_PYROSCOPE_URL=http://pyroscope:4040 $(OBSERVABILITY) up -d wordpress nginx $(OBSERVABILITY_SERVICES)
	@echo "Grafana: http://127.0.0.1:3300"

observe-stop:
	$(OBSERVABILITY) stop $(OBSERVABILITY_SERVICES)
	$(MAKE) up

spx:
	MINO_PHP_TOOL=spx $(MAKE) up
	@echo "SPX: https://minomarktnl.test/?SPX_KEY=dev&SPX_UI_URI=/"

load:
	./docker/development/load.sh $(requests) $(parallel)

profiles-fetch:
	mkdir -p logs/profiles
	rsync -az --remove-source-files --include='*/' --include='*.profile.gz' --exclude='*' "$(live):$(live_profiles)/" logs/profiles/

flamegraph:
	mkdir -p logs/profiles
	$(DOCKER_COMPOSE) exec -T wordpress wp mino profile export $(run) > logs/profiles/flamegraph.speedscope.json
	bunx speedscope@1.25.0 logs/profiles/flamegraph.speedscope.json

lint:
	bun run sort
	bun run lint:fix
	bun run typecheck
	composer run lint
