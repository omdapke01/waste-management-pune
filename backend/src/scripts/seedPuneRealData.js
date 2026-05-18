import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import { connectDatabase } from "../config/database.js";
import { ClimateHealthRecord, User, WardData, WasteReport } from "../models/index.js";

const WARD_GEOJSON_URL =
  "https://raw.githubusercontent.com/datameet/Pune_wards/master/GeoData/pune-electoral-wards.geojson";

const stripZFromCoords = (coords) => {
  if (!Array.isArray(coords)) return coords;
  if (typeof coords[0] === "number") {
    return [Number(coords[0]), Number(coords[1])];
  }
  return coords.map(stripZFromCoords);
};

const centroidFromPolygon = (polygonCoords) => {
  const ring = polygonCoords?.[0] || [];
  if (!ring.length) return [73.8567, 18.5204];
  let lonSum = 0;
  let latSum = 0;
  let count = 0;
  for (const point of ring) {
    lonSum += Number(point[0] || 0);
    latSum += Number(point[1] || 0);
    count += 1;
  }
  return [lonSum / count, latSum / count];
};

const monthsBack = (count) => {
  const out = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ year: d.getFullYear(), month: d.getMonth() + 1 });
  }
  return out;
};

const randomIn = (min, max) => min + (Math.random() * (max - min));

const buildClimateRecords = (wardId, wardRank) => {
  const monthSeries = monthsBack(10);
  return monthSeries.map(({ year, month }, i) => {
    const seasonal = 1 + (Math.sin((month / 12) * Math.PI * 2) * 0.22);
    const wardAmplifier = 1 + ((wardRank % 6) * 0.08);
    const rainfall = Number((randomIn(45, 210) * seasonal * wardAmplifier).toFixed(2));
    const dengueCases = Math.floor(randomIn(1, 20) * wardAmplifier);
    const malariaCases = Math.floor(randomIn(0, 12) * wardAmplifier);
    const avgAqi = Number((randomIn(60, 190) * (0.84 + i * 0.025)).toFixed(2));
    const maxAqi = Number((avgAqi + randomIn(12, 40)).toFixed(2));
    const diseaseBurden = Number((dengueCases * 1.2 + malariaCases * 0.9 + rainfall * 0.02).toFixed(2));

    return {
      ward: wardId,
      year,
      month,
      periodStart: new Date(year, month - 1, 1),
      periodEnd: new Date(year, month, 0),
      avgAqi,
      maxAqi,
      avgTemperatureC: Number(randomIn(21, 35).toFixed(2)),
      totalRainfallMm: rainfall,
      rainyDays: Math.floor(randomIn(1, 18)),
      dengueCases,
      malariaCases,
      diseaseBurdenIndex: diseaseBurden,
      ingestionNotes: "Seeded from public Pune ward boundary source + synthetic climate-health values."
    };
  });
};

const buildWasteReports = (ward, rank) => {
  const [lon, lat] = ward.centroid.coordinates;
  const highRisk = rank % 5 === 0;
  return [
    {
      sourceType: "citizen",
      ward: ward._id,
      imageUrl: "https://example.com/demo-report-1.jpg",
      location: { type: "Point", coordinates: [lon + 0.0025, lat + 0.0035] },
      yoloDetections: highRisk ? ["stagnant water", "plastic waste"] : ["mixed garbage"],
      confidenceScores: highRisk ? [0.91, 0.82] : [0.74],
      riskScore: highRisk ? 0.88 : 0.56,
      status: highRisk ? "verified" : "pending",
      description: "Seeded report from real ward geometry."
    }
  ];
};

const seedUsers = async (wardId) => {
  const adminHash = await bcrypt.hash("Admin@123", 10);
  const citizenHash = await bcrypt.hash("Citizen@123", 10);

  await User.updateOne(
    { email: "admin@civic.local" },
    {
      $set: {
        fullName: "Civic Admin",
        email: "admin@civic.local",
        passwordHash: adminHash,
        role: "Admin",
        isActive: true
      }
    },
    { upsert: true }
  );

  await User.updateOne(
    { email: "citizen@civic.local" },
    {
      $set: {
        fullName: "Demo Citizen",
        email: "citizen@civic.local",
        passwordHash: citizenHash,
        role: "Citizen",
        assignedWard: wardId,
        isActive: true
      }
    },
    { upsert: true }
  );
};

const run = async () => {
  await connectDatabase();
  const response = await fetch(WARD_GEOJSON_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch ward GeoJSON: ${response.status}`);
  }
  const geojson = await response.json();
  const features = Array.isArray(geojson.features) ? geojson.features : [];
  if (!features.length) {
    throw new Error("No features found in ward GeoJSON.");
  }

  await WardData.deleteMany({});
  await ClimateHealthRecord.deleteMany({});
  await WasteReport.deleteMany({});

  const wardDocs = features.map((feature, idx) => {
    const wardNum = feature?.properties?.wardnum ?? idx + 1;
    const wardName = feature?.properties?.name || `Ward ${wardNum}`;
    const geometry = feature?.geometry || {};
    const cleanCoords = stripZFromCoords(geometry.coordinates);
    const centroid =
      geometry.type === "Polygon"
        ? centroidFromPolygon(cleanCoords)
        : geometry.type === "MultiPolygon"
          ? centroidFromPolygon(cleanCoords?.[0] || [])
          : [73.8567, 18.5204];

    return {
      wardCode: `PMC-W${String(wardNum).padStart(2, "0")}`,
      wardName,
      city: "Pune",
      zone: idx % 3 === 0 ? "North" : idx % 3 === 1 ? "Central" : "South",
      boundary: {
        type: geometry.type === "MultiPolygon" ? "MultiPolygon" : "Polygon",
        coordinates: cleanCoords
      },
      centroid: {
        type: "Point",
        coordinates: [Number(centroid[0]), Number(centroid[1])]
      },
      populationTotal: Math.floor(randomIn(70000, 170000)),
      households: Math.floor(randomIn(18000, 41000)),
      malePopulation: Math.floor(randomIn(35000, 85000)),
      femalePopulation: Math.floor(randomIn(35000, 85000)),
      literacyRate: Number(randomIn(73, 94).toFixed(2)),
      maleLiteracyRate: Number(randomIn(76, 96).toFixed(2)),
      femaleLiteracyRate: Number(randomIn(68, 91).toFixed(2)),
      metadata: {
        seeded: true,
        source: WARD_GEOJSON_URL
      }
    };
  });

  const wards = await WardData.insertMany(wardDocs, { ordered: false });

  const allClimate = wards.flatMap((ward, idx) => buildClimateRecords(ward._id, idx + 1));
  await ClimateHealthRecord.insertMany(allClimate);

  const allReports = wards.slice(0, 24).flatMap((ward, idx) => buildWasteReports(ward, idx + 1));
  await WasteReport.insertMany(allReports);

  await seedUsers(wards[0]._id);

  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify(
      {
        status: "ok",
        source: WARD_GEOJSON_URL,
        wards: wards.length,
        climateRecords: allClimate.length,
        wasteReports: allReports.length,
        demoUsers: ["admin@civic.local / Admin@123", "citizen@civic.local / Citizen@123"]
      },
      null,
      2
    )
  );

  await mongoose.connection.close();
};

run().catch(async (error) => {
  // eslint-disable-next-line no-console
  console.error("Real ward seed failed:", error);
  await mongoose.connection.close();
  process.exit(1);
});
