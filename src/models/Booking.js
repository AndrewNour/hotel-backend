const mongoose = require('mongoose');

const paymentRecordSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    method: {
      type: String,
      enum: ['cash', 'credit_card', 'bank_transfer', 'online'],
      default: 'cash',
    },
    note: { type: String, default: '' },
    paidAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    guestName: {
      type: String,
      trim: true,
    },
    guestEmail: {
      type: String,
      trim: true,
    },
    guestPhone: {
      type: String,
      trim: true,
    },
    checkIn: {
      type: Date,
      required: [true, 'Check-in date is required'],
    },
    checkOut: {
      type: Date,
      required: [true, 'Check-out date is required'],
    },
    nights: {
      type: Number,
      min: 1,
      default: 1,
    },
    guestsCount: {
      type: Number,
      required: true,
      min: 1,
      default: 2,
    },
    subtotal: {
      type: Number,
      default: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    remainingAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentHistory: {
      type: [paymentRecordSchema],
      default: [],
    },
    paymentStatus: {
      type: String,
      enum: ['paid', 'pending', 'refunded', 'partial'],
      default: 'paid',
    },
    paymentMethod: {
      type: String,
      enum: ['credit_card', 'cash', 'bank_transfer', 'online'],
      default: 'credit_card',
    },
    specialRequests: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'checked_in', 'completed', 'cancelled'],
      default: 'confirmed',
    },
  },
  { timestamps: true }
);

bookingSchema.pre('save', function (next) {
  if (!this.bookingCode) {
    const rand = Math.floor(100000 + Math.random() * 900000);
    this.bookingCode = `AU-${rand}`;
  }
  const total = Number(this.totalPrice || 0);
  // Sync paidAmount/remainingAmount automatically
  if (this.isNew && this.paidAmount === 0 && this.paymentStatus === 'paid') {
    this.paidAmount = total;
  }
  const paid = Math.min(total, Math.max(0, Number(this.paidAmount || 0)));
  this.paidAmount = Math.round(paid * 100) / 100;
  this.remainingAmount = Math.max(0, Math.round((total - this.paidAmount) * 100) / 100);
  next();
});

module.exports = mongoose.model('Booking', bookingSchema);
