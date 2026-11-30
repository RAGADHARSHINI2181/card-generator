// server.js
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');

const app = express();

// Security headers
app.use(helmet());

// Rate limiting for POST /api/profile (10 req/min per IP)
const profileLimiter = rateLimit({
  windowMs: 60_000,
  max: 10,
  message: { error: 'Too many requests, try again later.' },
  keyGenerator: (req) => req.ip,
});
app.use('/api/profile', profileLimiter);

// JSON body parsing
app.use(express.json());

// Serve static files from public
app.use(express.static(path.join(__dirname, 'public')));

// Mount profile routes
app.use('/api', require('./routes/profiles'));

// Serve shared card page for /card/:id
app.get('/card/:id', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'card.html'));
});

// Fallback for unknown routes (serve index for a SPA feel)
app.use((req, res, next) => {
  if (req.accepts('html')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  } else {
    next();
  }
});
app.use((req, res, next) => {
  if (req.accepts('html')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  } else {
    next();
  }
});

// JSON error handling
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server listening on http://localhost:${PORT}`));
