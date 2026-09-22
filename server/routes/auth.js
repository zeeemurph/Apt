const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { userModels } = require('../models/User');

const router = express.Router();

async function findUserByUserName(userName) {
  for (const [role, Model] of Object.entries(userModels)) {
    const user = await Model.findOne({ userName }).select('+password');
    if (user) return { user, role };
  }
  return null;
}

function authResponse(user, role) {
  const token = jwt.sign({ id: user._id, role }, process.env.JWT_SECRET, { expiresIn: '7d' });
  return { token, user: { id: user._id, name: user.Name, userName: user.userName, role } };
}

router.post('/signup', async (req, res) => {
  const { name, userName, password, role } = req.body;
  const Model = userModels[role];

  if (!name || !userName || !password) {
    return res.status(400).json({ error: 'Name, username, and password are required' });
  }
  if (!Model) {
    return res.status(400).json({ error: 'Choose an account type' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  const trimmedUserName = userName.trim();
  if (await findUserByUserName(trimmedUserName)) {
    return res.status(409).json({ error: 'That username is already taken' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await Model.create({ Name: name, userName: trimmedUserName, password: hashedPassword });
  res.status(201).json(authResponse(user, role));
});

router.post('/login', async (req, res) => {
  const { userName, password } = req.body;
  if (!userName || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const found = await findUserByUserName(userName.trim());
  if (!found || !(await bcrypt.compare(password, found.user.password))) {
    return res.status(401).json({ error: 'Incorrect username or password' });
  }
  res.json(authResponse(found.user, found.role));
});

module.exports = router;
