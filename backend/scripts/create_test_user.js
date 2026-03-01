import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import User from '../models/user.model.js';

dotenv.config({ path: '.env' });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/vybe';

const createTestUser = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');

    const email = 'test@example.com';
    const username = 'testuser';
    const password = 'Password123!';

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });

    if (existingUser) {
      console.log('Test user already exists:');
      console.log(`Email: ${existingUser.email}`);
      console.log(`Username: ${existingUser.username}`);
      console.log('Password (if unchanged): Password123!');
    } else {
      const hashedPassword = await bcrypt.hash(password, 10);
      const newUser = new User({
        username,
        email,
        password: hashedPassword,
        name: 'Test User',
        bio: 'This is a test user account.',
      });

      await newUser.save();
      console.log('Test user created successfully:');
      console.log(`Email: ${email}`);
      console.log(`Username: ${username}`);
      console.log(`Password: ${password}`);
    }

    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
    process.exit(0);
  } catch (error) {
    console.error('Error creating test user:', error);
    process.exit(1);
  }
};

createTestUser();
