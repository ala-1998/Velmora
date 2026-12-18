const apiUrl = (process.env.API_URL || 'http://localhost:5000').replace(/\/+$/, '');
const password = process.env.SEED_ADMIN_PASSWORD || process.env.SEED_ADMIN_PIN || '1234';

async function request(path, options = {}) {
  const response = await fetch(`${apiUrl}${path}`, options);
  const text = await response.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: response.status, json };
}

function pass(name) {
  console.log(`PASS - ${name}`);
}

function fail(name, detail) {
  console.error(`FAIL - ${name}: ${detail}`);
  process.exitCode = 1;
}

try {
  const health = await request('/api/health');
  if (health.status !== 200 || health.json?.data?.dbState !== 'connected') {
    fail('GET /api/health', `status=${health.status}, dbState=${health.json?.data?.dbState}`);
  } else {
    pass('GET /api/health: HTTP 200, DB connected');
  }

  const login = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (login.status !== 200 || login.json?.data?.user?.role !== 'ADMIN') {
    fail('POST /api/auth/login', `status=${login.status}, role=${login.json?.data?.user?.role}`);
  } else {
    pass('POST /api/auth/login: Patron authenticated');
  }

  const token = login.json?.data?.token;
  if (!token) throw new Error('JWT absent');

  const dashboard = await request(`/api/admin/dashboard?date=${new Date().toISOString().slice(0, 10)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (
    dashboard.status !== 200 ||
    !dashboard.json?.data ||
    !('salesByProduct' in dashboard.json.data) ||
    !('shiftTotals' in dashboard.json.data)
  ) {
    fail('GET /api/admin/dashboard', `status=${dashboard.status}`);
  } else {
    pass('GET /api/admin/dashboard: salesByProduct + shiftTotals present');
  }

  const products = await request('/api/products?all=true', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const count = products.json?.data?.length;
  if (products.status !== 200 || count !== 34) {
    fail('GET /api/products?all=true', `status=${products.status}, count=${count}`);
  } else {
    pass('GET /api/products?all=true: 34 products');
  }
} catch (error) {
  fail('Production smoke check', error instanceof Error ? error.message : String(error));
}
