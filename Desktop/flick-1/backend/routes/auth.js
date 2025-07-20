const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
require('dotenv').config();

const router = express.Router();

// Email transporter setup
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Register route (with email verification)
router.post('/register', [
  body('username').isLength({ min: 3, max: 100 }).trim().escape(),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6, max: 100 })
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: 'Invalid input', errors: errors.array() });
  }
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ message: 'All fields are required.' });
  }
  try {
    const [user] = await pool.query('SELECT * FROM Users WHERE email = ?', [email]);
    if (user.length > 0) {
      return res.status(409).json({ message: 'Email already registered.' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const verificationToken = crypto.randomBytes(32).toString('hex');
    await pool.query('INSERT INTO Users (username, email, password, status, is_verified, verification_token) VALUES (?, ?, ?, ?, ?, ?)', [username, email, hashedPassword, 'offline', 0, verificationToken]);
    // Send verification email
    const verifyUrl = `http://localhost:5000/api/auth/verify-email?token=${verificationToken}`;
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Verify your Flick account',
      text: `Hi ${username},\n\nPlease verify your Flick account by clicking the link: ${verifyUrl}`,
    });
    res.status(201).json({ message: 'User registered. Please check your email to verify your account.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Email verification endpoint
router.get('/verify-email', async (req, res) => {
  const { token } = req.query;
  if (!token) return res.status(400).send('Invalid or missing token.');
  try {
    const [user] = await pool.query('SELECT * FROM Users WHERE verification_token = ?', [token]);
    if (user.length === 0) return res.status(400).send('Invalid or expired token.');
    await pool.query('UPDATE Users SET is_verified = 1, verification_token = NULL WHERE id = ?', [user[0].id]);
    res.send('Email verified! You can now log in.');
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error.');
  }
});

// Forgot password endpoint
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: 'Email is required.' });
  try {
    const [user] = await pool.query('SELECT * FROM Users WHERE email = ?', [email]);
    if (user.length === 0) return res.status(404).json({ message: 'User not found.' });
    const resetToken = crypto.randomBytes(32).toString('hex');
    const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now
    await pool.query('UPDATE Users SET reset_token = ?, reset_token_expiry = ? WHERE id = ?', [resetToken, expiry, user[0].id]);
    const resetUrl = `http://localhost:3000/reset-password?token=${resetToken}`;
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Flick Password Reset',
      text: `Hi,\n\nReset your Flick password using this link: ${resetUrl}\n\nThis link expires in 1 hour.`,
    });
    res.json({ message: 'Password reset email sent.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Reset password endpoint
router.post('/reset-password', async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password) return res.status(400).json({ message: 'Token and new password are required.' });
  try {
    const [user] = await pool.query('SELECT * FROM Users WHERE reset_token = ?', [token]);
    if (user.length === 0) return res.status(400).json({ message: 'Invalid or expired token.' });
    if (new Date(user[0].reset_token_expiry) < new Date()) return res.status(400).json({ message: 'Token expired.' });
    const hashedPassword = await bcrypt.hash(password, 10);
    await pool.query('UPDATE Users SET password = ?, reset_token = NULL, reset_token_expiry = NULL WHERE id = ?', [hashedPassword, user[0].id]);
    res.json({ message: 'Password reset successful. You can now log in.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Login route
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6, max: 100 })
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: 'Invalid input', errors: errors.array() });
  }
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'All fields are required.' });
  }
  try {
    const [user] = await pool.query('SELECT * FROM Users WHERE email = ?', [email]);
    if (user.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }
    const valid = await bcrypt.compare(password, user[0].password);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }
    // Generate JWT
    const token = jwt.sign({ id: user[0].id, email: user[0].email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    // Update status to online
    await pool.query('UPDATE Users SET status = ? WHERE id = ?', ['online', user[0].id]);
    res.json({ token, user: { id: user[0].id, username: user[0].username, email: user[0].email } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Get all users (for sidebar)
router.get('/users', async (req, res) => {
  try {
    const [users] = await pool.query('SELECT id, username, email, status FROM Users');
    res.json({ users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router; 