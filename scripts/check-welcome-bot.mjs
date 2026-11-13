import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const component = readFileSync(new URL('../src/components/ai/WelcomeBot.tsx', import.meta.url), 'utf8');
assert.match(component, /useId/);
assert.match(component, /viewBox="0 0 224 224"/);
assert.doesNotMatch(component, /<video|viola-surface-clip|viola-face-clip/);
assert.ok(component.includes("['purple', 'red', 'orange']"));
assert.ok(css.includes('gap:30px'));
assert.ok(css.includes('width:12px; height:20px'));
assert.ok(css.includes('clip-path:polygon(25.9% 32.1%,50% 45.5%,74.1% 32.1%,74.1% 52.7%,50% 67.9%,25.9% 52.7%)'));
assert.ok(css.includes('right:16px; bottom:8px'));
assert.ok(css.includes('right:12px; bottom:4px'));
assert.ok(!css.includes("/images/viola-bot-mark"));
for (const selector of ["surface-gold", "surface-working", "surface-teal", "ring-tl", "pill-1", "badge-green span", "badge-wave-core"]) {
  const rule = css.split("." + selector + " {")[1].split("}")[0];
  assert.ok(rule.includes("var(--bot-primary)"), selector + " follows workspace primary");
}
assert.ok(css.includes("top:70%; height:15%"));
const names = [...css.matchAll(/@keyframes (viola\w+)/g)].map(m => m[1]);
assert.equal(new Set(names).size, names.length, 'No duplicate Viola keyframes');
console.log('Shared SVG geometry, visor clip, uniform eyes, bottom-right badges and scene keyframes verified.');
