const ChatSession = require('../models/ChatSession');
const { processChatMessage, QUICK_REPLIES } = require('../services/chatbot');

// POST /api/chatbot/message
const sendMessage = async (req, res, next) => {
  try {
    const { sessionId, message, language = 'en' } = req.body;
    if (!sessionId || !message || !message.trim()) {
      return res.status(400).json({ success: false, message: 'sessionId and message are required' });
    }

    const result = await processChatMessage({
      sessionId,
      text: message.trim(),
      language,
      userId: req.user?._id || null,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/chatbot/history/:id
const getHistory = async (req, res, next) => {
  try {
    const lang = req.query.language === 'ar' ? 'ar' : 'en';
    const session = await ChatSession.findOne({ sessionId: req.params.id });
    res.json({
      success: true,
      data: {
        sessionId: req.params.id,
        messages: session ? session.messages : [],
        quickReplies: QUICK_REPLIES[lang],
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { sendMessage, getHistory };
