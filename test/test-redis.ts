import { createClient } from 'redis';

async function testRedis() {
  const client = createClient({ url: 'redis://host.docker.internal:6379' });
  await client.connect();
  await client.set('test-redis-connection', 'connected');
  console.log(await client.get('test-redis-connection'));
  await client.quit();
}
testRedis();
