const mongoose = require('mongoose');
const { EXAM_DURATION_MINUTES } = require('../config/env');

const examSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Exam title is required'],
      trim: true,
      minlength: [3, 'Exam title must be at least 3 characters'],
      maxlength: [150, 'Exam title cannot exceed 150 characters']
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: ''
    },
    // Business rule: Examination duration is strictly 30 minutes
    durationMinutes: {
      type: Number,
      required: true,
      default: EXAM_DURATION_MINUTES,
      immutable: true,
      validate: {
        validator: (val) => val === EXAM_DURATION_MINUTES,
        message: `Exam duration must be exactly ${EXAM_DURATION_MINUTES} minutes`
      }
    },
    passingPercentage: {
      type: Number,
      required: true,
      default: 40,
      min: [1, 'Passing percentage must be at least 1'],
      max: [100, 'Passing percentage cannot exceed 100']
    },
    isPublished: {
      type: Boolean,
      default: false,
      index: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Exam', examSchema);
