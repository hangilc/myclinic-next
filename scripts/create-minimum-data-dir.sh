#!/usr/bin/env bash
#
# create-minimum-data-dir.sh
#
# Creates the minimum $MYCLINIC_DATA_DIR layout the app needs to start.
# See local/memo/minimum-data-directory.md for the full inventory.
#
# Only the files that are read WITHOUT ENOENT tolerance are created here.
# On-demand subdirectories (portal-tmp/, paper-scan/, shujii/,
# config/ryouyou-keikakusho/) are not pre-created since the app makes them.
#
# Aborts if <data-dir> already exists, so it never clobbers real clinic data.

set -euo pipefail

usage() {
  cat <<'EOF'
Usage: create-minimum-data-dir.sh <data-dir>

Creates the minimum MYCLINIC_DATA_DIR layout under <data-dir>.

Arguments:
  <data-dir>   Path to the data directory to create.

Options:
  --help       Show this help message and exit.

Files created (existing files are left untouched):
  shinryou-kensa.yaml          -> "{}"
  dict.yaml                    -> empty
  shohou-sample.txt            -> empty
  config/disease-example.yml   -> "[]"
  config/shukujitsu.json       -> "{}"
  config/clinic-info.yml       -> template (EDIT with real clinic values)

Note: clinic-info.yml is created with empty placeholder values. It must be
filled with real clinic identity (used for billing) unless a "clinic-info"
row is seeded in the DB configs table instead.
EOF
}

# --- argument parsing -------------------------------------------------------

if [[ $# -eq 0 ]]; then
  usage >&2
  exit 1
fi

DATA_DIR=""
for arg in "$@"; do
  case "$arg" in
    --help|-h)
      usage
      exit 0
      ;;
    -*)
      echo "Error: unknown option: $arg" >&2
      usage >&2
      exit 1
      ;;
    *)
      if [[ -n "$DATA_DIR" ]]; then
        echo "Error: too many arguments" >&2
        usage >&2
        exit 1
      fi
      DATA_DIR="$arg"
      ;;
  esac
done

if [[ -z "$DATA_DIR" ]]; then
  echo "Error: missing <data-dir> argument" >&2
  usage >&2
  exit 1
fi

# Expand a leading ~/ to $HOME (mirrors requireDataDir's home expansion).
if [[ "$DATA_DIR" == "~/"* ]]; then
  DATA_DIR="$HOME/${DATA_DIR:2}"
elif [[ "$DATA_DIR" == "~" ]]; then
  DATA_DIR="$HOME"
fi

# --- helpers ----------------------------------------------------------------

# create_file <path> <content>
# Writes <content> only if the file does not already exist.
create_file() {
  local path="$1"
  local content="$2"
  if [[ -e "$path" ]]; then
    echo "  exists, skipped: $path"
  else
    printf '%s' "$content" > "$path"
    echo "  created:         $path"
  fi
}

# --- build the layout -------------------------------------------------------

if [[ -e "$DATA_DIR" ]]; then
  echo "Error: data directory already exists: $DATA_DIR" >&2
  exit 1
fi

echo "Creating minimum data directory at: $DATA_DIR"

mkdir -p "$DATA_DIR/config"

create_file "$DATA_DIR/shinryou-kensa.yaml" '{}
'
create_file "$DATA_DIR/dict.yaml" ''
create_file "$DATA_DIR/shohou-sample.txt" ''
create_file "$DATA_DIR/config/disease-example.yml" '[]
'
create_file "$DATA_DIR/config/shukujitsu.json" '{}
'
create_file "$DATA_DIR/config/clinic-info.yml" 'name: ""
postal-code: ""
address: ""
tel: ""
fax: ""
todoufukencode: ""
tensuuhyoucode: ""
kikancode: ""
homepage: ""
doctor-name: ""
doctor-last-name: ""
doctor-first-name: ""
'

echo "Done."
echo
echo "Next: edit $DATA_DIR/config/clinic-info.yml with real clinic values"
echo "(or seed a \"clinic-info\" row in the DB configs table)."
