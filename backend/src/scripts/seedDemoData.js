import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import { connectDatabase } from "../config/database.js";
import { ClimateHealthRecord, User, WardData, WasteReport } from "../models/index.js";

const centerLat = 18.5204;
const centerLon = 73.8567;

const rowOffsets = [-0.09, -0.03, 0.03, 0.09];
const colOffsets = [-0.09, -0.03, 0.03];
const cellSize = 0.045;

const toPolygon = (lat, lon, halfSize) => ({
  type: "Polygon",
  coordinates: [[
    [lon - halfSize, lat - halfSize],
    [lon + halfSize, lat - halfSize],
    [lon + halfSize, lat + halfSize],
    [lon - halfSize, lat + halfSize],
    [lon - halfSize, lat - halfSize]
  ]]
});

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

const buildWardPayload = () => {
  const wards = [];
  let idx = 1;
  for (const r of rowOffsets) {
    for (const c of colOffsets) {
      const lat = centerLat + r;
      const lon = centerLon + c;
      wards.push({
        wardCode: `PUNE-W${String(idx).padStart(2, "0")}`,
        wardName: `Pune Ward ${idx}`,
        city: "Pune",
        zone: idx <= 4 ? "North" : idx <= 8 ? "Central" : "South",
        boundary: toPolygon(lat, lon, cellSize),
        centroid: { type: "Point", coordinates: [lon, lat] },
        populationTotal: Math.floor(randomIn(65000, 130000)),
        households: Math.floor(randomIn(14000, 28000)),
        malePopulation: Math.floor(randomIn(32000, 64000)),
        femalePopulation: Math.floor(randomIn(32000, 64000)),
        literacyRate: Number(randomIn(76, 93).toFixed(2)),
        maleLiteracyRate: Number(randomIn(79, 95).toFixed(2)),
        femaleLiteracyRate: Number(randomIn(72, 91).toFixed(2)),
        metadata: {
          seeded: true,
          note: "Demo ward geometry generated for local development."
        }
      });
      idx += 1;
    }
  }
  return wards;
};

const buildClimateRecords = (wardId, wardRank) => {
  const monthSeries = monthsBack(8);
  return monthSeries.map(({ year, month }, i) => {
    const seasonal = 1 + (Math.sin((month / 12) * Math.PI * 2) * 0.2);
    const wardAmplifier = 1 + ((wardRank % 4) * 0.12);
    const rainfall = Number((randomIn(55, 210) * seasonal * wardAmplifier).toFixed(2));
    const dengueCases = Math.floor(randomIn(2, 22) * wardAmplifier);
    const malariaCases = Math.floor(randomIn(1, 14) * wardAmplifier);
    const avgAqi = Number((randomIn(72, 210) * (0.85 + i * 0.03)).toFixed(2));
    const maxAqi = Number((avgAqi + randomIn(14, 48)).toFixed(2));
    const diseaseBurden = Number((dengueCases * 1.15 + malariaCases * 0.95 + rainfall * 0.02).toFixed(2));

    return {
      ward: wardId,
      year,
      month,
      periodStart: new Date(year, month - 1, 1),
      periodEnd: new Date(year, month, 0),
      avgAqi,
      maxAqi,
      avgTemperatureC: Number(randomIn(20, 35).toFixed(2)),
      totalRainfallMm: rainfall,
      rainyDays: Math.floor(randomIn(2, 20)),
      dengueCases,
      malariaCases,
      diseaseBurdenIndex: diseaseBurden,
      ingestionNotes: "Seeded demo climate-health record"
    };
  });
};

const buildWasteReports = (ward) => {
  const [lon, lat] = ward.centroid.coordinates;
  return [
    {
      sourceType: "citizen",
      ward: ward._id,
      imageUrl: "https://example.com/demo-report-1.jpg",
      location: { type: "Point", coordinates: [lon + 0.005, lat + 0.004] },
      yoloDetections: ["stagnant water", "plastic waste"],
      confidenceScores: [0.88, 0.73],
      riskScore: 0.79,
      status: "verified",
      description: "Seeded stagnant water near roadside drain."
    },
    {
      sourceType: "camera_feed",
      ward: ward._id,
      imageUrl: "https://example.com/demo-report-2.jpg",
      location: { type: "Point", coordinates: [lon - 0.004, lat - 0.003] },
      yoloDetections: ["mixed garbage"],
      confidenceScores: [0.81],
      riskScore: 0.61,
      status: "pending",
      description: "Seeded overflow waste cluster."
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

  const wardsPayload = buildWardPayload();
  await WardData.deleteMany({});
  await ClimateHealthRecord.deleteMany({});
  await WasteReport.deleteMany({});

  const wards = await WardData.insertMany(wardsPayload);

  const allClimate = wards.flatMap((ward, idx) => buildClimateRecords(ward._id, idx + 1));
  await ClimateHealthRecord.insertMany(allClimate);

  const allReports = wards.slice(0, 6).flatMap((ward) => buildWasteReports(ward));
  await WasteReport.insertMany(allReports);

  await seedUsers(wards[0]._id);

  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify(
      {
        status: "ok",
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
  console.error("Seed failed:", error);
  await mongoose.connection.close();
  process.exit(1);
});
