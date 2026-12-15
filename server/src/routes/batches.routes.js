import { Router } from 'express';
import Batch from '../models/Batch.js';
import Student from '../models/Student.js';
import User, { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';

const router = Router();
router.use(protect, staff());

// Owner/admin see all batches; faculty see their own
router.get(
  '/',
  ah(async (req, res) => {
    const filter = APPROVERS.includes(req.staff.role) ? {} : { faculty: req.staff._id };
    const batches = await Batch.find(filter).populate('faculty', 'name').sort({ name: 1 }).lean();
    const counts = await Student.aggregate([
      { $match: { status: 'approved', active: true, batch: { $in: batches.map((b) => b._id) } } },
      { $group: { _id: '$batch', n: { $sum: 1 } } },
    ]);
    const map = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
    res.json({ batches: batches.map((b) => ({ ...b, students: map[String(b._id)] || 0 })) });
  })
);

async function cleanBody(body) {
  const { name, timing, lab, faculty = [], active } = body;
  if (!name || !name.trim()) throw fail(400, 'Please enter a batch name');
   const ids = [...new Set((Array.isArray(faculty) ? faculty : [faculty]).filter(Boolean).map(String))];
  const users = await User.find({ _id: { $in: ids } }).select('active');
  if (users.length !== ids.length) throw fail(400, 'One of the selected teachers was not found');
  // Deactivated staff are removed from the batch automatically
  const data = { name: name.trim(), timing, lab, faculty: users.filter((u) => u.active).map((u) => u._id) };
  if (active !== undefined) data.active = Boolean(active);
  return data;
}

router.post(
  '/',
  staff(...APPROVERS),
  ah(async (req, res) => {
    res.status(201).json({ batch: await Batch.create(await cleanBody(req.body)) });
  })
);

router.patch(
  '/:id',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const batch = await Batch.findByIdAndUpdate(req.params.id, await cleanBody(req.body), { returnDocument: 'after', runValidators: true });
    if (!batch) throw fail(404, 'Batch not found');
    res.json({ batch });
  })
);

export default router;
