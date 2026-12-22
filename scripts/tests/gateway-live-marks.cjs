// A successful save in an app outside Laravel marks its area; reads, failures and private traffic do not.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { markChanges } = require('../../viola-ai/workspace-gateway.cjs');

(async () => {
  const directory = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gateway-marks-')), 'live');
  const mark = markChanges(directory);
  const send = async (method, url, status = 200) => {
    fs.rmSync(directory, { recursive: true, force: true });
    const res = new EventEmitter(); res.statusCode = status;
    mark({ method, url }, res); res.emit('finish');
    await new Promise(resolve => setTimeout(resolve, 15));
    return fs.existsSync(directory) ? fs.readdirSync(directory) : [];
  };
  try {
    for (const [method, url, area] of [
      ['POST', '/branding-presentation/api.php?action=save', 'branding'], ['POST', '/monthly-report/api/workspace', 'report'],
      ['PATCH', '/logo-brief/api/admin/submissions/4/status', 'logo'], ['POST', '/logo-brief/api/submissions', 'logo'],
      ['PUT', '/bio-link/api/profile?profile=a', 'bio'], ['DELETE', '/bio-link/api/admin/profiles', 'bio'], ['POST', '/api/chat', 'ai'],
    ]) assert.deepEqual(await send(method, url), [area], url);
    for (const [method, url, status] of [
      ['GET', '/monthly-report/api/workspace'], ['POST', '/monthly-report/api/workspace', 409], ['POST', '/monthly-report/api/source/instagram'],
      ['PUT', '/logo-brief/api/form-drafts/x'], ['POST', '/bio-link/api/track'], ['POST', '/clients-calendar/tasks'], ['POST', '/api/chat', 500],
    ]) assert.deepEqual(await send(method, url, status), [], `${method} ${url}`);
    console.log('gateway-live-marks: checks passed');
  } finally { fs.rmSync(path.dirname(directory), { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exit(1); });
