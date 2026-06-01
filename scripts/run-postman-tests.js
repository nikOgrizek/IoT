const axios = require('axios');
require('dotenv').config();

const BASE = process.env.BASE_URL || 'http://localhost:9100';

async function req(method, path, body, headers = {}) {
  const maxRetries = 3;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await axios({ method, url: BASE + path, data: body, headers, timeout: 10000 });
      console.log(`→ ${method.toUpperCase()} ${path} [${res.status}]`);
      console.log(JSON.stringify(res.data, null, 2));
      return res.data;
    } catch (e) {
      if (e.response) {
        console.error(`→ ${method.toUpperCase()} ${path} [${e.response.status}]`);
        console.error(JSON.stringify(e.response.data, null, 2));
        return null;
      }
      console.error(`→ ${method.toUpperCase()} ${path} ERROR (attempt ${attempt}):`, e.code || e.message);
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      return null;
    }
  }
}

(async () => {
  console.log('Running automated tests against', BASE);

  const email = 'test@example.com';
  const password = 'Secret123';

  console.log('\n1) Register');
  await req('post', '/register', { email, password }, { 'Content-Type': 'application/json' });

  console.log('\n2) Login');
  const login = await req('post', '/login', { email, password }, { 'Content-Type': 'application/json' });
  const token = login && login.token;

  if (!token) {
    console.error('Login failed, stopping tests.');
    process.exit(1);
  }

  console.log('\n3) Profile (with token)');
  await req('get', '/profile', null, { Authorization: `Bearer ${token}` });

  console.log('\n4) Post Sensor Data - Normal');
  await req('post', '/sensor-data', { deviceId: 'esp32-1', temperature: 25, humidity: 65, soilMoisture: 50, light: 500 }, { 'Content-Type': 'application/json' });

  console.log('\n5) Post Sensor Data - HIGH TEMP ALERT');
  await req('post', '/sensor-data', { deviceId: 'esp32-1', temperature: 38, humidity: 40, soilMoisture: 30, light: 500 }, { 'Content-Type': 'application/json' });

  console.log('\n6) Invoke processSensorData (simulate stream)');
  const streamEvent = {
    Records: [
      {
        eventName: 'INSERT',
        dynamodb: {
          NewImage: {
            deviceId: { S: 'esp32-1' },
            ts: { N: `${Date.now()}` },
            temperature: { N: '38' },
            humidity: { N: '40' },
            soilMoisture: { N: '30' },
            light: { N: '500' },
          },
        },
      },
    ],
  };
  await req('post', '/2015-03-31/functions/processSensorData/invocations', streamEvent, { 'Content-Type': 'application/json' });

  console.log('\n7) Invoke sendAlerts (simulate SQS message)');
  const sqsEvent = { Records: [{ body: JSON.stringify({ deviceId: 'esp32-1', ts: Date.now(), alert: { type: 'TEMP_HIGH', value: 38 } }) }] };
  await req('post', '/2015-03-31/functions/sendAlerts/invocations', sqsEvent, { 'Content-Type': 'application/json' });

  console.log('\n8) Analytics: history');
  await req('get', `/history?deviceId=esp32-1&limit=10`);

  console.log('\n9) Analytics: statistics');
  await req('get', `/statistics?deviceId=esp32-1&limit=50`);

  console.log('\nTests finished.');
  process.exit(0);
})();
