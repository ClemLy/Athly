const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const config = require("./config/env");

// --- Importation des routes ---
const authRoutes     = require("./routes/auth.routes");
const userRoutes     = require("./routes/user.routes");
const workoutRoutes  = require("./routes/workout.routes");
const exerciseRoutes = require("./routes/exercise.routes");
const friendRoutes     = require("./routes/friend.routes");
const inventoryRoutes    = require("./routes/inventory.routes");
const groupStreakRoutes   = require("./routes/groupStreak.routes");
const rewardRoutes        = require("./routes/reward.routes");
const referralRoutes      = require("./routes/referral.routes");
const debugRoutes         = require("./routes/debug.routes");
const activityRoutes      = require("./routes/activity.routes");
const weightRoutes        = require("./routes/weight.routes");
const workoutLobbyRoutes  = require("./routes/workoutLobby.routes");
const profileRoutes       = require("./routes/profile.routes");
const cloudRoutes         = require("./routes/cloud.routes");
const moderationRoutes    = require("./routes/moderation.routes");

// --- Importation des middlewares ---
const errorMiddleware = require("./middleware/error.middleware");
const notFoundMiddleware = require("./middleware/not-found.middleware");
const sanitizeMiddleware = require("./middleware/sanitize.middleware");
const { globalLimiter, authLimiter } = require("./middleware/rateLimit.middleware");

const app = express();

// Render/reverse-proxy : nécessaire pour que req.ip soit la vraie IP client
// (sinon le rate-limiting par IP throttlerait tous les clients ensemble).
app.set("trust proxy", 1);

// --- Sécurité des headers HTTP (Helmet) ---
app.use(helmet());

// --- CORS ---
// CORS_ORIGINS (csv) définit l'allowlist. Les requêtes sans header Origin
// (app mobile native, curl, monitoring) ne sont pas soumises à CORS.
// Sans variable définie : comportement permissif (dev) + warning en prod.
const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

if (allowedOrigins.length === 0 && config.nodeEnv === "production") {
  console.warn("[CORS] CORS_ORIGINS non définie : CORS permissif en production.");
}

app.use(cors(
  allowedOrigins.length > 0
    ? {
        origin: (origin, callback) => {
          if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
          const err = new Error("Origine non autorisée par la politique CORS.");
          err.code = "CORS_FORBIDDEN";
          return callback(err);
        },
        // Le front n'utilise que l'en-tête Authorization (pas de cookie) :
        // inutile d'autoriser l'envoi de credentials cross-origin.
        credentials: false,
        maxAge: 600,
      }
    : {}
));

// --- Parsing avec limite de payload (anti-DoS par gros body) ---
// 512 ko suffisent largement à la plus grosse séance (50 exercices x 50 séries).
// Pas de parseur urlencoded : l'API ne reçoit que du JSON.
app.use(express.json({ limit: "512kb" }));

// --- Assainissement anti-injection NoSQL (après parsing, avant les routes) ---
app.use(sanitizeMiddleware);

// --- Logs d'accès (désactivés pendant les tests) ---
// Sans les paramètres de requête : la recherche d'un ami y met son pseudo.
morgan.token("url", (req) => (req.originalUrl || req.url).split("?")[0]);
if (config.nodeEnv !== "test") {
  app.use(morgan(config.nodeEnv === "production" ? "combined" : "dev"));
}

// --- Réponses API jamais mises en cache par les intermédiaires ---
// (données utilisateur derrière auth — le cache offline est géré côté client)
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// --- Rate limiting ---
app.use("/api", globalLimiter);
app.use("/api/auth", authLimiter);

// Route de santé pour le CI/CD et le monitoring (n'expose aucune info interne)
app.get("/health", (req, res) => {
  res.status(200).json({ status: "OK" });
});

// Sonde de disponibilité : vérifie aussi que la base répond. Même réponse
// minimale que /health, sans détail sur la cause d'un échec.
const READY_TIMEOUT_MS = 3000;
app.get("/health/ready", async (req, res) => {
  let timer;
  try {
    if (mongoose.connection.readyState !== 1) throw new Error("db not connected");
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("db ping timeout")), READY_TIMEOUT_MS);
    });
    await Promise.race([mongoose.connection.db.admin().ping(), timeout]);
    res.status(200).json({ status: "OK" });
  } catch (_) {
    res.status(503).json({ status: "UNAVAILABLE" });
  } finally {
    clearTimeout(timer);
  }
});

// --- Routes ---
app.use("/api/auth",      authRoutes);
app.use("/api/users",     userRoutes);
app.use("/api/workouts",  workoutRoutes);
app.use("/api/exercises", exerciseRoutes);
app.use("/api/friends",    friendRoutes);
app.use("/api/inventory",  inventoryRoutes);
app.use("/api/groups",     groupStreakRoutes);
app.use("/api/rewards",    rewardRoutes);
app.use("/api/referral",   referralRoutes);
app.use("/api/moderation", moderationRoutes);
app.use("/api/debug",      debugRoutes);
app.use("/api/activity",   activityRoutes);
app.use("/api/weight",     weightRoutes);
app.use("/api/lobby",      workoutLobbyRoutes);
app.use("/api/profile",    profileRoutes);
app.use("/api/cloud",      cloudRoutes);

// --- Gestion des erreurs ---
// Route 404
app.use(notFoundMiddleware);

// Middleware d'erreurs
app.use(errorMiddleware);

module.exports = app;
