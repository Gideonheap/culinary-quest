/* Culinary Quest: Nottingham edition config (ported from Notts Plate Scores, not yet published). */
window.CQ_CONFIG = {
  id: "nottingham",
  brand: "Culinary Quest",
  city: "Nottingham",
  tagline: "Score Nottingham's restaurants on food, vibe and value, then see how your friends compare.",

  scoring: [
    { key: "food",  label: "Food",  weight: 0.5, color: "var(--c1)" },
    { key: "vibe",  label: "Vibe",  weight: 0.3, color: "var(--c2)" },
    { key: "value", label: "Value", weight: 0.2, color: "var(--c3)" },
  ],

  restaurants: [
    { id: "alchemilla", name: "Alchemilla", cuisine: "Modern British, tasting menu", address: "Derby Road", price: "£££", lat: 52.9545, lng: -1.1665 },
    { id: "kushiya", name: "Kushi-ya", cuisine: "Japanese izakaya", address: "Cannon Court, Long Row", price: "££", lat: 52.9535, lng: -1.1515 },
    { id: "harts", name: "Hart's Kitchen", cuisine: "British brasserie", address: "Standard Hill", price: "£££", lat: 52.9512, lng: -1.1567 },
    { id: "iberico", name: "Iberico World Tapas", cuisine: "Spanish tapas", address: "Shire Hall, Lace Market", price: "££", lat: 52.9505, lng: -1.1440 },
    { id: "annies", name: "Annie's Burger Shack", cuisine: "American burgers", address: "Broadway, Lace Market", price: "££", lat: 52.9522, lng: -1.1435 },
  ],

  map: {
    bounds: { latMin: 52.9455, latMax: 52.9580, lngMin: -1.1700, lngMax: -1.1400 },
    startPoints: [
      { label: "Old Market Square", lat: 52.9530, lng: -1.1500 },
      { label: "Train station", lat: 52.9470, lng: -1.1462 },
    ],
    landmarks: [
      { name: "Old Market Square", lat: 52.9530, lng: -1.1500 },
      { name: "Nottingham Castle", lat: 52.9496, lng: -1.1544 },
      { name: "Train station", lat: 52.9470, lng: -1.1462 },
      { name: "Victoria Centre", lat: 52.9565, lng: -1.1470 },
      { name: "Canning Circus", lat: 52.9555, lng: -1.1625 },
    ],
    parks: [],
    roads: [],
  },
};
