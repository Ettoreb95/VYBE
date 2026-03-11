import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/user.model.js';
import dotenv from 'dotenv';
import logger from './utils/logger.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/vybe';

const seedUser = async () => {
    try {
        await mongoose.connect(MONGO_URI);
        logger.info('Connected to MongoDB');

        const email = 'test@vybe.com';
        const password = 'Password123!';
        const username = 'vybe_tester';

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            logger.info('User already exists. Updating password...');
            const hashedPassword = await bcrypt.hash(password, 10);
            existingUser.password = hashedPassword;
            existingUser.username = username; // Ensure username matches
            await existingUser.save();
            logger.info('User updated successfully.');
        } else {
            logger.info('User not found. Creating new user...');
            const hashedPassword = await bcrypt.hash(password, 10);
            const newUser = new User({
                username,
                email,
                password: hashedPassword,
                name: 'Vybe Tester',
                bio: 'Official test account',
                profileImage: `https://ui-avatars.com/api/?name=${username}&background=random`
            });
            await newUser.save();
            logger.info('User created successfully.');
        }

        process.exit(0);
    } catch (error) {
        logger.error('Error seeding user:', error);
        process.exit(1);
    }
};

seedUser();
