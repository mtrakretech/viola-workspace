import assert from 'node:assert/strict';
import { shouldSendOnEnter } from '../src/components/ai/composer-input';

const enter = { key: 'Enter', shiftKey: false, repeat: false, nativeEvent: { isComposing: false, keyCode: 13 } };
assert.equal(shouldSendOnEnter(enter), true);
for (const override of [{ shiftKey: true }, { repeat: true }, { key: 'Escape' }, { nativeEvent: { isComposing: true, keyCode: 13 } }, { nativeEvent: { isComposing: false, keyCode: 229 } }]) {
  assert.equal(shouldSendOnEnter({ ...enter, ...override }), false);
}
