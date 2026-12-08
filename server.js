require('dotenv').config();
const http = require('http');
const app = require('./src/app');
const connectDB = require('./src/config/db');
const { initSocket } = require('./src/config/socket');
const { registerHotelSockets } = require('./src/sockets/hotelSockets');
const { seedDatabaseIfEmpty } = require('./src/seed');

const PORT = process.env.PORT || 5001;

const startServer = async () => {
  await connectDB();
  await seedDatabaseIfEmpty();

  const server = http.createServer(app);
  const io = initSocket(server);
  registerHotelSockets(io);

  server.listen(PORT, () => {
    console.log(`Aurelia Luxury Resort Backend running on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
  });
};

startServer();
