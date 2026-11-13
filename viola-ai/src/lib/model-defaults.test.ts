import assert from 'node:assert/strict';
import { resolveDefault } from './model-defaults';
const config={global:'global',roles:{designer:'role'},users:{one:'user'}};
const user={id:'one',email:'test@example.com',name:'Test',role:'STAFF' as const,status:'APPROVED' as const,workspaceRoles:['designer']};
assert.equal(resolveDefault(config,user),'user');
assert.equal(resolveDefault(config,{...user,id:'two'}),'role');
assert.equal(resolveDefault(config,{...user,id:'new',workspaceRoles:['client']}),'global');
console.log('Default precedence: 3 checks passed');
