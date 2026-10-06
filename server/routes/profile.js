const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const { userModels } = require('../models/User');
const { Apartment } = require('../models/Apartment');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const { id, role } = req.auth;
  const Model = userModels[role];
  const user = Model && (await Model.findById(id));
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const profile = { id: user._id, name: user.Name, userName: user.userName, role };
  if (role === 'subleaser') {
    profile.properties = await Apartment.find({ _id: { $in: user.properties } }).sort({ createdAt: -1 });
  }
  res.json(profile);
});

module.exports = router;
