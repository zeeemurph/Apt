const express = require('express');
const path = require('node:path');
const cors = require('cors');
require('dotenv').config();
const connectDB = require('./db');
const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const propertyRoutes = require('./routes/properties');

const app = express();
app.use(cors());
// Parse messaging requests inside its privacy-preserving error boundary.
app.use('/api/conversations', require('./routes/conversations'));
app.use(express.json());

app.get('/api/hello', (req, res) => {
  res.json({ message: 'Hello from the server!' });
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/properties', propertyRoutes);

// Keep API failures JSON rather than returning the client application's HTML.
app.use('/api', (req, res) => res.status(404).json({ error: 'API endpoint not found' }));

// Serve the built client with the same persistent-data API, including deep links.
const clientDist = path.join(__dirname, '../client/dist');
app.use(express.static(clientDist, { index: false }));
app.get('/{*path}', (req, res, next) => {
  res.sendFile(path.join(clientDist, 'index.html'), (error) => {
    if (error) next(error);
  });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Add it to server/.env');
  process.exit(1);
}

connectDB()
  .then(() => {
    app.listen(PORT, process.env.HOST, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
