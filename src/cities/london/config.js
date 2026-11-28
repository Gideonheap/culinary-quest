/* Culinary Quest: London edition config.
   Everything city-specific lives here (plus theme.css). The shared app reads window.CQ_CONFIG.
   Coordinates are approximate, placed along the right street, not geocoded. */
window.CQ_CONFIG = {
  id: "london",                       // also namespaces this device's saved scores
  brand: "Culinary Quest",
  city: "London · Tooting",
  tagline: "Score Tooting's restaurants on food, vibe and value, then see how your friends compare.",

  // Sliders, in order. Weights must add up to 1.
  scoring: [
    { key: "food",  label: "Food",  weight: 0.5, color: "var(--c1)" },
    { key: "vibe",  label: "Vibe",  weight: 0.3, color: "var(--c2)" },
    { key: "value", label: "Value", weight: 0.2, color: "var(--c3)" },
  ],

  restaurants: [
    { id: "lahore-karahi", name: "Lahore Karahi", cuisine: "Pakistani grill", address: "Tooting High Street, SW17", price: "£",
      lat: 51.4271, lng: -0.1688 },
    { id: "mirch-masala", name: "Mirch Masala", cuisine: "Pakistani canteen", address: "213 Upper Tooting Road, SW17", price: "£",
      lat: 51.4333, lng: -0.1621 },
    { id: "spice-village", name: "Spice Village", cuisine: "Punjabi & Pakistani", address: "121 Upper Tooting Road, SW17", price: "£",
      lat: 51.4308, lng: -0.1647 },
    { id: "meza", name: "Meza", cuisine: "Lebanese", address: "Trinity Road, Tooting Bec, SW17", price: "££",
      lat: 51.4370, lng: -0.1614 },
    { id: "rosmarino", name: "Rosmarino", cuisine: "Family-run Italian", address: "Near Tooting Bec station, SW17", price: "££",
      lat: 51.4361, lng: -0.1600 },
    { id: "kaosarn", name: "Kaosarn", cuisine: "Thai street food", address: "Tooting Market, Upper Tooting Road, SW17", price: "£",
      lat: 51.4290, lng: -0.1664 },
    { id: "daddy-bao", name: "Daddy Bao", cuisine: "Taiwanese bao", address: "Mitcham Road, SW17", price: "££",
      lat: 51.4266, lng: -0.1632 },
    { id: "dosa-n-chutny", name: "Dosa n Chutny", cuisine: "South Indian", address: "Tooting High Street, SW17", price: "£",
      lat: 51.4263, lng: -0.1696 },
    { id: "radha-krishna", name: "Radha Krishna Bhavan", cuisine: "Keralan", address: "Tooting High Street, SW17", price: "£",
      lat: 51.4259, lng: -0.1701 },
    { id: "jaffna-house", name: "Jaffna House", cuisine: "Sri Lankan", address: "Tooting High Street, SW17", price: "£",
      lat: 51.4253, lng: -0.1708 },
  ],

  map: {
    bounds: { latMin: 51.4225, latMax: 51.4430, lngMin: -0.1790, lngMax: -0.1440 },
    startPoints: [
      { label: "Tooting Bec station", lat: 51.4355, lng: -0.1595 },
      { label: "Tooting Broadway station", lat: 51.4275, lng: -0.1680 },
    ],
    landmarks: [
      { name: "Tooting Bec ⊖", lat: 51.4355, lng: -0.1595 },
      { name: "Tooting Broadway ⊖", lat: 51.4275, lng: -0.1680 },
      { name: "St George's Hospital", lat: 51.4268, lng: -0.1750 },
    ],
    parks: [
      { name: "Tooting Bec Common", points: [[51.4420,-0.1565],[51.4420,-0.1445],[51.4300,-0.1445],[51.4318,-0.1520],[51.4365,-0.1572]] },
    ],
    roads: [
      { name: "Upper Tooting Rd", points: [[51.4276,-0.1679],[51.4305,-0.1650],[51.4331,-0.1624],[51.4355,-0.1595]] },
      { name: "Tooting High St", points: [[51.4275,-0.1681],[51.4256,-0.1704],[51.4232,-0.1737]] },
      { name: "Mitcham Rd", points: [[51.4275,-0.1680],[51.4267,-0.1638],[51.4254,-0.1585],[51.4245,-0.1530]] },
      { name: "Trinity Rd", points: [[51.4355,-0.1595],[51.4385,-0.1640],[51.4425,-0.1695]] },
      { name: "Balham High Rd", points: [[51.4355,-0.1595],[51.4395,-0.1567],[51.4430,-0.1540]] },
      { name: "Tooting Bec Rd", points: [[51.4355,-0.1595],[51.4338,-0.1540],[51.4322,-0.1445]] },
      { name: "Garratt Ln", points: [[51.4275,-0.1681],[51.4318,-0.1742],[51.4372,-0.1785]] },
    ],
  },
};
