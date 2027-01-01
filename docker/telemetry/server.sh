#!/usr/bin/env bash
set -u
shopt -s nullglob
declare -A names
name_of() {
    local id=${1:0:12} address name=other found rest
    if [[ -n ${names[$id]:-} ]]; then
        return
    fi
    if [[ $id == "$HOSTNAME" ]]; then
        name=telemetry
    elif read -r address rest < <(getent hosts "$id") && read -r rest found rest < <(getent hosts "$address") && [[ $found == "$APP_NAME-"* ]]; then
        name=${found%%.*}
        name=${name#"$APP_NAME-"}
        name=${name%-1}
    fi
    names[$id]=$name
}
point() {
    printf '{"attributes":[{"key":"container","value":{"stringValue":"%s"}}],"timeUnixNano":"%s","asDouble":%s}' "$1" "$now" "$2"
}
gauge() {
    printf '{"name":"%s","unit":"By","gauge":{"dataPoints":[%s]}}' "$1" "$2"
}
counter() {
    printf '{"name":"%s","unit":"s","sum":{"aggregationTemporality":2,"isMonotonic":true,"dataPoints":[%s]}}' "$1" "$2"
}
collect() {
    local path id name kind value cpu='' memory='' limits='' other=0 bytes free size
    now=$(date +%s%N)
    for path in /host/cgroup/system.slice/docker-*.scope /host/cgroup/docker/*; do
        id=${path##*/}
        id=${id#docker-}
        id=${id%.scope}
        [[ $id =~ ^[0-9a-f]{64}$ ]] || continue
        name_of "$id"
        name=${names[${id:0:12}]}
        read -r value < "$path/memory.current" || continue
        while read -r kind size; do
            if [[ $kind == active_file || $kind == inactive_file ]]; then
                value=$((value - size))
            fi
        done < "$path/memory.stat"
        if [[ $name == other ]]; then
            other=$((other + value))
            continue
        fi
        memory+="${memory:+,}$(point "$name" "$value")"
        if read -r value < "$path/memory.max" && [[ $value != max ]]; then
            limits+="${limits:+,}$(point "$name" "$value")"
        fi
        if read -r kind value < "$path/cpu.stat"; then
            cpu+="${cpu:+,}$(point "$name" "$((value / 1000))e-3")"
        fi
    done
    memory+="${memory:+,}$(point other "$other")"
    read -r bytes free size < <(stat -f -c '%b %a %S' /host/disk)
    printf '{"resourceMetrics":[{"scopeMetrics":[{"metrics":[%s,%s,%s,%s,%s]}]}]}' \
        "$(counter container.cpu.time "$cpu")" \
        "$(gauge container.memory.usage "$memory")" \
        "$(gauge container.memory.limit "$limits")" \
        "$(gauge server.disk.free "$(point server "$((free * size))")")" \
        "$(gauge server.disk.size "$(point server "$((bytes * size))")")"
}
until [[ -f /tmp/ready ]]; do sleep 2; done
turn=0
while :; do
    if ((turn++ % 10 == 0)); then
        names=()
    fi
    collect > /tmp/figures.json
    curl -fsS --max-time 5 -H 'Content-Type: application/json' --data-binary @/tmp/figures.json http://127.0.0.1:4318/v1/metrics > /dev/null
    sleep 60
done
