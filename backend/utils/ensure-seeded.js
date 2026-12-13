const mongoose = require("mongoose");
const Route = require("../models/Route");

// Depot documents are the ones without a trajectory.
const DEPOT_FILTER = { trajectory: { $exists: false } };

let seedPromise = null;

/**
 * Seeds the catalogue when the database holds no depots, so a fresh
 * deployment never serves an empty map. Runs at most once per process: the
 * promise is memoised, and a failed attempt is cleared so a later request
 * can retry. The seed itself is keyed by depot name, so repeating it never
 * duplicates documents.
 */
function ensureSeeded() {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    if (!process.env.MONGO_URI) return { skipped: "MONGO_URI is not set" };
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(process.env.MONGO_URI);
    }

    const depots = await Route.countDocuments(DEPOT_FILTER);
    if (depots > 0) return { skipped: "already seeded", depots };

    await require("../scripts/seed-routes")();
    return { seeded: true, depots: await Route.countDocuments(DEPOT_FILTER) };
  })().catch((error) => {
    seedPromise = null;
    throw error;
  });

  return seedPromise;
}

module.exports = ensureSeeded;
module.exports.ensureSeeded = ensureSeeded;
module.exports.DEPOT_FILTER = DEPOT_FILTER;
