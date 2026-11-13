const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const { workspaceGateway } = require('./workspace-gateway.cjs');

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || 'localhost';
const port = parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
const workspace = workspaceGateway();

app.prepare().then(async () => {
  createServer(async (req, res) => {
    try {
      if (workspace && await workspace(req, res)) return;
      const parsedUrl = parse(req.url, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error occurred handling', req.url, err);
      res.statusCode = 500;
      res.end('Internal Server Error');
    }
  })
    .once('error', (err) => {
      console.error(err);
      process.exit(1);
    })
    .listen(port, () => {
      console.log(`> Viola AI Server listening on http://${hostname}:${port}`);
    });
});
