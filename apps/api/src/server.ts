import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import express from "express";
import http from "node:http";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { Server } from "socket.io";
import { Donation } from "./models/Donation.js";
import { DonationRequest } from "./models/DonationRequest.js";
import { Organization } from "./models/Organization.js";
import { rankReceivers } from "./domain/matching.js";
config({
  path: fileURLToPath(new URL("../../../.env", import.meta.url)),
  override: false,
});
const app = express(),
  server = http.createServer(app),
  io = new Server(server, {
    cors: { origin: process.env.CLIENT_ORIGIN?.split(",") ?? "*" },
  });
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(",") ?? "*" }));
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({ windowMs: 900000, limit: 200 }));
app.get("/health", (_q, r) =>
  r.json({ status: "ok", service: "foodresq-api" }),
);
app.get("/api/donations", async (q, r, n) => {
  try {
    const page = Math.max(1, Number(q.query.page) || 1),
      limit = Math.min(50, Math.max(1, Number(q.query.limit) || 20)),
      filter: any = {
        status: "available",
        safePickupDeadline: { $gt: new Date() },
      };
    if (q.query.category) filter.category = q.query.category;
    const [items, total] = await Promise.all([
      Donation.find(filter)
        .sort({ safePickupDeadline: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Donation.countDocuments(filter),
    ]);
    r.json({ items, total, page, limit });
  } catch (e) {
    n(e);
  }
});
app.get("/api/donations/nearby", async (q, r, n) => {
  try {
    const lon = Number(q.query.lon),
      lat = Number(q.query.lat),
      km = Math.min(100, Math.max(0.5, Number(q.query.km) || 15));
    if (!Number.isFinite(lon) || !Number.isFinite(lat))
      return r
        .status(400)
        .json({
          error: {
            code: "INVALID_COORDINATES",
            message: "Valid lon and lat required",
          },
        });
    const items = await Donation.find({
      status: "available",
      safePickupDeadline: { $gt: new Date() },
      location: {
        $near: {
          $geometry: { type: "Point", coordinates: [lon, lat] },
          $maxDistance: km * 1000,
        },
      },
    })
      .limit(50)
      .lean();
    r.json({ items });
  } catch (e) {
    n(e);
  }
});
app.post("/api/donations", async (q, r, n) => {
  try {
    const b = q.body;
    if (
      !b.donor ||
      !b.foodName ||
      !b.category ||
      !(b.quantity > 0) ||
      !b.unit ||
      !Array.isArray(b.coordinates) ||
      b.coordinates.length !== 2 ||
      new Date(b.safePickupDeadline) <= new Date()
    )
      return r
        .status(400)
        .json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Required donation fields invalid",
          },
        });
    const item = await Donation.create({
      donor: b.donor,
      foodName: b.foodName,
      category: b.category,
      quantity: b.quantity,
      unit: b.unit,
      quantityKg: b.quantityKg,
      safePickupDeadline: b.safePickupDeadline,
      location: { type: "Point", coordinates: b.coordinates },
      storageRequirements: b.storageRequirements ?? [],
      description: b.description ?? "",
    });
    io.emit("donation:published", {
      donationId: item.id,
      foodName: item.foodName,
    });
    r.status(201).json(item);
  } catch (e) {
    n(e);
  }
});
app.get("/api/matching/:donationId", async (req, res, next) => {
  try {
    const donation = await Donation.findById(req.params.donationId).lean();
    if (!donation?.location) {
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "Donation not found" } });
    }
    const organizations = await Organization.find({
      type: { $in: ["receiver", "both"] },
      verified: true,
    }).lean();
    const receivers = organizations.flatMap((organization) => {
      if (!organization.location) return [];
      return [
        {
          organizationId: String(organization._id),
          name: organization.name,
          verified: organization.verified,
          categories: organization.categories as any,
          capacityKg: organization.capacityKg,
          storage: organization.storage,
          location: organization.location.coordinates as [number, number],
        },
      ];
    });
    const matches = rankReceivers(
      {
        location: donation.location.coordinates as [number, number],
        category: donation.category as any,
        quantityKg: donation.quantityKg ?? donation.quantity,
        deadline: donation.safePickupDeadline.toISOString(),
        storage: donation.storageRequirements ?? [],
      },
      receivers,
    );
    res.json({
      matches,
      weights: {
        distance: 0.3,
        quantity: 0.25,
        urgency: 0.2,
        category: 0.15,
        capacity: 0.1,
      },
    });
  } catch (error) {
    next(error);
  }
});
app.post("/api/donations/:id/request", async (q, r, n) => {
  try {
    const b = q.body;
    if (!b.receiver || !(b.quantity > 0))
      return r
        .status(400)
        .json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Receiver and positive quantity required",
          },
        });
    const d = await Donation.findOneAndUpdate(
      {
        _id: q.params.id,
        status: "available",
        safePickupDeadline: { $gt: new Date() },
        $expr: { $gte: ["$quantity", b.quantity] },
      },
      { $set: { status: "requested" } },
      { new: true },
    );
    if (!d)
      return r
        .status(409)
        .json({
          error: {
            code: "DONATION_UNAVAILABLE",
            message: "Expired, reserved or insufficient quantity",
          },
        });
    try {
      const request = await DonationRequest.create({
        donation: d._id,
        receiver: b.receiver,
        quantity: b.quantity,
        message: b.message,
      });
      io.emit("request:created", { requestId: request.id, donationId: d.id });
      r.status(201).json(request);
    } catch (e) {
      await Donation.updateOne(
        { _id: d._id, status: "requested" },
        { $set: { status: "available" } },
      );
      throw e;
    }
  } catch (e: any) {
    if (e?.code === 11000)
      return r
        .status(409)
        .json({
          error: { code: "DUPLICATE_REQUEST", message: "Duplicate request" },
        });
    n(e);
  }
});
app.patch("/api/requests/:id/approve", async (q, r, n) => {
  try {
    const request = await DonationRequest.findOneAndUpdate(
      { _id: q.params.id, status: "pending" },
      { $set: { status: "approved" } },
      { new: true },
    );
    if (!request)
      return r
        .status(409)
        .json({
          error: {
            code: "REQUEST_NOT_PENDING",
            message: "Request no longer pending",
          },
        });
    io.emit("request:approved", {
      requestId: request.id,
      donationId: String(request.donation),
    });
    r.json(request);
  } catch (e) {
    n(e);
  }
});
app.get("/api/analytics", async (_q, r, n) => {
  try {
    const [total, completed, available, organizations, kg] = await Promise.all([
      Donation.countDocuments(),
      Donation.countDocuments({ status: "completed" }),
      Donation.countDocuments({
        status: "available",
        safePickupDeadline: { $gt: new Date() },
      }),
      Organization.countDocuments(),
      Donation.aggregate([
        { $match: { status: "completed" } },
        { $group: { _id: null, kg: { $sum: "$quantityKg" } } },
      ]),
    ]);
    r.json({
      totalDonations: total,
      completedDonations: completed,
      availableDonations: available,
      organizations,
      redistributedKg: kg[0]?.kg ?? 0,
      impactNote: "Donor-entered quantities; not independently verified.",
    });
  } catch (e) {
    n(e);
  }
});
app.use(
  (
    e: any,
    _q: express.Request,
    r: express.Response,
    _n: express.NextFunction,
  ) => {
    console.error(e);
    r.status(500).json({
      error: { code: "INTERNAL_ERROR", message: "Unexpected server error" },
    });
  },
);
const port = Number(process.env.PORT) || 4000;
async function start() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required");
  await mongoose.connect(process.env.MONGODB_URI);
  server.listen(port, () => console.log("FoodResQ API listening on " + port));
}
if (process.env.NODE_ENV !== "test")
  start().catch((e) => {
    console.error(e);
    process.exit(1);
  });
export { app, server, io };
