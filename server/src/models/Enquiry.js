import mongoose from 'mongoose';

export const ENQUIRY_STATUS = ['new', 'contacted', 'demo-done', 'joined', 'closed'];

const enquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    mobile: { type: String, required: true, match: [/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'] },
    course: { type: String, trim: true, maxlength: 80 },
    message: { type: String, trim: true, maxlength: 500 },
    type: { type: String, enum: ['enquiry', 'demo'], default: 'enquiry' },
    preferredDate: Date, // for demo class bookings
    status: { type: String, enum: ENQUIRY_STATUS, default: 'new', index: true },
    notes: { type: String, trim: true, maxlength: 500 },
    source: { type: String, enum: ['website', 'chatbot', 'staff'], default: 'website' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('Enquiry', enquirySchema);
