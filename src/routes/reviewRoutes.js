const express = require('express');
const router = express.Router();
const { getReviews, createReview, deleteReview } = require('../controllers/reviewController');
const { protect, optionalAuth } = require('../middlewares/auth');
const { authorizeRoles } = require('../middlewares/role');

router.get('/', getReviews);
router.post('/', optionalAuth, createReview);
router.delete('/:id', protect, authorizeRoles('admin', 'staff'), deleteReview);

module.exports = router;
