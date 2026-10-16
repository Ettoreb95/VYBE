import mongoose from 'mongoose';
import Follow from '../models/follow.model.js';

const ALLOWED_VISIBILITY = ['public', 'contacts', 'friends_of_friends'];

/**
 * Normalizza il valore di visibilità ricevuto dal client.
 * Se non valido o assente, usa 'public'.
 */
export function normalizeVisibility(value) {
  if (typeof value !== 'string') return 'public';
  const v = value.trim().toLowerCase();
  return ALLOWED_VISIBILITY.includes(v) ? v : 'public';
}

/**
 * Calcola gli insiemi di ID autori i cui post sono visibili al viewer:
 *  - contacts: autori di cui il viewer è "contatto" (viewer segue l'autore
 *    oppure l'autore segue il viewer).
 *  - fof: contatti del viewer + contatti dei contatti (friends of friends).
 */
export async function getVisibleAuthorIds(viewerId) {
  if (!viewerId) return { contacts: new Set(), fof: new Set() };

  const viewerOid = typeof viewerId === 'string' ? new mongoose.Types.ObjectId(viewerId) : viewerId;

  const contactDocs = await Follow.find({
    $or: [{ follower: viewerOid }, { following: viewerOid }],
  })
    .select('follower following')
    .lean();

  const contacts = new Set();
  for (const doc of contactDocs) {
    if (doc.follower && !doc.follower.equals(viewerOid)) contacts.add(doc.follower.toString());
    if (doc.following && !doc.following.equals(viewerOid)) contacts.add(doc.following.toString());
  }

  const fof = new Set(contacts);
  if (contacts.size > 0) {
    const contactOids = Array.from(contacts).map((id) => new mongoose.Types.ObjectId(id));
    const fofDocs = await Follow.find({
      $or: [{ follower: { $in: contactOids } }, { following: { $in: contactOids } }],
    })
      .select('follower following')
      .lean();

    for (const doc of fofDocs) {
      if (doc.follower) fof.add(doc.follower.toString());
      if (doc.following) fof.add(doc.following.toString());
    }
  }

  return { contacts, fof };
}

/**
 * Restituisce la condizione MongoDB per filtrare i post in base alla
 * visibilità rispetto al viewer.
 *
 * - public (o campo mancante su post legacy): visibile a tutti
 * - contacts: visibile solo ai contatti dell'autore
 * - friends_of_friends: visibile ai contatti dell'autore e ai loro contatti
 * - l'autore vede sempre i propri post
 */
export async function buildVisibilityFilter(viewerId) {
  if (!viewerId) {
    return { $or: [{ visibility: 'public' }, { visibility: { $exists: false } }] };
  }

  const { contacts, fof } = await getVisibleAuthorIds(viewerId);
  const viewerOid = typeof viewerId === 'string' ? new mongoose.Types.ObjectId(viewerId) : viewerId;

  const conditions = [
    { $or: [{ visibility: 'public' }, { visibility: { $exists: false } }] },
    { author: viewerOid },
  ];

  if (contacts.size > 0) {
    const contactOids = Array.from(contacts).map((id) => new mongoose.Types.ObjectId(id));
    conditions.push({
      $and: [{ visibility: 'contacts' }, { author: { $in: contactOids } }],
    });
  }

  if (fof.size > 0) {
    const fofOids = Array.from(fof).map((id) => new mongoose.Types.ObjectId(id));
    conditions.push({
      $and: [{ visibility: 'friends_of_friends' }, { author: { $in: fofOids } }],
    });
  }

  return { $or: conditions };
}
