const express = require('express');
const router = express.Router();
const {
  createBooking,
  getMyBookings,
  getAllBookings,
  getUpcomingBookings,
  getBookingReports,
  updateBookingStatus,
  recordBookingPayment,
} = require('../controllers/bookingController');
const { protect } = require('../middlewares/auth');
const { authorizeRoles } = require('../middlewares/role');

router.post('/', protect, createBooking);
router.get('/me', protect, getMyBookings);
router.get('/upcoming', protect, authorizeRoles('admin', 'staff'), getUpcomingBookings);
router.get('/reports', protect, authorizeRoles('admin', 'staff'), getBookingReports);
router.get('/', protect, authorizeRoles('admin', 'staff'), getAllBookings);
router.patch('/:id/status', protect, updateBookingStatus);
router.patch('/:id/payment', protect, authorizeRoles('admin', 'staff'), recordBookingPayment);

module.exports = router;
