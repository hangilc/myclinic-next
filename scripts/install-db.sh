#!/usr/bin/env bash
#
# install-db.sh — provision a fresh myclinic MySQL database (docker/db) into a
# LOCAL directory or a REMOTE (SSH-able) directory.
#
# It stages the tracked files from docker/db (compose.yaml, conf.d/, schema.sql)
# into the target, generates a .env (secrets + host uid/gid + port), creates an
# empty data/ dir, and writes a compose override that mounts schema.sql into
# MySQL's /docker-entrypoint-initdb.d so the schema loads on the FIRST boot.
#
# It never copies docker/db/data (a live data dir) or an existing .env.
#
# Usage:
#   install-db.sh [options] TARGET
#
#   TARGET is where the db stack is installed (prompted for if omitted):
#     /srv/myclinic-db                 -> local directory
#     user@host:/srv/myclinic-db       -> remote directory over SSH
#
# Options:
#   --up                 run `docker compose up -d` after staging and wait until
#                        the database is initialized (schema loaded)
#   --root-pass PW       MySQL root password (if omitted: prompted with no echo
#                        when run in a terminal, otherwise auto-generated)
#   --db-user NAME       application DB user         (default: myclinic)
#   --db-pass PW         application DB user password (if omitted: prompted with
#                        no echo when run in a terminal, otherwise generated)
#
# Passwords are read interactively (hidden, entered twice) from /dev/tty when no
# flag is given and a terminal is present — so they never appear on the command
# line. Run the script yourself in a terminal to use the hidden prompt.
#   --port N             host port to publish        (default: 3306)
#   --server-id N        MySQL server-id             (default: 1)
#   --uid N / --gid N    HOST_UID/HOST_GID for the mysqld process
#                        (default: the target user's own id -u / id -g)
#   --source DIR         source docker/db dir (default: <repo>/docker/db)
#   --force              allow installing into a directory that already exists
#                        (by default an existing target dir is a hard error)
#   -y, --yes            do not prompt for confirmation
#   -h, --help           show this help
#
# Examples (run from the repo root):
#   ./scripts/install-db.sh --up /srv/myclinic-db
#   ./scripts/install-db.sh --up --port 3307 deploy@db-server.example.com:/srv/myclinic-db
#
set -euo pipefail

# --- helpers ---------------------------------------------------------------
die()  { echo "ERROR: $*" >&2; exit 1; }
info() { echo ">> $*"; }

usage() { sed -n '2,60p' "$0" | sed 's/^# \{0,1\}//'; }

gen_pass() { openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c 24; }

# can_prompt — true if we have a usable controlling terminal to read from.
can_prompt() { { true < /dev/tty; } 2>/dev/null; }

# read_secret PROMPT VARNAME [--allow-empty]
# Read a secret from /dev/tty with echo OFF, entered twice for confirmation.
# Assigns the result to VARNAME. With --allow-empty, an empty value is accepted.
read_secret() {
  local _prompt="$1" _var="$2" _allow_empty="${3:-}" _p1 _p2
  while :; do
    printf '%s: ' "$_prompt" >/dev/tty
    IFS= read -rs _p1 </dev/tty; printf '\n' >/dev/tty
    printf 'Confirm %s: ' "$_prompt" >/dev/tty
    IFS= read -rs _p2 </dev/tty; printf '\n' >/dev/tty
    if [ "$_p1" != "$_p2" ]; then
      echo "  passwords did not match — try again." >/dev/tty; continue
    fi
    if [ -z "$_p1" ] && [ "$_allow_empty" != "--allow-empty" ]; then
      echo "  password cannot be empty — try again." >/dev/tty; continue
    fi
    break
  done
  printf -v "$_var" '%s' "$_p1"
}

# trim VARNAME — strip surrounding whitespace and one layer of matching quotes.
trim() {
  local _v="$1" _s
  _s="${!_v}"
  _s="${_s#"${_s%%[![:space:]]*}"}"     # ltrim
  _s="${_s%"${_s##*[![:space:]]}"}"     # rtrim
  case "$_s" in
    \'*\') _s="${_s#\'}"; _s="${_s%\'}" ;;
    \"*\") _s="${_s#\"}"; _s="${_s%\"}" ;;
  esac
  printf -v "$_v" '%s' "$_s"
}

# --- defaults --------------------------------------------------------------
UP=0
FORCE=0
ASSUME_YES=0
ROOT_PASS=""
DB_USER=""               # empty = not supplied; prompted (default below) if a tty
DB_PASS=""
PORT="3306"
SERVER_ID="1"
UID_OVERRIDE=""
GID_OVERRIDE=""
SRC_DIR=""
TARGET=""

# --- parse args ------------------------------------------------------------
while [ $# -gt 0 ]; do
  case "$1" in
    --up)         UP=1 ;;
    --force)      FORCE=1 ;;
    -y|--yes)     ASSUME_YES=1 ;;
    --root-pass)  ROOT_PASS="${2:?--root-pass needs a value}"; shift ;;
    --db-user)    DB_USER="${2:?--db-user needs a value}"; shift ;;
    --db-pass)    DB_PASS="${2:?--db-pass needs a value}"; shift ;;
    --port)       PORT="${2:?--port needs a value}"; shift ;;
    --server-id)  SERVER_ID="${2:?--server-id needs a value}"; shift ;;
    --uid)        UID_OVERRIDE="${2:?--uid needs a value}"; shift ;;
    --gid)        GID_OVERRIDE="${2:?--gid needs a value}"; shift ;;
    --source)     SRC_DIR="${2:?--source needs a path}"; shift ;;
    -h|--help)    usage; exit 0 ;;
    -*)           die "unknown option: $1 (see --help)" ;;
    *)            [ -z "$TARGET" ] || die "unexpected extra argument: $1"
                  TARGET="$1" ;;
  esac
  shift
done

# TARGET may be given as an argument; if omitted, build it interactively by
# asking local-vs-remote, then the host (remote only), then the directory.
if [ -z "$TARGET" ] && can_prompt; then
  _loc=""
  while :; do
    printf 'Install location — [1] local  [2] remote: ' >/dev/tty
    IFS= read -r _loc </dev/tty
    case "$_loc" in
      1|l|local|L|Local)   _loc=local;  break ;;
      2|r|remote|R|Remote) _loc=remote; break ;;
      *) echo "  please enter 1 (local) or 2 (remote)." >/dev/tty ;;
    esac
  done

  _host=""
  if [ "$_loc" = remote ]; then
    while [ -z "$_host" ]; do
      printf 'Remote host (no user, e.g. db-server.example.com): ' >/dev/tty
      IFS= read -r _host </dev/tty; trim _host
    done
  fi

  _dir=""
  while :; do
    printf 'Install directory (absolute path): ' >/dev/tty
    IFS= read -r _dir </dev/tty; trim _dir
    case "$_dir" in
      /*) break ;;
      "") : ;;
      *)  echo "  please enter an absolute path (starting with /)." >/dev/tty ;;
    esac
  done

  if [ "$_loc" = remote ]; then TARGET="$_host:$_dir"; else TARGET="$_dir"; fi
fi

# Be forgiving of a pasted, quoted/spaced value given as an argument.
trim TARGET
[ -n "$TARGET" ] || { echo "ERROR: no install target given." >&2; usage; exit 2; }

# --- locate the source docker/db dir ---------------------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -z "$SRC_DIR" ]; then
  # this script lives at <repo>/scripts/, so the repo root is one level up.
  # Prefer git's toplevel when available; fall back to the relative path.
  REPO_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null || (cd "$SCRIPT_DIR/.." && pwd))"
  SRC_DIR="$REPO_ROOT/docker/db"
fi
[ -f "$SRC_DIR/compose.yaml" ] || die "source docker/db not found at: $SRC_DIR (use --source)"
[ -f "$SRC_DIR/schema.sql" ]   || die "schema.sql missing in: $SRC_DIR"
[ -d "$SRC_DIR/conf.d" ]       || die "conf.d/ missing in: $SRC_DIR"

# --- split TARGET into [host] + dir ----------------------------------------
# Remote form is user@host:/path. A bare local path (incl. C:-less absolute
# paths and ~) has no "host:" prefix. A leading "/" or "." means local.
REMOTE=""
DEST=""
case "$TARGET" in
  *:*/*|*:~*)
    # looks like host:path — but not a local absolute path
    REMOTE="${TARGET%%:*}"
    DEST="${TARGET#*:}"
    ;;
  *)
    DEST="$TARGET"
    ;;
esac
# Guard: if it split but "host" is actually empty or looks like a drive, treat local.
if [ -n "$REMOTE" ] && { [ -z "$DEST" ] || [ -z "$REMOTE" ]; }; then
  die "could not parse TARGET '$TARGET' (expected [user@host:]/path)"
fi

if [ -n "$REMOTE" ]; then
  info "Target: REMOTE $REMOTE : $DEST"
else
  info "Target: LOCAL  $DEST"
fi

# --- run a command on the target (local or remote) -------------------------
# Usage: on_target <shell-command-string>
on_target() {
  if [ -n "$REMOTE" ]; then
    ssh "$REMOTE" "$1"
  else
    bash -c "$1"
  fi
}

# --- resolve HOST_UID / HOST_GID -------------------------------------------
if [ -n "$UID_OVERRIDE" ]; then HOST_UID="$UID_OVERRIDE"; else HOST_UID="$(on_target 'id -u')"; fi
if [ -n "$GID_OVERRIDE" ]; then HOST_GID="$GID_OVERRIDE"; else HOST_GID="$(on_target 'id -g')"; fi
[ -n "$HOST_UID" ] && [ -n "$HOST_GID" ] || die "could not determine HOST_UID/HOST_GID for target"

# --- refuse if the target directory already exists -------------------------
# The install must create a fresh dir; an existing one is a hard error so we
# never write into (or partially clobber) something already there.
if on_target "test -e '$DEST'"; then
  [ "$FORCE" -eq 1 ] || die "directory already exists"
  info "WARNING: --force set; installing into existing $DEST."
fi

# --- refuse to clobber an existing database --------------------------------
if on_target "test -d '$DEST/data' && [ -n \"\$(ls -A '$DEST/data' 2>/dev/null)\" ]"; then
  [ "$FORCE" -eq 1 ] || die "target already has a non-empty $DEST/data (an existing DB). Use --force to override."
  info "WARNING: --force set; existing $DEST/data will be reused as-is."
fi

# --- check docker on the target (only needed for --up) ---------------------
if [ "$UP" -eq 1 ]; then
  if ! on_target 'docker compose version >/dev/null 2>&1'; then
    die "docker compose is not available on the target; install Docker there or drop --up."
  fi
fi

# --- gather credentials ----------------------------------------------------
# Asked in order (only when not already supplied on the command line):
#   1. DB user name  — plain prompt, default applied on empty input
#   2. DB password   — hidden prompt (no echo), else auto-generated
#   3. root password — hidden prompt (no echo), else auto-generated
# For the passwords: --db-pass/--root-pass flag > hidden prompt (if a tty) >
# auto-generated random value (printed at the end).
if [ -z "$DB_USER" ]; then
  if can_prompt; then
    printf "DB user name: " >/dev/tty
    IFS= read -r DB_USER </dev/tty; trim DB_USER
  fi
  [ -n "$DB_USER" ] || DB_USER="$DB_USER_DEFAULT"
fi
if [ -z "$DB_PASS" ]; then
  if can_prompt; then
    read_secret "Password for DB user '$DB_USER'" DB_PASS
  else
    DB_PASS="$(gen_pass)"; GEN_DB=1
  fi
fi
if [ -z "$ROOT_PASS" ]; then
  if can_prompt; then
    read_secret "MySQL root password (blank = auto-generate)" ROOT_PASS --allow-empty
    [ -n "$ROOT_PASS" ] || { ROOT_PASS="$(gen_pass)"; GEN_ROOT=1; }
  else
    ROOT_PASS="$(gen_pass)"; GEN_ROOT=1
  fi
fi

# --- build the staging directory -------------------------------------------
STAGE="$(mktemp -d -t myclinic-db-stage.XXXXXX)"
cleanup() { rm -rf "$STAGE"; }
trap cleanup EXIT

info "Staging install files..."
EXPECTED_TABLES="$(grep -c 'CREATE TABLE' "$SRC_DIR/schema.sql" || echo 0)"
cp "$SRC_DIR/compose.yaml" "$STAGE/compose.yaml"
cp "$SRC_DIR/schema.sql"   "$STAGE/schema.sql"
cp -r "$SRC_DIR/conf.d"    "$STAGE/conf.d"
mkdir -p "$STAGE/data"     # empty -> triggers MySQL first-run init

# compose override: load schema.sql on first init (data/ empty). The MySQL
# entrypoint runs *.sql from /docker-entrypoint-initdb.d against MYSQL_DATABASE.
cat >"$STAGE/compose.override.yaml" <<'YAML'
# Generated by install-db.sh — loads schema.sql on the first boot only.
services:
  mysql:
    volumes:
      - ./schema.sql:/docker-entrypoint-initdb.d/00-schema.sql:ro
YAML

# .env (always generated — never copied from an existing file)
cat >"$STAGE/.env" <<ENV
MYSQL_ROOT_PASSWORD=$ROOT_PASS
MYSQL_USER=$DB_USER
MYSQL_PASSWORD=$DB_PASS
SERVER_ID=$SERVER_ID
READ_ONLY=OFF
MYSQL_PORT=$PORT
HOST_UID=$HOST_UID
HOST_GID=$HOST_GID
ENV
chmod 600 "$STAGE/.env"

# --- confirm ---------------------------------------------------------------
echo
echo "About to install the myclinic DB stack:"
echo "  source : $SRC_DIR"
echo "  target : ${REMOTE:+$REMOTE:}$DEST"
echo "  db     : myclinic (user '$DB_USER', port $PORT, server-id $SERVER_ID)"
echo "  runtime: uid $HOST_UID / gid $HOST_GID"
echo "  start  : $([ "$UP" -eq 1 ] && echo 'yes (docker compose up -d)' || echo 'no (staged only)')"
echo
if [ "$ASSUME_YES" -ne 1 ]; then
  read -r -p "Proceed? [y/N] " ans
  case "$ans" in y|Y|yes|YES) : ;; *) echo "aborted."; exit 0 ;; esac
fi

# --- transfer --------------------------------------------------------------
info "Creating target directory and copying files..."
on_target "mkdir -p '$DEST'"
if [ -n "$REMOTE" ]; then
  # -a preserves perms (incl. .env 600); trailing slash copies contents.
  rsync -a "$STAGE/" "$REMOTE:$DEST/"
else
  cp -a "$STAGE/." "$DEST/"
fi
# Make sure data/ is owned by the runtime uid/gid so mysqld can write to it.
on_target "chown '$HOST_UID:$HOST_GID' '$DEST/data' 2>/dev/null || true"

info "Files installed at ${REMOTE:+$REMOTE:}$DEST"

# --- optionally start + wait for the schema to load ------------------------
if [ "$UP" -eq 1 ]; then
  info "Starting the database (docker compose up -d)..."
  on_target "cd '$DEST' && docker compose up -d"

  info "Waiting for MySQL to initialize and load the schema (expecting $EXPECTED_TABLES tables)..."
  # The entrypoint runs initdb scripts against a TEMPORARY server that listens
  # on the socket only (TCP port 0). The real server binds 3306 *after* init
  # finishes. So a successful TCP ping to 127.0.0.1:3306 inside the container
  # means init is done AND the server is serving — never a mid-load temp server.
  ready=0
  for _ in $(seq 1 90); do
    if on_target "cd '$DEST' && docker compose exec -T mysql sh -c 'mysqladmin -h127.0.0.1 -P3306 -uroot -p\"\$MYSQL_ROOT_PASSWORD\" ping >/dev/null 2>&1'"; then
      ready=1; break
    fi
    sleep 2
  done
  if [ "$ready" -eq 1 ]; then
    TABLE_COUNT="$(on_target "cd '$DEST' && docker compose exec -T mysql sh -c 'mysql -uroot -p\"\$MYSQL_ROOT_PASSWORD\" -N -B -e \"SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=\\\"myclinic\\\";\"' 2>/dev/null" || echo '?')"
    if [ "$TABLE_COUNT" = "$EXPECTED_TABLES" ]; then
      info "Database ready: $TABLE_COUNT/$EXPECTED_TABLES tables in 'myclinic'."
    else
      echo "WARNING: 'myclinic' has $TABLE_COUNT tables, expected $EXPECTED_TABLES." >&2
      echo "Check logs:  ${REMOTE:+ssh $REMOTE }'cd $DEST && docker compose logs mysql'" >&2
    fi
  else
    echo "WARNING: MySQL did not become ready within the timeout." >&2
    echo "Check logs:  ${REMOTE:+ssh $REMOTE }'cd $DEST && docker compose logs mysql'" >&2
  fi
fi

# --- report ----------------------------------------------------------------
echo
echo "Done."
if [ "${GEN_ROOT:-0}" = 1 ] || [ "${GEN_DB:-0}" = 1 ]; then
  echo "Generated credentials (saved in $DEST/.env) — record these now:"
  [ "${GEN_ROOT:-0}" = 1 ] && echo "  MYSQL_ROOT_PASSWORD = $ROOT_PASS"
  [ "${GEN_DB:-0}" = 1 ]   && echo "  MYSQL_PASSWORD ($DB_USER) = $DB_PASS"
fi
if [ "$UP" -ne 1 ]; then
  echo "To start it:"
  echo "  ${REMOTE:+ssh $REMOTE }'cd $DEST && docker compose up -d'"
fi
