// Routes used by the public website (no login)
import { Router } from 'express';
import Course from '../models/Course.js';
import Enquiry from '../models/Enquiry.js';
import { ah, fail, MOBILE } from '../utils/http.js';

const router = Router();

router.get(
  '/courses',
  ah(async (req, res) => {
    const courses = await Course.find({ active: true }).sort({ order: 1, name: 1 }).select('name duration fee description');
    res.json({ courses });
  })
);

// Simple protection against spam: max 5 enquiries per hour per IP
const hits = new Map();
const tooMany = (ip) => {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 5;
};

router.post(
  '/enquiries',
  ah(async (req, res) => {
    const { name, mobile, course, message, type, preferredDate, website, source } = req.body;
    if (website) return res.status(201).json({ ok: true }); // hidden "honeypot" field filled = bot
    if (tooMany(req.ip)) throw fail(429, 'Too many requests. Please call us instead.');
    if (!name || name.trim().length < 2) throw fail(400, 'Please enter your name');
    if (!MOBILE.test(mobile || '')) throw fail(400, 'Enter a valid 10-digit mobile number');

    await Enquiry.create({
      name: name.trim(),
      mobile,
      course,
      message,
      type: type === 'demo' ? 'demo' : 'enquiry',
      preferredDate: type === 'demo' && preferredDate ? new Date(preferredDate) : undefined,
      source: source === 'chatbot' ? 'chatbot' : 'website',
    });
    res.status(201).json({ ok: true });
  })
);

export default router;
