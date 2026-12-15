import { Router } from 'express';
import Enquiry, { ENQUIRY_STATUS } from '../models/Enquiry.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail, MOBILE } from '../utils/http.js';

const router = Router();
router.use(protect, staff());

router.get(
  '/',
  ah(async (req, res) => {
    const filter = ENQUIRY_STATUS.includes(req.query.status) ? { status: req.query.status } : {};
    const enquiries = await Enquiry.find(filter).populate('createdBy', 'name').sort({ createdAt: -1 }).limit(300);
    res.json({ enquiries });
  })
);

// Walk-in or phone enquiry added by staff
router.post(
  '/',
  ah(async (req, res) => {
    const { name, mobile, course, message, type, preferredDate } = req.body;
    if (!name || name.trim().length < 2) throw fail(400, 'Please enter the name');
    if (!MOBILE.test(mobile || '')) throw fail(400, 'Enter a valid 10-digit mobile number');
    const enquiry = await Enquiry.create({
      name: name.trim(),
      mobile,
      course,
      message,
      type: type === 'demo' ? 'demo' : 'enquiry',
      preferredDate: preferredDate ? new Date(preferredDate) : undefined,
      source: 'staff',
      createdBy: req.staff._id,
    });
    res.status(201).json({ enquiry });
  })
);

// Update follow-up status / notes
router.patch(
  '/:id',
  ah(async (req, res) => {
    const update = {};
    if (req.body.status !== undefined) {
      if (!ENQUIRY_STATUS.includes(req.body.status)) throw fail(400, 'Invalid status');
      update.status = req.body.status;
    }
    if (req.body.notes !== undefined) update.notes = req.body.notes;
    const enquiry = await Enquiry.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after', runValidators: true });
    if (!enquiry) throw fail(404, 'Enquiry not found');
    res.json({ enquiry });
  })
);

export default router;
