// Public "Ask ACME" chatbot (no login). Mounted at /api/public/ask
import { Router } from 'express';
import AskLog from '../models/AskLog.js';
import { answerQuestion } from '../utils/knowledge.js';
import { ah, fail } from '../utils/http.js';

const router = Router();

// Limits so nobody can use up the free Gemini quota:
// 20 questions per hour per visitor (IP), and a daily total for the whole website.
const PER_HOUR = 20;
const DAILY_LIMIT = Number(process.env.ASK_DAILY_LIMIT) || 400;
const hits = new Map();
let day = '';
let dayCount = 0;

function checkLimits(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
  if (list.length >= PER_HOUR) throw fail(429, 'You have asked a lot of questions. Please try again later, or call the institute.');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  if (today !== day) {
    day = today;
    dayCount = 0;
    hits.clear();
  }
  if (dayCount >= DAILY_LIMIT) throw fail(429, 'The assistant is resting for today. Please call the institute or send an enquiry.');
  list.push(now);
  hits.set(ip, list);
  dayCount += 1;
}

const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

router.post(
  '/',
  ah(async (req, res) => {
    const question = clip(req.body.question, 300);
    if (question.length < 2) throw fail(400, 'Please type your question');
    checkLimits(req.ip);

    const history = (Array.isArray(req.body.history) ? req.body.history : [])
      .slice(-3)
      .map((h) => ({ q: clip(h?.q, 300), a: clip(h?.a, 600) }))
      .filter((h) => h.q && h.a);

    const result = await answerQuestion(question, history);
    // Save the question (no personal details) so the admin can see what people ask
    AskLog.create({ question, answered: result.found, topScore: result.topScore }).catch(() => {});
    res.json({ answer: result.answer, found: result.found, interested: result.interested });
  })
);

export default router;
