import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// MCQ question bank, organised by course and chapter
const questionSchema = new mongoose.Schema(
  {
    course: { type: ObjectId, ref: 'Course', required: true },
    chapter: { type: String, trim: true, maxlength: 80, default: 'General' },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    options: {
      type: [{ type: String, trim: true, maxlength: 300 }],
      validate: [(v) => v.length >= 2 && v.length <= 6 && v.every(Boolean), 'Give 2 to 6 options, none empty'],
    },
    correct: { type: Number, required: true, min: 0 }, // index in options
    explanation: { type: String, trim: true, maxlength: 600 },
    active: { type: Boolean, default: true },
    createdBy: { type: ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

questionSchema.index({ course: 1, chapter: 1 });
questionSchema.pre('validate', function () {
  if (this.correct >= (this.options?.length || 0)) this.invalidate('correct', 'Correct answer must be one of the options');
});

export default mongoose.model('Question', questionSchema);
