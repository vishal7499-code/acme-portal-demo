import mongoose from 'mongoose';

// Questions visitors asked the chatbot. Kept for 90 days, then removed automatically.
// No names or phone numbers are stored here.
const askLogSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 300 },
    answered: { type: Boolean, default: false, index: true },
    topScore: Number, // how close the best knowledge match was (0–1)
    resolved: { type: Boolean, default: false }, // admin added an answer or dismissed it
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 },
  },
  { versionKey: false }
);

export default mongoose.model('AskLog', askLogSchema);
