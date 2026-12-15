import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// One student's attempt at an online test (one attempt only)
const attemptSchema = new mongoose.Schema(
  {
    onlineTest: { type: ObjectId, ref: 'OnlineTest', required: true },
    student: { type: ObjectId, ref: 'Student', required: true },

    // MCQ
    startedAt: Date,
    deadline: Date, // start + duration, but never after the test window closes
    order: [String], // item ids in the order this student sees them
    optionOrders: [[Number]], // shuffled option order for each item (same position as `order`)
    answers: { type: Map, of: Number, default: {} }, // item id -> chosen ORIGINAL option index
    submittedAt: Date,
    autoSubmitted: { type: Boolean, default: false },
    correctCount: Number,
    tabSwitches: { type: Number, default: 0 },

    // Practical (marked by the teacher)
    taskMarks: [{ _id: false, task: String, marks: Number }],
    remark: { type: String, trim: true, maxlength: 300 },
    gradedBy: { type: ObjectId, ref: 'User' },
    gradedAt: Date,

    score: Number,
  },
  { timestamps: true }
);

attemptSchema.index({ onlineTest: 1, student: 1 }, { unique: true });

export default mongoose.model('Attempt', attemptSchema);
