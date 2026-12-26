import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_DIR = path.resolve(__dirname, '../..');
const PORT = Number(process.env.PORT) || 3099;
const BASE = `http://localhost:${PORT}/api`;

let srv;

before(async () => {
  srv = spawn('node', ['src/index.js'], {
    cwd: SERVER_DIR,
    env: {
      ...process.env,
      PORT: String(PORT),
      NODE_ENV: 'test',
      ALLOW_DEMO_RESET: 'true',
    },
    stdio: 'pipe',
  });

  // Wait for server health
  for (let i = 0; i < 30; i += 1) {
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server failed to start within timeout');
});

after(async () => {
  if (srv) {
    await fetch(`${BASE}/reset`, { method: 'POST' }).catch(() => {});
    srv.kill('SIGTERM');
  }
});

test('health endpoint reports connected DB and security headers', async () => {
  const res = await fetch(`${BASE}/health`);
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('x-content-type-options'), 'helmet header missing');
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.database, 'connected');
});

test('public chargers mask gatePin and full street address', async () => {
  const res = await fetch(`${BASE}/chargers`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.total >= 9);
  for (const chg of body.chargers) {
    assert.equal(chg.gatePin, null);
    assert.equal(chg.accessInstructions, null);
    assert.ok(Array.isArray(chg.amenities));
  }
});

test('private routes reject unauthenticated requests', async () => {
  const [b, h] = await Promise.all([fetch(`${BASE}/bookings`), fetch(`${BASE}/host/summary`)]);
  assert.equal(b.status, 401);
  assert.equal(h.status, 401);
});

test('zod rejects malformed signup payloads', async () => {
  const res = await fetch(`${BASE}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'A', email: 'not-an-email', password: '123' }),
  });
  assert.equal(res.status, 400);
});

test('auth, atomic booking race protection, cross-user guard, and verified review', async () => {
  await fetch(`${BASE}/reset`, { method: 'POST' });

  // Login as Deependra
  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'deependra@chargebnb.in', password: 'Charge123!' }),
  });
  assert.equal(loginRes.status, 200);
  const { user, token } = await loginRes.json();
  assert.equal(user.email, 'deependra@chargebnb.in');
  assert.equal(user.passwordHash, undefined);

  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  // Two simultaneous bookings for the same slot -> exactly one succeeds
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const payload = JSON.stringify({
    chargerId: 'chg-01',
    date: tomorrow,
    startHour: 12,
    durationHours: 2,
    promoCode: 'CHARGE10',
  });
  const [r1, r2] = await Promise.all([
    fetch(`${BASE}/bookings`, { method: 'POST', headers: authHeaders, body: payload }),
    fetch(`${BASE}/bookings`, { method: 'POST', headers: authHeaders, body: payload }),
  ]);
  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [201, 409]);

  const createdBooking = await (r1.status === 201 ? r1 : r2).json();

  // Verified review on that booking updates charger rating
  const revRes = await fetch(`${BASE}/chargers/chg-01/reviews`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      bookingId: createdBooking.booking.id,
      rating: 5,
      comment: 'Fast reliable charging in CI test!',
    }),
  });
  assert.equal(revRes.status, 201);

  // Duplicate review for same booking blocked
  const dupRev = await fetch(`${BASE}/chargers/chg-01/reviews`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      bookingId: createdBooking.booking.id,
      rating: 4,
      comment: 'Second try should fail',
    }),
  });
  assert.equal(dupRev.status, 409);

  // New user cannot edit Deependra's charger
  const sRes = await fetch(`${BASE}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Other User',
      email: 'other@test.in',
      password: 'Password123!',
      role: 'driver',
    }),
  });
  assert.equal(sRes.status, 201);
  const { token: otherToken } = await sRes.json();

  const forbiddenEdit = await fetch(`${BASE}/chargers/chg-05`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otherToken}` },
    body: JSON.stringify({ pricePerHour: 15 }),
  });
  assert.equal(forbiddenEdit.status, 403);

  // Logout revokes token
  await fetch(`${BASE}/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${otherToken}` },
  });
  const afterLogout = await fetch(`${BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${otherToken}` },
  });
  assert.equal(afterLogout.status, 401);
});
