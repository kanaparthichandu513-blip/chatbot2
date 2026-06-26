import http from 'http';

const BASE_URL = 'http://localhost:3000';

function get(path) {
  return new Promise((resolve, reject) => {
    http.get(`${BASE_URL}${path}`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    }).on('error', reject);
  });
}

function post(path, body) {
  return new Promise((resolve, reject) => {
    const dataStr = JSON.stringify(body);
    const req = http.request(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': dataStr.length
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });
    req.on('error', reject);
    req.write(dataStr);
    req.end();
  });
}

async function runTests() {
  console.log('--- STARTING SALON API ENDPOINTS VERIFICATION ---');
  try {
    // 1. Get services
    const srvRes = await get('/api/services');
    console.log(`1. GET /api/services: Status ${srvRes.status}, count: ${srvRes.data.length}`);
    if (srvRes.status !== 200 || srvRes.data.length !== 9) throw new Error('Services check failed');

    // 2. Get staff
    const stfRes = await get('/api/staff');
    console.log(`2. GET /api/staff: Status ${stfRes.status}, count: ${stfRes.data.length}`);
    if (stfRes.status !== 200 || stfRes.data.length !== 4) throw new Error('Staff check failed');

    const stylistId = stfRes.data[0].id;
    const serviceId = srvRes.data[0].id;
    const todayStr = new Date().toISOString().split('T')[0];

    // 3. Get slots
    const slotsRes = await get(`/api/slots?date=${todayStr}&staffId=${stylistId}`);
    console.log(`3. GET /api/slots: Status ${slotsRes.status}, slots available: ${slotsRes.data.length}`);
    if (slotsRes.status !== 200 || !Array.isArray(slotsRes.data)) throw new Error('Slots check failed');

    // 4. Create booking
    const bookingPayload = {
      customerName: 'Test Client',
      customerEmail: 'test@example.com',
      customerPhone: '555-1234',
      services: [serviceId],
      staffId: stylistId,
      date: todayStr,
      time: slotsRes.data[0] || '10:00'
    };
    const bookingRes = await post('/api/bookings', bookingPayload);
    console.log(`4. POST /api/bookings: Status ${bookingRes.status}, code: ${bookingRes.data.code}`);
    if (bookingRes.status !== 201 || !bookingRes.data.code) throw new Error('Create booking failed');

    const bookingCode = bookingRes.data.code;

    // 5. Lookup booking
    const lookupRes = await get(`/api/bookings/${bookingCode}`);
    console.log(`5. GET /api/bookings/${bookingCode}: Status ${lookupRes.status}, name: ${lookupRes.data.customerName}`);
    if (lookupRes.status !== 200 || lookupRes.data.customerName !== 'Test Client') throw new Error('Lookup booking failed');

    // 6. Admin get bookings
    const adminBkgRes = await get('/api/admin/bookings');
    console.log(`6. GET /api/admin/bookings: Status ${adminBkgRes.status}, total size: ${adminBkgRes.data.length}`);
    if (adminBkgRes.status !== 200 || adminBkgRes.data.length < 1) throw new Error('Admin get bookings failed');

    // 7. Admin get stats
    const adminStatsRes = await get('/api/admin/stats');
    console.log(`7. GET /api/admin/stats: Status ${adminStatsRes.status}, total bookings tracked: ${adminStatsRes.data.totalBookings}`);
    if (adminStatsRes.status !== 200 || adminStatsRes.data.totalBookings < 1) throw new Error('Admin stats failed');

    console.log('--- ALL ENDPOINTS VERIFIED SUCCESSFULLY ---');
  } catch (error) {
    console.error('--- VERIFICATION FAILED ---');
    console.error(error.message || error);
    process.exit(1);
  }
}

runTests();
