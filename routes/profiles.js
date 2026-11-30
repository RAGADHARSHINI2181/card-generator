// routes/profiles.js
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { nanoid } = require('nanoid');

// Ensure data folder exists
const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'profiles.json');
if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, JSON.stringify([]));

function loadDB() {
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}
function saveDB(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

// Allowed themes
const ALLOWED_THEMES = ['Ocean', 'Sunset', 'Forest', 'Midnight', 'Minimal'];
// Simple URL validation
const URL_REGEX = /^https?:\/\/.+/i;
// Image extension check
const IMAGE_EXT = /\.(png|jpe?g|gif|svg|webp)(\?.*)?$/i;

async function isImageUrl(url) {
  if (!URL_REGEX.test(url)) return false;
  if (IMAGE_EXT.test(url)) return true;
  // fallback HEAD request (may be blocked in sandbox – catch errors)
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const ct = res.headers.get('content-type') || '';
    return ct.startsWith('image/');
  } catch (_) {
    return false;
  }
}

// CREATE profile
router.post('/profile', async (req, res, next) => {
  try {
    const { name, title, avatar, background, social = {}, tags = [], theme } = req.body;
    if (!name || !title) throw { status: 400, message: 'Name and title are required.' };
    // Validate URLs for social links (optional)
    const socialKeys = ['GitHub', 'LinkedIn', 'Twitter', 'Website'];
    for (const key of socialKeys) {
      const val = social[key];
      if (val && !URL_REGEX.test(val)) {
        throw { status: 400, message: `${key} must be a valid http/https URL.` };
      }
    }
    // Validate avatar/background are images
    const avatarOk = await isImageUrl(avatar);
    const bgOk = await isImageUrl(background);
    if (!avatarOk) throw { status: 400, message: 'Avatar URL must point to an image.' };
    if (!bgOk) throw { status: 400, message: 'Background URL must point to an image.' };
    // Theme allowlist
    if (!ALLOWED_THEMES.includes(theme)) {
      throw { status: 400, message: `Theme must be one of ${ALLOWED_THEMES.join(', ')}` };
    }
    // Tag limit
    if (tags.length > 6) throw { status: 400, message: 'Maximum 6 tags allowed.' };

    const profile = {
      id: nanoid(),
      name,
      title,
      avatar,
      background,
      social,
      tags,
      theme,
      createdAt: new Date().toISOString(),
    };
    const db = loadDB();
    db.push(profile);
    saveDB(db);
    res.status(201).json(profile);
  } catch (e) {
    next(e);
  }
});

// READ single profile
router.get('/profile/:id', (req, res, next) => {
  const db = loadDB();
  const profile = db.find(p => p.id === req.params.id);
  if (!profile) return next({ status: 404, message: 'Profile not found.' });
  res.json(profile);
});

// READ all profiles (gallery)
router.get('/profiles', (req, res) => {
  const db = loadDB();
  const sorted = db.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(sorted);
});

// DELETE profile
router.delete('/profile/:id', (req, res, next) => {
  const db = loadDB();
  const idx = db.findIndex(p => p.id === req.params.id);
  if (idx === -1) return next({ status: 404, message: 'Profile not found.' });
  db.splice(idx, 1);
  saveDB(db);
  res.json({ success: true });
});

module.exports = router;
