#!/usr/bin/env bash
set -euo pipefail

export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"

here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

refuse() {
    printf 'Do not push: %s\n' "$1" >&2
    exit 1
}

write_rules() {
    cat "$here/gitleaks.toml" > "$work/rules.toml"

    local words=${SHOP_PRIVATE_WORDS:-} list
    list="$(git rev-parse --git-common-dir)/secret-search/private-words"
    if [ -z "$words" ] && [ -f "$list" ]; then
        words=$(cat "$list")
    fi

    local pattern
    pattern=$(printf '%s\n' "$words" | tr -d '\r' | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e '/^$/d' -e 's/[][\.*^$(){}+?|]/\\&/g' -e "s/'/\\\\x27/g" | paste -sd '|' -)
    if [ -z "$pattern" ]; then
        echo 'Search for secrets: the list SHOP_PRIVATE_WORDS is empty, so only the general rules count.' >&2
        return
    fi

    printf "\n[[rules]]\nid = \"private-word\"\ndescription = \"Word from the private list\"\nregex = '''(?i)(?:%s)'''\n" "$pattern" >> "$work/rules.toml"
}

search() {
    local template=$1
    shift
    printf '%s' "$template" > "$work/template"

    local status=0
    gitleaks "$@" --config "$work/rules.toml" --redact --ignore-gitleaks-allow --no-banner --no-color --log-level error --exit-code 3 \
        --report-format template --report-template "$work/template" --report-path "$work/report" 2> "$work/errors" || status=$?

    if [ -s "$work/errors" ] || { [ "$status" -ne 0 ] && [ "$status" -ne 3 ]; }; then
        refuse 'the search for secrets did not work. Run "gitleaks version" and install shop/infra/secrets again.'
    fi
}

search_files() {
    mkdir "$work/files"
    git archive --format=tar HEAD | tar -xf - -C "$work/files"
    (cd "$work/files" && search '{{range .}}{{.File}}:{{.StartLine}} {{.RuleID}}{{"\n"}}{{end}}' dir .)
    cat "$work/report" >> "$work/findings"

    git -c core.quotePath=false ls-tree -r --name-only HEAD > "$work/names"
    search_names
}

search_names() {
    sed 's/^/file: /' "$work/names" > "$work/marked-names"
    search '{{range .}}{{.StartLine}} {{.RuleID}}{{"\n"}}{{end}}' stdin < "$work/marked-names"
    while read -r line kind; do
        [ -n "$line" ] || continue
        printf '%s:1 %s (name of the file)\n' "$(sed -n "${line}p" "$work/names")" "$kind" >> "$work/findings"
    done < "$work/report"
}

start() {
    [ -f "$work/rules.toml" ] && return
    command -v gitleaks > /dev/null || refuse 'gitleaks is missing. Install it with "brew install gitleaks".'
    write_rules
}

: > "$work/findings"

cd "$(git rev-parse --show-toplevel)"
start
search_files
if [ -s "$work/findings" ]; then
    sort -u "$work/findings" >&2
    refuse 'these places hold something private. Take it out before you push. A real key is replaced at its service first.'
fi
echo "Nothing private in the $(wc -l < "$work/names" | tr -d ' ') files of the last commit."
