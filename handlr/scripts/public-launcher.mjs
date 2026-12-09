// Preserve user homes and seed missing files only.
export const launcher = `#!/bin/sh
set -eu
app_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
if [ -z "\${HERDR_APP_HOME:-}" ]; then
  HERDR_APP_HOME="\${XDG_CONFIG_HOME:-$HOME/.config}/handlr"
  legacy_home="$HOME/Library/Application Support/Handlr"
  if [ ! -e "$HERDR_APP_HOME" ] && [ -d "$legacy_home" ] && [ ! -L "$legacy_home" ]; then
    mkdir -p "$(dirname -- "$HERDR_APP_HOME")"
    mv "$legacy_home" "$HERDR_APP_HOME"
    ln -s "$HERDR_APP_HOME" "$legacy_home"
  fi
fi
export HERDR_APP_HOME
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
mkdir -p "$HERDR_APP_HOME/layouts" "$HERDR_APP_HOME/workspaces" "$HERDR_APP_HOME/core"
for name in settings.json shared.json seen.json layouts/Handlr.json layouts/panel-workspace-native.svg workspaces/Handlr.json; do
  if [ ! -e "$HERDR_APP_HOME/$name" ]; then
    cp -n "$app_dir/Resources/first-run/$name" "$HERDR_APP_HOME/$name"
  fi
done
exec "$app_dir/MacOS/Herdr" "$@"
`;
