// Who can work with which batch
import Batch from '../models/Batch.js';
import { APPROVERS } from '../models/User.js';
import { fail } from './http.js';

export const isApprover = (req) => Boolean(req.staff) && APPROVERS.includes(req.staff.role);

// Batch ids the logged-in teacher is assigned to
export const myBatchIds = (req) => Batch.find({ faculty: req.staff._id }).distinct('_id');

// Loads a batch and checks that this staff member may use it (owner/admin: any batch)
export async function assertBatch(req, batchId) {
  const batch = await Batch.findById(batchId);
  if (!batch) throw fail(404, 'Batch not found');
  if (!isApprover(req) && !batch.faculty.some((f) => f.equals(req.staff._id))) throw fail(403, 'This is not your batch');
  return batch;
}
