// Loads server/.env no matter which folder the server is started from.
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');
if (fs.existsSync(envPath)) dotenv.config({ path: envPath });
else console.warn(`No .env file found at ${envPath} (using system environment variables)`);
