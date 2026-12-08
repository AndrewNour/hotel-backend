const { Server } = require('socket.io');
const { getAllowedOrigins } = require('./corsOptions');

let ioInstance = null;

const initSocket = (httpServer) => {
  const allowedOrigins = getAllowedOrigins();

  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/$/, '');
        if (allowedOrigins.includes(normalized) || allowedOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(new Error(`Socket origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    },
  });

  return ioInstance;
};

const getIO = () => {
  if (!ioInstance) {
    throw new Error('Socket.io has not been initialized yet.');
  }
  return ioInstance;
};

module.exports = { initSocket, getIO };
