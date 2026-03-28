import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';

dotenv.config();

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);

  let user = await User.findOne({ username: 'demouser' });
  if (!user) {
    const hashed = await bcrypt.hash('Demo1234!', 10);
    user = await User.create({
      username: 'demouser',
      email: 'demo@vybe.app',
      password: hashed,
      name: 'Demo',
      surname: 'User',
      displayName: 'Demo User',
    });
    console.log('✅ DemoUser creato:', user._id.toString());
  }

  const topic = 'general';
  const memberships = Array.isArray(user.topicMemberships) ? user.topicMemberships : [];
  const hasMembership = memberships.find((m) => String(m?.topic) === topic);
  if (!hasMembership) {
    user.topicMemberships.push({ topic, level: 2 });
    await user.save();
    console.log('✅ Membership topic aggiunta:', topic);
  }

  const existingPost = await Post.findOne({ topic }).sort({ createdAt: 1 });
  if (!existingPost) {
    await Post.create({
      author: user._id,
      content: 'Thread principale',
      topic,
      title: 'General',
    });
    console.log('✅ Post iniziale creato per il topic:', topic);
  }

  await mongoose.disconnect();
  console.log('✅ Seed completato');
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
