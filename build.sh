#!/usr/bin/env bash
# Build one deployable app per city: dist/<city>/{index.html, app.js, app.css, config.js, theme.css}
# Usage: ./build.sh            (all cities)
#        ./build.sh london     (one city)
set -euo pipefail
cd "$(dirname "$0")"
cities=("$@"); [ ${#cities[@]} -eq 0 ] && cities=($(ls src/cities))
for city in "${cities[@]}"; do
  src="src/cities/$city"; out="dist/$city"
  [ -f "$src/config.js" ] || { echo "No config for $city" >&2; exit 1; }
  mkdir -p "$out"
  cp src/shared/app.js src/shared/app.css "$out/"
  cp "$src/config.js" "$src/theme.css" "$out/"
  # Pull title strings out of the city config for the static page shell.
  read -r BRAND CITY TAGLINE < <(node -e '
    global.window = {}; require(process.argv[1]); const c = window.CQ_CONFIG;
    const city = c.city.split("·")[0].trim();
    console.log([c.brand, c.city, c.tagline].map(s => encodeURIComponent(s)).join(" "));
  ' "$PWD/$src/config.js")
  node -e '
    const fs = require("fs"); const [tpl, out, b, c, t] = process.argv.slice(1);
    const d = s => decodeURIComponent(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");
    const brand = d(b), city = d(c);
    const html = fs.readFileSync(tpl, "utf8")
      .replace("{{TITLE}}", `${brand} ${city.split("·")[0].trim()}`)
      .replace("{{BRAND}}", brand).replace("{{CITY}}", city).replace("{{TAGLINE}}", d(t));
    fs.writeFileSync(out, html);
  ' src/index.template.html "$out/index.html" "$BRAND" "$CITY" "$TAGLINE"
  echo "Built $out"
done
