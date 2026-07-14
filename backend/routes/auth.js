const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const { sendVerificationEmail, sendResetPasswordEmail } = require('../services/emailService');

// Helper to sign JWT
const signToken = (user, res) => {
  const payload = {
    id: user._id || user.id,
    role: user.role
  };

  jwt.sign(
    payload,
    process.env.JWT_SECRET || 'supersecretjwtkeyforpizzaapp123',
    { expiresIn: 360000 },
    (err, token) => {
      if (err) throw err;
      res.json({
        token,
        user: {
          id: user._id || user.id,
          email: user.email,
          role: user.role
        }
      });
    }
  );
};

// @route   POST api/auth/register
router.post('/register', async (req, res) => {
  const { email, password, role } = req.body;

  if (global.useMockDB) {
    const exists = global.mockUsers.find(u => u.email === email.toLowerCase().trim());
    if (exists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const verificationToken = crypto.randomBytes(20).toString('hex');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = {
      _id: `mock_usr_${Date.now()}`,
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: role || 'user',
      isVerified: false,
      verificationToken
    };

    global.mockUsers.push(newUser);
    console.log(`[MOCK DB] Registered user: ${email} with token: ${verificationToken}`);

    try {
      await sendVerificationEmail(newUser.email, verificationToken);
    } catch (emailErr) {
      console.error('Failed to send verification email:', emailErr);
    }

    return res.status(201).json({
      message: 'Registration successful! Please check your email to verify your account.'
    });
  }

  // MongoDB path
  try {
    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const verificationToken = crypto.randomBytes(20).toString('hex');

    user = new User({
      email,
      password,
      role: role || 'user',
      isVerified: false,
      verificationToken
    });

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);

    await user.save();

    try {
      await sendVerificationEmail(user.email, verificationToken);
    } catch (emailErr) {
      console.error('Failed to send verification email:', emailErr);
    }

    res.status(201).json({
      message: 'Registration successful! Please check your email to verify your account.'
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/auth/verify-email/:token
router.get('/verify-email/:token', async (req, res) => {
  if (global.useMockDB) {
    const user = global.mockUsers.find(u => u.verificationToken === req.params.token);
    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired verification token' });
    }

    user.isVerified = true;
    user.verificationToken = undefined;
    console.log(`[MOCK DB] Verified email for user: ${user.email}`);

    return res.json({ message: 'Email verified successfully! You can now log in.' });
  }

  try {
    const user = await User.findOne({ verificationToken: req.params.token });
    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired verification token' });
    }

    user.isVerified = true;
    user.verificationToken = undefined;
    await user.save();

    res.json({ message: 'Email verified successfully! You can now log in.' });
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (global.useMockDB) {
    const user = global.mockUsers.find(u => u.email === email.toLowerCase().trim());
    if (!user) {
      return res.status(400).json({ message: 'Invalid Credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid Credentials' });
    }

    if (!user.isVerified) {
      return res.status(400).json({ message: 'Please verify your email before logging in' });
    }

    return signToken(user, res);
  }

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid Credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid Credentials' });
    }

    if (!user.isVerified) {
      return res.status(400).json({ message: 'Please verify your email before logging in' });
    }

    signToken(user, res);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;

  if (global.useMockDB) {
    const user = global.mockUsers.find(u => u.email === email.toLowerCase().trim());
    if (!user) {
      return res.status(404).json({ message: 'No user registered with this email' });
    }

    const token = crypto.randomBytes(20).toString('hex');
    user.resetPasswordToken = token;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour

    console.log(`[MOCK DB] Password reset token for ${email}: ${token}`);

    try {
      await sendResetPasswordEmail(user.email, token);
    } catch (emailErr) {
      console.error('Failed to send reset password email:', emailErr);
    }

    return res.json({ message: 'Password reset link sent to your email.' });
  }

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'No user registered with this email' });
    }

    const token = crypto.randomBytes(20).toString('hex');
    user.resetPasswordToken = token;
    user.resetPasswordExpires = Date.now() + 3600000;

    await user.save();

    try {
      await sendResetPasswordEmail(user.email, token);
    } catch (emailErr) {
      console.error('Failed to send reset password email:', emailErr);
    }

    res.json({ message: 'Password reset link sent to your email.' });
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/auth/reset-password/:token
router.post('/reset-password/:token', async (req, res) => {
  const { password } = req.body;

  if (global.useMockDB) {
    const user = global.mockUsers.find(u => 
      u.resetPasswordToken === req.params.token && 
      u.resetPasswordExpires > Date.now()
    );

    if (!user) {
      return res.status(400).json({ message: 'Password reset token is invalid or has expired' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    console.log(`[MOCK DB] Password reset completed for user: ${user.email}`);
    return res.json({ message: 'Password updated successfully! You can now log in.' });
  }

  try {
    const user = await User.findOne({
      resetPasswordToken: req.params.token,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ message: 'Password reset token is invalid or has expired' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();

    res.json({ message: 'Password updated successfully! You can now log in.' });
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

module.exports = router;
