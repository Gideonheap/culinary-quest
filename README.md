# Culinary Quest

One shared app, deployed once per city.

```
src/
  index.template.html   page shell ({{TITLE}}, {{BRAND}}, {{CITY}}, {{TAGLINE}} filled per city)
  shared/app.js         all behaviour: scoring, sliders, ranking, map, shared scores
  shared/app.css        layout and components (no literal colours)
  cities/<city>/config.js   restaurants, scoring weights, map bounds/roads/landmarks
  cities/<city>/theme.css   palette + logo colours (light and dark)
build.sh                ./build.sh london  ->  dist/london/
```

Scoring: Food 50%, Vibe 30%, Value 20% (set in each city's `config.js`).

Shared data: db collection `scores`, one document per person (`scores/<their id>`),
`{ ratings: { <restaurantId>: { food, vibe, value, at } }, updatedAt }`.
Everyone reads all of them; each person writes only their own; the owner can tidy.

Deployed: London → https://claude.ai/artifact/JXjCtX2bVaUzCdkmrQNiKV
Nottingham: built, not yet published.

To add a city: copy `src/cities/london`, edit `config.js` and `theme.css`, run `./build.sh <city>`, publish `dist/<city>/`.
