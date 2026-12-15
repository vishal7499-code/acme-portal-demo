import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// An online test for one or more batches.
// MCQ: questions are COPIED into `items` when the test is created, so later edits
// to the question bank never change a test that students already took.
const onlineTestSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    kind: { type: String, enum: ['mcq', 'practical'], required: true },
    instructions: { type: String, trim: true, maxlength: 600 },
    batches: { type: [{ type: ObjectId, ref: 'Batch' }], validate: [(v) => v.length > 0, 'Choose at least one batch'] },
    course: { type: ObjectId, ref: 'Course' }, // optional: only students of this course
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },

    // MCQ
    durationMin: { type: Number, min: 1, max: 300 },
    marksPerQuestion: { type: Number, min: 0.5, max: 20, default: 1 },
    items: [
      {
        question: { type: ObjectId, ref: 'Question' },
        text: String,
        options: [String],
        correct: Number,
        explanation: String,
      },
    ],

    // Practical
    tasks: [{ text: { type: String, required: true, trim: true, maxlength: 400 }, marks: { type: Number, required: true, min: 0.5, max: 100 } }],

    totalMarks: { type: Number, required: true, min: 1 },
    createdBy: { type: ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

onlineTestSchema.index({ batches: 1, startAt: -1 });

export default mongoose.model('OnlineTest', onlineTestSchema);
