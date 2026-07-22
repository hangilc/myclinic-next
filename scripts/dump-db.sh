#!/usr/bin/env bash
set -euo pipefail

# Dump the local "myclinic" database with mysqldump.
#
# Connection settings are read from the env file given via --env-file, which
# must define the project's MYCLINIC_DB_* variables (the same ones
# src/lib/db.ts reads), so the dump targets whatever DB that file configures.
#
# Falls back to running mysqldump inside a one-shot mysql container when
# mysqldump is not installed locally. The container uses host networking so a
# DB host like 127.0.0.1 still reaches the real DB.
#
# Usage: scripts/dump-db.sh --env-file <path> [--docker] [--mysql-version <ver>] [output.sql]
#
# --env-file        (required) env file defining MYCLINIC_DB_* variables.
# --docker          Force mysqldump to run inside a one-shot mysql container,
#                   even if a native mysqldump is on PATH.
# --mysql-version   mysql Docker image tag to use (default: 8.4). Only applies
#                   when running via Docker (--docker or mysqldump missing).
# output.sql        Write the dump here instead of stdout.
#
# Required env (from --env-file): MYCLINIC_DB_HOST, MYCLINIC_DB_USER, MYCLINIC_DB_PASS
# Optional env: MYCLINIC_DB_NAME (default: myclinic), MYCLINIC_DB_PORT (default: 3306)

FORCE_DOCKER=0
MYSQL_VERSION="8.4"
ENV_FILE=""
OUTPUT=""
while [[ $# -gt 0 ]]; do
    case "${1}" in
        -h|--help)
            awk '/^#!/{next} /^set /{next} /^#/{s=$0; sub(/^# ?/,"",s); print s; seen=1; next} /^$/{if(seen) print; next} seen{exit}' "${BASH_SOURCE[0]}"
            exit 0
            ;;
        --env-file)
            shift
            [[ $# -gt 0 ]] || { echo "--env-file requires a value." >&2; exit 1; }
            ENV_FILE="${1}"
            ;;
        --env-file=*)
            ENV_FILE="${1#*=}"
            ;;
        --docker)
            FORCE_DOCKER=1
            ;;
        --mysql-version)
            shift
            [[ $# -gt 0 ]] || { echo "--mysql-version requires a value." >&2; exit 1; }
            MYSQL_VERSION="${1}"
            ;;
        --mysql-version=*)
            MYSQL_VERSION="${1#*=}"
            ;;
        *)
            OUTPUT="${1}"
            ;;
    esac
    shift
done

if [[ -z "${ENV_FILE}" ]]; then
    echo "Missing required --env-file <path>." >&2
    exit 1
fi
if [[ ! -f "${ENV_FILE}" ]]; then
    echo "Env file not found: ${ENV_FILE}" >&2
    exit 1
fi

# Load MYCLINIC_DB_* variables from the given env file. The export is
# unconditional, so values in the env file override any pre-existing OS
# environment variables of the same name.
while IFS='=' read -r key value; do
    [[ "${key}" == MYCLINIC_DB_* ]] || continue
    value="${value%\"}"; value="${value#\"}"
    value="${value%\'}"; value="${value#\'}"
    export "${key}=${value}"
done < <(grep -E '^MYCLINIC_DB_[A-Z]+=' "${ENV_FILE}" || true)

DB_HOST="${MYCLINIC_DB_HOST:-}"
DB_USER="${MYCLINIC_DB_USER:-}"
DB_PASS="${MYCLINIC_DB_PASS:-}"
DB_NAME="${MYCLINIC_DB_NAME:-myclinic}"
DB_PORT="${MYCLINIC_DB_PORT:-3306}"

if [[ -z "${DB_HOST}" || -z "${DB_USER}" || -z "${DB_PASS}" ]]; then
    echo "Missing DB config in ${ENV_FILE}: need MYCLINIC_DB_HOST, MYCLINIC_DB_USER, MYCLINIC_DB_PASS." >&2
    exit 1
fi

# Pass the password via MYSQL_PWD so the same flow works for native mysqldump
# and the docker fallback without exposing it on the process command line.
export MYSQL_PWD="${DB_PASS}"

run_dump() {
    if [[ "${FORCE_DOCKER}" -eq 0 ]] && command -v mysqldump >/dev/null 2>&1; then
        mysqldump \
            -h "${DB_HOST}" \
            -P "${DB_PORT}" \
            -u "${DB_USER}" \
            --column-statistics=0 \
            --single-transaction \
            --set-gtid-purged=OFF \
            --triggers --routines --events \
            --databases "${DB_NAME}"
    elif command -v docker >/dev/null 2>&1; then
        docker run --rm -i \
            --network=host \
            -e MYSQL_PWD \
            "mysql:${MYSQL_VERSION}" \
            mysqldump \
                -h "${DB_HOST}" \
                -P "${DB_PORT}" \
                -u "${DB_USER}" \
                --column-statistics=0 \
                --single-transaction \
                --set-gtid-purged=OFF \
                --triggers --routines --events \
                --databases "${DB_NAME}"
    else
        if [[ "${FORCE_DOCKER}" -eq 1 ]]; then
            echo "--docker requested but docker is not available on PATH." >&2
        else
            echo "Neither mysqldump nor docker is available on PATH." >&2
        fi
        exit 1
    fi
}

if [[ -n "${OUTPUT}" ]]; then
    run_dump > "${OUTPUT}"
    echo "Wrote dump of '${DB_NAME}' to ${OUTPUT}" >&2
else
    run_dump
fi
