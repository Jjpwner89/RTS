"""A tiny Chrome DevTools Protocol client (standard library only)."""
import base64, json, os, socket, struct, urllib.request


class Chrome:
    def __init__(self, port):
        tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json'))
        url = next(t for t in tabs if t['type'] == 'page')['webSocketDebuggerUrl']
        host, path = url[len('ws://'):].split('/', 1)
        name, port = host.split(':')
        self.sock = socket.create_connection((name, int(port)))
        key = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall((f'GET /{path} HTTP/1.1\r\nHost: {host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
                           f'Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n').encode())
        buf = b''
        while b'\r\n\r\n' not in buf:
            buf += self.sock.recv(4096)
        self.rest = bytearray(buf.split(b'\r\n\r\n', 1)[1])
        self.id = 0
        self.errors = []
        self.call('Runtime.enable')

    def _send(self, text):
        data = text.encode()
        head, n = bytearray([0x81]), len(data)
        if n < 126:
            head.append(0x80 | n)
        elif n < 65536:
            head += bytes([0x80 | 126]) + struct.pack('>H', n)
        else:
            head += bytes([0x80 | 127]) + struct.pack('>Q', n)
        mask = os.urandom(4)
        head += mask
        body = bytes(a ^ b for a, b in zip(data, (mask * (n // 4 + 1))[:n]))
        self.sock.sendall(bytes(head) + body)

    def _read(self, n):
        while len(self.rest) < n:
            chunk = self.sock.recv(1 << 20)
            if not chunk:
                raise EOFError('Chrome closed the connection')
            self.rest += chunk
        out = bytes(self.rest[:n])
        del self.rest[:n]
        return out

    def _recv(self):
        msg = b''
        while True:
            b0, b1 = self._read(2)
            n = b1 & 0x7f
            if n == 126:
                n = struct.unpack('>H', self._read(2))[0]
            elif n == 127:
                n = struct.unpack('>Q', self._read(8))[0]
            msg += self._read(n)
            if b0 & 0x80:
                return msg.decode('utf-8', 'replace')

    def call(self, method, **params):
        self.id += 1
        me = self.id
        self._send(json.dumps({'id': me, 'method': method, 'params': params}))
        while True:
            m = json.loads(self._recv())
            if m.get('id') == me:
                if 'error' in m:
                    raise RuntimeError(m['error'])
                return m.get('result', {})
            if m.get('method') == 'Runtime.exceptionThrown':
                d = m['params']['exceptionDetails']
                self.errors.append(d.get('exception', {}).get('description') or d.get('text'))
            elif m.get('method') == 'Runtime.consoleAPICalled' and m['params']['type'] == 'error':
                self.errors.append(' '.join(str(a.get('value', a.get('description', ''))) for a in m['params']['args']))

    def go(self, url):
        self.call('Page.navigate', url=url)

    def js(self, expr):
        r = self.call('Runtime.evaluate', expression=expr, awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in r:
            raise RuntimeError(r['exceptionDetails'].get('exception', {}).get('description') or r['exceptionDetails'])
        return r['result'].get('value')
