const http = require('http');
const https = require('https');
const { URL } = require('url');

const PORT = 8888;

const server = http.createServer((req, res) => {
  try {
    // Remove the first "/" and parse the remainder as a URL
    const targetUrl = req.url.slice(1); // remove leading "/"
    if (!/^https?:\/\//.test(targetUrl)) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      return res.end('Invalid target URL');
    }

    const urlObj = new URL(targetUrl);
    console.log(`\n[REQ] ${req.method} ${targetUrl}`);

    const opts = {
  protocol: urlObj.protocol,
  hostname: urlObj.hostname,
  port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
  path: urlObj.pathname + urlObj.search,
  method: req.method,
  headers: {
    ...req.headers,
    host: urlObj.host, // FIX: set Host header to real domain
  },
  rejectUnauthorized: false,
  checkServerIdentity: () => null,
};

    // Forward request
    const forwardLib = urlObj.protocol === 'https:' ? https : http;
    const forwardReq = forwardLib.request(urlObj, opts, (forwardRes) => {
      console.log(`[RES] ${targetUrl} → ${forwardRes.statusCode}`);
      res.writeHead(forwardRes.statusCode, forwardRes.headers);
      forwardRes.pipe(res);
    });

    // Log request body if needed
    let bodyData = [];
    req.on('data', (chunk) => {
      bodyData.push(chunk);
      forwardReq.write(chunk);
    });

    req.on('end', () => {
      if (bodyData.length) {
        console.log(`[BODY OUT] ${Buffer.concat(bodyData).toString()}`);
      }
      forwardReq.end();
    });

    forwardReq.on('error', (err) => {
      console.error('Forward error:', err.message);
      res.writeHead(502);
      res.end('Bad Gateway');
    });

  } catch (err) {
    console.error('Handler error:', err);
    res.writeHead(500);
    res.end('Internal Server Error');
  }
});

server.listen(PORT, () => {
  console.log(`Forward proxy listening on http://localhost:${PORT}`);
});
