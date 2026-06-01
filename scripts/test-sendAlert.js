const fs = require('fs');
const axios = require('axios');

(async () => {
  try {
    const body = fs.readFileSync('.tmp/sendAlerts_event.json', 'utf8');
    const res = await axios.post('http://localhost:9100/2015-03-31/functions/sendAlerts/invocations', JSON.parse(body), { headers: { 'Content-Type': 'application/json' } });
    console.log('Status:', res.status);
    console.log('Data:', res.data);
  } catch (err) {
    if (err.response) {
      console.error('Response error', err.response.status, err.response.data);
    } else {
      console.error('Error', err.message);
    }
    process.exit(1);
  }
})();
