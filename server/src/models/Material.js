import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

export const MATERIAL_TYPES = ['video', 'pdf', 'link'];

// Notes / video lecture shared with one or more batches.
// Only the LINK is stored (YouTube unlisted, Google Drive), not the file itself.
const materialSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 400 },
    type: { type: String, enum: MATERIAL_TYPES, required: true },
    url: { type: String, required: true, trim: true, match: [/^https:\/\/\S+$/, 'Link must start with https://'] },
    chapter: { type: String, trim: true, maxlength: 80, default: 'General' },
    order: { type: Number, default: 0 },
    batches: {
      type: [{ type: ObjectId, ref: 'Batch' }],
      validate: [(v) => v.length > 0, 'Choose at least one batch'],
      index: true,
    },
    active: { type: Boolean, default: true }, // hidden from students when false
    createdBy: { type: ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Material', materialSchema);
