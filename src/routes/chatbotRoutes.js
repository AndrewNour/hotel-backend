const express = require('express');
const router = express.Router();
const { sendMessage, getHistory } = require('../controllers/chatbotController');
const { optionalAuth } = require('../middlewares/auth');

router.post('/message', optionalAuth, sendMessage);
router.get('/history/:id', getHistory);

module.exports = router;
