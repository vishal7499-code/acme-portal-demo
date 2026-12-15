import mongoose from 'mongoose';

// Keeps running numbers (e.g. student IDs per year)
const counterSchema = new mongoose.Schema({
  _id: { type: String },
  seq: { type: Number, default: 0 },
});

export default mongoose.model('Counter', counterSchema);
