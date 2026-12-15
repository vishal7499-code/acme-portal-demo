// Protects logins from password/PIN guessing.
// 1) Per account: 5 wrong tries -> locked for 15 minutes.
// 2) Per computer (IP): max 30 login attempts per 15 minutes.
import { fail } from './http.js';

export const MAX_TRIES = 5;
export const LOCK_MINUTES = 15;

const ipHits = new Map();
export function checkIp(ip) {
  const now = Date.now();
  const list = (ipHits.get(ip) || []).filter((t) => now - t < LOCK_MINUTES * 60_000);
  list.push(now);
  ipHits.set(ip, list);
  if (list.length > 30) throw fail(429, 'Too many login attempts from this computer. Please wait 15 minutes.');
}

export function checkLocked(account) {
  if (account?.lockUntil && account.lockUntil > Date.now()) {
    const mins = Math.ceil((account.lockUntil - Date.now()) / 60_000);
    throw fail(429, `Too many wrong tries. This account is locked for ${mins} more minute${mins > 1 ? 's' : ''}.`);
  }
}

export async function recordFailure(account) {
  if (!account) return;
  account.failedLogins = (account.failedLogins || 0) + 1;
  if (account.failedLogins >= MAX_TRIES) {
    account.failedLogins = 0;
    account.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60_000);
  }
  await account.save({ validateBeforeSave: false });
}

export async function recordSuccess(account) {
  if (account.failedLogins || account.lockUntil) {
    account.failedLogins = 0;
    account.lockUntil = undefined;
    await account.save({ validateBeforeSave: false });
  }
}
