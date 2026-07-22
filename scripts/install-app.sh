#!/usr/bin/env bash
#
# install-app.sh — install the myclinic-next app into a LOCAL directory or a
# REMOTE (SSH-able) directory.
#
# It builds the production Docker image from the repo Dockerfile on THIS machine,
# then installs it to the target: docker save | gzip -> transfer -> docker load.
# The target never builds the image; it only loads the transferred tarball, and
# the staged tarball is removed after loading (mirrors
# local/demo-site/deploy-server.sh, generalized to local or remote targets).
#
# Usage:
#   install-app.sh [options] TARGET
#
#   TARGET is the directory the image tarball is staged into and loaded from
#   (prompted for if omitted):
#     /home/hangil/myclinic-next            -> local directory
#     user@host:/home/hangil/myclinic-next  -> remote directory over SSH
#
# After loading the image it writes a runnable compose.yaml + .env (and an empty
# file-data/ dir) into the target directory so the app runs with
# `docker compose up -d`. The .env holds the app port, DB connection, and the
# target's uid/gid.
#
# The app runs with host networking (network_mode: host): it shares the target
# host's network namespace, so MYCLINIC_DB_HOST=127.0.0.1 reaches a DB on the
# host's loopback and the app binds the app port directly on the host.
#
# The app port and DB connection (MYCLINIC_DB_HOST/PORT/NAME/USER and the hidden
# MYCLINIC_DB_PASS) are asked for interactively when not supplied via a flag and
# a terminal is present; otherwise their defaults are used.
#
# Options (each corresponding value is prompted for if the flag is omitted):
#   --image NAME   image tag to build and install (default: myclinic-next:latest)
#   --is-demo      build the demo variant (passes --build-arg IS_DEMO_SITE=true)
#   --port N       host port to publish the app on (default: 3200)
#   --db-host H    MYCLINIC_DB_HOST                (default: host.docker.internal)
#   --db-port N    MYCLINIC_DB_PORT                (default: 3306)
#   --db-user NAME MYCLINIC_DB_USER                (default: myclinic)
#   --db-pass PW   MYCLINIC_DB_PASS  (required; else prompted hidden, no blank)
#   --db-name NAME MYCLINIC_DB_NAME                (default: myclinic)
#   --uid N/--gid N  HOST_UID/HOST_GID for the app container (default: target's)
#   --up           run `docker compose up -d` in the target after installing
#   -h, --help     show this help
#
# Examples (run from the repo root):
#   ./scripts/install-app.sh /opt/myclinic-next
#   ./scripts/install-app.sh deploy@app-server.example.com:/opt/myclinic-next
#   ./scripts/install-app.sh            # prompts for local/remote, host, directory
#
set -euo pipefail

# --- helpers ---------------------------------------------------------------
die()  { echo "ERROR: $*" >&2; exit 1; }
info() { echo ">> $*"; }

# print the leading comment block (this header) as help text.
usage() { awk 'NR>1 && /^#/ {sub(/^# ?/,""); print; next} NR>1 {exit}' "$0"; }

# can_prompt — true if we have a usable controlling terminal to read from.
can_prompt() { { true < /dev/tty; } 2>/dev/null; }

# on_target CMD — run a shell command on the target: over ssh when REMOTE is
# set, otherwise in a local shell.
on_target() {
  if [ -n "${REMOTE:-}" ]; then ssh "$REMOTE" "$1"; else bash -c "$1"; fi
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

# ask VARNAME PROMPT DEFAULT — plain prompt from /dev/tty; empty input keeps
# DEFAULT. Assigns the (trimmed) answer to VARNAME.
ask() {
  local _var="$1" _prompt="$2" _def="$3" _ans
  printf '%s [%s]: ' "$_prompt" "$_def" >/dev/tty
  IFS= read -r _ans </dev/tty; trim _ans
  [ -n "$_ans" ] || _ans="$_def"
  printf -v "$_var" '%s' "$_ans"
}

# read_secret PROMPT VARNAME [--allow-empty] — read a secret from /dev/tty with
# echo OFF, entered twice for confirmation. Assigns the result to VARNAME.
read_secret() {
  local _prompt="$1" _var="$2" _allow_empty="${3:-}" _p1 _p2
  while :; do
    printf '%s: ' "$_prompt" >/dev/tty
    IFS= read -rs _p1 </dev/tty; printf '\n' >/dev/tty
    printf 'Confirm %s: ' "$_prompt" >/dev/tty
    IFS= read -rs _p2 </dev/tty; printf '\n' >/dev/tty
    if [ "$_p1" != "$_p2" ]; then
      echo "  values did not match — try again." >/dev/tty; continue
    fi
    if [ -z "$_p1" ] && [ "$_allow_empty" != "--allow-empty" ]; then
      echo "  value cannot be empty — try again." >/dev/tty; continue
    fi
    break
  done
  printf -v "$_var" '%s' "$_p1"
}

# --- defaults --------------------------------------------------------------
TARGET=""
IMAGE_NAME="myclinic-next:latest"
IS_DEMO_SITE=""
# DB/app settings: empty = not supplied on the command line. Prompted for
# interactively (with the *_DEFAULT below) when a terminal is available; the
# default is applied otherwise.
APP_PORT="";  APP_PORT_DEFAULT="3200"
DB_HOST="";   # reach a DB on the host
DB_PORT="";   DB_PORT_DEFAULT="3306"
DB_NAME="";   DB_NAME_DEFAULT="myclinic"
DB_USER="";   
DB_PASS=""                                            # required; hidden prompt
UID_OVERRIDE=""
GID_OVERRIDE=""
UP=0

# --- parse args ------------------------------------------------------------
while [ $# -gt 0 ]; do
  case "$1" in
    --image)   IMAGE_NAME="${2:?--image needs a value}"; shift ;;
    --is-demo) IS_DEMO_SITE="true" ;;
    --port)    APP_PORT="${2:?--port needs a value}"; shift ;;
    --db-host) DB_HOST="${2:?--db-host needs a value}"; shift ;;
    --db-port) DB_PORT="${2:?--db-port needs a value}"; shift ;;
    --db-user) DB_USER="${2:?--db-user needs a value}"; shift ;;
    --db-pass) DB_PASS="${2:?--db-pass needs a value}"; shift ;;
    --db-name) DB_NAME="${2:?--db-name needs a value}"; shift ;;
    --uid)     UID_OVERRIDE="${2:?--uid needs a value}"; shift ;;
    --gid)     GID_OVERRIDE="${2:?--gid needs a value}"; shift ;;
    --up)      UP=1 ;;
    -h|--help) usage; exit 0 ;;
    -*)        die "unknown option: $1 (see --help)" ;;
    *)         [ -z "$TARGET" ] || die "unexpected extra argument: $1"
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
      printf 'Remote host (no user, e.g. app-server.example.com): ' >/dev/tty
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

# --- split TARGET into [host] + dir ----------------------------------------
# Remote form is host:/path. A bare local path has no "host:" prefix.
REMOTE=""
DEST=""
case "$TARGET" in
  *:*/*|*:~*)
    REMOTE="${TARGET%%:*}"
    DEST="${TARGET#*:}"
    ;;
  *)
    DEST="$TARGET"
    ;;
esac

if [ -n "$REMOTE" ]; then
  info "Target: REMOTE $REMOTE : $DEST"
else
  info "Target: LOCAL  $DEST"
fi

# --- gather app/DB settings for the target .env ----------------------------
# Ask (in order) for anything not already supplied via a flag, when a terminal
# is available; otherwise fall back to the *_DEFAULT values. The DB password is
# read hidden (no echo). These populate the generated .env in the target dir.
if can_prompt; then
  [ -n "$APP_PORT" ] || ask APP_PORT "App port to publish"  "$APP_PORT_DEFAULT"
  [ -n "$DB_HOST"  ] || ask DB_HOST  "MYCLINIC_DB_HOST"     ""
  [ -n "$DB_PORT"  ] || ask DB_PORT  "MYCLINIC_DB_PORT"     "$DB_PORT_DEFAULT"
  [ -n "$DB_NAME"  ] || ask DB_NAME  "MYCLINIC_DB_NAME"     "$DB_NAME_DEFAULT"
  [ -n "$DB_USER"  ] || ask DB_USER  "MYCLINIC_DB_USER"     ""
  [ -n "$DB_PASS"  ] || read_secret  "MYCLINIC_DB_PASS" DB_PASS
fi
# Apply defaults for anything still unset (no tty, or a prompt was skipped).
[ -n "$APP_PORT" ] || APP_PORT="$APP_PORT_DEFAULT"
[ -n "$DB_PORT"  ] || DB_PORT="$DB_PORT_DEFAULT"
[ -n "$DB_NAME"  ] || DB_NAME="$DB_NAME_DEFAULT"

# MYCLINIC_DB_PASS is required — never blank.
[ -n "$DB_PASS" ] || die "MYCLINIC_DB_PASS is required (pass --db-pass, or run in a terminal to be prompted)"


# --- locate the repo root (docker build context) ---------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null || (cd "$SCRIPT_DIR/.." && pwd))"
[ -f "$REPO_ROOT/Dockerfile" ] || die "Dockerfile not found at $REPO_ROOT/Dockerfile"
command -v docker >/dev/null 2>&1 || die "docker is required on this machine to build the image"

# --- build the production image on THIS machine ----------------------------
info "Building $IMAGE_NAME from $REPO_ROOT ..."
docker build ${IS_DEMO_SITE:+--build-arg IS_DEMO_SITE="$IS_DEMO_SITE"} -t "$IMAGE_NAME" "$REPO_ROOT"
info "Image built."

# --- save the image to a gzipped tarball -----------------------------------
TMP_TARBALL="$(mktemp --suffix=.tar.gz)"
trap 'rm -f "$TMP_TARBALL"' EXIT
info "Saving $IMAGE_NAME ..."
docker save "$IMAGE_NAME" | gzip > "$TMP_TARBALL"
info "Image saved ($(du -h "$TMP_TARBALL" | cut -f1))."

# --- ensure the target directory exists and has docker ---------------------
info "Ensuring $DEST exists on the target ..."
on_target "mkdir -p '$DEST'"
on_target "command -v docker >/dev/null 2>&1" || die "docker is not available on the target"

# --- resolve HOST_UID / HOST_GID on the target -----------------------------
if [ -n "$UID_OVERRIDE" ]; then HOST_UID="$UID_OVERRIDE"; else HOST_UID="$(on_target 'id -u')"; fi
if [ -n "$GID_OVERRIDE" ]; then HOST_GID="$GID_OVERRIDE"; else HOST_GID="$(on_target 'id -g')"; fi
[ -n "$HOST_UID" ] && [ -n "$HOST_GID" ] || die "could not determine HOST_UID/HOST_GID for the target"

# --- transfer the image tarball, load it, remove the staged tarball --------
TARBALL="$DEST/myclinic-next-image.tar.gz"
if [ -n "$REMOTE" ]; then
  info "Copying image to $REMOTE:$TARBALL ..."
  scp "$TMP_TARBALL" "$REMOTE:$TARBALL"
else
  info "Copying image to $TARBALL ..."
  cp "$TMP_TARBALL" "$TARBALL"
fi
info "Loading image on the target ..."
on_target "gunzip -c '$TARBALL' | docker load && rm -f '$TARBALL'"

# --- stage compose.yaml + .env + file-data/ locally, then install them -----
STAGE="$(mktemp -d -t myclinic-app-stage.XXXXXX)"
trap 'rm -f "$TMP_TARBALL"; rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/file-data"

cat >"$STAGE/compose.yaml" <<'YAML'
# Generated by install-app.sh — runs the myclinic-next app image.
# Config (image tag, port, DB connection, uid/gid) comes from the .env beside it.
#
# host networking: the container shares the host's network namespace, so
# ${MYCLINIC_DB_HOST}=127.0.0.1 reaches a DB on the host's loopback, and the app
# binds ${APP_PORT} directly on the host (compose 'ports:' is not used here).
name: myclinic-next-app

services:
  app:
    image: ${APP_IMAGE:-myclinic-next:latest}
    restart: unless-stopped
    user: "${HOST_UID}:${HOST_GID}"
    network_mode: host

    environment:
      TZ: Asia/Tokyo
      NODE_ENV: production
      PORT: ${APP_PORT:-3200}
      MYCLINIC_DB_HOST: ${MYCLINIC_DB_HOST}
      MYCLINIC_DB_PORT: ${MYCLINIC_DB_PORT:-3306}
      MYCLINIC_DB_USER: ${MYCLINIC_DB_USER}
      MYCLINIC_DB_PASS: ${MYCLINIC_DB_PASS}
      MYCLINIC_DB_NAME: ${MYCLINIC_DB_NAME:-myclinic}
      MYCLINIC_DATA_DIR: /myclinic-data
      IS_DEMO_SITE: ${IS_DEMO_SITE:-}

    volumes:
      - ./file-data:/myclinic-data
YAML

cat >"$STAGE/.env" <<ENV
APP_IMAGE=$IMAGE_NAME
APP_PORT=$APP_PORT
MYCLINIC_DB_HOST=$DB_HOST
MYCLINIC_DB_PORT=$DB_PORT
MYCLINIC_DB_USER=$DB_USER
MYCLINIC_DB_PASS=$DB_PASS
MYCLINIC_DB_NAME=$DB_NAME
IS_DEMO_SITE=$IS_DEMO_SITE
HOST_UID=$HOST_UID
HOST_GID=$HOST_GID
ENV
chmod 600 "$STAGE/.env"

info "Installing compose.yaml + .env into the target ..."
if [ -n "$REMOTE" ]; then
  rsync -a "$STAGE/" "$REMOTE:$DEST/"
else
  cp -a "$STAGE/." "$DEST/"
fi

# --- optionally start the app ----------------------------------------------
if [ "$UP" -eq 1 ]; then
  if [ -z "$DB_HOST" ] || [ -z "$DB_USER" ]; then
    echo "WARNING: MYCLINIC_DB_HOST/USER is blank in .env; the app may fail to connect until you set it." >&2
  fi
  info "Starting the app (docker compose up -d) ..."
  on_target "cd '$DEST' && docker compose up -d"
fi

info "Done. Installed $IMAGE_NAME to ${REMOTE:+$REMOTE:}$DEST."
if [ "$UP" -ne 1 ]; then
  echo "To start it:"
  echo "  ${REMOTE:+ssh $REMOTE }'cd $DEST && docker compose up -d'"
fi
