const Booking = require('../models/Booking');
const Room = require('../models/Room');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');
const { getIO } = require('../config/socket');

// POST /api/bookings (with Double-Booking Prevention + Live Socket.io + Auto Financial Record)
const createBooking = async (req, res, next) => {
  try {
    const {
      roomId,
      checkIn,
      checkOut,
      guestsCount = 2,
      paymentMethod = 'credit_card',
      specialRequests = '',
      guestPhone,
    } = req.body;

    if (!roomId || !checkIn || !checkOut) {
      return res.status(400).json({ success: false, message: 'Room, check-in, and check-out dates are required' });
    }

    const startDate = new Date(checkIn);
    const endDate = new Date(checkOut);
    if (isNaN(startDate) || isNaN(endDate) || endDate <= startDate) {
      return res.status(400).json({ success: false, message: 'Check-out date must be after check-in date' });
    }

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    if (room.status === 'maintenance') {
      return res.status(400).json({ success: false, message: 'Room is currently under maintenance' });
    }

    // Double-Booking Prevention check against overlapping active bookings
    const conflict = await Booking.findOne({
      roomId,
      status: { $in: ['pending', 'confirmed', 'checked_in'] },
      checkIn: { $lt: endDate },
      checkOut: { $gt: startDate },
    });

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: 'This room is already booked for the selected dates. Please pick different dates or another suite.',
      });
    }

    const nights = Math.max(1, Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)));
    const subtotal = nights * room.pricePerNight;
    const taxAmount = Math.round(subtotal * 0.14 * 100) / 100; // 14% VAT / Resort tax
    const totalPrice = Math.round((subtotal + taxAmount) * 100) / 100;

    const initialPaid = paymentMethod === 'cash' ? 0 : totalPrice;
    const booking = await Booking.create({
      userId: req.user._id,
      roomId: room._id,
      guestName: req.user.name,
      guestEmail: req.user.email,
      guestPhone: guestPhone || req.user.phone || '',
      checkIn: startDate,
      checkOut: endDate,
      nights,
      guestsCount: Number(guestsCount),
      subtotal,
      taxAmount,
      totalPrice,
      paidAmount: initialPaid,
      remainingAmount: Math.max(0, Math.round((totalPrice - initialPaid) * 100) / 100),
      paymentMethod,
      paymentStatus: paymentMethod === 'cash' ? 'pending' : 'paid',
      paymentHistory:
        initialPaid > 0
          ? [{ amount: initialPaid, method: paymentMethod, note: 'Initial booking payment', paidAt: new Date() }]
          : [],
      specialRequests,
      status: 'confirmed',
    });

    // Update room live status to booked if booking starts today or immediately
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (startDate <= tomorrow) {
      room.status = 'booked';
      await room.save();
    }

    // Automatically log revenue transaction into Hotel Financial System
    await Transaction.create({
      type: 'income',
      category: 'room_booking',
      description: `Room Booking ${booking.bookingCode} - ${room.title} (${nights} nights)`,
      descriptionAr: `حجز غرفة ${booking.bookingCode} - ${room.titleAr || room.title} (${nights} ليالٍ)`,
      amount: totalPrice,
      taxAmount,
      paymentMethod,
      status: paymentMethod === 'cash' ? 'pending' : 'paid',
      bookingId: booking._id,
      createdBy: req.user._id,
      transactionDate: new Date(),
    });

    // Create notification for Admin Panel
    const notification = await Notification.create({
      recipientRole: 'admin',
      type: 'booking_created',
      title: `New Booking ${booking.bookingCode}`,
      titleAr: `حجز جديد ${booking.bookingCode}`,
      message: `${req.user.name} booked ${room.title} ($${totalPrice})`,
      messageAr: `قام ${req.user.name} بحجز ${room.titleAr || room.title} ($${totalPrice})`,
    });

    const populatedBooking = await Booking.findById(booking._id)
      .populate('roomId', 'roomNumber title titleAr type pricePerNight images status')
      .populate('userId', 'name email phone');

    // Broadcast real-time events via Socket.io
    try {
      const io = getIO();
      if (room.status === 'booked') {
        io.to('public_rooms').emit('room:statusUpdated', {
          roomId: room._id,
          status: room.status,
          room,
        });
      }
      io.to('admin_panel').emit('booking:created', {
        booking: populatedBooking,
        notification,
      });
    } catch (e) {}

    res.status(201).json({
      success: true,
      data: populatedBooking,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/bookings/me (Paginated guest bookings)
const getMyBookings = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 6));
    const skip = (page - 1) * limit;

    const filter = { userId: req.user._id };
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate('roomId', 'roomNumber title titleAr type pricePerNight images view viewAr')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Booking.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: bookings,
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

// GET /api/bookings (Admin/Staff — All bookings with filters, search & pagination)
const getAllBookings = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 8));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (req.query.paymentStatus && req.query.paymentStatus !== 'all') {
      filter.paymentStatus = req.query.paymentStatus;
    }
    if (req.query.fromDate || req.query.toDate) {
      filter.checkIn = {};
      if (req.query.fromDate) filter.checkIn.$gte = new Date(req.query.fromDate);
      if (req.query.toDate) {
        const end = new Date(req.query.toDate);
        end.setHours(23, 59, 59, 999);
        filter.checkIn.$lte = end;
      }
    }
    if (req.query.search) {
      const regex = new RegExp(req.query.search, 'i');
      filter.$or = [{ bookingCode: regex }, { guestName: regex }, { guestEmail: regex }];
    }

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate('roomId', 'roomNumber title titleAr type pricePerNight images')
        .populate('userId', 'name email phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Booking.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: bookings,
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

// GET /api/bookings/upcoming (Admin/Staff — Upcoming arrivals/bookings, paginated)
const getUpcomingBookings = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 8));
    const skip = (page - 1) * limit;

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const filter = {
      checkIn: { $gte: now },
      status: { $in: ['pending', 'confirmed', 'checked_in'] },
    };

    if (req.query.range === 'today') {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      filter.checkIn = { $gte: now, $lt: tomorrow };
    } else if (req.query.range === 'week') {
      const weekEnd = new Date(now);
      weekEnd.setDate(weekEnd.getDate() + 7);
      filter.checkIn = { $gte: now, $lte: weekEnd };
    } else if (req.query.range === 'month') {
      const monthEnd = new Date(now);
      monthEnd.setDate(monthEnd.getDate() + 30);
      filter.checkIn = { $gte: now, $lte: monthEnd };
    }

    if (req.query.search) {
      const regex = new RegExp(req.query.search, 'i');
      filter.$or = [{ bookingCode: regex }, { guestName: regex }, { guestEmail: regex }];
    }

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate('roomId', 'roomNumber title titleAr type pricePerNight images')
        .populate('userId', 'name email phone')
        .sort({ checkIn: 1 })
        .skip(skip)
        .limit(limit),
      Booking.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: bookings,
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

// GET /api/bookings/reports (Admin — Comprehensive Booking Analytics & Reports)
const getBookingReports = async (req, res, next) => {
  try {
    const [allBookings, totalRooms, availableRooms, bookedRooms, maintenanceRooms] = await Promise.all([
      Booking.find().populate('roomId', 'title titleAr type roomNumber pricePerNight'),
      Room.countDocuments(),
      Room.countDocuments({ status: 'available' }),
      Room.countDocuments({ status: 'booked' }),
      Room.countDocuments({ status: 'maintenance' }),
    ]);

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const statusCounts = {
      pending: 0,
      confirmed: 0,
      checked_in: 0,
      completed: 0,
      cancelled: 0,
    };

    let totalBookingRevenue = 0;
    let totalNights = 0;
    let upcomingCount = 0;
    const byRoomType = {};
    const monthlyMap = {};

    allBookings.forEach((b) => {
      statusCounts[b.status] = (statusCounts[b.status] || 0) + 1;
      if (b.status !== 'cancelled') {
        totalBookingRevenue += b.totalPrice || 0;
        totalNights += b.nights || 1;
      }
      if (new Date(b.checkIn) >= now && ['pending', 'confirmed', 'checked_in'].includes(b.status)) {
        upcomingCount += 1;
      }

      const rType = b.roomId?.type || 'suite';
      if (!byRoomType[rType]) {
        byRoomType[rType] = { type: rType, bookings: 0, revenue: 0 };
      }
      byRoomType[rType].bookings += 1;
      if (b.status !== 'cancelled') {
        byRoomType[rType].revenue += b.totalPrice || 0;
      }

      const d = new Date(b.checkIn || b.createdAt);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = { month: monthKey, bookings: 0, revenue: 0, cancelled: 0 };
      }
      monthlyMap[monthKey].bookings += 1;
      if (b.status === 'cancelled') {
        monthlyMap[monthKey].cancelled += 1;
      } else {
        monthlyMap[monthKey].revenue += b.totalPrice || 0;
      }
    });

    const activeBookingsCount = allBookings.length - statusCounts.cancelled;
    const avgStayNights = activeBookingsCount > 0 ? +(totalNights / activeBookingsCount).toFixed(1) : 0;
    const avgBookingValue = activeBookingsCount > 0 ? Math.round(totalBookingRevenue / activeBookingsCount) : 0;
    const cancellationRate =
      allBookings.length > 0 ? +((statusCounts.cancelled / allBookings.length) * 100).toFixed(1) : 0;
    const occupancyRate = totalRooms > 0 ? Math.round((bookedRooms / totalRooms) * 100) : 0;

    const monthlyBreakdown = Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month));

    res.json({
      success: true,
      data: {
        summary: {
          totalBookings: allBookings.length,
          upcomingCount,
          activeBookingsCount,
          totalBookingRevenue: Math.round(totalBookingRevenue * 100) / 100,
          avgStayNights,
          avgBookingValue,
          cancellationRate,
          occupancyRate,
          totalRooms,
          availableRooms,
          bookedRooms,
          maintenanceRooms,
        },
        statusCounts,
        byRoomType: Object.values(byRoomType),
        monthlyBreakdown,
      },
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/bookings/:id/status (Admin/Staff or Guest cancellation)
const updateBookingStatus = async (req, res, next) => {
  try {
    const { status, paymentStatus } = req.body;
    const booking = await Booking.findById(req.params.id).populate('roomId');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    // Guests can only cancel their own bookings
    if (req.user.role === 'guest') {
      if (booking.userId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to modify this booking' });
      }
      if (status !== 'cancelled') {
        return res.status(403).json({ success: false, message: 'Guests can only cancel their bookings' });
      }
    }

    if (status) booking.status = status;
    if (paymentStatus && req.user.role !== 'guest') booking.paymentStatus = paymentStatus;
    await booking.save();

    // Sync transaction status if cancelled or paid
    if (status === 'cancelled') {
      await Transaction.updateMany({ bookingId: booking._id }, { status: 'refunded' });
      if (booking.roomId) {
        const room = await Room.findById(booking.roomId._id);
        if (room && room.status === 'booked') {
          room.status = 'available';
          await room.save();
          try {
            getIO().to('public_rooms').emit('room:statusUpdated', {
              roomId: room._id,
              status: room.status,
              room,
            });
          } catch (e) {}
        }
      }
    } else if (status === 'completed' && booking.roomId) {
      const room = await Room.findById(booking.roomId._id);
      if (room && room.status === 'booked') {
        room.status = 'available';
        await room.save();
        try {
          getIO().to('public_rooms').emit('room:statusUpdated', {
            roomId: room._id,
            status: room.status,
            room,
          });
        } catch (e) {}
      }
    } else if (paymentStatus === 'paid') {
      await Transaction.updateMany({ bookingId: booking._id }, { status: 'paid' });
    }

    // Notify guest immediately via Socket.io
    try {
      const io = getIO();
      io.to(`user_${booking.userId}`).emit('booking:statusChanged', {
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
      });
      io.to('admin_panel').emit('booking:updated', booking);
    } catch (e) {}

    const populated = await Booking.findById(booking._id)
      .populate('roomId', 'roomNumber title titleAr type pricePerNight images')
      .populate('userId', 'name email phone');

    res.json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/bookings/:id/payment (Admin/Staff — Record partial or full payment with method & remaining balance)
const recordBookingPayment = async (req, res, next) => {
  try {
    const { amountPaidNow, paymentMethod = 'cash', note = '', setExactPaidAmount } = req.body;
    const booking = await Booking.findById(req.params.id).populate('roomId', 'title titleAr roomNumber');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const total = Number(booking.totalPrice || 0);
    const currentPaid =
      booking.paidAmount !== undefined && booking.paidAmount !== null
        ? Number(booking.paidAmount)
        : booking.paymentStatus === 'paid'
        ? total
        : 0;

    let newPaidTotal = currentPaid;
    let deltaPaid = 0;

    if (setExactPaidAmount !== undefined && setExactPaidAmount !== null) {
      newPaidTotal = Math.min(total, Math.max(0, Number(setExactPaidAmount)));
      deltaPaid = Math.max(0, Math.round((newPaidTotal - currentPaid) * 100) / 100);
    } else {
      const addAmt = Number(amountPaidNow || 0);
      if (isNaN(addAmt) || addAmt <= 0) {
        return res.status(400).json({ success: false, message: 'Payment amount must be greater than 0' });
      }
      deltaPaid = Math.min(Math.max(0, total - currentPaid), addAmt);
      newPaidTotal = Math.min(total, Math.round((currentPaid + deltaPaid) * 100) / 100);
    }

    const remaining = Math.max(0, Math.round((total - newPaidTotal) * 100) / 100);

    booking.paidAmount = newPaidTotal;
    booking.remainingAmount = remaining;
    booking.paymentMethod = paymentMethod;

    if (remaining <= 0) {
      booking.paymentStatus = 'paid';
    } else if (newPaidTotal > 0) {
      booking.paymentStatus = 'partial';
    } else {
      booking.paymentStatus = 'pending';
    }

    if (deltaPaid > 0) {
      booking.paymentHistory = booking.paymentHistory || [];
      booking.paymentHistory.push({
        amount: deltaPaid,
        method: paymentMethod,
        note: note || '',
        paidAt: new Date(),
      });
    }

    await booking.save();

    // Sync with Financial System ledger
    const existingTx = await Transaction.findOne({ bookingId: booking._id });
    if (existingTx) {
      existingTx.amount = newPaidTotal > 0 ? newPaidTotal : total;
      existingTx.paymentMethod = paymentMethod;
      existingTx.status = remaining <= 0 ? 'paid' : newPaidTotal > 0 ? 'paid' : 'pending';
      await existingTx.save();
    } else if (deltaPaid > 0) {
      await Transaction.create({
        type: 'income',
        category: 'room_booking',
        description: `Booking Payment ${booking.bookingCode} - ${booking.roomId?.title || 'Suite'}`,
        descriptionAr: `دفعة حجز ${booking.bookingCode} - ${booking.roomId?.titleAr || booking.roomId?.title || 'جناح'}`,
        amount: deltaPaid,
        taxAmount: 0,
        paymentMethod,
        status: 'paid',
        bookingId: booking._id,
        createdBy: req.user._id,
        transactionDate: new Date(),
      });
    }

    try {
      const io = getIO();
      io.to(`user_${booking.userId}`).emit('booking:statusChanged', {
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        paidAmount: booking.paidAmount,
        remainingAmount: booking.remainingAmount,
      });
      io.to('admin_panel').emit('booking:updated', booking);
    } catch (e) {}

    const populated = await Booking.findById(booking._id)
      .populate('roomId', 'roomNumber title titleAr type pricePerNight images')
      .populate('userId', 'name email phone');

    res.json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getAllBookings,
  getUpcomingBookings,
  getBookingReports,
  updateBookingStatus,
  recordBookingPayment,
};
