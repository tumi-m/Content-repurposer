import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import jobRoutes from "./routes/jobs.js";
import webhookRoutes from "./routes/webhook.js";
import { startWorker } from "./worker.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: "5mb" }));

// API routes
app.use("/api/jobs", jobRoutes);
app.use("/api/webhook", webhookRoutes);

// Serve generated asset files
const dataDir = path.join(__dirname, "..", "data", "jobs");
app.use(
  "/assets",
  (req, res, next) => {
    res.set("Cache-Control", "public, max-age=3600");
    next();
  },
  express.static(dataDir)
);

// In production, serve the built React app
const distDir = path.join(__dirname, "..", "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("*", (req, res) => {
    if (!req.path.startsWith("/api") && !req.path.startsWith("/assets")) {
      res.sendFile(path.join(distDir, "index.html"));
    }
  });
}

// Exit early if just setting up the DB
if (process.argv.includes("--setup-only")) {
  console.log("Database initialized successfully.");
  process.exit(0);
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  startWorker();
});
