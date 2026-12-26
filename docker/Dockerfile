ARG COMPOSER_VERSION=2.11.4
ARG BUN_VERSION=1.5.0
ARG WORDPRESS_VERSION=7.2.0
ARG PHP_VERSION=8.5
ARG WORDPRESS_CLI_VERSION=3.0.1
ARG NGINX_VERSION=1.31.11
ARG REDIS_EXTENSION_VERSION=6.4.0
ARG MEMCACHED_EXTENSION_VERSION=3.4.0
ARG XDEBUG_VERSION=3.5.3
ARG EXCIMER_VERSION=1.2.6
ARG SPX_VERSION=0.4.22
ARG SPX_SHA256=6f89addd100d3d71168c094612eb8e1c06fd8062da6ee4d9df5b31bdfc4de160

FROM --platform=$BUILDPLATFORM composer:${COMPOSER_VERSION} AS composer

FROM --platform=$BUILDPLATFORM oven/bun:${BUN_VERSION} AS assets

WORKDIR /build

COPY --link package.json bun.lockb ./
RUN bun install --frozen-lockfile --ignore-scripts

COPY --link assets ./assets
COPY --link vite.config.ts tsconfig.json ./
RUN bun run build \
    && find dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.svg' \) -exec gzip -k -9 {} \;

FROM wordpress:cli-${WORDPRESS_CLI_VERSION}-php${PHP_VERSION} AS cli

FROM wordpress:${WORDPRESS_VERSION}-php${PHP_VERSION}-fpm-alpine AS development

ARG REDIS_EXTENSION_VERSION
ARG MEMCACHED_EXTENSION_VERSION
ARG XDEBUG_VERSION
ARG EXCIMER_VERSION
ARG SPX_VERSION
ARG SPX_SHA256

WORKDIR /var/www/html

RUN apk add --no-cache libzip-dev zip unzip curl libmemcached-dev zlib-dev lz4-dev \
    && apk add --no-cache --virtual .build-deps autoconf g++ make linux-headers \
    && pecl install xdebug-${XDEBUG_VERSION} memcached-${MEMCACHED_EXTENSION_VERSION} excimer-${EXCIMER_VERSION} \
    && pecl install --configureoptions 'enable-redis-lz4="yes" with-liblz4="yes"' redis-${REDIS_EXTENSION_VERSION} \
    && docker-php-ext-enable memcached redis excimer \
    && curl -fsSL "https://github.com/NoiseByNorthwest/php-spx/archive/refs/tags/v${SPX_VERSION}.tar.gz" -o /tmp/spx.tar.gz \
    && echo "${SPX_SHA256}  /tmp/spx.tar.gz" | sha256sum -c - \
    && mkdir /tmp/spx \
    && tar -xzf /tmp/spx.tar.gz -C /tmp/spx --strip-components=1 \
    && (cd /tmp/spx && phpize && ./configure && make -j2 && make install) \
    && rm -rf /tmp/spx /tmp/spx.tar.gz /tmp/pear \
    && apk del .build-deps

COPY --link --from=cli /usr/local/bin/wp /usr/local/bin/wp

FROM wordpress:${WORDPRESS_VERSION}-php${PHP_VERSION}-fpm AS excimer

ARG EXCIMER_VERSION

RUN pecl install excimer-${EXCIMER_VERSION} \
    && install -D "$(php-config --extension-dir)/excimer.so" /extension/excimer.so

FROM wordpress:${WORDPRESS_VERSION}-php${PHP_VERSION}-fpm AS runtime

ARG REDIS_EXTENSION_VERSION

WORKDIR /usr/src/wordpress

ENV PHP_MEMORY_LIMIT=1G \
    PHP_FPM_MAX_CHILDREN=16 \
    PHP_FPM_START_SERVERS=4 \
    PHP_FPM_MIN_SPARE_SERVERS=2 \
    PHP_FPM_MAX_SPARE_SERVERS=4 \
    OPCACHE_MEMORY=512 \
    OPCACHE_INTERNED_STRINGS=256 \
    OPCACHE_MAX_FILES=65407

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends liblz4-dev \
    && pecl install --configureoptions 'enable-redis-lz4="yes" with-liblz4="yes"' redis-${REDIS_EXTENSION_VERSION} \
    && docker-php-ext-enable redis \
    && rm -rf /tmp/pear wp-content/plugins wp-content/themes \
    && mkdir -p wp-content/plugins wp-content/themes/minomarkt wp-content/uploads wp-content/cache \
    && chown -R root:root . \
    && chown www-data:www-data wp-content/uploads wp-content/cache \
    && install -d -o www-data -g www-data -m 700 /usr/src/profiles

COPY --link --from=excimer /extension/excimer.so /usr/local/lib/php/excimer.so
COPY --link docker/production/php.ini /usr/local/etc/php/conf.d/zz-minomarkt.ini
COPY --link docker/production/fpm.conf /usr/local/etc/php-fpm.conf
COPY --link docker/wp-config.php ./wp-config.php
COPY --link docker/production/cron.sh /usr/local/bin/minomarkt-cron
COPY --link --from=cli /usr/local/bin/wp /usr/local/bin/wp

USER www-data

ENTRYPOINT []
CMD ["php-fpm", "-F"]

EXPOSE 9000

HEALTHCHECK --interval=15m --timeout=5s --start-period=5m --start-interval=2s --retries=3 \
    CMD php -r '$socket = @fsockopen("127.0.0.1", 9000); exit($socket === false ? 1 : 0);'

FROM runtime AS dependencies

USER root

WORKDIR /build

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends unzip

COPY --link --from=composer /usr/bin/composer /usr/local/bin/composer
COPY --link composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-plugins --optimize-autoloader --no-interaction --no-progress

FROM runtime AS php

COPY --link *.php screenshot.png style.css theme.json ./wp-content/themes/minomarkt/
COPY --link assets ./wp-content/themes/minomarkt/assets
COPY --link deployment/legal ./wp-content/themes/minomarkt/deployment/legal
COPY --link src ./wp-content/themes/minomarkt/src
COPY --link views ./wp-content/themes/minomarkt/views
COPY --link woocommerce ./wp-content/themes/minomarkt/woocommerce
COPY --link .wordpress/plugins ./wp-content/plugins
COPY --link .wordpress/mu-plugins ./wp-content/mu-plugins
COPY --link .wordpress/maintenance.php ./wp-content/maintenance.php
COPY --link .wordpress/mu-plugins/object-cache-pro/stubs/object-cache.php ./wp-content/object-cache.php
COPY --link docker/production/staging-guard.php ./wp-content/mu-plugins/minomarkt-staging-guard.php
COPY --link --from=dependencies /build/vendor ./wp-content/themes/minomarkt/vendor
COPY --link --from=assets /build/dist ./wp-content/themes/minomarkt/dist

FROM nginx:${NGINX_VERSION}-alpine AS web

WORKDIR /usr/src/wordpress

ENV PHP_FPM_HOST=php:9000 \
    MINOMARKT_PRIVATE=false

COPY --link docker/production/nginx.conf /etc/nginx/nginx.conf.template
COPY --link docker/production/web-entrypoint.sh /usr/local/bin/minomarkt-web
COPY --from=php --link /usr/src/wordpress/*.php /usr/src/wordpress/license.txt /usr/src/wordpress/readme.html ./
COPY --from=php --link /usr/src/wordpress/wp-admin ./wp-admin
COPY --from=php --link /usr/src/wordpress/wp-includes ./wp-includes
COPY --from=php --link /usr/src/wordpress/wp-content/plugins ./wp-content/plugins
COPY --from=php --link /usr/src/wordpress/wp-content/mu-plugins ./wp-content/mu-plugins
COPY --from=php --link /usr/src/wordpress/wp-content/themes ./wp-content/themes

USER nginx

ENTRYPOINT ["/bin/sh", "/usr/local/bin/minomarkt-web"]
CMD ["nginx", "-c", "/tmp/minomarkt-nginx.conf", "-g", "daemon off;"]

EXPOSE 8080

HEALTHCHECK --interval=15m --timeout=5s --start-period=5m --start-interval=2s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
