import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// Which student opened / completed which material
const progressSchema = new mongoose.Schema({
  student: { type: ObjectId, ref: 'Student', required: true },
  material: { type: ObjectId, ref: 'Material', required: true, index: true },
  firstOpenedAt: Date,
  lastOpenedAt: Date,
  completedAt: Date,
});

progressSchema.index({ student: 1, material: 1 }, { unique: true });

export default mongoose.model('MaterialProgress', progressSchema);
