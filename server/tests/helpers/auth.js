import { makeUser, TEST_PASSWORD } from './factories.js';

export async function loginAs(client, { role = 'STUDENT', isActive = true, name } = {}) {
  const user = await makeUser({ role, isActive, name });
  const response = await client.post('/api/auth/login', {
    email: user.email,
    password: TEST_PASSWORD,
  });
  if (response.status !== 200) {
    throw new Error(`loginAs failed with status ${response.status}`);
  }
  return user;
}
