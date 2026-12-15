// Create (or update) a staff account from the terminal.
// Usage: node scripts/create-staff.js <owner|admin|faculty> "Full Name" <mobile> <password>
import '../src/env.js';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import User, { STAFF_ROLES } from '../src/models/User.js';

const [, , role, name, mobile, password] = process.argv;

if (!STAFF_ROLES.includes(role) || !name || !mobile || !password) {
  console.log('Usage: node scripts/create-staff.js <owner|admin|faculty> "Full Name" <mobile> <password>');
  process.exit(1);
}

try {
  await connectDB();
  const existing = await User.findOne({ mobile }).select('+password');
  if (existing) {
    existing.set({ name, role, password, active: true });
    await existing.save();
    console.log(`Updated ${role}: ${name} (${mobile})`);
  } else {
    await User.create({ name, mobile, role, password });
    console.log(`Created ${role}: ${name} (${mobile})`);
  }
} catch (err) {
  console.error('Error:', err.message);
} finally {
  await mongoose.disconnect();
}
