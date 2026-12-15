import { useEffect, useState } from 'react';
import api from '../api';

// Active batches this staff member can use (owner/admin: all; faculty: own)
export default function useBatches() {
  const [batches, setBatches] = useState(null);
  useEffect(() => {
    api
      .get('/batches')
      .then((r) => setBatches(r.data.batches.filter((b) => b.active)))
      .catch(() => setBatches([]));
  }, []);
  return batches;
}
