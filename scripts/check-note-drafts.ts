import assert from 'node:assert/strict';
import { hasNoteContent } from '../src/components/viola/noteDraft';
assert.equal(hasNoteContent({title:'',body:''}), false);
assert.equal(hasNoteContent({title:'  ',body:'<!--viola-rich--><p><br></p>'}), false);
assert.equal(hasNoteContent({title:'Idea',body:''}), true);
assert.equal(hasNoteContent({title:'',body:'<p>My idea</p>'}), true);
assert.equal(hasNoteContent({title:'',body:'',attachments:[{name:'design.pdf'}]}), true);
assert.equal(hasNoteContent({title:'',body:'',sketch:'data:image/png;base64,example'}), true);
console.log('Note draft checks passed.');
