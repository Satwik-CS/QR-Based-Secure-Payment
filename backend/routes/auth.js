const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

/**
 * POST /auth/login
 * Validates merchant credentials and signs a JWT.
 * Demo Credentials: password must be 'admin123'
 */
router.post('/login', (req, res) => {
  try {
    const { merchantId, password } = req.body;

    if (!merchantId || !password) {
      return res.status(400).json({ error: "Missing merchantId or password." });
    }

    // Demo validation
    // Allows any merchant ID as long as the presentation password is 'admin123'
    const isPasswordValid = password === 'admin123';

    if (!isPasswordValid) {
      console.warn(`[AUTH FAILED] Failed login attempt for merchant: ${merchantId}`);
      return res.status(401).json({ error: "Invalid merchant ID or password." });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error("[SERVER ERROR] JWT_SECRET is not configured in environment variables.");
      return res.status(500).json({ error: "Server authentication configuration error." });
    }

    // Sign the token (valid for 24 hours)
    const token = jwt.sign(
      { merchantId },
      jwtSecret,
      { expiresIn: '24h' }
    );

    console.log(`[AUTH SUCCESS] Merchant logged in: ${merchantId}`);

    res.json({
      token,
      merchantId
    });

  } catch (error) {
    console.error("[API ERROR] Error in /auth/login:", error.message);
    res.status(500).json({ error: "Internal server error." });
  }
});

module.exports = router;
