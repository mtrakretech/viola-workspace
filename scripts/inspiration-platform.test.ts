import assert from 'node:assert/strict';
import { inspirationPlatform } from '../src/components/tools/inspirationPlatform';
import { categoryIcon } from '../src/components/tools/categoryIcon';
for (const [url, name] of [['https://www.instagram.com/p/test', 'Instagram'], ['https://m.facebook.com/test','Facebook'], ['https://vm.tiktok.com/test','TikTok'], ['https://pin.it/test','Pinterest'], ['https://twitter.com/test','X']]) assert.equal(inspirationPlatform(url)?.name, name);
assert.equal(inspirationPlatform('https://instagram.com.evil.example/test'), null);
assert.equal(inspirationPlatform('javascript:alert(1)'), null);
assert.equal(categoryIcon('Laundry'), 'WashingMachine');
assert.equal(categoryIcon('3D Logo'), 'Boxes');
