// "AI Knowledge" for the chatbot: owner/admin only. Mounted at /api/knowledge
import { Router } from 'express';
import KnowledgeChunk from '../models/KnowledgeChunk.js';
import AskLog from '../models/AskLog.js';
import { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { embedChunk, syncCourses, answerQuestion } from '../utils/knowledge.js';

const router = Router();
router.use(protect, staff(...APPROVERS));

router.get(
  '/',
  ah(async (req, res) => {
    const items = await KnowledgeChunk.find().sort({ source: 1, updatedAt: -1 }).populate('updatedBy', 'name');
    res.json({ items });
  })
);

const clean = (b) => {
  const title = String(b.title || '').trim();
  const text = String(b.text || '').trim();
  if (title.length < 3) throw fail(400, 'Write a short title or question (at least 3 letters)');
  if (text.length < 5) throw fail(400, 'Write the answer');
  if (title.length > 150) throw fail(400, 'Title is too long (max 150 letters)');
  if (text.length > 1500) throw fail(400, 'Answer is too long (max 1500 letters). Split it into two items.');
  return { title, text };
};

router.post(
  '/',
  ah(async (req, res) => {
    const doc = new KnowledgeChunk({ ...clean(req.body), source: 'manual', createdBy: req.staff._id, updatedBy: req.staff._id });
    await embedChunk(doc);
    res.status(201).json({ item: await KnowledgeChunk.findById(doc._id) });
  })
);

router.patch(
  '/:id',
  ah(async (req, res) => {
    const doc = await KnowledgeChunk.findById(req.params.id).select('+embedding');
    if (!doc) throw fail(404, 'Not found');
    if (req.body.active !== undefined) doc.active = Boolean(req.body.active);
    if (req.body.title !== undefined || req.body.text !== undefined) {
      if (doc.source === 'course') throw fail(400, 'Course information comes from Courses & fees. Edit it there, then press "Update from courses".');
      const { title, text } = clean({ title: req.body.title ?? doc.title, text: req.body.text ?? doc.text });
      doc.title = title;
      doc.text = text;
      doc.updatedBy = req.staff._id;
      await embedChunk(doc); // the meaning changed, so make a new embedding
    } else {
      doc.updatedBy = req.staff._id;
      await doc.save();
    }
    res.json({ item: await KnowledgeChunk.findById(doc._id) });
  })
);

// Rebuild course pieces from the Courses list (after changing fees or durations)
router.post(
  '/sync-courses',
  ah(async (req, res) => {
    res.json(await syncCourses(req.staff._id));
  })
);

// Try a question without saving it to the log
router.post(
  '/try',
  ah(async (req, res) => {
    const question = String(req.body.question || '').trim().slice(0, 300);
    if (question.length < 2) throw fail(400, 'Type a question');
    res.json(await answerQuestion(question));
  })
);

// Questions the bot could not answer
router.get(
  '/unanswered',
  ah(async (req, res) => {
    const logs = await AskLog.find({ answered: false, resolved: false }).sort({ createdAt: -1 }).limit(100);
    const total = await AskLog.countDocuments({ createdAt: { $gte: new Date(Date.now() - 30 * 86400_000) } });
    res.json({ logs, askedLast30Days: total });
  })
);

router.patch(
  '/unanswered/:id',
  ah(async (req, res) => {
    await AskLog.updateOne({ _id: req.params.id }, { resolved: true });
    res.json({ ok: true });
  })
);

export default router;
