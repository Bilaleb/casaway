const Route = require("../models/Route");
const { gpxToLineString } = require("../utils/gpx");
const { FARES } = require("../config/fares");

// The 20 Casaway taxi depots, as [latitude, longitude].
const DEPOTS = [
  { name: "Place de la Concorde (L-Hammam / Bd Lalla Yacout)", district: "Centre Ville", taxiType: "Grand Taxi", coordinates: [33.5912, -7.6134] },
  { name: "Dépôt Casa-Port", district: "Casa-Port", taxiType: "Grand & Petit Taxi", coordinates: [33.6002, -7.6119] },
  { name: "Dépôt Casa-Voyageurs", district: "Casa-Voyageurs", taxiType: "Grand & Petit Taxi", coordinates: [33.5892, -7.5891] },
  { name: "Dépôt Garage Allal (Derb Sultan)", district: "Derb Sultan", taxiType: "Grand Taxi", coordinates: [33.5715, -7.6045] },
  { name: "Dépôt Rond-Point Bachkou", district: "Bachkou", taxiType: "Grand Taxi", coordinates: [33.5583, -7.6251] },
  { name: "Dépôt L-Oulfa (Terminus / Bd Moulay Rachid)", district: "Oulfa", taxiType: "Grand Taxi", coordinates: [33.5511, -7.6698] },
  { name: "Dépôt Sidi Bernoussi (Bd Imam Ali)", district: "Sidi Bernoussi", taxiType: "Grand Taxi", coordinates: [33.6085, -7.5214] },
  { name: "Dépôt Ain Sebaa (L-Gara / Near Train Station)", district: "Ain Sebaa", taxiType: "Grand Taxi", coordinates: [33.6068, -7.5452] },
  { name: "Dépôt Maarif (Bd Bir Anzarane / Twin Center)", district: "Maarif", taxiType: "Grand & Petit Taxi", coordinates: [33.5824, -7.6361] },
  { name: "Dépôt Hay Hassani (SOUK / Terminus)", district: "Hay Hassani", taxiType: "Grand Taxi", coordinates: [33.5602, -7.6582] },
  { name: "Dépôt Lissasfa (Route d'El Jadida / Rond Point)", district: "Lissasfa", taxiType: "Grand Taxi", coordinates: [33.5341, -7.6781] },
  { name: "Dépôt Derb Omar / Bd Mohammed V", district: "Derb Omar", taxiType: "Grand & Petit Taxi", coordinates: [33.5938, -7.6087] },
  { name: "Dépôt Sidi Moumen (Terminus Tramway Anassi)", district: "Sidi Moumen", taxiType: "Grand Taxi", coordinates: [33.5871, -7.5023] },
  { name: "Dépôt Hay Mohammadi (Place Bouchentouf / Bd Ali Yata)", district: "Hay Mohammadi", taxiType: "Grand Taxi", coordinates: [33.5921, -7.5658] },
  { name: "Dépôt Sbata (Rond Point Jamila)", district: "Sbata", taxiType: "Grand Taxi", coordinates: [33.5542, -7.5681] },
  { name: "Dépôt Ain Chock (Bd Baghdad / Near Faculté)", district: "Ain Chock", taxiType: "Grand Taxi", coordinates: [33.5488, -7.6012] },
  { name: "Dépôt Errahma (Ville Nouvelle / Main Roundabout)", district: "Errahma", taxiType: "Grand Taxi", coordinates: [33.5124, -7.7115] },
  { name: "Dépôt Tit Mellil (Centre)", district: "Tit Mellil", taxiType: "Grand Taxi", coordinates: [33.554, -7.4812] },
  { name: "Dépôt Sidi Maalouf (Near Technopark)", district: "Sidi Maalouf", taxiType: "Grand Taxi", coordinates: [33.5421, -7.6385] },
  { name: "Dépôt Sidi Bernoussi - Tram Terminus", district: "Sidi Bernoussi", taxiType: "Grand Taxi", coordinates: [33.6152, -7.5089] },
  { name: "Depot Le Mdakra (Derb El Kabir / Mers Sultan)", district: "Mers Sultan", taxiType: "Grand Taxi", coordinates: [33.5804, -7.5649] },
  { name: "L'Hay Sina3i (Zone Industrielle Sidi Moumen / Near Attacharouk)", district: "Sidi Moumen", taxiType: "Grand Taxi", coordinates: [33.5708, -7.5222] },
  { name: "Depot Lissasfa (Rond-Point Lissasfa / Terminus Tramway)", district: "Lissasfa", taxiType: "Grand Taxi", coordinates: [33.5304, -7.6754] },
  { name: "Depot L'Oulfa (Terminus / Souk L'Oulfa)", district: "Oulfa", taxiType: "Grand Taxi", coordinates: [33.5529, -7.6793] },
  { name: "Depot Hay Hassani (Near Marjane Hay Hassani)", district: "Hay Hassani", taxiType: "Grand Taxi", coordinates: [33.5585, -7.6662] },
  { name: "Place Maréchal / Place des Nations Unies (Near Hyatt Regency)", district: "Centre Ville", taxiType: "Grand Taxi", coordinates: [33.5945, -7.6184] },
  { name: "Madina L'9edima (Bab Marrakech / Near Four Seasons & Corniche Access)", district: "Medina", taxiType: "Grand Taxi", coordinates: [33.5988, -7.6215] },
  { name: "Station Rond-Point Chimicolor (Ain Sebaa)", district: "Ain Sebaa", taxiType: "Grand Taxi", coordinates: [33.5901, -7.5638] },
  { name: "Station Place Sraghna (Derb Sultan / Habous)", district: "Derb Sultan", taxiType: "Grand Taxi", coordinates: [33.5778, -7.6052] },
  { name: "Station Boulevard d'Anfa / Rond-Point des Sports (Bourgogne)", district: "Bourgogne", taxiType: "Grand Taxi", coordinates: [33.5918, -7.6382] },
];

const DESTINATIONS = {
  "Place de la Concorde (L-Hammam / Bd Lalla Yacout)": ["Oulfa", "Maarif", "Ain Diab"],
  "Dépôt Casa-Port": ["Ain Sebaa", "Sidi Bernoussi", "Mohammedia"],
  "Dépôt Casa-Voyageurs": ["Centre Ville", "Hay Mohammadi", "Derb Sultan"],
  "Dépôt Garage Allal (Derb Sultan)": ["Mediouna", "Tit Mellil", "Bouskoura"],
  "Dépôt Rond-Point Bachkou": ["Near University", "Oulfa", "Sidi Maalouf"],
  "Dépôt L-Oulfa (Terminus / Bd Moulay Rachid)": ["Centre Ville", "Maarif", "Errahma"],
  "Dépôt Sidi Bernoussi (Bd Imam Ali)": ["Mohammedia", "Tit Mellil", "Casa-Port"],
  "Dépôt Ain Sebaa (L-Gara / Near Train Station)": ["Sidi Bernoussi", "Centre Ville"],
  "Dépôt Maarif (Bd Bir Anzarane / Twin Center)": ["Grand taxi hub", "Twin Center", "Ain Diab"],
  "Dépôt Hay Hassani (SOUK / Terminus)": ["Oulfa", "Lissasfa", "Maarif"],
  "Dépôt Lissasfa (Route d'El Jadida / Rond Point)": ["Azemmour", "Had Soualem", "Errahma"],
  "Dépôt Derb Omar / Bd Mohammed V": ["Centre Ville", "Casa-Voyageurs", "Regional routes"],
  "Dépôt Sidi Moumen (Terminus Tramway Anassi)": ["Bernoussi", "Tit Mellil"],
  "Dépôt Hay Mohammadi (Place Bouchentouf / Bd Ali Yata)": ["Casa-Voyageurs", "Sidi Bernoussi"],
  "Dépôt Sbata (Rond Point Jamila)": ["Garage Allal", "Derb Sultan", "Ain Chock"],
  "Dépôt Ain Chock (Bd Baghdad / Near Faculté)": ["Bachkou", "Derb Sultan", "Sidi Maalouf"],
  "Dépôt Errahma (Ville Nouvelle / Main Roundabout)": ["Oulfa", "Lissasfa"],
  "Dépôt Tit Mellil (Centre)": ["Garage Allal", "Bernoussi"],
  "Dépôt Sidi Maalouf (Near Technopark)": ["Bachkou", "Shorex", "Zenith"],
  "Dépôt Sidi Bernoussi - Tram Terminus": ["Zone Industrielle", "Mohammedia"],
  "Depot Le Mdakra (Derb El Kabir / Mers Sultan)": ["Garage Allal", "Lalla Meryem", "Sbata", "Ben M'sik", "Sidi Othmane", "Mediouna"],
  "L'Hay Sina3i (Zone Industrielle Sidi Moumen / Near Attacharouk)": ["Sbit (Tit Mellil / Route de Rabat)", "Sidi Bernoussi", "Ain Sebaa", "Hay Mohammadi"],
  "Depot Lissasfa (Rond-Point Lissasfa / Terminus Tramway)": ["Errahma (Ville Nouvelle)", "Had Soualem", "Dar Bouazza", "Bouskoura", "Hay Hassani"],
  "Depot L'Oulfa (Terminus / Souk L'Oulfa)": ["Place de la Concorde (L-Hammam)", "Maarif", "Rond-Point Bachkou", "Errahma"],
  "Depot Hay Hassani (Near Marjane Hay Hassani)": ["Maarif", "Centre Ville", "Lissasfa", "Errahma"],
  "Place Maréchal / Place des Nations Unies (Near Hyatt Regency)": ["Ain Diab (Corniche)", "Maarif", "Bourgogne", "Hay Hassani", "Sidi Bernoussi"],
  "Madina L'9edima (Bab Marrakech / Near Four Seasons & Corniche Access)": ["Ain Diab (Corniche / Four Seasons)", "Phare d'El Hank", "Bourgogne", "Casa-Port"],
  "Station Rond-Point Chimicolor (Ain Sebaa)": ["Mohammedia", "Zenata", "Sidi Bernoussi", "Al Qods"],
  "Station Place Sraghna (Derb Sultan / Habous)": ["Ain Chock", "Californie", "Sbata", "Centre Ville"],
  "Station Boulevard d'Anfa / Rond-Point des Sports (Bourgogne)": ["Ain Diab", "Hay Hassani", "Oulfa", "Casa-Port"],
};

const ROUTES = [
  { from: 0, to: 5, name: "Place de la Concorde to Oulfa" },
  { from: 0, to: 18, name: "Place de la Concorde to Sidi Maalouf" },
  { from: 1, to: 6, name: "Casa-Port to Sidi Bernoussi" },
  { from: 2, to: 13, name: "Casa-Voyageurs to Hay Mohammadi" },
  { from: 11, to: 5, name: "Derb Omar to Oulfa" },
  { from: 8, to: 5, name: "Maarif to L-Oulfa" },
  { from: 3, to: 17, name: "Garage Allal to Tit Mellil" },
  { from: 9, to: 8, name: "Hay Hassani to Maarif" },
];

// Builds a gently bent illustrative trajectory between two depots.
const trace = (from, to, { points = 28, bend = 0.008 } = {}) => {
  const [latA, lngA] = from;
  const [latB, lngB] = to;
  const dLat = latB - latA;
  const dLng = lngB - lngA;
  const length = Math.hypot(dLat, dLng) || 1;
  const perpLat = -dLng / length;
  const perpLng = dLat / length;
  const coordinates = [];
  for (let i = 0; i <= points; i += 1) {
    const t = i / points;
    const swing = Math.sin(Math.PI * t) * bend;
    coordinates.push([
      Number((lngA + dLng * t + perpLng * swing).toFixed(5)),
      Number((latA + dLat * t + perpLat * swing).toFixed(5)),
    ]);
  }
  return { type: "LineString", coordinates };
};

const toGpx = (name, lineString) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Casaway" xmlns="http://www.topografix.com/GPX/1/1">
  <trk><name>${name}</name><trkseg>${lineString.coordinates
    .map(([lng, lat]) => `<trkpt lat="${lat}" lon="${lng}"></trkpt>`)
    .join("")}</trkseg></trk>
</gpx>`;

/**
 * Attaches the regulated per-seat fare (day/night/Courssa basis) to each of
 * the top-20 depot documents. Keyed by depot name so co-located depots are
 * not all updated at once, and $sets name/depotName so renames land on
 * already-seeded databases. Re-run any time prices change (see
 * scripts/seed-fares.js).
 */
async function seedFares() {
  let attached = 0;
  for (const fare of FARES) {
    const { depotName, ...update } = fare;
    const depot = DEPOTS.find((entry) => entry.name === depotName);
    const filter = depot
      ? { name: depotName }
      : { $or: [{ name: depotName }, { depotName }] };
    const result = await Route.updateOne(filter, {
      $set: { fare: update, name: depotName, depotName },
    });
    attached += result.modifiedCount || 0;
  }
  return attached;
}

async function seedRoutes() {
  let inserted = 0;

  for (const depot of DEPOTS) {
    const [lat, lng] = depot.coordinates;
    const destinations = DESTINATIONS[depot.name] || depot.destinations || [];
    const document = {
      name: depot.name,
      depotName: depot.name,
      taxiType: depot.taxiType,
      district: depot.district,
      destinations,
      location: { type: "Point", coordinates: [lng, lat] },
    };
    // Keyed by depot name: a rerun updates the same depot in place, and
    // depots that share coordinates (e.g. co-located terminals) no longer
    // overwrite one another.
    const result = await Route.updateOne(
      { name: document.name },
      { $set: { name: document.name, depotName: document.depotName, taxiType: document.taxiType, district: document.district, destinations: document.destinations, location: document.location } },
      { upsert: true }
    );
    if (result.upsertedCount) inserted += 1;
  }

  for (const route of ROUTES) {
    const origin = DEPOTS[route.from];
    const destination = DEPOTS[route.to];
    const document = {
      name: route.name,
      depotName: origin.name,
      taxiType: origin.taxiType.includes("Petit") ? "Grand & Petit Taxi" : "Grand Taxi",
      district: origin.district,
      location: { type: "Point", coordinates: [origin.coordinates[1], origin.coordinates[0]] },
      trajectory: trace(origin.coordinates, destination.coordinates),
    };
    // Keyed by route name: depot renames update depotName in place, never
    // duplicating a trajectory under a second document.
    const result = await Route.updateOne({ name: document.name }, { $set: document }, { upsert: true });
    if (result.upsertedCount) inserted += 1;
  }

  // One route ingested through the GPX pipeline to prove the converter works.
  const gpxOrigin = DEPOTS[14];
  const gpxDestination = DEPOTS[15];
  const gpxRoute = {
    name: "Sbata to Ain Chock (GPX)",
    depotName: gpxOrigin.name,
    taxiType: "Grand Taxi",
    district: gpxOrigin.district,
    location: { type: "Point", coordinates: [gpxOrigin.coordinates[1], gpxOrigin.coordinates[0]] },
    trajectory: gpxToLineString(toGpx("Sbata to Ain Chock", trace(gpxOrigin.coordinates, gpxDestination.coordinates, { points: 12 }))),
  };
  const gpxResult = await Route.updateOne({ name: gpxRoute.name }, { $set: gpxRoute }, { upsert: true });
  if (gpxResult.upsertedCount) inserted += 1;

  const faresAttached = await seedFares();
  console.log(`Seeded ${inserted} Casaway depots/routes (${await Route.countDocuments()} total) · ${faresAttached} fares attached`);
}

module.exports = seedRoutes;
module.exports.seedFares = seedFares;

if (require.main === module) {
  require("dotenv").config();
  const mongoose = require("mongoose");
  mongoose
    .connect(process.env.MONGO_URI)
    .then(async () => {
      await seedRoutes();
      process.exit(0);
    })
    .catch((error) => {
      console.error("Route seeding failed", error);
      process.exit(1);
    });
}
