
const API_URL = 'http://localhost:5001/api/auth/signup';

const user = {
  username: 'vybe_tester',
  email: 'test@vybe.com',
  password: 'Password123!'
};

async function createUser() {
  console.log('Attempting to create user:', user.email);
  
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(user)
    });

    const data = await response.json();

    if (response.ok) {
      console.log('User created successfully!');
      console.log('Username:', user.username);
      console.log('Email:', user.email);
      console.log('Password:', user.password);
    } else {
      console.log('Failed to create user:', data);
      if (data.message && (data.message.includes('already exists') || data.message.includes('Email already in use'))) {
         console.log('User likely already exists. You can use these credentials:');
         console.log('Username:', user.username);
         console.log('Email:', user.email);
         console.log('Password:', user.password);
      }
    }
  } catch (error) {
    console.error('Error connecting to API:', error.message);
  }
}

createUser();
