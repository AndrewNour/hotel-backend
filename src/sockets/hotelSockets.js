const { processChatMessage } = require('../services/chatbot');

const registerHotelSockets = (io) => {
  io.on('connection', (socket) => {
    // All visitors join public rooms channel for live availability/price updates
    socket.join('public_rooms');

    // Join personal channel when logged in
    socket.on('join:user', (userId) => {
      if (userId) {
        socket.join(`user_${userId}`);
      }
    });

    // Join admin panel room
    socket.on('join:admin', () => {
      socket.join('admin_panel');
    });

    // Join chat session room
    socket.on('join:chat', (sessionId) => {
      if (sessionId) {
        socket.join(`chat_${sessionId}`);
      }
    });

    // Bidirectional live chat events
    socket.on('chat:typing', ({ sessionId, isTyping }) => {
      if (sessionId) {
        socket.to(`chat_${sessionId}`).emit('chat:typing', { sessionId, isTyping });
      }
    });

    socket.on('chat:message', async ({ sessionId, message, language = 'en', userId = null }) => {
      if (!sessionId || !message) return;
      const room = `chat_${sessionId}`;
      io.to(room).emit('chat:typing', { sessionId, isTyping: true });

      try {
        const result = await processChatMessage({ sessionId, text: message, language, userId });
        setTimeout(() => {
          io.to(room).emit('chat:typing', { sessionId, isTyping: false });
          io.to(room).emit('chat:reply', {
            sessionId,
            reply: result.reply,
            intent: result.intent,
            quickReplies: result.quickReplies,
            timestamp: new Date().toISOString(),
          });
        }, 450);
      } catch (err) {
        io.to(room).emit('chat:typing', { sessionId, isTyping: false });
        io.to(room).emit('chat:reply', {
          sessionId,
          reply:
            language === 'ar'
              ? 'عذراً، حدث خطأ مؤقت. يرجى المحاولة مرة أخرى.'
              : 'Sorry, a temporary error occurred. Please try again.',
          intent: 'error',
          timestamp: new Date().toISOString(),
        });
      }
    });

    socket.on('disconnect', () => {
      // Cleanup handled automatically by Socket.io
    });
  });
};

module.exports = { registerHotelSockets };
