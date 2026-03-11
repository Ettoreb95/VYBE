import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import User from '../models/user.model.js';
import logger from '../utils/logger.js';

dotenv.config({ path: '.env' });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/vybe';

const createTestUser = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    logger.info('Connected to MongoDB');

    const email = 'test@example.com';
    const username = 'testuser';
    const password = 'Password123!';

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });

    if (existingUser) {
      logger.info('Test user already exists:');
      logger.info(`Email: ${existingUser.email}`);
      logger.info(`Username: ${existingUser.username}`);
      logger.info('Password (if unchanged): Password123!');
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
      logger.info('Test user created successfully:');
      logger.info(`Email: ${email}`);
      logger.info(`Username: ${username}`);
      logger.info(`Password: ${password}`);
    }

    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB');
    process.exit(0);
  } catch (error) {
    logger.error('Error creating test user:', error);
    process.exit(1);
  }
};

createTestUser();
