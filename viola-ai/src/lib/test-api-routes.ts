import { POST as signupHandler } from '@/app/api/auth/signup/route';

async function runApiRouteTests() {
  console.log('🌐 Starting Viola AI Next.js API Route Handlers Test Suite...\n');

  // 1. Test POST /api/auth/signup
  console.log('👤 1. Testing POST /api/auth/signup');
  const req1 = new Request('http://localhost:3000/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      displayName: 'First Admin',
      email: 'owner@agency.com',
      password: 'Admin123456!',
    }),
  });
  const res1 = await signupHandler(req1);
  const signupData1 = await res1.json();
  console.log('  Status:', res1.status, signupData1);
}

runApiRouteTests().catch(console.error);
