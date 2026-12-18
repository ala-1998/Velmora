import 'dotenv/config';
import mongoose from 'mongoose';

const baseUrl = `http://127.0.0.1:${process.env.PORT || '5000'}`;
const mongoUri =
  process.env.MONGODB_URI?.trim() || 'mongodb://127.0.0.1:27017/velmora_caisse';

function assert(condition, message) {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

async function request(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: response.status, json };
}

async function login(payload) {
  const res = await request('/api/auth/login', { method: 'POST', body: payload });
  assert(res.status === 200, `login returned ${res.status}: ${JSON.stringify(res.json)}`);
  assert(res.json?.success === true, 'login success is not true');
  return res.json.data;
}

async function cleanToday() {
  await mongoose.connect(mongoUri);
  const dateStr = new Date().toISOString().slice(0, 10);
  const start = new Date(`${dateStr}T00:00:00.000Z`);
  const end = new Date(`${dateStr}T23:59:59.999Z`);
  const Shift = mongoose.connection.collection('shifts');
  const Order = mongoose.connection.collection('orders');
  const Audit = mongoose.connection.collection('auditlogs');

  await Shift.deleteMany({ status: 'OPEN' });
  const todayShifts = await Shift.find({ openedAt: { $gte: start, $lte: end } }).toArray();
  const ids = todayShifts.map((shift) => shift._id);
  await Order.deleteMany({ $or: [{ shiftId: { $in: ids } }, { createdAt: { $gte: start, $lte: end } }] });
  await Audit.deleteMany({ createdAt: { $gte: start, $lte: end } });
  await Shift.deleteMany({ openedAt: { $gte: start, $lte: end } });
  await mongoose.disconnect();
}

try {
  await cleanToday();

  console.log('1. Health');
  const health = await request('/api/health');
  assert(health.status === 200, `health returned ${health.status}`);
  assert(health.json?.data?.dbState === 'connected', `database state is ${health.json?.data?.dbState}`);
  console.log('   PASS - HTTP 200, MongoDB connected');

  console.log('2. ADMIN login');
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD?.trim() ||
    process.env.SEED_ADMIN_PIN?.trim();
  assert(adminPassword, 'SEED_ADMIN_PASSWORD/SEED_ADMIN_PIN is missing');
  const adminSession = await login({ password: adminPassword });
  assert(adminSession.user.role === 'ADMIN', `admin role is ${adminSession.user.role}`);
  assert(typeof adminSession.token === 'string' && adminSession.token.length > 0, 'admin JWT missing');
  console.log('   PASS - role=ADMIN, JWT received');

  console.log('3. Admin dashboard');
  const dashboardRes = await request('/api/admin/dashboard?date=' + new Date().toISOString().slice(0, 10), {
    token: adminSession.token,
  });
  assert(dashboardRes.status === 200, `dashboard returned ${dashboardRes.status}`);
  for (const key of ['salesByProduct', 'shiftTotals', 'grandTotal', 'shifts', 'auditLogs']) {
    assert(dashboardRes.json?.data && key in dashboardRes.json.data, `dashboard missing ${key}`);
  }
  console.log('   PASS - all required dashboard fields present');

  console.log('4. DAY cashier login and open');
  const daySession = await login({ pinCode: process.env.SEED_DAY_PIN });
  assert(daySession.user.role === 'CASHIER', `DAY role is ${daySession.user.role}`);
  assert(daySession.user.shiftType === 'DAY', `DAY shiftType is ${daySession.user.shiftType}`);
  const openDay = await request('/api/shifts/open', {
    method: 'POST',
    token: daySession.token,
    body: { openingCash: 50 },
  });
  assert(openDay.status === 200 || openDay.status === 201, `DAY open returned ${openDay.status}`);
  console.log('   PASS - DAY shift opened with 50 DT');

  console.log('5. Products and DAY order');
  const productsRes = await request('/api/products', { token: daySession.token });
  assert(productsRes.status === 200, `products returned ${productsRes.status}`);
  const products = productsRes.json.data || [];
  const capucin = products.find((product) => product.name === 'Capucin');
  const express = products.find((product) => product.name === 'Express');
  assert(capucin && express, 'Capucin or Express product missing');

  const dayOrder = await request('/api/orders', {
    method: 'POST',
    token: daySession.token,
    body: {
      items: [
        { productId: capucin._id, quantity: 2 },
        { productId: express._id, quantity: 1 },
      ],
    },
  });
  assert(dayOrder.status === 200 || dayOrder.status === 201, `DAY order returned ${dayOrder.status}`);
  console.log('   PASS - 2x Capucin + 1x Express ordered');

  console.log('6. DAY close');
  const closeDay = await request('/api/shifts/close', {
    method: 'POST',
    token: daySession.token,
    body: { declaredCash: 55 },
  });
  assert(closeDay.status === 200, `DAY close returned ${closeDay.status}: ${JSON.stringify(closeDay.json)}`);
  console.log('   PASS - DAY shift closed');

  console.log('7. NIGHT cashier login and open');
  const nightSession = await login({ pinCode: process.env.SEED_NIGHT_PIN });
  assert(nightSession.user.role === 'CASHIER', `NIGHT role is ${nightSession.user.role}`);
  assert(nightSession.user.shiftType === 'NIGHT', `NIGHT shiftType is ${nightSession.user.shiftType}`);
  const openNight = await request('/api/shifts/open', {
    method: 'POST',
    token: nightSession.token,
    body: { openingCash: 30 },
  });
  assert(openNight.status === 200 || openNight.status === 201, `NIGHT open returned ${openNight.status}`);

  const nightOrder = await request('/api/orders', {
    method: 'POST',
    token: nightSession.token,
    body: { items: [{ productId: capucin._id, quantity: 1 }] },
  });
  assert(nightOrder.status === 200 || nightOrder.status === 201, `NIGHT order returned ${nightOrder.status}`);
  const closeNight = await request('/api/shifts/close', {
    method: 'POST',
    token: nightSession.token,
    body: { declaredCash: 32 },
  });
  assert(closeNight.status === 200, `NIGHT close returned ${closeNight.status}: ${JSON.stringify(closeNight.json)}`);
  console.log('   PASS - NIGHT shift opened, 1x Capucin ordered, shift closed');

  console.log('8. Cross-cashier blocking');
  const reopenDay = await request('/api/shifts/open', {
    method: 'POST',
    token: daySession.token,
    body: { openingCash: 50 },
  });
  assert(reopenDay.status === 200 || reopenDay.status === 201, `cross-test DAY open returned ${reopenDay.status}`);
  const blockedNightLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { pinCode: process.env.SEED_NIGHT_PIN },
  });
  assert(blockedNightLogin.status === 409, `NIGHT login returned ${blockedNightLogin.status}, expected 409`);
  assert(/autre comptoiriste|déjà ouvert/i.test(blockedNightLogin.json?.error || ''), 'blocking message missing');
  const closeReopenedDay = await request('/api/shifts/close', {
    method: 'POST',
    token: daySession.token,
    body: { declaredCash: 50 },
  });
  assert(closeReopenedDay.status === 200, `cross-test DAY close returned ${closeReopenedDay.status}`);
  console.log('   PASS - NIGHT login blocked while DAY shift is open, DAY cleaned up');

  console.log('9. Final ADMIN dashboard aggregation');
  const finalAdmin = await login({ password: adminPassword });
  const finalDashboard = await request('/api/admin/dashboard?date=' + new Date().toISOString().slice(0, 10), {
    token: finalAdmin.token,
  });
  assert(finalDashboard.status === 200, `final dashboard returned ${finalDashboard.status}`);
  const data = finalDashboard.json.data;
  const daySales = data.salesByProduct?.DAY ?? [];
  const nightSales = data.salesByProduct?.NIGHT ?? [];
  const dayCapucin = daySales.find((sale) => sale.name === 'Capucin');
  const dayExpress = daySales.find((sale) => sale.name === 'Express');
  const nightCapucin = nightSales.find((sale) => sale.name === 'Capucin');
  assert(dayCapucin?.quantity === 2, `DAY Capucin quantity is ${dayCapucin?.quantity}`);
  assert(dayExpress?.quantity === 1, `DAY Express quantity is ${dayExpress?.quantity}`);
  assert(nightCapucin?.quantity === 1, `NIGHT Capucin quantity is ${nightCapucin?.quantity}`);
  const dayRevenue = 2 * capucin.price + express.price;
  const nightRevenue = capucin.price;
  assert(
    Math.abs((data.shiftTotals?.DAY?.totalRevenue ?? -1) - dayRevenue) < 0.001,
    `DAY totalRevenue mismatch: ${data.shiftTotals?.DAY?.totalRevenue}`
  );
  assert(
    Math.abs((data.grandTotal ?? -1) - (dayRevenue + nightRevenue)) < 0.001,
    `grandTotal mismatch: ${data.grandTotal}`
  );
  console.log(`   PASS - DAY: 2x Capucin, 1x Express = ${dayRevenue.toFixed(3)} DT`);
  console.log(`   PASS - NIGHT: 1x Capucin = ${nightRevenue.toFixed(3)} DT`);
  console.log(`   PASS - grandTotal = ${(dayRevenue + nightRevenue).toFixed(3)} DT`);

  await cleanToday();
  console.log('\nALL E2E ASSERTIONS PASSED');
} catch (error) {
  try {
    await mongoose.disconnect();
  } catch {}
  console.error(error?.stack || error);
  process.exit(1);
}
