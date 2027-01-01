#!/usr/bin/env bash
set +x
set -eu
if [[ ${#GF_SECURITY_ADMIN_PASSWORD} -lt 16 ]]; then
    echo 'GRAFANA_PASSWORD is missing or shorter than 16 characters.' >&2
    exit 1
fi
contact=nobody
if [[ -n ${ALERT_TELEGRAM_TOKEN:-}${ALERT_TELEGRAM_CHAT:-} ]]; then
    if [[ ${ALERT_TELEGRAM_TOKEN:-} =~ ^[0-9]+:[A-Za-z0-9_-]+$ && ${ALERT_TELEGRAM_CHAT:-} =~ ^-?[0-9]+$ ]]; then
        contact=telegram
    else
        echo 'The bot or the chat for the alerts is missing or wrong. Alerts show in Grafana only.' >&2
    fi
fi
cp "/etc/shop/$contact.yaml" grafana/conf/provisioning/alerting/contact.yaml
bash /etc/shop/server.sh &
exec ./run-all.sh
