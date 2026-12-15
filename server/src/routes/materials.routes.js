// Staff: study material (notes, video lectures) shared by batch. No approval needed.
import { Router } from 'express';
import mongoose from 'mongoose';
import Material, { MATERIAL_TYPES } from '../models/Material.js';
import MaterialProgress from '../models/MaterialProgress.js';
import Student from '../models/Student.js';
import Batch from '../models/Batch.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { isApprover, myBatchIds } from '../utils/scope.js';

const router = Router();
router.use(protect, staff());

// Faculty may share only with their own batches
async function checkBatches(req, batches) {
  const ids = [...new Set((Array.isArray(batches) ? batches : [batches]).filter(Boolean).map(String))];
  if (!ids.length) throw fail(400, 'Choose at least one batch');
  const found = await Batch.find({ _id: { $in: ids } }).select('faculty');
  if (found.length !== ids.length) throw fail(400, 'One of the batches was not found');
  if (!isApprover(req) && found.some((b) => !b.faculty.some((f) => f.equals(req.staff._id)))) {
    throw fail(403, 'You can share only with your own batches');
  }
  return ids;
}

function clean(body) {
  const data = {};
  if (body.title !== undefined) data.title = String(body.title).trim();
  if (body.description !== undefined) data.description = String(body.description).trim();
  if (body.chapter !== undefined) data.chapter = String(body.chapter).trim() || 'General';
  if (body.order !== undefined) data.order = Number(body.order) || 0;
  if (body.active !== undefined) data.active = Boolean(body.active);
  if (body.type !== undefined) {
    if (!MATERIAL_TYPES.includes(body.type)) throw fail(400, 'Type must be video, pdf or link');
    data.type = body.type;
  }
  if (body.url !== undefined) {
    const url = String(body.url).trim();
    if (!/^https:\/\/\S+$/.test(url)) throw fail(400, 'Paste a full link starting with https://');
    data.url = url;
  }
  return data;
}

async function editable(req) {
  const m = await Material.findById(req.params.id);
  if (!m) throw fail(404, 'Material not found');
  if (!isApprover(req) && !m.createdBy.equals(req.staff._id)) throw fail(403, 'You can change only material you added');
  return m;
}

// List with progress numbers: GET /api/materials?batch=<id>
router.get(
  '/',
  ah(async (req, res) => {
    const filter = {};
    if (!isApprover(req)) {
      const mine = await myBatchIds(req);
      filter.$or = [{ batches: { $in: mine } }, { createdBy: req.staff._id }];
    }
    if (req.query.batch) filter.batches = req.query.batch;
    const materials = await Material.find(filter)
      .populate('batches', 'name')
      .populate('createdBy', 'name')
      .sort({ chapter: 1, order: 1, createdAt: 1 })
      .lean();

    // Students per batch, and opened / completed counts per material
    const batchIds = [...new Set(materials.flatMap((m) => m.batches.map((b) => String(b._id))))];
    const [perBatch, progress] = await Promise.all([
      Student.aggregate([
        { $match: { status: 'approved', active: true, batch: { $in: batchIds.map((id) => new mongoose.Types.ObjectId(id)) } } },
        { $group: { _id: '$batch', n: { $sum: 1 } } },
      ]),
      MaterialProgress.aggregate([
        { $match: { material: { $in: materials.map((m) => m._id) } } },
        { $group: { _id: '$material', opened: { $sum: 1 }, completed: { $sum: { $cond: [{ $ifNull: ['$completedAt', false] }, 1, 0] } } } },
      ]),
    ]);
    const batchCount = Object.fromEntries(perBatch.map((b) => [String(b._id), b.n]));
    const prog = Object.fromEntries(progress.map((p) => [String(p._id), p]));

    res.json({
      materials: materials.map((m) => ({
        ...m,
        students: m.batches.reduce((t, b) => t + (batchCount[String(b._id)] || 0), 0),
        opened: prog[String(m._id)]?.opened || 0,
        completed: prog[String(m._id)]?.completed || 0,
      })),
    });
  })
);

router.post(
  '/',
  ah(async (req, res) => {
    const data = clean(req.body);
    if (!data.title) throw fail(400, 'Please enter a title');
    if (!data.type) throw fail(400, 'Choose the type');
    if (!data.url) throw fail(400, 'Paste the link');
    data.batches = await checkBatches(req, req.body.batches);
    const material = await Material.create({ ...data, createdBy: req.staff._id });
    res.status(201).json({ material });
  })
);

router.patch(
  '/:id',
  ah(async (req, res) => {
    const material = await editable(req);
    Object.assign(material, clean(req.body));
    if (req.body.batches !== undefined) material.batches = await checkBatches(req, req.body.batches);
    await material.save();
    res.json({ material });
  })
);

router.delete(
  '/:id',
  ah(async (req, res) => {
    const material = await editable(req);
    await MaterialProgress.deleteMany({ material: material._id });
    await material.deleteOne();
    res.json({ ok: true });
  })
);

// Who opened / completed it: GET /api/materials/:id/progress
router.get(
  '/:id/progress',
  ah(async (req, res) => {
    const material = await Material.findById(req.params.id);
    if (!material) throw fail(404, 'Material not found');
    let batches = material.batches;
    if (!isApprover(req)) {
      const mine = (await myBatchIds(req)).map(String);
      batches = batches.filter((b) => mine.includes(String(b)));
    }
    const [students, rows] = await Promise.all([
      Student.find({ batch: { $in: batches }, status: 'approved', active: true }).select('name studentId batch').populate('batch', 'name').sort({ name: 1 }),
      MaterialProgress.find({ material: material._id }).lean(),
    ]);
    const map = Object.fromEntries(rows.map((r) => [String(r.student), r]));
    res.json({
      students: students.map((s) => {
        const r = map[String(s._id)];
        return { _id: s._id, name: s.name, studentId: s.studentId, batch: s.batch?.name, openedAt: r?.firstOpenedAt || null, completedAt: r?.completedAt || null };
      }),
    });
  })
);

export default router;
