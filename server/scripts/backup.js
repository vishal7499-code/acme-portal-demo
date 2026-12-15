// Weekly backup: saves every collection to server/backups/YYYY-MM-DD/<collection>.json
// Usage: npm run backup
// Keep the backups folder OFF GitHub (it is in .gitignore). Copy it to a pen drive or Google Drive.
import '../src/env.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';

const { EJSON } = mongoose.mongo.BSON; // keeps ObjectIds and dates exact
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'backups');
const folder = path.join(root, new Date().toISOString().slice(0, 10));

try {
  await connectDB();
  fs.mkdirSync(folder, { recursive: true });
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  let total = 0;
  for (const { name } of collections) {
    const docs = await db.collection(name).find().toArray();
    fs.writeFileSync(path.join(folder, `${name}.json`), EJSON.stringify(docs, null, 0, { relaxed: false }));
    console.log(`  ${name}: ${docs.length} records`);
    total += docs.length;
  }
  console.log(`Backup saved: ${folder} (${total} records)`);
} catch (err) {
  console.error('Backup failed:', err.message);
} finally {
  await mongoose.disconnect();
}
