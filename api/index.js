require('dotenv').config();
const mongoose = require('mongoose');
const app = require('../src/app');
const connectDB = require('../src/config/db');
const { seedDatabaseIfEmpty } = require('../src/seed');

let dbInitialized = false;

const ensureConnection = async () => {
  if (mongoose.connection.readyState !== 1) {
    await connectDB();
  }
  if (!dbInitialized) {
    await seedDatabaseIfEmpty();
    dbInitialized = true;
  }
};

module.exports = async (req, res) => {
  await ensureConnection();
  return app(req, res);
};
