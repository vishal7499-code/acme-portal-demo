import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// A weekly (Saturday) test for a batch, with each student's marks
const testSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    batch: { type: ObjectId, ref: 'Batch', required: true, index: true },
    course: { type: ObjectId, ref: 'Course' }, // optional: only students of this course in the batch
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    maxMarks: { type: Number, required: true, min: 1, max: 1000 },
    marks: [
      {
        _id: false,
        student: { type: ObjectId, ref: 'Student', required: true },
        marks: { type: Number, min: 0 },
        absent: { type: Boolean, default: false },
      },
    ],
    onlineTest: { type: ObjectId, ref: 'OnlineTest' }, // set when marks come from an online test
    createdBy: { type: ObjectId, ref: 'User', required: true },
    updatedBy: { type: ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

testSchema.index({ 'marks.student': 1 });
testSchema.index({ onlineTest: 1, batch: 1 });

export default mongoose.model('Test', testSchema);
