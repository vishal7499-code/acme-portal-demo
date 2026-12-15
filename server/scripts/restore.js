// Restore a backup made with `npm run backup`.
// Usage:  npm run restore -- 2026-12-13          (shows what would happen, changes nothing)
//         npm run restore -- 2026-12-13 --yes    (REPLACES the data in the database)
// Tip: test restores on a separate database first by changing MONGO_URI in .env.
import '../src/env.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';

const { EJSON } = mongoose.mongo.BSON;
const [, , date, confirm] = process.argv;
const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'backups', date || '');

if (!date || !fs.existsSync(folder)) {
  console.log('Usage: npm run restore -- <YYYY-MM-DD> [--yes]');
  console.log('Backup folder not found:', folder);
  process.exit(1);
}

try {
  await connectDB();
  const db = mongoose.connection.db;
  for (const file of fs.readdirSync(folder).filter((f) => f.endsWith('.json'))) {
    const name = file.replace(/\.json$/, '');
    const docs = EJSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'), { relaxed: false });
    if (confirm !== '--yes') {
      console.log(`  would restore ${name}: ${docs.length} records`);
      continue;
    }
    await db.collection(name).deleteMany({});
    if (docs.length) await db.collection(name).insertMany(docs);
    console.log(`  restored ${name}: ${docs.length} records`);
  }
  if (confirm !== '--yes') console.log('Nothing changed. Add --yes to really restore.');
  else console.log('Restore complete.');
} catch (err) {
  console.error('Restore failed:', err.message);
} finally {
  await mongoose.disconnect();
}
