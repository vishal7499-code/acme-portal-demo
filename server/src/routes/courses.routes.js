// Course & fee editing (owner/admin). The public list is in public.routes.js.
import { Router } from 'express';
import Course from '../models/Course.js';
import { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';

const router = Router();
router.use(protect, staff());

router.get(
  '/',
  ah(async (req, res) => {
    res.json({ courses: await Course.find().sort({ order: 1, name: 1 }) });
  })
);

const clean = (b) => {
  const data = {};
  if (b.name !== undefined) {
    if (!String(b.name).trim()) throw fail(400, 'Course name is required');
    data.name = String(b.name).trim();
  }
  if (b.duration !== undefined) data.duration = String(b.duration).trim();
  if (b.description !== undefined) data.description = String(b.description).trim();
  if (b.fee !== undefined) {
    const fee = Number(b.fee);
    if (!(fee >= 0)) throw fail(400, 'Fee must be 0 or more');
    data.fee = Math.round(fee);
  }
  if (b.order !== undefined) data.order = Number(b.order) || 0;
  if (b.active !== undefined) data.active = Boolean(b.active);
  return data;
};

router.post(
  '/',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const data = clean(req.body);
    if (!data.name) throw fail(400, 'Course name is required');
    res.status(201).json({ course: await Course.create(data) });
  })
);

// Changing a course fee does not change fees already set for admitted students
router.patch(
  '/:id',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const course = await Course.findByIdAndUpdate(req.params.id, clean(req.body), { returnDocument: 'after', runValidators: true });
    if (!course) throw fail(404, 'Course not found');
    res.json({ course });
  })
);

export default router;
