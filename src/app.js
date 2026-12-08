const express = require('express');
const cors = require('cors');
const { corsOptions } = require('./config/corsOptions');
const errorHandler = require('./middlewares/errorHandler');

const authRoutes = require('./routes/authRoutes');
const roomRoutes = require('./routes/roomRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const chatbotRoutes = require('./routes/chatbotRoutes');
const financeRoutes = require('./routes/financeRoutes');

const app = express();

app.use(cors(corsOptions));
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ extended: true, limit: '12mb' }));

// Root welcome route
app.get('/', (req, res) => {
  res.json({
    success: true,
    service: 'Aurelia Luxury Resort API',
    status: 'running',
    health: '/api/health',
  });
});

// Health check endpoint for Render / Railway / Vercel monitors
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    service: 'Aurelia Luxury Resort API',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/finance', financeRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
});

// Centralized Error Handler
app.use(errorHandler);

module.exports = app;
