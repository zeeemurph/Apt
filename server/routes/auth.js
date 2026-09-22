const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { userModels } = require('../models/User');

const router = express.Router();

async function findUserByEmail(email) {
  for (const [role, Model] of Object.entries(userModels)) {
    const user = await Model.findOne({ email }).select('+password');
    if (user) return { user, role };
  }
  return null;
}

function authResponse(user, role) {
  const token = jwt.sign({ id: user._id, role }, process.env.JWT_SECRET, { expiresIn: '7d' });
  return { token, user: { id: user._id, name: user.name, email: user.email, role } };
}

router.post('/signup', async (req, res) => {
  const { name, email, password, role } = req.body;
  const Model = userModels[role];

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }
  if (!Model) {
    return res.status(400).json({ error: 'Choose an account type' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (await findUserByEmail(normalizedEmail)) {
    return res.status(409).json({ error: 'An account with that email already exists' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await Model.create({ name, email: normalizedEmail, password: hashedPassword });
  res.status(201).json(authResponse(user, role));
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const found = await findUserByEmail(email.trim().toLowerCase());
  if (!found || !(await bcrypt.compare(password, found.user.password))) {
    return res.status(401).json({ error: 'Incorrect email or password' });
  }
  res.json(authResponse(found.user, found.role));
});

module.exports = router;
