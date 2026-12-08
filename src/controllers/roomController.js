const Room = require('../models/Room');
const Booking = require('../models/Booking');
const { getIO } = require('../config/socket');

// GET /api/rooms (supports filters, availability by dates, search, featured & pagination)
const getRooms = async (req, res, next) => {
  try {
    const {
      type,
      status,
      minPrice,
      maxPrice,
      capacity,
      search,
      featured,
      checkIn,
      checkOut,
      sort = 'featured',
    } = req.query;

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 6));
    const skip = (page - 1) * limit;

    const filter = {};

    if (type && type !== 'all') filter.type = type;
    if (status && status !== 'all') filter.status = status;
    if (featured === 'true') filter.featured = true;
    if (capacity) filter.capacity = { $gte: Number(capacity) };

    if (minPrice || maxPrice) {
      filter.pricePerNight = {};
      if (minPrice) filter.pricePerNight.$gte = Number(minPrice);
      if (maxPrice) filter.pricePerNight.$lte = Number(maxPrice);
    }

    if (search) {
      const regex = new RegExp(search, 'i');
      filter.$or = [
        { title: regex },
        { titleAr: regex },
        { roomNumber: regex },
        { description: regex },
        { descriptionAr: regex },
        { view: regex },
      ];
    }

    // Exclude rooms with conflicting active bookings if checkIn & checkOut are supplied
    if (checkIn && checkOut) {
      const start = new Date(checkIn);
      const end = new Date(checkOut);
      if (!isNaN(start) && !isNaN(end) && end > start) {
        const overlapping = await Booking.find({
          status: { $in: ['pending', 'confirmed', 'checked_in'] },
          checkIn: { $lt: end },
          checkOut: { $gt: start },
        }).distinct('roomId');

        if (overlapping.length > 0) {
          filter._id = { $nin: overlapping };
        }
        filter.status = { $ne: 'maintenance' };
      }
    }

    let sortObj = { featured: -1, createdAt: -1 };
    if (sort === 'price_asc') sortObj = { pricePerNight: 1 };
    if (sort === 'price_desc') sortObj = { pricePerNight: -1 };
    if (sort === 'rating') sortObj = { ratingAverage: -1 };
    if (sort === 'room_number') sortObj = { roomNumber: 1 };

    const [rooms, total] = await Promise.all([
      Room.find(filter).sort(sortObj).skip(skip).limit(limit),
      Room.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: rooms,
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

// GET /api/rooms/:id
const getRoomById = async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }
    res.json({ success: true, data: room });
  } catch (error) {
    next(error);
  }
};

// POST /api/rooms (Admin / Staff)
const createRoom = async (req, res, next) => {
  try {
    const room = await Room.create(req.body);

    try {
      const io = getIO();
      io.to('public_rooms').emit('room:created', room);
    } catch (e) {}

    res.status(201).json({ success: true, data: room });
  } catch (error) {
    next(error);
  }
};

// PUT /api/rooms/:id (Admin / Staff)
const updateRoom = async (req, res, next) => {
  try {
    const existing = await Room.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    const oldPrice = existing.pricePerNight;
    const oldStatus = existing.status;

    const updated = await Room.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    try {
      const io = getIO();
      if (oldPrice !== updated.pricePerNight) {
        io.to('public_rooms').emit('room:priceUpdated', {
          roomId: updated._id,
          pricePerNight: updated.pricePerNight,
          room: updated,
        });
      }
      if (oldStatus !== updated.status) {
        io.to('public_rooms').emit('room:statusUpdated', {
          roomId: updated._id,
          status: updated.status,
          room: updated,
        });
      }
    } catch (e) {}

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/rooms/:id/status (Admin / Staff — live Socket.io broadcast)
const updateRoomStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['available', 'booked', 'maintenance'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid room status' });
    }

    const room = await Room.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );

    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    try {
      const io = getIO();
      io.to('public_rooms').emit('room:statusUpdated', {
        roomId: room._id,
        status: room.status,
        room,
      });
    } catch (e) {}

    res.json({ success: true, data: room });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/rooms/:id (Admin)
const deleteRoom = async (req, res, next) => {
  try {
    const room = await Room.findByIdAndDelete(req.params.id);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }
    res.json({ success: true, message: 'Room deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getRooms,
  getRoomById,
  createRoom,
  updateRoom,
  updateRoomStatus,
  deleteRoom,
};
