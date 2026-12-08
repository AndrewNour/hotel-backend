const express = require('express');
const router = express.Router();
const {
  getRooms,
  getRoomById,
  createRoom,
  updateRoom,
  updateRoomStatus,
  deleteRoom,
} = require('../controllers/roomController');
const { protect } = require('../middlewares/auth');
const { authorizeRoles } = require('../middlewares/role');

router.get('/', getRooms);
router.get('/:id', getRoomById);
router.post('/', protect, authorizeRoles('admin', 'staff'), createRoom);
router.put('/:id', protect, authorizeRoles('admin', 'staff'), updateRoom);
router.patch('/:id/status', protect, authorizeRoles('admin', 'staff'), updateRoomStatus);
router.delete('/:id', protect, authorizeRoles('admin'), deleteRoom);

module.exports = router;
