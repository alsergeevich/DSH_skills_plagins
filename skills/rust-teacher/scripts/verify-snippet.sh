#!/usr/bin/env bash
# Compile (and optionally run/test) a single-file Rust snippet in a throwaway Cargo project.
#
# Usage:
#   verify-snippet.sh FILE [OPTIONS]
#
# Options:
#   --edition ED        Cargo edition for the scratch crate (default: 2024)
#   --dep NAME[=VER]    Add a dependency (repeatable). NAME uses latest if VER is omitted.
#   --run               Build the snippet as src/main.rs and run it.
#   --lib               Build the snippet as src/lib.rs and only check it.
#   --test              Build the snippet as src/lib.rs and run its tests.
#   --keep              Keep the temporary directory and print its path.
#   -h, --help          Show this help.
#
# Examples:
#   verify-snippet.sh example.rs
#   verify-snippet.sh example.rs --dep tokio=1 --run
#   verify-snippet.sh tests.rs --test
set -euo pipefail

usage() {
  sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'
}

file=""
edition="2024"
deps=()
mode="check" # check | run | lib | test
keep=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --edition)
      edition="${2:?--edition needs a value}"
      shift 2
      ;;
    --dep)
      deps+=("${2:?--dep needs a value}")
      shift 2
      ;;
    --run)
      mode="run"
      shift
      ;;
    --lib)
      mode="lib"
      shift
      ;;
    --test)
      mode="test"
      shift
      ;;
    --keep)
      keep=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    -*)
      echo "unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
    *)
      file="$1"
      shift
      ;;
  esac
done

if [[ -z "$file" ]]; then
  echo "missing FILE" >&2
  usage >&2
  exit 2
fi
if [[ ! -f "$file" ]]; then
  echo "no such file: $file" >&2
  exit 2
fi

tmp="$(mktemp -d)"
cleanup() {
  if [[ $keep -eq 1 ]]; then
    echo "kept: $tmp"
  else
    rm -rf "$tmp"
  fi
}
trap cleanup EXIT

mkdir -p "$tmp/src"
{
  echo '[package]'
  echo 'name = "snippet"'
  echo 'version = "0.0.0"'
  echo "edition = \"$edition\""
  echo
  echo '[dependencies]'
  for d in "${deps[@]}"; do
    name="${d%%=*}"
    if [[ "$d" == *=* ]]; then
      ver="${d#*=}"
      echo "$name = \"$ver\""
    else
      echo "$name = \"*\""
    fi
  done
} > "$tmp/Cargo.toml"

case "$mode" in
  check)
    cp "$file" "$tmp/src/main.rs"
    cmd=(cargo check)
    ;;
  run)
    cp "$file" "$tmp/src/main.rs"
    cmd=(cargo run --quiet)
    ;;
  lib)
    cp "$file" "$tmp/src/lib.rs"
    cmd=(cargo check)
    ;;
  test)
    cp "$file" "$tmp/src/lib.rs"
    cmd=(cargo test --quiet)
    ;;
esac

echo "== file: $file | edition: $edition | mode: $mode"
if [[ ${#deps[@]} -gt 0 ]]; then
  echo "== deps: ${deps[*]}"
fi
cd "$tmp"
"${cmd[@]}"
