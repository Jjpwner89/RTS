#!/usr/bin/env python3
"""Runs campaigns headless, the player doing nothing, and keeps the rival houses' books. See README.md.

    python3 tools/housesim/run.py --seed 377328 7 21 --minutes 80
    python3 tools/housesim/run.py --save ~/some-campaign.json --minutes 20
"""
import argparse, concurrent.futures, functools, http.server, json, os, shutil, subprocess, sys, tempfile, threading, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cdp import Chrome          # noqa: E402
import report                   # noqa: E402

CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')


def serve(root):
    """The checkout at `root`, and this tool's own files under /__housesim/, on a port the system picks."""
    class Handler(http.server.SimpleHTTPRequestHandler):
        def translate_path(self, path):
            if path.startswith('/__housesim/'):
                return str(HERE / path[len('/__housesim/'):].split('?')[0])
            return super().translate_path(path)

        def end_headers(self):
            self.send_header('Cache-Control', 'no-store')
            super().end_headers()

        def log_message(self, *a):
            pass
    class Server(http.server.ThreadingHTTPServer):
        request_queue_size = 256   # several campaigns ask for every module at once; a short queue refused some
    server = Server(('127.0.0.1', 0), functools.partial(Handler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


class Browser:
    """A headless, muted Chrome of its own, with a throwaway profile."""
    def __init__(self):
        self.dir = tempfile.mkdtemp(prefix='housesim-')
        args = [CHROME, '--headless=new', '--mute-audio', '--no-first-run', '--no-default-browser-check',
                '--remote-debugging-port=0', f'--user-data-dir={self.dir}', 'about:blank']
        self.proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        port_file = Path(self.dir) / 'DevToolsActivePort'
        deadline = time.time() + 40
        while not (port_file.exists() and port_file.read_text().strip()):
            if time.time() > deadline or self.proc.poll() is not None:
                raise RuntimeError(f'Chrome did not start ({CHROME}; set $CHROME to its path)')
            time.sleep(0.2)
        self.chrome = Chrome(int(port_file.read_text().split()[0]))

    def close(self):
        self.proc.terminate()
        try:
            self.proc.wait(10)
        except subprocess.TimeoutExpired:
            self.proc.kill()
        shutil.rmtree(self.dir, ignore_errors=True)


def one(job, base, minutes, options, out):
    name, kind, value = job
    b = Browser()
    try:
        c = b.chrome
        c.go(base + '/__housesim/sim.html')
        deadline = time.time() + 90
        while not c.js('!!(window.SIM || window.SIMERROR)'):
            if time.time() > deadline:
                raise RuntimeError('the simulator page did not load')
            time.sleep(0.3)
        if c.js('window.SIMERROR || null'):
            raise RuntimeError(c.js('window.SIMERROR'))
        if kind == 'seed':
            opts = {'size': 'normal', 'aggression': 'normal', 'ironman': True, 'winter': 'mild', **options}
            c.js(f'SIM.fresh({int(value)}, {json.dumps(opts)}) && true')
        else:
            c.js(f'SIM.load({json.dumps(Path(value).read_text())}, {json.dumps(options)}) && true')
        end = c.js('SIM.world().time') + minutes * 60
        while True:
            r = c.js(f'SIM.run({end})')
            if r['done']:
                break
        data = json.loads(c.js('JSON.stringify(SIM.results())'))
        data['name'] = name
        data['errors'] = c.errors[:20]
        (out / f'{name}.json').write_text(json.dumps(data))
        return name, data['errors']
    finally:
        b.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--seed', type=int, nargs='*', default=[], help='fresh campaigns on these seeds')
    ap.add_argument('--save', nargs='*', default=[], help='campaigns exported from the game (read only)')
    ap.add_argument('--minutes', type=float, default=80, help='game minutes to run (default 80)')
    ap.add_argument('--options', default='{}', help='world options as JSON, e.g. \'{"lordSeat": true}\'')
    ap.add_argument('--tag', default='', help='added to the run names')
    ap.add_argument('--root', default=str(HERE.parents[1]), help='the checkout to run (default: this one)')
    ap.add_argument('--out', default='housesim-out', help='where the runs are written')
    ap.add_argument('--jobs', type=int, default=4, help='campaigns run at once')
    a = ap.parse_args()
    tag = f'-{a.tag}' if a.tag else ''
    jobs = [(f'seed{s}{tag}', 'seed', s) for s in a.seed] + [(f'save-{Path(f).stem}{tag}', 'save', f) for f in a.save]
    if not jobs:
        ap.error('give --seed and/or --save')
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    server = serve(Path(a.root).resolve())
    base = f'http://127.0.0.1:{server.server_address[1]}'
    failed, done = 0, []
    with concurrent.futures.ThreadPoolExecutor(a.jobs) as pool:
        futures = {pool.submit(one, j, base, a.minutes, json.loads(a.options), out): j for j in jobs}
        for f in concurrent.futures.as_completed(futures):
            try:
                name, errors = f.result()
                done.append(name)
                print(f'{name}: done' + (f'; PAGE ERRORS: {errors[:3]}' if errors else ''), flush=True)
            except Exception as e:   # one campaign failing does not stop the rest, and is said
                failed += 1
                print(f'{futures[f][0]}: FAILED: {e}', flush=True)
    server.shutdown()
    order = [j[0] for j in jobs]
    if done:
        print()
        print(report.summary([out / f'{n}.json' for n in sorted(done, key=order.index)]))
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
