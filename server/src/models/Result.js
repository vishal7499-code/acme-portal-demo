import mongoose from 'mongoose';

// Typing and quiz results from CodeType AI
const resultSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    kind: { type: String, enum: ['typing', 'quiz'], required: true },
    mode: { type: String, trim: true, maxlength: 60 },
    wpm: { type: Number, min: 0, max: 300 },
    accuracy: { type: Number, min: 0, max: 100 },
    score: { type: Number, min: 0 },
    total: { type: Number, min: 1 },
    topic: { type: String, trim: true, maxlength: 80 },
  },
  { timestamps: true }
);

export default mongoose.model('Result', resultSchema);
