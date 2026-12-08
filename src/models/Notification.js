const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    recipientRole: {
      type: String,
      enum: ['guest', 'staff', 'admin', 'all'],
      default: 'admin',
    },
    type: {
      type: String,
      enum: ['booking_created', 'booking_status', 'room_status', 'payment', 'review', 'system'],
      default: 'system',
    },
    title: {
      type: String,
      default: '',
    },
    titleAr: {
      type: String,
      default: '',
    },
    message: {
      type: String,
      required: true,
    },
    messageAr: {
      type: String,
      default: '',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notification', notificationSchema);
