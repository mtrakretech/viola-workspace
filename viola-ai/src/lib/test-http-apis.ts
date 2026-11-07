async function runHttpTests() {
  console.log('🌐 Executing Live HTTP API Verification against http://localhost:3000...\n');
  let pass = 0;
  let total = 0;

  function assert(condition: boolean, msg: string) {
    total++;
    if (condition) {
      console.log(`  ✅ PASS: ${msg}`);
      pass++;
    } else {
      console.error(`  ❌ FAIL: ${msg}`);
      throw new Error(`Assertion failed: ${msg}`);
    }
  }

  const BASE_URL = 'http://localhost:3000';

  // 1. Test Unauthenticated Protected Route Behavior (API returns 401 JSON)
  console.log('🔒 1. Testing API Protection & Middleware');
  const unauthModels = await fetch(`${BASE_URL}/api/models`);
  assert(unauthModels.status === 401, `Unauthenticated /api/models returns 401 Unauthorized (${unauthModels.status})`);
  const unauthJson = await unauthModels.json();
  assert(unauthJson.error === 'Unauthorized', '401 JSON response error is "Unauthorized"');

  const unauthAdmin = await fetch(`${BASE_URL}/api/admin/users`);
  assert(unauthAdmin.status === 401, `Unauthenticated /api/admin/users returns 401 Unauthorized (${unauthAdmin.status})`);

  // 2. Test Frontend Page Routes
  console.log('\n📄 2. Testing Frontend Page Routes (SSR / CSR)');
  const loginRes = await fetch(`${BASE_URL}/login`);
  assert(loginRes.status === 200, 'GET /login responded with 200 OK');

  const signupRes = await fetch(`${BASE_URL}/signup`);
  assert(signupRes.status === 200, 'GET /signup responded with 200 OK');

  const pendingRes = await fetch(`${BASE_URL}/pending-approval`);
  assert(pendingRes.status === 200, 'GET /pending-approval responded with 200 OK');

  // 3. Test POST /api/auth/signup over Live HTTP
  console.log('\n👤 3. Testing User Registration (POST /api/auth/signup)');
  const testEmail = `live_user_${Date.now()}@mtrviola.com`;
  const signupResponse = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      displayName: 'Live Test User',
      email: testEmail,
      password: 'LivePassword123!',
    }),
  });

  assert(signupResponse.status === 201, `POST /api/auth/signup responded with 201 (${signupResponse.status})`);
  const signupResult = await signupResponse.json();
  assert(signupResult.success === true, 'Signup response marked success: true');
  assert(Boolean(signupResult.role), `User registered with role: ${signupResult.role}`);
  assert(Boolean(signupResult.status), `User registered with status: ${signupResult.status}`);

  // 4. Test Duplicate Email Prevention
  const dupResponse = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      displayName: 'Duplicate User',
      email: testEmail,
      password: 'LivePassword123!',
    }),
  });
  assert(dupResponse.status === 400, 'Duplicate email registration rejected with 400 Bad Request');
  const dupJson = await dupResponse.json();
  assert(dupJson.error?.includes('already exists'), 'Duplicate email error message verified');

  // 5. Test Invalid Input Validation (Zod)
  const invalidEmailRes = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      displayName: 'A',
      email: 'not-an-email',
      password: '123',
    }),
  });
  assert(invalidEmailRes.status === 400, 'Invalid input rejected with 400 Bad Request');

  console.log(`\n======================================================`);
  console.log(`🎉 ALL ${pass}/${total} LIVE HTTP & API TESTS PASSED! 🎉`);
  console.log(`======================================================\n`);
}

runHttpTests().catch((err) => {
  console.error('Live HTTP Test Suite Failed:', err);
  process.exit(1);
});

