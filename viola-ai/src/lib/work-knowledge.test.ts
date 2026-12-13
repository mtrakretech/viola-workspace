import assert from 'node:assert/strict';
import { canShareWork } from './work-knowledge';
assert.equal(canShareWork({role:'STAFF'}, '12', '12'), true);
assert.equal(canShareWork({role:'STAFF',workspaceRoles:['client']}, '12', '12'), false);
assert.equal(canShareWork({role:'CLIENT'}, '12', '12'), false);
assert.equal(canShareWork({role:'STAFF'}, '12', '13'), false);
assert.equal(canShareWork({role:'STAFF'}, '12', null), false);
console.log('Work staff/client and conversation scope checks passed');
assert.equal(canShareWork({role:'STAFF',workspaceRoles:['ai-no-client-info']}, '12', '12'), false);
