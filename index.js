const express = require("express");
const multer = require("multer");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const app = express();
app.use(cors());

// Where to store uploads
const UPLOAD_DIR = path.join(__dirname, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Multer storage config
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || ".jpg";
    const safeExt = ext.toLowerCase();
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const mimeOk = (file.mimetype || "").startsWith("image/");
    const extOk = /\.(jpg|jpeg|png|webp|heic)$/i.test(file.originalname || "");
    if (!mimeOk && !extOk) {
      return cb(new Error(`Only image uploads are allowed (mimetype=${file.mimetype})`));
    }
    cb(null, true);
  },
});

// Serve uploaded files publicly (optional)
app.use("/uploads", express.static(UPLOAD_DIR));

// Save metadata in a JSON file (simple demo storage)
const META_FILE = path.join(UPLOAD_DIR, "metadata.json");
function appendMetadata(entry) {
  let data = [];
  if (fs.existsSync(META_FILE)) {
    try {
      data = JSON.parse(fs.readFileSync(META_FILE, "utf8"));
      if (!Array.isArray(data)) data = [];
    } catch {
      data = [];
    }
  }
  data.push(entry);
  fs.writeFileSync(META_FILE, JSON.stringify(data, null, 2), "utf8");
}

// ✅ Upload endpoint
app.post("/upload", upload.single("image"), (req, res) => {
  const description = (req.body.description || "").toString().trim();

  if (!req.file) {
    return res.status(400).json({ ok: false, error: "Missing image file (field name: image)" });
  }

  const entry = {
    id: `${Date.now()}`,
    description,
    filename: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    uploadedAt: new Date().toISOString(),
    // Public URL if you want to view it in browser:
    url: `/uploads/${req.file.filename}`,
  };

  appendMetadata(entry);

  res.json({ ok: true, message: "Uploaded", data: entry });
});

// List uploaded metadata (optional)
app.get("/uploads-list", (_req, res) => {
  if (!fs.existsSync(META_FILE)) return res.json([]);
  try {
    return res.json(JSON.parse(fs.readFileSync(META_FILE, "utf8")));
  } catch {
    return res.json([]);
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ ok: false, error: err.message || "Server error" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});