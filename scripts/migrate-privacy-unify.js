import mongoose from 'mongoose';
import User from '../backend/models/user.model.js';

const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!uri) {
  console.error('Missing MONGO_URI env var');
  process.exit(1);
}

await mongoose.connect(uri);

const cursor = User.find({ privacySettings: { $exists: true } }).lean().cursor();

let updated = 0;
for await (const user of cursor) {
  const ps = user.privacySettings || {};
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        'privacy.postVisibility': ps.postVisibility || 'Everyone',
        'privacy.commentVisibility': ps.commentVisibility || 'Everyone',
        'privacy.tagApproval': ps.tagApproval || 'Allow Always',
        'privacy.directMessageVisibility': ps.directMessageVisibility || 'Everyone',
        'privacy.accountVisibility': ps.accountVisibility || 'Public',
        'privacy.followerListVisibility': ps.followerListVisibility || 'Public',
        'privacy.newFollowerNotification': ps.newFollowerNotification || 'Notify',
      },
      $unset: { privacySettings: '' },
    }
  );
  updated++;
}
console.log(`Migrated ${updated} users`);
await mongoose.disconnect();

