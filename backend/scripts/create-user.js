import logger from './utils/logger.js';
const API_URL = 'http://localhost:5001/api/auth/signup';

const user = {
  username: 'vybe_tester',
  email: 'test@vybe.com',
  password: 'Password123!',
};

async function createUser() {
  logger.info('Attempting to create user:', user.email);

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(user),
    });

    const data = await response.json();

    if (response.ok) {
      logger.info('User created successfully!');
      logger.info('Username:', user.username);
      logger.info('Email:', user.email);
      logger.info('Password:', user.password);
    } else {
      logger.info('Failed to create user:', data);
      if (
        data.message &&
        (data.message.includes('already exists') || data.message.includes('Email already in use'))
      ) {
        logger.info('User likely already exists. You can use these credentials:');
        logger.info('Username:', user.username);
        logger.info('Email:', user.email);
        logger.info('Password:', user.password);
      }
    }
  } catch (error) {
    logger.error('Error connecting to API:', error.message);
  }
}

createUser();
