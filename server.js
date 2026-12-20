/*
  CLINIC RECEIVER (for the GP or counsellor's computer; no installs, Node built-ins only)

  RUN:   node server.js
  Then give patients the "Clinic address" it prints. They join the clinic Wi-Fi, open it, and choose their exported file.

  - Files are saved into the "received" folder next to this script. Nothing is served back out.
  - Only private-network addresses (127.x, 10.x, 172.16-31.x, 192.168.x) are accepted, so it cannot be reached
    from the internet. Only .csv and .xls files up to 1 MB are accepted. Press Ctrl+C when the clinic ends.
*/
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORT = 3000, DIR = path.join(__dirname, 'received');
fs.mkdirSync(DIR, { recursive: true });

const lanIP = () => {
  for (const list of Object.values(os.networkInterfaces()))
    for (const a of list) if (a.family === 'IPv4' && !a.internal) return a.address;
  return 'localhost';
};
const isPrivate = ip => {
  ip = (ip || '').replace('::ffff:', '');
  return ip === '::1' || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip);
};

const PAGE = `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Send your daydream log</title>
<style>body{background:#000;color:#fff;font:20px/1.6 Georgia,serif;max-width:600px;margin:auto;padding:1.5rem}input,button{font:inherit;color:#fff;background:#000;border:2px solid #fff;padding:.7rem;min-height:44px;width:100%;margin-top:.5rem}button{background:#ffe600;color:#000;border-color:#ffe600;font-weight:700;margin-top:1rem}:focus-visible{outline:4px solid #ffe600;outline-offset:3px}</style></head>
<body><main><h1>Send your daydream log</h1>
<p>This page works only on this clinic network. Choose the file you downloaded from the app.</p>
<label for="f">Daydream log file (CSV or Excel)</label><input id="f" type="file" accept=".csv,.xls">
<button id="b">Send to clinic</button><p id="s" role="status" aria-live="polite"></p></main>
<script>
document.getElementById('b').onclick = async () => {
  const s = document.getElementById('s'), f = document.getElementById('f').files[0];
  if (!f) { s.textContent = 'Choose your file first.'; return; }
  try {
    const r = await fetch('/upload?name=' + encodeURIComponent(f.name), { method: 'POST', body: f });
    s.textContent = r.ok ? 'Sent. You can close this page.' : 'The clinic computer did not accept this file.';
  } catch (e) { s.textContent = 'Could not reach the clinic computer.'; }
};
</script></body></html>`;

http.createServer((req, res) => {
  if (!isPrivate(req.socket.remoteAddress)) { res.writeHead(403); return res.end('Local network only'); }
  const o = req.headers.origin;
  if (o && new URL(o).host !== req.headers.host) { res.writeHead(403); return res.end(); }
  const u = new URL(req.url, 'http://local');

  if (req.method === 'GET' && u.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(PAGE);
  }
  if (req.method === 'POST' && u.pathname === '/upload') {
    const name = path.basename(u.searchParams.get('name') || '').replace(/[^\w.-]/g, '_');
    if (!/\.(csv|xls)$/i.test(name)) { res.writeHead(400); return res.end('CSV or XLS only'); }
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > 1e6) { res.writeHead(413); res.end(); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (size > 1e6) return;
      fs.writeFileSync(path.join(DIR, Date.now() + '-' + name), Buffer.concat(chunks));
      res.writeHead(200); res.end('ok');
    });
    return;
  }
  res.writeHead(404); res.end();
}).listen(PORT, '0.0.0.0', () => console.log(`Clinic address (give this to patients): http://${lanIP()}:${PORT}\nReceived files go to: ${DIR}`));
