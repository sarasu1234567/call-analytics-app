import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import sqlite3 from "sqlite3";
import { open } from "sqlite";
import fs from "fs";
import crypto from "crypto";
import { computeAnalytics } from "./src/services/analyticsService";
import { fileURLToPath } from 'url';

import dotenv from "dotenv";
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Database Setup
let db: any;
async function initDb() {
  db = await open({
    filename: './database.sqlite',
    driver: sqlite3.Database
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS batches (
      id TEXT PRIMARY KEY,
      timestamp INTEGER,
      fileName TEXT,
      recordCount INTEGER,
      accountNumber TEXT,
      billingPeriod TEXT
    );

    CREATE TABLE IF NOT EXISTS records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batchId TEXT,
      accountNumber TEXT,
      date TEXT,
      time TEXT,
      to_number TEXT,
      duration INTEGER,
      amount REAL,
      callType TEXT,
      billingPeriod TEXT,
      isAnomaly BOOLEAN,
      anomalyReason TEXT,
      FOREIGN KEY(batchId) REFERENCES batches(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS contacts (
      phoneNumber TEXT PRIMARY KEY,
      name TEXT,
      tags TEXT,
      notes TEXT,
      lastUpdated INTEGER
    );
  `);
}

async function startServer() {
  await initDb();
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));

  // API Endpoints
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/contacts", async (req, res) => {
    const contacts = await db.all("SELECT * FROM contacts");
    res.json(contacts.map((c: any) => ({
      ...c,
      tags: c.tags ? JSON.parse(c.tags) : []
    })));
  });

  app.post("/api/contacts", async (req, res) => {
    const { phoneNumber, name, tags, notes } = req.body;
    if (!phoneNumber) return res.status(400).json({ error: "Phone number required" });
    
    const tagsJson = JSON.stringify(tags || []);
    await db.run(
      "INSERT INTO contacts (phoneNumber, name, tags, notes, lastUpdated) VALUES (?, ?, ?, ?, ?) ON CONFLICT(phoneNumber) DO UPDATE SET name=excluded.name, tags=excluded.tags, notes=excluded.notes, lastUpdated=excluded.lastUpdated",
      [phoneNumber, name, tagsJson, notes, Date.now()]
    );
    res.json({ success: true });
  });

  app.delete("/api/contacts/:phoneNumber", async (req, res) => {
    await db.run("DELETE FROM contacts WHERE phoneNumber = ?", req.params.phoneNumber);
    res.json({ success: true });
  });

  app.get("/api/analytics", async (req, res) => {
    const batchId = req.query.batchId;
    let records;
    if (batchId) {
      records = await db.all("SELECT * FROM records WHERE batchId = ?", batchId);
    } else {
      // If no batchId provided, we can either return all or just the latest.
      // Let's return all if no batchId is specified, or we could require it.
      records = await db.all("SELECT * FROM records");
    }
    const mappedRecords = records.map((r: any) => ({
      ...r,
      to: r.to_number,
      isAnomaly: !!r.isAnomaly
    }));
    const analytics = computeAnalytics(mappedRecords);
    res.json(analytics);
  });

  app.get("/api/records", async (req, res) => {
    const batchId = req.query.batchId;
    let records;
    if (batchId) {
      records = await db.all("SELECT * FROM records WHERE batchId = ?", batchId);
    } else {
      records = await db.all("SELECT * FROM records");
    }
    res.json(records.map((r: any) => ({
      ...r,
      to: r.to_number, // Map back to 'to' for frontend
      isAnomaly: !!r.isAnomaly
    })));
  });

  app.get("/api/batches", async (req, res) => {
    const batches = await db.all("SELECT * FROM batches ORDER BY timestamp DESC");
    res.json(batches);
  });

  app.delete("/api/batches/:id", async (req, res) => {
    await db.run("DELETE FROM batches WHERE id = ?", req.params.id);
    await db.run("DELETE FROM records WHERE batchId = ?", req.params.id);
    res.json({ success: true });
  });

  app.post("/api/clear", async (req, res) => {
    await db.run("DELETE FROM batches");
    await db.run("DELETE FROM records");
    res.json({ success: true });
  });

  app.post("/api/upload", express.json({ limit: '50mb' }), async (req, res) => {
    const { fileName, data } = req.body;
    if (!fileName || !data) {
      return res.status(400).json({ error: "Missing fileName or data" });
    }

    try {
      // Check for existing batch to prevent duplicates
      const existingBatch = await db.get(
        "SELECT id FROM batches WHERE fileName = ? AND accountNumber = ? AND billingPeriod = ?",
        [fileName, data.accountNumber, data.billingPeriod]
      );

      if (existingBatch) {
        return res.status(409).json({ 
          error: "This report has already been uploaded.",
          batchId: existingBatch.id 
        });
      }

      const batchId = crypto.randomUUID();
      
      await db.run(
        "INSERT INTO batches (id, timestamp, fileName, recordCount, accountNumber, billingPeriod) VALUES (?, ?, ?, ?, ?, ?)",
        [batchId, Date.now(), fileName, data.records.length, data.accountNumber, data.billingPeriod]
      );

      for (const r of data.records) {
        await db.run(
          "INSERT INTO records (batchId, accountNumber, date, time, to_number, duration, amount, callType, billingPeriod, isAnomaly, anomalyReason) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [batchId, data.accountNumber, r.date, r.time, r.to, r.duration, r.amount, r.callType, data.billingPeriod, r.isAnomaly ? 1 : 0, r.anomalyReason]
        );
      }

      res.json({ 
        batch: {
          id: batchId,
          timestamp: Date.now(),
          fileName,
          recordCount: data.records.length,
          accountNumber: data.accountNumber,
          billingPeriod: data.billingPeriod
        }
      });
    } catch (err) {
      console.error(`Error saving batch for ${fileName}:`, err);
      res.status(500).json({ error: "Failed to save batch" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
