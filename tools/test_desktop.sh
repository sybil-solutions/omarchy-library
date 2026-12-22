#!/usr/bin/env bash
# Exercise the real Omarchy panel without opening the user's display or profile.
set -euo pipefail
umask 077
output=
if [[ -n ${1:-} ]]; then output=$(realpath -m -- "$1"); fi
root=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d /tmp/library-test.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT
mkdir "$work"/{home,run,config,shots}
shell=${OMARCHY_PATH:-/usr/share/omarchy}/shell
for item in "$shell"/*; do
  [[ ${item##*/} == shell.qml ]] || ln -s "$item" "$work/config/"
done
cp "$root/tools/desktop_test.qml" "$work/config/shell.qml"
cat > "$work/sway.conf" <<'SWAY'
xwayland disable
output HEADLESS-1 resolution 1600x1000
default_border none
SWAY

cd "$work"
env -i HOME="$work/home" XDG_RUNTIME_DIR="$work/run" PATH=/usr/bin LANG=C.UTF-8 \
  OMARCHY_PATH="${shell%/shell}" LIBRARY_ENTRY="$(python -c 'from pathlib import Path; import sys; print(Path(sys.argv[1]).as_uri())' "$root/ReaderPanel.qml")" \
  WLR_BACKENDS=headless WLR_RENDERER=pixman WLR_HEADLESS_OUTPUTS=1 \
  QT_QPA_PLATFORM=wayland QT_QUICK_BACKEND=software \
  dbus-run-session -- bash -eu -o pipefail <<'SESSION'
cleanup() {
  if [[ -n ${app:-} ]]; then kill "$app" 2>/dev/null || true; wait "$app" || true; fi
  kill "$compositor" 2>/dev/null || true
  wait "$compositor" || true
}
sway -c "$PWD/sway.conf" >sway.log 2>&1 &
compositor=$!
trap cleanup EXIT
for i in {1..100}; do
  for socket in "$XDG_RUNTIME_DIR"/wayland-*; do
    if [[ -S $socket ]]; then export WAYLAND_DISPLAY="$socket"; break 2; fi
  done
  sleep 0.05
done
if [[ -z ${WAYLAND_DISPLAY:-} ]]; then cat sway.log >&2; exit 1; fi
quickshell --no-color -p "$PWD/config" >panel.log 2>&1 &
app=$!
panel() { quickshell ipc --pid "$app" call libraryTest "$@"; }
for i in {1..120}; do
  if [[ $(panel ready 2>/dev/null || true) == yes ]]; then break; fi
  kill -0 "$app" 2>/dev/null || break
  sleep 0.1
done
if [[ $(panel ready 2>/dev/null || true) != yes ]]; then cat panel.log >&2; exit 1; fi
for view in reader library search card-results card-keys type fullscreen dracula divine divine-click quote quote-show keys \
    library-filter search-results search-open library-goto goto-open highlight note light-shelf theme; do
  result=$(panel renderView "$view")
  [[ $result == ok ]] || { echo "view $view failed: $result" >&2; cat panel.log >&2; exit 1; }
  sleep 0.7
  grim -o HEADLESS-1 "shots/$view.png"
done
result=$(panel prepareRecentRemoval)
[[ $result == ok ]] || { echo "prepareRecentRemoval failed: $result" >&2; cat panel.log >&2; exit 1; }
sleep 0.3
grim -o HEADLESS-1 shots/continue-reading.png
result=$(panel removeRecent)
[[ $result == ok ]] || { echo "removeRecent failed: $result" >&2; cat panel.log >&2; exit 1; }
sleep 0.5
kill "$app"
wait "$app" || true
quickshell --no-color -p "$PWD/config" >>panel.log 2>&1 &
app=$!
for i in {1..120}; do
  if [[ $(panel ready 2>/dev/null || true) == yes ]]; then break; fi
  kill -0 "$app" 2>/dev/null || break
  sleep 0.1
done
result=$(panel verifyRecentAfterRestart)
[[ $result == ok ]] || { echo "verifyRecentAfterRestart failed: $result" >&2; cat panel.log >&2; exit 1; }
if grep -E 'ERROR|TypeError|ReferenceError|Binding loop|WARN.*(ReaderPanel|Library|LibraryField|Pages|SearchView|KeysView|TypeMenu|Pill|Book|Caps|Theme)\.qml' panel.log >&2; then exit 1; fi
if cmp -s shots/reader.png shots/library.png ||
   cmp -s shots/reader.png shots/search.png ||
   cmp -s shots/library.png shots/fullscreen.png ||
   cmp -s shots/library.png shots/dracula.png ||
   cmp -s shots/divine.png shots/divine-click.png ||
   cmp -s shots/dracula.png shots/divine.png ||
   cmp -s shots/dracula.png shots/quote-show.png ||
   cmp -s shots/library.png shots/library-filter.png ||
   cmp -s shots/library.png shots/search-results.png ||
   cmp -s shots/search-results.png shots/search-open.png; then
  echo "The panel did not change views." >&2
  exit 1
fi
SESSION

if [[ -n $output ]]; then
  mkdir -p -- "$output"
  cp shots/*.png "$output/"
fi
echo 'Desktop test passed on a private headless display.'
