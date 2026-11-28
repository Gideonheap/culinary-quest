#!/usr/bin/env bash
# Build one deployable app per city: dist/<city>/{index.html, app.js, app.css, config.js, theme.css}
# Usage: ./build.sh            (all cities)
#        ./build.sh london     (one city)
set -euo pipefail
cd "$(dirname "$0")"
nargs=$#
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

# Standalone website (GitHub Pages): full HTML documents under site/<city>/, plus a landing page.
# SITE_CITIES picks which cities go on the public site (default: london).
[ "$nargs" -eq 0 ] || exit 0   # single-city builds skip the website step
SITE_CITIES=${SITE_CITIES:-london}
rm -rf site && mkdir -p site
links=""
for city in $SITE_CITIES; do
  mkdir -p "site/$city"
  cp dist/$city/{app.js,app.css,config.js,theme.css} "site/$city/"
  {
    printf '<!doctype html><html lang="en-GB"><head><meta charset="utf-8">'
    printf '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
    printf '<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%%}[hidden]{display:none!important}</style>'
    printf '</head><body>\n'
    cat "dist/$city/index.html"
    printf '\n</body></html>\n'
  } > "site/$city/index.html"
  name=$(grep -o '<title>[^<]*' "dist/$city/index.html" | sed 's/<title>//')
  links="$links<li><a href=\"$city/\">$name</a></li>"
done
first=$(echo $SITE_CITIES | awk '{print $1}')
cat > site/index.html <<HTML
<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Culinary Quest</title><meta http-equiv="refresh" content="0; url=$first/">
<style>body{font:16px system-ui,sans-serif;margin:40px 16px;background:#f2f8fb;color:#023047}a{color:#023047}</style></head>
<body><h1>Culinary Quest</h1><ul>$links</ul></body></html>
HTML
touch site/.nojekyll
echo "Built site/ ($SITE_CITIES)"
