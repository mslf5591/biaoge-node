const http = require('http');
const net = require('net');
const { WebSocketServer } = require('ws');
const UUID = '60e20f4c-bcb5-4c16-863f-1f112e0e7720';
const server = http.createServer((req, res) => { res.writeHead(200, {'Content-Type':'text/plain'}); res.end('Hello World!'); });
const wss = new WebSocketServer({ server });
wss.on('connection', (ws) => {
  let remote = null;
  ws.on('message', (data) => {
    if (!remote) {
      const buf = Buffer.from(data);
      const version = buf[0];
      const uuidHex = buf.slice(1,17).toString('hex');
      if (uuidHex !== UUID.replace(/-/g,'')) { ws.close(); return; }
      let offset = 17;
      const optLen = buf[offset]; offset += 1 + optLen;
      offset += 1;
      const port = buf.readUInt16BE(offset); offset += 2;
      const addrType = buf[offset]; offset += 1;
      let address = '';
      if (addrType === 1) { address = buf.slice(offset, offset+4).join('.'); offset += 4; }
      else if (addrType === 2) { const len = buf[offset]; offset += 1; address = buf.slice(offset, offset+len).toString(); offset += len; }
      else if (addrType === 3) { const parts=[]; for(let i=0;i<8;i++){parts.push(buf.readUInt16BE(offset).toString(16)); offset+=2;} address = parts.join(':'); }
      remote = net.connect(port, address, () => {
        ws.send(Buffer.from([version, 0]));
        const rest = buf.slice(offset);
        if (rest.length) remote.write(rest);
      });
      remote.on('data', (chunk) => { try { ws.send(chunk); } catch(e){} });
      remote.on('error', () => { try { ws.close(); } catch(e){} });
      remote.on('close', () => { try { ws.close(); } catch(e){} });
    } else {
      remote.write(data);
    }
  });
  ws.on('close', () => { if (remote) remote.destroy(); });
  ws.on('error', () => { if (remote) remote.destroy(); });
});
server.listen(process.env.PORT || 3000, () => console.log('listening'));
