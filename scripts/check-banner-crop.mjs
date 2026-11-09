import assert from 'node:assert/strict';
// Check cover-crop bounds for portrait, landscape, zoom and edge positions.
for (const [iw, ih] of [[800,1200],[4000,1000],[1800,225]]) {
  for (const zoom of [1,2,3]) for (const x of [0,50,100]) for (const y of [0,50,100]) {
    const scale = Math.max(1800/iw,225/ih)*zoom;
    const width=1800/scale,height=225/scale;
    const sx=(iw-width)*x/100,sy=(ih-height)*y/100;
    assert.ok(sx>=-1e-8 && sy>=-1e-8);
    assert.ok(sx+width<=iw+1e-8 && sy+height<=ih+1e-8);
    assert.ok(Math.abs(width/height-8)<1e-8);
  }
}
console.log('Cover crop bounds passed.');
