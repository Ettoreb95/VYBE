import request from 'supertest';
import { app } from '../socket.js';
import { getCsrfToken, createUserAndLogin } from './helpers.js';

const main = async () => {
  const csrfToken = await getCsrfToken(app);
  const authData = await createUserAndLogin();
  const authToken = authData.token;

  const postRes = await request(app)
    .post('/api/v1/posts/create')
    .set('x-csrf-token', csrfToken)
    .set('Cookie', `${authToken}; csrf-token=${csrfToken}`)
    .send({ content: 'Post for comments' });

  console.log('STATUS', postRes.statusCode);
  console.log('BODY', JSON.stringify(postRes.body));
};

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
