// Students take online tests here: /api/student/online-tests
import { Router } from 'express';
import OnlineTest from '../models/OnlineTest.js';
import Attempt from '../models/Attempt.js';
import { protect, studentOnly } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { shuffle, gradeAttempt, finalizeIfExpired, syncToMarks, GRACE_MS } from '../utils/onlineTests.js';

const router = Router();
router.use(protect, studentOnly);

// Tests meant for this student (their batch, and their course if the test is course-specific)
const myFilter = (req) => ({
  batches: req.student.batch,
  $or: [{ course: null }, { course: { $exists: false } }, { course: req.student.course }],
});

const status = (t) => (Date.now() < t.startAt.getTime() ? 'upcoming' : Date.now() <= t.endAt.getTime() ? 'live' : 'ended');

async function myTest(req) {
  const test = await OnlineTest.findOne({ _id: req.params.id, ...myFilter(req) });
  if (!test) throw fail(404, 'Test not found');
  return test;
}

// The student's view of one MCQ attempt: questions in their shuffled order, options shuffled, NO answers
function paper(test, attempt) {
  const items = Object.fromEntries(test.items.map((i) => [String(i._id), i]));
  return attempt.order.map((id, pos) => {
    const item = items[id];
    const perm = attempt.optionOrders[pos];
    const chosen = attempt.answers.get(id);
    return { id, text: item.text, options: perm.map((orig) => item.options[orig]), chosen: chosen === undefined ? null : perm.indexOf(chosen) };
  });
}

router.get(
  '/',
  ah(async (req, res) => {
    const tests = await OnlineTest.find(myFilter(req)).sort({ startAt: -1 }).limit(100); // full test needed to grade expired attempts
    const attempts = await Attempt.find({ student: req.student._id, onlineTest: { $in: tests.map((t) => t._id) } });
    const map = Object.fromEntries(attempts.map((a) => [String(a.onlineTest), a]));
    for (const t of tests) await finalizeIfExpired(map[String(t._id)], t);
    res.json({
      tests: tests.map((t) => {
        const a = map[String(t._id)];
        const st = status(t);
        return {
          _id: t._id,
          title: t.title,
          kind: t.kind,
          startAt: t.startAt,
          endAt: t.endAt,
          durationMin: t.durationMin,
          questions: t.items.length,
          tasks: t.tasks.length,
          totalMarks: t.totalMarks,
          status: st,
          submitted: Boolean(a?.submittedAt),
          inProgress: Boolean(a && !a.submittedAt && t.kind === 'mcq'),
          // Scores are shown only after the test window closes
          score: st === 'ended' ? a?.score ?? null : null,
          graded: Boolean(a?.gradedAt),
        };
      }),
    });
  })
);

// Start (or continue) a test
router.post(
  '/:id/start',
  ah(async (req, res) => {
    const test = await myTest(req);
    const st = status(test);
    if (st === 'upcoming') throw fail(400, 'This test has not started yet');

    if (test.kind === 'practical') {
      if (st === 'ended') throw fail(400, 'This test is over');
      return res.json({ kind: 'practical', title: test.title, instructions: test.instructions, endAt: test.endAt, tasks: test.tasks, totalMarks: test.totalMarks });
    }

    let attempt = await Attempt.findOne({ onlineTest: test._id, student: req.student._id });
    if (attempt) await finalizeIfExpired(attempt, test);
    if (attempt?.submittedAt) return res.json({ kind: 'mcq', submitted: true });
    if (!attempt) {
      if (st === 'ended') throw fail(400, 'This test is over');
      const now = Date.now();
      const order = shuffle(test.items.map((i) => String(i._id)));
      const items = Object.fromEntries(test.items.map((i) => [String(i._id), i]));
      attempt = await Attempt.create({
        onlineTest: test._id,
        student: req.student._id,
        startedAt: new Date(now),
        deadline: new Date(Math.min(now + test.durationMin * 60_000, test.endAt.getTime())),
        order,
        optionOrders: order.map((id) => shuffle(items[id].options.map((_, k) => k))),
      });
    }
    res.json({
      kind: 'mcq',
      title: test.title,
      instructions: test.instructions,
      marksPerQuestion: test.marksPerQuestion,
      totalMarks: test.totalMarks,
      deadline: attempt.deadline,
      serverNow: new Date(),
      questions: paper(test, attempt),
    });
  })
);

async function openAttempt(req) {
  const test = await myTest(req);
  const attempt = await Attempt.findOne({ onlineTest: test._id, student: req.student._id });
  if (!attempt) throw fail(400, 'Start the test first');
  if (attempt.submittedAt) throw fail(400, 'You have already submitted this test');
  if (Date.now() > attempt.deadline.getTime() + GRACE_MS) {
    await gradeAttempt(attempt, test, { auto: true });
    await syncToMarks(test);
    throw fail(400, 'Time is over. Your answers were submitted.');
  }
  return { test, attempt };
}

// Save one answer: PUT /:id/answer { question: <item id>, option: <position shown on screen> }
router.put(
  '/:id/answer',
  ah(async (req, res) => {
    const { attempt } = await openAttempt(req);
    const pos = attempt.order.indexOf(String(req.body.question));
    if (pos < 0) throw fail(400, 'Question not in this test');
    const perm = attempt.optionOrders[pos];
    const shown = Number(req.body.option);
    if (req.body.option === null) attempt.answers.delete(String(req.body.question));
    else if (Number.isInteger(shown) && shown >= 0 && shown < perm.length) attempt.answers.set(String(req.body.question), perm[shown]);
    else throw fail(400, 'Invalid option');
    await attempt.save();
    res.json({ ok: true });
  })
);

router.post(
  '/:id/submit',
  ah(async (req, res) => {
    const { test, attempt } = await openAttempt(req);
    await gradeAttempt(attempt, test);
    await syncToMarks(test);
    res.json({ ok: true, resultsAt: test.endAt });
  })
);

// Counted when the student leaves the test page (switches tab/app)
router.post(
  '/:id/tab-switch',
  ah(async (req, res) => {
    const test = await myTest(req);
    await Attempt.updateOne({ onlineTest: test._id, student: req.student._id, submittedAt: null }, { $inc: { tabSwitches: 1 } });
    res.json({ ok: true });
  })
);

// Result with correct answers: only after the window closes
router.get(
  '/:id/result',
  ah(async (req, res) => {
    const test = await myTest(req);
    const attempt = await Attempt.findOne({ onlineTest: test._id, student: req.student._id });
    if (attempt) await finalizeIfExpired(attempt, test);
    if (status(test) !== 'ended') {
      return res.json({ ready: false, endAt: test.endAt, submitted: Boolean(attempt?.submittedAt || attempt?.gradedAt) });
    }
    const base = { ready: true, title: test.title, kind: test.kind, totalMarks: test.totalMarks, score: attempt?.score ?? null, absent: !attempt || attempt.score == null };
    if (test.kind === 'practical') {
      const marks = Object.fromEntries((attempt?.taskMarks || []).map((t) => [t.task, t.marks]));
      return res.json({ ...base, remark: attempt?.remark, tasks: test.tasks.map((t) => ({ text: t.text, max: t.marks, marks: marks[String(t._id)] ?? null })) });
    }
    res.json({
      ...base,
      correctCount: attempt?.correctCount ?? 0,
      questions: test.items.map((item) => {
        const mine = attempt?.answers?.get(String(item._id));
        return {
          text: item.text,
          options: item.options,
          correct: item.correct,
          chosen: mine === undefined ? null : mine,
          explanation: item.explanation,
        };
      }),
    });
  })
);

export default router;
