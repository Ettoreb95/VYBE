import mongoose from 'mongoose';
import AppError from './AppError.js';

export async function cursorPaginate(Model, filter = {}, options = {}) {
  const {
    cursor = null,
    limit = 20,
    sort = { _id: -1 },
    populate = [],
    select = null,
    lean = true,
  } = options;

  const query = { ...filter };
  const [[sortField, sortDir]] = Object.entries(sort).length
    ? Object.entries(sort)
    : [['_id', -1]];

  if (cursor) {
    let cursorValue = cursor;
    try {
      // Coercion in base al tipo di campo ordinato
      if (sortField === '_id') {
        if (!mongoose.isValidObjectId(cursor)) {
          throw new AppError('Invalid cursor', 400, 'INVALID_CURSOR');
        }
        cursorValue = new mongoose.Types.ObjectId(cursor);
      } else {
        const asDate = new Date(cursor);
        if (!isNaN(asDate.getTime())) {
          cursorValue = asDate;
        } else if (!isNaN(Number(cursor))) {
          cursorValue = Number(cursor);
        } else {
          // Manteniamo stringa come ultima spiaggia; non lanciare qui
          cursorValue = String(cursor);
        }
      }

      const comp = sortDir === -1 ? '$lt' : '$gt';
      query[sortField] = { [comp]: cursorValue };
    } catch (e) {
      if (e instanceof AppError) {
        throw e;
      }
      throw new AppError('Invalid cursor', 400, 'INVALID_CURSOR');
    }
  }

  let q = Model.find(query).sort(sort).limit(Number(limit) + 1);
  if (select) q = q.select(select);
  if (Array.isArray(populate) && populate.length > 0) {
    for (const p of populate) q = q.populate(p);
  }
  if (lean) q = q.lean();

  let docs;
  try {
    docs = await q.exec();
  } catch (err) {
    // CastError o simili → esponiamo errore esplicito
    if (err?.name === 'CastError') {
      throw new AppError('Invalid cursor', 400, 'INVALID_CURSOR');
    }
    throw err;
  }
  const hasMore = docs.length > limit;
  const data = hasMore ? docs.slice(0, limit) : docs;
  let nextCursor = null;
  if (data.length > 0 && hasMore) {
    const last = data[data.length - 1];
    const v = last[sortField] ?? last._id;
    nextCursor =
      v instanceof Date ? v.toISOString() : typeof v === 'object' ? String(v) : String(v);
  }

  return { data, nextCursor, hasMore };
}
