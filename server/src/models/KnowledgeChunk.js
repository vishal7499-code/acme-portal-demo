import mongoose from 'mongoose';

// One piece of institute information the "Ask ACME" chatbot can use.
// source 'manual' = written by owner/admin on the AI Knowledge page
// source 'course' = made automatically from the Courses list (fees, duration)
const knowledgeSchema = new mongoose.Schema(
  {
    source: { type: String, enum: ['manual', 'course'], default: 'manual', index: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    text: { type: String, required: true, trim: true, maxlength: 1500 },
    active: { type: Boolean, default: true },
    embedding: { type: [Number], select: false }, // 768 numbers; hidden from normal queries
    embeddedAt: Date,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('KnowledgeChunk', knowledgeSchema);
