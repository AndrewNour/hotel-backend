const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    roomNumber: {
      type: String,
      required: [true, 'Room number is required'],
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Room title is required'],
      trim: true,
    },
    titleAr: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      default: '',
    },
    descriptionAr: {
      type: String,
      default: '',
    },
    type: {
      type: String,
      enum: ['suite', 'penthouse', 'villa', 'deluxe', 'executive'],
      default: 'suite',
    },
    pricePerNight: {
      type: Number,
      required: [true, 'Price per night is required'],
      min: 0,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      default: 2,
    },
    sizeSqm: {
      type: Number,
      default: 55,
    },
    bedType: {
      type: String,
      default: 'King Bed',
    },
    bedTypeAr: {
      type: String,
      default: 'سرير كينج فاخر',
    },
    view: {
      type: String,
      default: 'Ocean View',
    },
    viewAr: {
      type: String,
      default: 'إطلالة بانورامية على البحر',
    },
    status: {
      type: String,
      enum: ['available', 'booked', 'maintenance'],
      default: 'available',
    },
    featured: {
      type: Boolean,
      default: false,
    },
    images: {
      type: [String],
      default: [],
    },
    amenities: {
      type: [String],
      default: [],
    },
    amenitiesAr: {
      type: [String],
      default: [],
    },
    ratingAverage: {
      type: Number,
      default: 4.9,
      min: 0,
      max: 5,
    },
    reviewsCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Room', roomSchema);
