#!/usr/bin/env bash
#
# holiday.sh — clinic holiday utility.
#
# Holiday data comes from the running app's API
# (GET /api/get-shukujitsu), which serves
# ${MYCLINIC_DATA_DIR}/config/shukujitsu.json.
#
# Classification mirrors resolveClinicOperation() in
# src/lib/server/clinic-operation-service.ts:
#   - National holidays: plain-name entries in shukujitsu.json.
#   - Ad-hoc holidays:  "ad-hoc-holiday:<name>" entries.
#   - Ad-hoc workdays:  "ad-hoc-workday:<name>" entries force the clinic OPEN.
#   - Regular weekly holidays (every Wed/Sun) are omitted from the listing;
#     a national/ad-hoc holiday that falls on a Wed/Sun is also omitted, since
#     the app already treats that day as a regular holiday.
#
# Config (from the required --env-file):
#   MYCLINIC_APP_URL    Base URL of the app (e.g. http://localhost:3200).
#
# Usage:
#   scripts/holiday.sh list [YEAR]   List clinic holidays for YEAR
#                                    (defaults to the current year).

set -euo pipefail

API_BASE=""

usage() {
  cat >&2 <<'EOF'
Usage: holiday.sh --env-file <path> <subcommand> [args]

Options:
  --env-file <path>   Required. Source environment variables from <path>.
                      Must define MYCLINIC_APP_URL (e.g. http://localhost:3200).

Subcommands:
  list [YEAR]          List clinic holidays for YEAR (default: current year).
  add YYYY-MM-DD [NAME]  Add an ad-hoc holiday on the given date (NAME defaults
                       to "臨時休診"), then upload after confirmation.
  add-national-holidays YEAR
                       Fetch Japan's national holidays for YEAR from the
                       Cabinet Office CSV and set them (preserving existing
                       ad-hoc entries), then upload after confirmation.
EOF
}

# Cabinet Office (内閣府) national-holiday CSV. Shift-JIS, rows "YYYY/M/D,name".
holiday_csv_url() {
  printf '%s' "${MYCLINIC_HOLIDAY_CSV_URL:-https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv}"
}

# Source the given env file, then resolve config from the environment.
load_env_file() {
  local path="$1"
  if [[ ! -f "$path" ]]; then
    echo "holiday.sh: env file not found: $path" >&2
    exit 1
  fi
  set -a
  # shellcheck disable=SC1090
  source "$path"
  set +a
  if [[ -z "${MYCLINIC_APP_URL:-}" ]]; then
    echo "holiday.sh: MYCLINIC_APP_URL not set in env file: $path" >&2
    exit 1
  fi
  API_BASE="${MYCLINIC_APP_URL%/}"
}

# Fetch the whole shukujitsu JSON from the API.
fetch_shukujitsu() {
  local url="$API_BASE/api/get-shukujitsu"
  if ! curl -fsS "$url"; then
    echo "holiday.sh: failed to fetch $url (is the dev server running?)" >&2
    exit 1
  fi
}

# Upload the whole shukujitsu JSON (given on stdin) to the API.
upload_shukujitsu() {
  local url="$API_BASE/api/set-shukujitsu"
  if ! curl -fsS -X POST -H 'Content-Type: application/json' \
      --data-binary @- "$url" >/dev/null; then
    echo "holiday.sh: failed to upload to $url" >&2
    exit 1
  fi
}

cmd_list() {
  local year="${1:-$(date +%Y)}"

  if ! [[ "$year" =~ ^[0-9]{4}$ ]]; then
    echo "holiday.sh: invalid year: $year" >&2
    exit 1
  fi

  local next_year=$((year + 1))

  local json
  json="$(fetch_shukujitsu)"

  local weekday_names=(Sun Mon Tue Wed Thu Fri Sat)

  echo "Clinic holidays for $year (through Jan $next_year):"

  # Only dates present in shukujitsu.json can be national/ad-hoc holidays; the
  # bare weekly Wed/Sun closures are not listed on their own. A named holiday
  # that lands on a Wed/Sun is still shown, tagged "[regular]" since the clinic
  # is already closed that day. Pull all of this year's entries plus January of
  # next year, sorted by date, as "<date>\t<value>" lines.
  local count=0
  local date value
  while IFS=$'\t' read -r date value; do
    [[ -z "$date" ]] && continue

    local weekday type name
    weekday="$(date -d "$date" +%w)"   # 0=Sun .. 6=Sat
    type=""
    name=""

    if [[ "$value" == ad-hoc-workday:* ]]; then
      # Clinic is open — never a holiday, even on Wed/Sun.
      type=""
    elif [[ "$value" == ad-hoc-holiday:* ]]; then
      type="ad-hoc-holiday"
      name="${value#ad-hoc-holiday:}"
    else
      type="national-holiday"
      name="$value"
    fi

    if [[ -n "$type" ]]; then
      # Mark holidays that coincide with a regular weekly closure (Wed/Sun).
      local suffix=""
      if [[ "$weekday" == "0" || "$weekday" == "3" ]]; then
        suffix=" [regular]"
      fi
      count=$((count + 1))
      printf '  %s (%s)  %-16s %s%s\n' \
        "$date" "${weekday_names[$weekday]}" "$type" "$name" "$suffix"
    fi
  done < <(
    printf '%s' "$json" |
      jq -r --arg y "$year" --arg ny "$next_year" \
        '(((.[$y] // {}) | to_entries)
          + ((.[$ny] // {}) | to_entries
             | map(select(.key | startswith($ny + "-01")))))
         | sort_by(.key)[] | "\(.key)\t\(.value)"'
  )

  echo "Total: $count holidays"
}

cmd_add() {
  local date="${1:-}"
  local name="${2:-臨時休診}"

  if [[ -z "$date" ]]; then
    echo "holiday.sh: add requires a date argument (YYYY-MM-DD)" >&2
    exit 1
  fi
  if ! [[ "$date" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]; then
    echo "holiday.sh: invalid date (expected YYYY-MM-DD): $date" >&2
    exit 1
  fi
  # Reject impossible calendar dates (e.g. 2026-02-30).
  if [[ "$(date -d "$date" +%Y-%m-%d 2>/dev/null)" != "$date" ]]; then
    echo "holiday.sh: not a valid calendar date: $date" >&2
    exit 1
  fi

  local year="${date:0:4}"
  local value="ad-hoc-holiday:${name}"

  local json
  json="$(fetch_shukujitsu)"

  local weekday_names=(Sun Mon Tue Wed Thu Fri Sat)
  local weekday existing
  weekday="$(date -d "$date" +%w)"
  existing="$(printf '%s' "$json" |
    jq -r --arg y "$year" --arg d "$date" '.[$y][$d] // empty')"

  echo "Add ad-hoc holiday:"
  echo "  date:  $date (${weekday_names[$weekday]})"
  echo "  name:  $name"
  echo "  value: $value"
  if [[ -n "$existing" ]]; then
    echo "  WARNING: overwrites existing entry: $existing"
  fi
  if [[ "$weekday" == "0" || "$weekday" == "3" ]]; then
    echo "  NOTE: $date is a regular holiday (Wed/Sun) — the clinic is already closed."
  fi

  printf 'Upload updated shukujitsu.json to %s? [y/N] ' "$API_BASE"
  local reply
  read -r reply
  case "$reply" in
    y | Y | yes | YES) ;;
    *)
      echo "Aborted; nothing uploaded."
      exit 0
      ;;
  esac

  printf '%s' "$json" |
    jq --arg y "$year" --arg d "$date" --arg v "$value" '.[$y][$d] = $v' |
    upload_shukujitsu

  echo "Uploaded. $date is now an ad-hoc holiday."
}

cmd_add_national_holidays() {
  local year="${1:-}"

  if [[ -z "$year" ]]; then
    echo "holiday.sh: add-national-holidays requires a YEAR argument" >&2
    exit 1
  fi
  if ! [[ "$year" =~ ^[0-9]{4}$ ]]; then
    echo "holiday.sh: invalid year: $year" >&2
    exit 1
  fi
  if ! command -v iconv >/dev/null 2>&1; then
    echo "holiday.sh: iconv is required to decode the Cabinet Office CSV" >&2
    exit 1
  fi

  # Fetch the Cabinet Office CSV (Shift-JIS) and extract this year's holidays
  # as a JSON object {"YYYY-MM-DD": "name", ...}.
  local url
  url="$(holiday_csv_url)"
  local national
  national="$(
    curl -fsS "$url" |
      iconv -f SHIFT_JIS -t UTF-8 |
      awk -F, -v y="$year" '
        { sub(/\r$/, "") }
        $1 ~ ("^" y "/") {
          split($1, d, "/")
          printf "%s-%02d-%02d\t%s\n", d[1], d[2], d[3], $2
        }' |
      jq -R -s 'split("\n")
        | map(select(length > 0) | split("\t") | {key: .[0], value: .[1]})
        | from_entries'
  )" || {
    echo "holiday.sh: failed to fetch/parse national holidays from $url" >&2
    exit 1
  }

  local n_national
  n_national="$(printf '%s' "$national" | jq 'length')"
  if [[ "$n_national" -eq 0 ]]; then
    echo "holiday.sh: no national holidays found for $year in the Cabinet Office data" >&2
    exit 1
  fi

  local json
  json="$(fetch_shukujitsu)"

  # Preserve any existing ad-hoc entries for the year; CSV is authoritative for
  # national holidays. ad-hoc entries win on date conflicts.
  local updated
  updated="$(printf '%s' "$json" | jq \
    --arg y "$year" --argjson national "$national" '
      ((.[$y] // {}) | with_entries(select(.value | startswith("ad-hoc-")))) as $adhoc
      | .[$y] = ($national + $adhoc)')"

  local n_adhoc
  n_adhoc="$(printf '%s' "$json" | jq --arg y "$year" \
    '(.[$y] // {}) | with_entries(select(.value | startswith("ad-hoc-"))) | length')"

  echo "National holidays for $year (source: $url):"
  printf '%s' "$national" |
    jq -r 'to_entries | sort_by(.key)[] | "  \(.key)  \(.value)"'
  echo "  ($n_national national holidays; $n_adhoc existing ad-hoc entries preserved)"

  printf 'Set these as %s national holidays and upload to %s? [y/N] ' \
    "$year" "$API_BASE"
  local reply
  read -r reply
  case "$reply" in
    y | Y | yes | YES) ;;
    *)
      echo "Aborted; nothing uploaded."
      exit 0
      ;;
  esac

  printf '%s' "$updated" | upload_shukujitsu
  echo "Uploaded. National holidays for $year are set."
}

main() {
  local env_file=""
  local args=()

  # Parse the global --env-file option; collect the rest as subcommand args.
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --env-file)
        if [[ $# -lt 2 ]]; then
          echo "holiday.sh: --env-file requires a path" >&2
          usage
          exit 1
        fi
        env_file="$2"
        shift 2
        ;;
      --env-file=*)
        env_file="${1#--env-file=}"
        shift
        ;;
      -h|--help|help)
        usage
        exit 0
        ;;
      *)
        args+=("$1")
        shift
        ;;
    esac
  done

  if [[ -z "$env_file" ]]; then
    echo "holiday.sh: missing required --env-file <path>" >&2
    usage
    exit 1
  fi
  load_env_file "$env_file"

  if [[ ${#args[@]} -lt 1 ]]; then
    echo "holiday.sh: missing subcommand" >&2
    usage
    exit 1
  fi

  local sub="${args[0]}"
  local rest=("${args[@]:1}")

  case "$sub" in
    list) cmd_list "${rest[@]}" ;;
    add) cmd_add "${rest[@]}" ;;
    add-national-holidays) cmd_add_national_holidays "${rest[@]}" ;;
    *)
      echo "holiday.sh: unknown subcommand: $sub" >&2
      usage
      exit 1
      ;;
  esac
}

main "$@"
