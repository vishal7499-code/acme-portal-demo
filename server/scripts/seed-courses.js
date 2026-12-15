// Adds the institute's courses. Safe to run again: existing courses are not changed.
// Fill in duration and fee here (or in the database). Fee 0 shows "Ask for fees" on the website.
import '../src/env.js';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import Course from '../src/models/Course.js';

const COURSES = [
  { name: 'Basic Computer Course (BCC)', duration: '', fee: 0, description: 'Computer fundamentals, Windows, MS Word, Excel, PowerPoint, internet and email.' },
  { name: 'CPCT Preparation', duration: '', fee: 0, description: 'Computer proficiency and English & Hindi typing for the MP CPCT exam.' },
  { name: 'DCA', duration: '', fee: 0, description: 'Diploma in Computer Applications (MCU). Admissions in July and December sessions.' },
  { name: 'PGDCA', duration: '', fee: 0, description: 'Post Graduate Diploma in Computer Applications (MCU). Admissions in July and December sessions.' },
  { name: 'Smart Accountant (Tally with GST)', duration: '', fee: 0, description: 'Basic computer plus TallyPrime with GST for accounting jobs.' },
  { name: 'Web Development', duration: '', fee: 0, description: 'HTML, CSS, JavaScript and Bootstrap. Build real websites.' },
  { name: 'Typing (English & Hindi)', duration: '', fee: 0, description: 'English and Hindi (Remington GAIL / Mangal) typing with speed tests.' },
];

try {
  await connectDB();
  for (const [i, c] of COURSES.entries()) {
    await Course.updateOne({ name: c.name }, { $setOnInsert: { ...c, order: i } }, { upsert: true });
  }
  console.log(`Courses ready: ${await Course.countDocuments()}`);
} catch (err) {
  console.error('Error:', err.message);
} finally {
  await mongoose.disconnect();
}
