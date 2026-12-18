const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exam',
      required: true,
      index: true
    },
    order: {
      type: Number,
      default: 1,
      min: 1
    },
    text: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
      minlength: [5, 'Question text must be at least 5 characters'],
      maxlength: [2000, 'Question text cannot exceed 2000 characters']
    },
    options: {
      type: [
        {
          type: String,
          required: true,
          trim: true,
          minlength: [1, 'Option text cannot be empty'],
          maxlength: [500, 'Option text cannot exceed 500 characters']
        }
      ],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 4 && arr.every((o) => typeof o === 'string' && o.trim().length > 0),
        message: 'Each question must have exactly 4 non-empty options'
      }
    },
    correctOptionIndex: {
      type: Number,
      required: [true, 'Correct option index is required'],
      min: [0, 'Correct option index must be between 0 and 3'],
      max: [3, 'Correct option index must be between 0 and 3'],
      validate: {
        validator: Number.isInteger,
        message: 'Correct option index must be an integer between 0 and 3'
      }
    },
    marks: {
      type: Number,
      required: [true, 'Marks are required'],
      min: [1, 'Marks must be at least 1'],
      max: [100, 'Marks cannot exceed 100'],
      default: 1
    }
  },
  {
    timestamps: true
  }
);

questionSchema.index({ examId: 1, order: 1, createdAt: 1 });

module.exports = mongoose.model('Question', questionSchema);
