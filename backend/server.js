// server.js
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");
const axios = require("axios");

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MySQL connection
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "tejas",
  database: "donatehub",
});

db.connect((err) => {
  if (err) console.error("❌ DB connection error:", err);
  else console.log("✅ Connected to MySQL database!");
});

// ----------------------
// Test route
// ----------------------
app.get("/", (req, res) => {
  res.send("Backend is running!");
});

// ==================================================
// USER ROUTES
// ==================================================
app.post("/register", (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.json({ success: false, message: "All fields are required." });

  const query = "INSERT INTO users (name, email, password) VALUES (?, ?, ?)";
  db.query(query, [name, email, password], (err, result) => {
    if (err) {
      if (err.code === "ER_DUP_ENTRY")
        return res.json({ success: false, message: "Email already registered." });
      return res.json({ success: false, message: err.message });
    }
    res.json({ success: true, userId: result.insertId });
  });
});

app.post("/login", (req, res) => {
  const { email, password } = req.body;
  const query = "SELECT * FROM users WHERE email = ? AND password = ?";
  db.query(query, [email, password], (err, results) => {
    if (err) return res.json({ success: false, message: err.message });
    if (results.length === 0)
      return res.json({ success: false, message: "Invalid credentials" });
    res.json({ success: true, user: results[0] });
  });
});

// ==================================================
// NGO ROUTES
// ==================================================
app.post("/ngo/register", (req, res) => {
  const { name, email, password, phone, address, description } = req.body;
  if (!name || !email || !password || !phone || !address)
    return res.json({ success: false, message: "All required fields are needed." });

  const query = `
    INSERT INTO ngos (name, email, password, phone, address, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  db.query(query, [name, email, password, phone, address, description], (err, result) => {
    if (err) {
      if (err.code === "ER_DUP_ENTRY")
        return res.json({ success: false, message: "NGO already registered." });
      return res.json({ success: false, message: err.message });
    }
    res.json({ success: true, ngoId: result.insertId });
  });
});

app.post("/ngo/login", (req, res) => {
  const { email, password } = req.body;
  const query = "SELECT * FROM ngos WHERE email = ? AND password = ?";
  db.query(query, [email, password], (err, results) => {
    if (err) return res.json({ success: false, message: err.message });
    if (results.length === 0)
      return res.json({ success: false, message: "Invalid credentials" });
    res.json({ success: true, ngo: results[0] });
  });
});

app.get("/ngos", (req, res) => {
  const query = "SELECT id, name FROM ngos";
  db.query(query, (err, results) => {
    if (err) return res.json({ success: false, message: err.message });
    res.json({ success: true, ngos: results });
  });
});

// ==================================================
// DONATIONS
// ==================================================
// ==================================================
// DONATIONS (with image upload)
// ==================================================
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

// Multer setup for file upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  },
});
const upload = multer({ storage });

// ✅ Updated donation route
app.post("/donate", upload.single("photo"), (req, res) => {
  const { user_id, category, quantity, address, notes, ngo_id } = req.body;
  const photo = req.file ? req.file.filename : null;

  if (!user_id || !category || !quantity || !address || !ngo_id)
    return res.json({ success: false, message: "All required fields are needed." });

  const query = `
    INSERT INTO donations (user_id, category, quantity, address, notes, ngo_id, photo)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;
  db.query(
    query,
    [user_id, category, quantity, address, notes || null, ngo_id, photo],
    (err) => {
      if (err) return res.json({ success: false, message: err.message });
      res.json({ success: true, message: "Donation submitted successfully!" });
    }
  );
});

// ✅ Serve uploaded images
app.use("/uploads", express.static(path.join(__dirname, "uploads")));


// ==================================================
// VOLUNTEER JOIN NGO
// ==================================================
app.post("/api/join-ngo", (req, res) => {
  let { userId, ngoId } = req.body;
  userId = parseInt(userId);
  ngoId = parseInt(ngoId);

  console.log("🧭 Inserting volunteer request with:", { userId, ngoId });

  if (isNaN(userId) || isNaN(ngoId))
    return res.status(400).json({ success: false, message: "Invalid userId or ngoId" });

  const checkQuery = "SELECT * FROM volunteer_requests WHERE user_id = ? AND ngo_id = ?";
  db.query(checkQuery, [userId, ngoId], (err, results) => {
    if (err) {
      console.error("Error checking request:", err);
      return res.status(500).json({ success: false, message: "Database error while checking request." });
    }

    if (results.length > 0)
      return res.json({ success: false, message: "Request already sent to this NGO." });

    const insertQuery = `
      INSERT INTO volunteer_requests (user_id, ngo_id, status, created_at)
      VALUES (?, ?, 'Pending', NOW())
    `;
    db.query(insertQuery, [userId, ngoId], (err2) => {
      if (err2) {
        console.error("Error inserting volunteer request:", err2);
        return res.status(500).json({ success: false, message: "Failed to send request." });
      }
      console.log("✅ Volunteer request saved successfully!");
      res.json({ success: true, message: "Volunteer request sent successfully!" });
    });
  });
});

// NGO views volunteer requests
app.get("/ngo/:id/volunteer-requests", (req, res) => {
  const ngoId = parseInt(req.params.id);
  const query = `
    SELECT vr.id, u.name AS user_name, u.email AS user_email, vr.status, vr.created_at
    FROM volunteer_requests vr
    JOIN users u ON vr.user_id = u.id
    WHERE vr.ngo_id = ?
    ORDER BY vr.created_at DESC
  `;
  db.query(query, [ngoId], (err, results) => {
    if (err) return res.status(500).json({ success: false, message: err.message });
    res.json({ success: true, requests: results });
  });
});

// NGO updates request status
app.put("/volunteer/:id/status", (req, res) => {
  const { status } = req.body;
  const requestId = req.params.id;

  if (!status || !["Approved", "Rejected"].includes(status))
    return res.status(400).json({ success: false, message: "Invalid status value." });

  const query = "UPDATE volunteer_requests SET status = ? WHERE id = ?";
  db.query(query, [status, requestId], (err) => {
    if (err) return res.status(500).json({ success: false, message: err.message });

    if (status === "Approved") {
      const fetch = "SELECT user_id, ngo_id FROM volunteer_requests WHERE id = ?";
      db.query(fetch, [requestId], (err2, data) => {
        if (!err2 && data.length > 0) {
          const { user_id, ngo_id } = data[0];
          const insert = `
            INSERT IGNORE INTO volunteers (user_id, ngo_id, joined_at)
            VALUES (?, ?, NOW())
          `;
          db.query(insert, [user_id, ngo_id], (err3) => {
            if (err3) console.error("Volunteer insert error:", err3);
          });
        }
      });
    }

    res.json({ success: true, message: `Volunteer request ${status.toLowerCase()} successfully!` });
  });
});

// NGO views volunteers
app.get("/ngo/:id/volunteers", (req, res) => {
  const ngoId = parseInt(req.params.id);
  const query = `
    SELECT v.id, u.name AS volunteer_name, u.email AS volunteer_email, v.joined_at
    FROM volunteers v
    JOIN users u ON v.user_id = u.id
    WHERE v.ngo_id = ?
    ORDER BY v.joined_at DESC
  `;
  db.query(query, [ngoId], (err, results) => {
    if (err) return res.status(500).json({ success: false, message: err.message });
    res.json({ success: true, volunteers: results });
  });
});
// ✅ Get list of NGOs for Join NGO page
app.get("/api/ngos", (req, res) => {
  const query = "SELECT id, name, description FROM ngos";
  db.query(query, (err, results) => {
    if (err) {
      console.error("Error fetching NGOs:", err);
      return res.status(500).json({ success: false, message: "Failed to fetch NGOs." });
    }
    res.json(results);
  });
});
// ✅ Get NGO statistics (donations, volunteers, pending)
app.get("/ngo/:id/stats", async (req, res) => {
  try {
    const ngoId = req.params.id;

    // Total approved donations
    const [donationsResult] = await db.query(
      "SELECT COUNT(*) AS totalDonations FROM donations WHERE ngo_id = ? AND status = 'Approved'",
      [ngoId]
    );

    // Pending donations
    const [pendingResult] = await db.query(
      "SELECT COUNT(*) AS pending FROM donations WHERE ngo_id = ? AND status = 'Pending'",
      [ngoId]
    );

    // Active volunteers
    const [volunteerResult] = await db.query(
      "SELECT COUNT(*) AS volunteers FROM volunteer_requests WHERE ngo_id = ? AND status = 'Approved'",
      [ngoId]
    );

    res.json({
      success: true,
      totalDonations: donationsResult[0].totalDonations,
      pending: pendingResult[0].pending,
      volunteers: volunteerResult[0].volunteers,
    });
  } catch (err) {
    console.error("Error fetching NGO stats:", err);
    res.status(500).json({ success: false, message: "Server error fetching stats." });
  }
});
// ✅ Get all donations for a specific user
app.get("/donations", (req, res) => {
  const userId = req.query.userId;

  if (!userId) {
    return res.json({ success: false, message: "Missing user ID" });
  }

  const query = `
    SELECT id, category, quantity, status, created_at, photo
    FROM donations
    WHERE user_id = ?
    ORDER BY created_at DESC
  `;

  db.query(query, [userId], (err, results) => {
    if (err) {
      console.error("Error fetching donations:", err);
      return res.json({ success: false, message: err.message });
    }

    res.json({ success: true, donations: results });
  });
});

// ==================================================
// START SERVER
// ==================================================
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
