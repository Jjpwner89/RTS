#!/usr/bin/env python3
"""The game's rules run with nothing drawn, and the gate every push goes through. See README.md.

    python3 tools/headless/run.py battle "spear:80 sword:72 wizard:2" "spear:80 knight:24" --seeds 1-20
    python3 tools/headless/run.py campaign --seed 7 --minutes 20
    python3 tools/headless/run.py gate            # about a minute; exit code 1 if anything fails
    python3 tools/headless/run.py gate --full     # the in-game checks() on the Lord test world as well
"""
import argparse, functools, http.server, json, sys, threading, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE.parent / 'housesim'))
from run import Browser   # noqa: E402  (a muted headless Chrome of its own, with a throwaway profile)


def serve(root):
    """The checkout at `root`, and this tool's own files under /__headless/, on a port the system picks."""
    class Handler(http.server.SimpleHTTPRequestHandler):
        def translate_path(self, path):
            if path.startswith('/__headless/'):
                return str(HERE / path[len('/__headless/'):].split('?')[0])
            return super().translate_path(path)

        def end_headers(self):
            self.send_header('Cache-Control', 'no-store')
            super().end_headers()

        def log_message(self, *a):
            pass

    class Server(http.server.ThreadingHTTPServer):
        request_queue_size = 256
    server = Server(('127.0.0.1', 0), functools.partial(Handler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_address[1]}'


def sim(base):
    """A browser on the rules-only page."""
    b = Browser()
    c = b.chrome
    c.go(base + '/__headless/sim.html')
    deadline = time.time() + 90
    while not c.js('!!(window.SIM || window.SIMERROR)'):
        if time.time() > deadline:
            b.close()
            raise RuntimeError('the rules page did not load')
        time.sleep(0.2)
    if c.js('window.SIMERROR || null'):
        err = c.js('window.SIMERROR')
        b.close()
        raise RuntimeError(err)
    return b


def units(text):
    """"spear:80 sword:72 wizard:2" -> [{key, count}]"""
    out = []
    for part in text.replace(',', ' ').split():
        key, _, n = part.partition(':')
        out.append({'key': key, 'count': int(n or 1)})
    return out


def seeds(text):
    out = []
    for part in text.split(','):
        a, _, b = part.partition('-')
        out += range(int(a), int(b or a) + 1)
    return out


def fight(c, blue, red, seed, limit=600):
    return json.loads(c.js(f'JSON.stringify(SIM.battle({json.dumps({"seed": seed, "blue": blue, "red": red, "limit": limit})}))'))


def cmd_battle(a):
    server, base = serve(Path(a.root).resolve())
    b = sim(base)
    try:
        blue, red, rows = units(a.blue), units(a.red), []
        for s in seeds(a.seeds):
            r = fight(b.chrome, blue, red, s, a.limit)
            rows.append(r)
            if a.each:
                who = {0: 'blue', 1: 'red', None: 'nobody'}[r['winner']]
                print(f"seed {s}: {who} in {r['time']} s; blue {r['left'][0]} of {r['start'][0]}, red {r['left'][1]} of {r['start'][1]}")
        if a.json:
            print(json.dumps(rows))
            return 0
        n = len(rows)
        mean = lambda f: sum(f(r) for r in rows) / n   # noqa: E731
        wins = [sum(r['winner'] == s for r in rows) for s in (0, 1)]
        print(f"blue: {a.blue}\nred:  {a.red}\n{n} fights: blue won {wins[0]}, red won {wins[1]}, undecided {n - sum(wins)}")
        print(f"mean length {mean(lambda r: r['time']):.0f} s; blue left {mean(lambda r: r['left'][0]):.0f} of {rows[0]['start'][0]}, red left {mean(lambda r: r['left'][1]):.0f} of {rows[0]['start'][1]}")
        if rows[0]['magic']:
            print(f"magic, mean a fight: blue {mean(lambda r: r['magic']['casts'][0]):.1f} casts and {mean(lambda r: r['magic']['kills'][0]):.1f} kills; red {mean(lambda r: r['magic']['casts'][1]):.1f} casts and {mean(lambda r: r['magic']['kills'][1]):.1f} kills")
        print(f"({sum(r['ms'] for r in rows) / 1000:.1f} s of real time)" + (f"; PAGE ERRORS: {b.chrome.errors[:3]}" if b.chrome.errors else ''))
        return 1 if b.chrome.errors or any(r['bad'] for r in rows) else 0
    finally:
        b.close()
        server.shutdown()


def play(c, seed, minutes, options=None):
    c.js(f'SIM.campaign({int(seed)}, {json.dumps(options or {})}) && true')
    while True:
        r = c.js(f'SIM.run({minutes * 60})')
        if r['done']:
            break
    return r, json.loads(c.js('JSON.stringify(SIM.state())'))


def cmd_campaign(a):
    server, base = serve(Path(a.root).resolve())
    b = sim(base)
    try:
        t0 = time.time()
        r, s = play(b.chrome, a.seed, a.minutes, json.loads(a.options))
        if a.json:
            print(json.dumps(s))
            return 0
        print(f"seed {a.seed}, {s['time'] / 60:.0f} game minutes in {time.time() - t0:.0f} s of real time; {s['armies']} armies, {s['wars']} wars" + ('; STUCK' if r.get('stuck') else ''))
        for h in s['sides']:
            print(f"  {h['name']:<12} places {h['places']:>2}  people {h['people']:>5}  men {h['men']:>5}  gold {h['gold']:>6}")
        if b.chrome.errors:
            print('PAGE ERRORS:', b.chrome.errors[:5])
        return 1 if b.chrome.errors or s['bad'] or r.get('stuck') else 0
    finally:
        b.close()
        server.shutdown()


# The feature quests played by a script (quests.js): when each goal ticked.
def cmd_quest(a):
    server, base = serve(Path(a.root).resolve())
    failed = False
    try:
        for key in a.keys:
            b = sim(base)
            try:
                c = b.chrome
                c.js("import('/__headless/quests.js').then(() => 0)")
                r = c.js(f'window.QUESTS_PLAY({json.dumps(key)}, {json.dumps({"careless": a.careless, "minutes": a.minutes})})')
                print(f"== {key}{' (careless)' if a.careless else ''}: {r['done']} of {r['of']} goals in {r['time'] // 60}:{r['time'] % 60:02d} of game time; "
                      f"{'DONE' if r['closed'] else 'LOST: ' + r['lost'] if r['lost'] else 'not finished ' + r['why']} (world made in {r['made']} s, {r['ms'] / 1000:.0f} s in all)")
                for line in r['log']:
                    print('   ' + line)
                if c.errors:
                    print('PAGE ERRORS:', c.errors[:5])
                failed |= bool(c.errors) or (not a.careless and not r['closed'])
            finally:
                b.close()
        return 1 if failed else 0
    finally:
        server.shutdown()


# Pages the gate loads, and how long each is given to settle.
PAGES = [('index.html', 4), ('town.html', 8), ('settlement.html?work=smith', 5), ('battle.html', 8), ('battle.html?mages=2', 8), ('sandbox.html?mode=magic&fight=14', 8), ('world.html?test=lord', 0)]
FIGHTS = [
    ('foot against foot', 'spear:80 sword:72 archer:60', 'spear:80 sword:72 archer:60'),
    ('horse against a line', 'spear:80 spear:80 archer:60', 'sword:72 knight:24 knight:24'),
    ('mages on both sides', 'spear:80 sword:72 wizard:1 cleric:1', 'spear:80 sword:72 sorcerer:1 wizard:1'),
]


def cmd_gate(a):
    server, base = serve(Path(a.root).resolve())
    fails, t0 = [], time.time()

    def say(ok, what, detail=''):
        print(('ok    ' if ok else 'FAIL  ') + what + (f': {detail}' if detail else ''), flush=True)
        if not ok:
            fails.append(what)
    try:
        # 1. The rules load and fight with nothing drawn.
        try:
            b = sim(base)
        except RuntimeError as e:
            say(False, 'the rules load', str(e)[:300])
            return 1
        say(True, 'the rules load')
        c = b.chrome
        try:
            for name, blue, red in FIGHTS:
                r = fight(c, units(blue), units(red), 3)
                say(r['ended'] and not r['bad'], f'battle: {name}', f"{'ended' if r['ended'] else 'NOT ended'} at {r['time']} s, {r['left'][0]} against {r['left'][1]} left" + (', NUMBERS BROKEN' if r['bad'] else ''))
            one, two = (fight(c, units(FIGHTS[2][1]), units(FIGHTS[2][2]), 11) for _ in range(2))
            say(one['stamp'] == two['stamp'], 'battle: the same seed gives the same fight', '' if one['stamp'] == two['stamp'] else f"{one['time']} s and {two['time']} s")
            r, s = play(c, 7, a.minutes)
            say(not r.get('stuck') and not s['bad'], f'campaign: {a.minutes} game minutes run', f"{s['armies']} armies, {len(s['sides'])} sides" + (', STUCK' if r.get('stuck') else '') + (', NUMBERS BROKEN' if s['bad'] else ''))
            say(not c.errors, 'no errors from the rules', '; '.join(c.errors[:3])[:400])
        finally:
            b.close()
        # 2. Every page loads without an error.
        for page, wait in PAGES:
            b = Browser()
            try:
                c = b.chrome
                c.go(f'{base}/{page}')
                if page.startswith('world.html'):
                    deadline = time.time() + 150
                    while not c.js('!!(window.game && window.game.world && window.game.world.pois && window.game.world.time > 0)'):
                        if time.time() > deadline:
                            break
                        time.sleep(0.5)
                    time.sleep(2)
                    ready = c.js('!!(window.game && window.game.world && window.game.world.pois)')
                    say(ready and not c.errors, f'page: {page}', ('' if ready else 'the world never came up; ') + '; '.join(c.errors[:3])[:400])
                    if a.full and ready:
                        s = json.loads(c.js("checks({ quiet: true }).then(s => JSON.stringify({ pass: s.pass, fail: s.fail, failed: s.results.filter(r => r.status === 'fail').map(r => r.group + ': ' + r.name + ' ' + JSON.stringify(r.detail.slice(0, 2))) }))"))
                        say(s['fail'] == 0, f"checks() on the Lord world: {s['pass']} pass, {s['fail']} fail", ' | '.join(s['failed'][:5])[:600])
                else:
                    time.sleep(wait)
                    say(not c.errors, f'page: {page}', '; '.join(c.errors[:3])[:400])
            finally:
                b.close()
    finally:
        server.shutdown()
    print(f"\n{'GATE FAILED: ' + ', '.join(fails) if fails else 'gate passed'} ({time.time() - t0:.0f} s)")
    return 1 if fails else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--root', default=str(ROOT), help='the checkout to run (default: this one)')
    sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('battle', help='one fight over several seeds, both sides led by the game\'s captains')
    p.add_argument('blue'); p.add_argument('red')
    p.add_argument('--seeds', default='1-10'); p.add_argument('--limit', type=int, default=600)
    p.add_argument('--each', action='store_true', help='a line for every seed'); p.add_argument('--json', action='store_true')
    p = sub.add_parser('campaign', help='a campaign with the player doing nothing')
    p.add_argument('--seed', type=int, default=7); p.add_argument('--minutes', type=float, default=20)
    p.add_argument('--options', default='{}'); p.add_argument('--json', action='store_true')
    p = sub.add_parser('quest', help='the feature quests played by a script')
    p.add_argument('keys', nargs='+', choices=['heroes', 'sorcerer', 'knights', 'north', 'vassals', 'heir'])
    p.add_argument('--careless', action='store_true'); p.add_argument('--minutes', type=float, default=50)
    p = sub.add_parser('gate', help='what every push goes through')
    p.add_argument('--minutes', type=float, default=5); p.add_argument('--full', action='store_true')
    a = ap.parse_args()
    sys.exit({'battle': cmd_battle, 'campaign': cmd_campaign, 'quest': cmd_quest, 'gate': cmd_gate}[a.cmd](a))


if __name__ == '__main__':
    main()
