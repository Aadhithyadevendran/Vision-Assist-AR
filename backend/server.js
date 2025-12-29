const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const multer = require("multer");
const Tesseract = require("tesseract.js");

const path = require("path");
const fs = require("fs");
const axios = require("axios");
const mongoose = require("mongoose");
const twilio = require("twilio");
const { GoogleGenerativeAI } = require("@google/generative-ai");

dotenv.config();
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});
const upload = multer({ storage });

// Create uploads folder if not exists
if (!fs.existsSync("uploads")) {
  fs.mkdirSync("uploads");
  console.log("[INFO] uploads folder created");
}

// Twilio Client Setup
let twilioClient = null;
if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
  twilioClient = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
  );
  console.log("✅ Twilio client initialized");
} else {
  console.log(
    "⚠️  Twilio credentials not found. SOS alerts will be simulated."
  );
}

// MongoDB Connection
if (process.env.MONGODB_URI) {
  mongoose
    .connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    })
    .then(() => console.log("✅ MongoDB connected successfully"))
    .catch((err) => console.error("❌ MongoDB connection error:", err));
} else {
  console.log(
    "⚠️  MongoDB URI not found. Face recognition will use in-memory storage."
  );
}

// Face Recognition Schema
const faceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  faceDescriptor: { type: Array, required: true },
  timestamp: { type: Date, default: Date.now },
  userId: { type: String, default: "default_user" },
  imageUrl: { type: String },
});

const Face = mongoose.model("Face", faceSchema);

// Emergency Contact Schema
const emergencyContactSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  name: { type: String, required: true },
  phone: { type: String, required: true },
  relationship: { type: String },
  isPrimary: { type: Boolean, default: false },
  timestamp: { type: Date, default: Date.now },
});

const EmergencyContact = mongoose.model(
  "EmergencyContact",
  emergencyContactSchema
);

// SOS Alert Log Schema
const sosAlertSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  location: {
    lat: Number,
    lng: Number,
  },
  timestamp: { type: Date, default: Date.now },
  status: { type: String, default: "sent" },
  contactsNotified: [String],
  message: String,
});

const SOSAlert = mongoose.model("SOSAlert", sosAlertSchema);

// In-memory fallback storage
let inMemoryFaces = [];
let inMemoryContacts = [];
let inMemorySOSAlerts = [];

// ✅ ENVIRONMENT VARIABLE CHECKS
console.log("=====================================");
console.log("🔧 ENVIRONMENT CONFIGURATION STATUS");
console.log("-------------------------------------");

if (process.env.PORT) {
  console.log(`✅ PORT loaded from .env → ${process.env.PORT}`);
} else {
  console.log("⚠️  PORT not found in .env, using default 5000");
}

if (process.env.MONGODB_URI) {
  console.log("✅ MONGODB_URI loaded successfully");
} else {
  console.log("❌ MONGODB_URI missing in .env - using in-memory storage");
}

if (process.env.GOOGLE_MAPS_API_KEY) {
  console.log("✅ GOOGLE_MAPS_API_KEY loaded successfully");
} else {
  console.log("❌ GOOGLE_MAPS_API_KEY missing in .env");
}

if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
  console.log("✅ TWILIO credentials loaded successfully");
} else {
  console.log("❌ TWILIO credentials missing in .env");
}

console.log("=====================================");

// Routes
app.get("/", (req, res) => {
  res.json({ message: "Aadhithya VisionAssist AR Backend API" });
});

// Get Google Maps API Key endpoint
app.get("/api/maps-key", (req, res) => {
  try {
    if (!process.env.GOOGLE_MAPS_API_KEY) {
      return res.status(500).json({
        success: false,
        error: "Google Maps API key not configured",
      });
    }
    res.json({
      success: true,
      apiKey: process.env.GOOGLE_MAPS_API_KEY,
    });
  } catch (error) {
    console.error("[ERROR] Maps Key:", error.message);
    res.status(500).json({ error: error.message });
  }
});
app.post("/api/detect-currency", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: "Image required" });
    }

    const {
      data: { text },
    } = await Tesseract.recognize(req.file.path, "eng");

    const cleanText = text.replace(/\s+/g, " ").toLowerCase();

    let denomination = null;

    if (cleanText.includes("2000")) denomination = 2000;
    else if (cleanText.includes("500")) denomination = 500;
    else if (cleanText.includes("200")) denomination = 200;
    else if (cleanText.includes("100")) denomination = 100;
    else if (cleanText.includes("50")) denomination = 50;
    else if (cleanText.includes("20")) denomination = 20;
    else if (cleanText.includes("10")) denomination = 10;

    if (!denomination) {
      return res.json({
        success: true,
        result: {
          currency: "INR",
          denomination: null,
          confidence: 40,
        },
      });
    }

    res.json({
      success: true,
      result: {
        currency: "INR",
        denomination,
        confidence: 90,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Detection failed" });
  }
});

// 🔎 Geocode using Nominatim (backend-safe)
app.get("/api/geocode", async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.status(400).json({ error: "Query missing" });

    const response = await axios.get(
      "https://nominatim.openstreetmap.org/search",
      {
        params: {
          format: "json",
          q,
          limit: 1,
        },
        headers: {
          "User-Agent": "VisionAssistAR/1.0 (education project)",
        },
      }
    );

    res.json(response.data);
  } catch (err) {
    res.status(500).json({ error: "Geocoding failed" });
  }
});

// ========================================
// EMERGENCY CONTACT ENDPOINTS
// ========================================

// Add emergency contact
app.post("/api/emergency-contacts", async (req, res) => {
  try {
    const { userId, name, phone, relationship, isPrimary } = req.body;

    if (!name || !phone) {
      return res.status(400).json({
        success: false,
        error: "Name and phone are required",
      });
    }

    console.log(`[API] /api/emergency-contacts → Adding contact: ${name}`);

    if (mongoose.connection.readyState === 1) {
      const newContact = new EmergencyContact({
        userId: userId || "default_user",
        name,
        phone,
        relationship: relationship || "Emergency Contact",
        isPrimary: isPrimary || false,
      });

      await newContact.save();

      res.json({
        success: true,
        message: "Emergency contact added successfully",
        contact: {
          id: newContact._id,
          name: newContact.name,
          phone: newContact.phone,
          relationship: newContact.relationship,
          isPrimary: newContact.isPrimary,
        },
      });
    } else {
      // In-memory fallback
      const newContact = {
        id: Date.now().toString(),
        userId: userId || "default_user",
        name,
        phone,
        relationship: relationship || "Emergency Contact",
        isPrimary: isPrimary || false,
        timestamp: new Date(),
      };

      inMemoryContacts.push(newContact);

      res.json({
        success: true,
        message: "Emergency contact added successfully (in-memory)",
        contact: newContact,
      });
    }
  } catch (error) {
    console.error("[ERROR] Add Emergency Contact:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Get emergency contacts
app.get("/api/emergency-contacts", async (req, res) => {
  try {
    const { userId } = req.query;
    console.log(
      `[API] /api/emergency-contacts → Fetching contacts for user: ${
        userId || "default_user"
      }`
    );

    if (mongoose.connection.readyState === 1) {
      const contacts = await EmergencyContact.find({
        userId: userId || "default_user",
      }).sort({ isPrimary: -1, timestamp: -1 });

      res.json({
        success: true,
        contacts: contacts.map((c) => ({
          id: c._id,
          name: c.name,
          phone: c.phone,
          relationship: c.relationship,
          isPrimary: c.isPrimary,
        })),
      });
    } else {
      // In-memory fallback
      const filtered = inMemoryContacts.filter(
        (c) => c.userId === (userId || "default_user")
      );
      res.json({
        success: true,
        contacts: filtered,
      });
    }
  } catch (error) {
    console.error("[ERROR] Get Emergency Contacts:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Delete emergency contact
app.delete("/api/emergency-contacts/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`[API] /api/emergency-contacts/${id} → Deleting contact`);

    if (mongoose.connection.readyState === 1) {
      await EmergencyContact.findByIdAndDelete(id);
      res.json({
        success: true,
        message: "Emergency contact deleted successfully",
      });
    } else {
      // In-memory fallback
      inMemoryContacts = inMemoryContacts.filter((c) => c.id !== id);
      res.json({
        success: true,
        message: "Emergency contact deleted successfully (in-memory)",
      });
    }
  } catch (error) {
    console.error("[ERROR] Delete Emergency Contact:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// ========================================
// SOS ALERT ENDPOINTS
// ========================================

// Send SOS Alert
app.post("/api/emergency-sos", async (req, res) => {
  try {
    const { location, userId, message } = req.body;
    const user = userId || "default_user";

    console.log(
      `[ALERT] 🚨 SOS triggered by User: ${user} at ${JSON.stringify(location)}`
    );

    // Get emergency contacts
    let contacts = [];
    if (mongoose.connection.readyState === 1) {
      contacts = await EmergencyContact.find({ userId: user }).sort({
        isPrimary: -1,
      });
    } else {
      contacts = inMemoryContacts.filter((c) => c.userId === user);
    }

    // If no contacts in DB, use environment variables
    if (contacts.length === 0) {
      const envContacts = [];
      if (process.env.EMERGENCY_CONTACT_1) {
        envContacts.push({
          phone: process.env.EMERGENCY_CONTACT_1,
          name: "Emergency Contact 1",
        });
      }
      if (process.env.EMERGENCY_CONTACT_2) {
        envContacts.push({
          phone: process.env.EMERGENCY_CONTACT_2,
          name: "Emergency Contact 2",
        });
      }
      contacts = envContacts;
    }

    if (contacts.length === 0) {
      return res.json({
        success: false,
        error: "No emergency contacts configured",
      });
    }

    // Prepare location details with Google Maps link
    let locationInfo = "Location unavailable";
    let mapsUrl = "";

    if (location && location.lat && location.lng) {
      // Create Google Maps URL with exact coordinates
      mapsUrl = `https://www.google.com/maps?q=${location.lat},${location.lng}`;

      // Try to get address using reverse geocoding
      try {
        const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${location.lat},${location.lng}&key=${process.env.GOOGLE_MAPS_API_KEY}`;
        const geocodeResponse = await axios.get(geocodeUrl);

        if (
          geocodeResponse.data.status === "OK" &&
          geocodeResponse.data.results.length > 0
        ) {
          const address = geocodeResponse.data.results[0].formatted_address;
          locationInfo = `${address}\n\nExact coordinates: ${location.lat.toFixed(
            6
          )}, ${location.lng.toFixed(6)}\n\nView on map: ${mapsUrl}`;
        } else {
          locationInfo = `Coordinates: ${location.lat.toFixed(
            6
          )}, ${location.lng.toFixed(6)}\n\nView on map: ${mapsUrl}`;
        }
      } catch (geocodeError) {
        console.error("Geocoding error:", geocodeError.message);
        locationInfo = `Coordinates: ${location.lat.toFixed(
          6
        )}, ${location.lng.toFixed(6)}\n\nView on map: ${mapsUrl}`;
      }
    }

    // Prepare comprehensive SOS message with location
    let sosMessage = "SOS! I need help.";

    if (location && location.lat && location.lng) {
      sosMessage = `SOS! I need help.\nLocation: ${location.lat.toFixed(
        4
      )}, ${location.lng.toFixed(4)}`;
    }

    const notifiedContacts = [];
    const errors = [];

    // Send SMS to each contact
    for (const contact of contacts) {
      try {
        if (twilioClient && process.env.TWILIO_PHONE_NUMBER) {
          const messageResult = await twilioClient.messages.create({
            body: sosMessage,
            from: process.env.TWILIO_PHONE_NUMBER,
            to: contact.phone,
          });
          notifiedContacts.push(contact.phone);
          console.log(
            `✅ SMS sent to ${contact.name} (${contact.phone}) - Message SID: ${messageResult.sid}`
          );
        } else {
          // Simulation mode
          notifiedContacts.push(contact.phone);
          console.log(
            `📱 [SIMULATED] SMS to ${contact.name} (${contact.phone}):`
          );
          console.log(sosMessage);
          console.log("---");
        }
      } catch (smsError) {
        console.error(
          `❌ Failed to send SMS to ${contact.phone}:`,
          smsError.message
        );
        errors.push({ phone: contact.phone, error: smsError.message });
      }
    }

    // Log SOS alert
    if (mongoose.connection.readyState === 1) {
      const sosLog = new SOSAlert({
        userId: user,
        location: location,
        message: sosMessage,
        contactsNotified: notifiedContacts,
        status: notifiedContacts.length > 0 ? "sent" : "failed",
      });
      await sosLog.save();
    } else {
      inMemorySOSAlerts.push({
        id: Date.now().toString(),
        userId: user,
        location: location,
        message: sosMessage,
        contactsNotified: notifiedContacts,
        status: notifiedContacts.length > 0 ? "sent" : "failed",
        timestamp: new Date(),
      });
    }

    res.json({
      success: true,
      message: `SOS alert sent to ${notifiedContacts.length} contact(s)`,
      contactsNotified: notifiedContacts.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("[ERROR] SOS Alert:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Get SOS history
app.get("/api/emergency-sos/history", async (req, res) => {
  try {
    const { userId } = req.query;
    const user = userId || "default_user";

    console.log(
      `[API] /api/emergency-sos/history → Fetching for user: ${user}`
    );

    if (mongoose.connection.readyState === 1) {
      const alerts = await SOSAlert.find({ userId: user })
        .sort({ timestamp: -1 })
        .limit(50);

      res.json({
        success: true,
        alerts: alerts.map((a) => ({
          id: a._id,
          location: a.location,
          timestamp: a.timestamp,
          status: a.status,
          contactsNotified: a.contactsNotified.length,
          message: a.message,
        })),
      });
    } else {
      // In-memory fallback
      const filtered = inMemorySOSAlerts.filter((a) => a.userId === user);
      res.json({
        success: true,
        alerts: filtered,
      });
    }
  } catch (error) {
    console.error("[ERROR] Get SOS History:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// ========================================
// FACE RECOGNITION ENDPOINTS
// ========================================

// Register a new face
app.post("/api/faces/register", async (req, res) => {
  try {
    const { name, faceDescriptor, userId, imageUrl } = req.body;

    if (!name || !faceDescriptor) {
      return res.status(400).json({
        success: false,
        error: "Name and face descriptor are required",
      });
    }

    console.log(`[API] /api/faces/register → Registering face for: ${name}`);

    if (mongoose.connection.readyState === 1) {
      const newFace = new Face({
        name,
        faceDescriptor,
        userId: userId || "default_user",
        imageUrl: imageUrl || null,
      });

      await newFace.save();

      res.json({
        success: true,
        message: "Face registered successfully",
        face: {
          id: newFace._id,
          name: newFace.name,
          timestamp: newFace.timestamp,
        },
      });
    } else {
      const newFace = {
        id: Date.now().toString(),
        name,
        faceDescriptor,
        userId: userId || "default_user",
        imageUrl: imageUrl || null,
        timestamp: new Date(),
      };

      inMemoryFaces.push(newFace);

      res.json({
        success: true,
        message: "Face registered successfully (in-memory)",
        face: {
          id: newFace.id,
          name: newFace.name,
          timestamp: newFace.timestamp,
        },
      });
    }
  } catch (error) {
    console.error("[ERROR] Face Registration:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Get all registered faces
app.get("/api/faces", async (req, res) => {
  try {
    const { userId } = req.query;
    console.log(
      `[API] /api/faces → Fetching faces for user: ${userId || "all"}`
    );

    if (mongoose.connection.readyState === 1) {
      const query = userId ? { userId } : {};
      const faces = await Face.find(query)
        .select("-faceDescriptor")
        .sort({ timestamp: -1 });

      res.json({
        success: true,
        faces: faces.map((f) => ({
          id: f._id,
          name: f.name,
          timestamp: f.timestamp,
          imageUrl: f.imageUrl,
        })),
      });
    } else {
      const filtered = userId
        ? inMemoryFaces.filter((f) => f.userId === userId)
        : inMemoryFaces;

      res.json({
        success: true,
        faces: filtered.map((f) => ({
          id: f.id,
          name: f.name,
          timestamp: f.timestamp,
          imageUrl: f.imageUrl,
        })),
      });
    }
  } catch (error) {
    console.error("[ERROR] Get Faces:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Get face descriptors for recognition
app.get("/api/faces/descriptors", async (req, res) => {
  try {
    const { userId } = req.query;
    console.log(
      `[API] /api/faces/descriptors → Fetching descriptors for user: ${
        userId || "all"
      }`
    );

    if (mongoose.connection.readyState === 1) {
      const query = userId ? { userId } : {};
      const faces = await Face.find(query);

      res.json({
        success: true,
        faces: faces.map((f) => ({
          id: f._id,
          name: f.name,
          descriptor: f.faceDescriptor,
        })),
      });
    } else {
      const filtered = userId
        ? inMemoryFaces.filter((f) => f.userId === userId)
        : inMemoryFaces;

      res.json({
        success: true,
        faces: filtered.map((f) => ({
          id: f.id,
          name: f.name,
          descriptor: f.faceDescriptor,
        })),
      });
    }
  } catch (error) {
    console.error("[ERROR] Get Descriptors:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Delete a registered face
app.delete("/api/faces/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`[API] /api/faces/${id} → Deleting face`);

    if (mongoose.connection.readyState === 1) {
      await Face.findByIdAndDelete(id);
      res.json({
        success: true,
        message: "Face deleted successfully",
      });
    } else {
      inMemoryFaces = inMemoryFaces.filter((f) => f.id !== id);
      res.json({
        success: true,
        message: "Face deleted successfully (in-memory)",
      });
    }
  } catch (error) {
    console.error("[ERROR] Delete Face:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// ========================================
// NAVIGATION ENDPOINTS
// ========================================

// Safe Route endpoint
app.post("/api/safe-route", async (req, res) => {
  try {
    const { origin, destination } = req.body;
    console.log(
      `[API] /api/safe-route → Origin: ${JSON.stringify(
        origin
      )} → Destination: ${destination}`
    );

    if (!process.env.GOOGLE_MAPS_API_KEY) {
      return res.status(500).json({
        success: false,
        error: "Google Maps API key not configured",
      });
    }

    const originStr = `${origin.lat},${origin.lng}`;
    const directionsUrl = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(
      originStr
    )}&destination=${encodeURIComponent(destination)}&key=${
      process.env.GOOGLE_MAPS_API_KEY
    }&mode=walking`;

    console.log("[API] Calling Google Directions API...");
    const response = await axios.get(directionsUrl);

    if (response.data.status === "OK" && response.data.routes.length > 0) {
      const route = response.data.routes[0];
      const leg = route.legs[0];

      const steps = leg.steps.map((step) => {
        return step.html_instructions.replace(/<[^>]*>/g, "");
      });

      const safetyScore = calculateSafetyScore(route);

      res.json({
        success: true,
        route: {
          origin: originStr,
          destination: leg.end_address,
          distance: leg.distance.text,
          duration: leg.duration.text,
          safetyScore: safetyScore,
          steps: steps,
          polyline: route.overview_polyline.points,
          startLocation: leg.start_location,
          endLocation: leg.end_location,
        },
      });
    } else {
      console.error("[ERROR] Google API Status:", response.data.status);
      res.json({
        success: false,
        error: response.data.status,
        message: "Could not find route. Please check the destination address.",
      });
    }
  } catch (error) {
    console.error("[ERROR] Safe Route:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

function calculateSafetyScore(route) {
  let score = 75;
  const leg = route.legs[0];
  const durationMinutes = leg.duration.value / 60;

  if (durationMinutes < 15) score += 10;
  if (durationMinutes > 45) score -= 10;

  return Math.max(50, Math.min(95, score));
}

// Start server
app.listen(PORT, () => {
  console.log(`[SERVER] Aadhithya VisionAssist AR running on port ${PORT}`);
});
