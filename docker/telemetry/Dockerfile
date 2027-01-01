# syntax=docker/dockerfile:1.24
FROM grafana/otel-lgtm:0.44.0@sha256:9fe7517699e00adb1573b52f5c6217813b1360090629e1f115e2d9f5721a53a2
COPY collector.yaml nobody.yaml server.sh start.sh telegram.yaml /etc/shop/
COPY tempo.yaml ./tempo-config.yaml
COPY dashboards.yaml ./grafana/conf/provisioning/dashboards/grafana-dashboards.yaml
COPY datasources.yaml ./grafana/conf/provisioning/datasources/grafana-datasources.yaml
COPY alerts.yaml ./grafana/conf/provisioning/alerting/alerts.yaml
COPY shop.json /etc/shop/dashboards/shop.json
ENV GF_ANALYTICS_CHECK_FOR_PLUGIN_UPDATES=false \
    GF_ANALYTICS_CHECK_FOR_UPDATES=false \
    GF_ANALYTICS_REPORTING_ENABLED=false \
    GF_AUTH_ANONYMOUS_ENABLED=false \
    GF_DASHBOARDS_DEFAULT_HOME_DASHBOARD_PATH=/etc/shop/dashboards/shop.json \
    GF_DATE_FORMATS_DEFAULT_TIMEZONE=Europe/Amsterdam \
    GF_METRICS_ENABLED=false \
    GF_PLUGINS_PREINSTALL_DISABLED=true \
    GF_PUBLIC_DASHBOARDS_ENABLED=false \
    GF_SECURITY_ALLOW_EMBEDDING=false \
    GF_SECURITY_COOKIE_SECURE=true \
    GF_SECURITY_DISABLE_BRUTE_FORCE_LOGIN_PROTECTION=false \
    GF_SECURITY_DISABLE_GRAVATAR=true \
    GF_SNAPSHOTS_EXTERNAL_ENABLED=false \
    GF_USERS_ALLOW_SIGN_UP=false \
    OTELCOL_EXTRA_ARGS=--config=file:/etc/shop/collector.yaml \
    PROMETHEUS_EXTRA_ARGS="--storage.tsdb.retention.time=30d --storage.tsdb.retention.size=2GB" \
    PYROSCOPE_EXTRA_ARGS="-retention-period=30d -usage-stats.enabled=false"
CMD ["bash", "/etc/shop/start.sh"]
