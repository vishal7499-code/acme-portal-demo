// Adds starter information for the "Ask ACME" chatbot and makes course pieces from the Courses list.
// Safe to run again: items you already edited are not changed.
// Check and correct every item afterwards on the portal's "AI Knowledge" page,
// and add your address, phone number, admission documents, etc.
import '../src/env.js';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import KnowledgeChunk from '../src/models/KnowledgeChunk.js';
import { embedChunk, syncCourses } from '../src/utils/knowledge.js';

const STARTER = [
  { title: 'Institute timings and holidays', text: 'ACME Computer Institute is open Monday to Saturday, 8 AM to 6 PM. Sunday is a holiday.' },
  { title: 'Location', text: 'ACME Computer Institute is in Gwalior, Madhya Pradesh.' },
  { title: 'DCA and PGDCA admission sessions', text: 'DCA and PGDCA (Makhanlal Chaturvedi University) admissions happen twice a year, in the July session and the December session.' },
  { title: 'Free demo class', text: 'You can book a free demo class from the Contact page of the website, or leave your name and mobile number in this chat. The office will call you to fix a time.' },
  { title: 'Free typing test', text: 'Anyone can take a free typing test on the website (Typing test page). No login is needed.' },
  { title: 'Class length', text: 'Each class is 1 hour, with practice on computers in the lab.' },
  { title: 'Weekly tests', text: 'Students have a weekly test every Saturday. Teachers also give online MCQ tests in the student portal.' },
  { title: 'Computer labs', text: 'The institute has 4 computer labs with internet.' },
  { title: 'Student portal', text: 'After admission, every student gets a Student ID and a 4-digit PIN to log in to the student portal. There they can see attendance, test marks, fees, study material, video lectures and online tests.' },
];

try {
  await connectDB();
  let added = 0;
  for (const s of STARTER) {
    const exists = await KnowledgeChunk.findOne({ source: 'manual', title: s.title });
    if (exists) continue;
    await embedChunk(new KnowledgeChunk({ ...s, source: 'manual' }));
    added += 1;
  }
  const courses = await syncCourses();
  console.log(`Starter items added: ${added}. Course items updated: ${courses.updated} of ${courses.courses}.`);
} catch (err) {
  console.error('Error:', err.message);
} finally {
  await mongoose.disconnect();
}
