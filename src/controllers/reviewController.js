const Review = require('../models/Review');
const Room = require('../models/Room');
const { getIO } = require('../config/socket');

const getSentimentFromRating = (rating) => {
  if (rating >= 5) return 'Excellent';
  if (rating >= 4) return 'Very Good';
  if (rating >= 3) return 'Good';
  if (rating >= 2) return 'Fair';
  return 'Poor';
};

// GET /api/reviews (Paginated Feed reviews — optionally filtered by roomId)
const getReviews = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 4));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.roomId) {
      filter.roomId = req.query.roomId;
    }

    const [reviews, total] = await Promise.all([
      Review.find(filter)
        .populate('roomId', 'title titleAr roomNumber')
        .populate('userId', 'name avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Review.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: reviews,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/reviews (Add new review -> appears live in Feed)
const createReview = async (req, res, next) => {
  try {
    const { roomId, rating, comment, authorName, authorAvatar, sentimentLabel } = req.body;

    if (!rating || !comment || !comment.trim()) {
      return res.status(400).json({ success: false, message: 'Rating and comment are required' });
    }

    const numericRating = Math.min(5, Math.max(1, Number(rating)));
    const resolvedName = req.user?.name || (authorName && authorName.trim());

    if (!resolvedName) {
      return res.status(400).json({ success: false, message: 'Author name is required' });
    }

    const review = await Review.create({
      userId: req.user?._id || null,
      roomId: roomId || null,
      authorName: resolvedName,
      authorAvatar: authorAvatar || req.user?.avatar || '',
      rating: numericRating,
      sentimentLabel: sentimentLabel || getSentimentFromRating(numericRating),
      comment: comment.trim(),
    });

    // Recalculate room average rating if linked to a specific room
    if (roomId) {
      const roomReviews = await Review.find({ roomId });
      const avg =
        roomReviews.reduce((acc, item) => acc + item.rating, 0) / Math.max(1, roomReviews.length);
      await Room.findByIdAndUpdate(roomId, {
        ratingAverage: Math.round(avg * 10) / 10,
        reviewsCount: roomReviews.length,
      });
    }

    const populated = await Review.findById(review._id)
      .populate('roomId', 'title titleAr roomNumber')
      .populate('userId', 'name avatar');

    try {
      getIO().to('public_rooms').emit('review:created', populated);
    } catch (e) {}

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/reviews/:id (Admin)
const deleteReview = async (req, res, next) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    res.json({ success: true, message: 'Review deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getReviews, createReview, deleteReview };
