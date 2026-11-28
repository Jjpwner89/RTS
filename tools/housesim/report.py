#!/usr/bin/env python3
"""Tables from housesim runs. README.md says what each column is.

    python3 tools/housesim/report.py housesim-out/*.json            the summary, one line a run
    python3 tools/housesim/report.py --houses housesim-out/x.json   a run house by house, every 5 minutes
    python3 tools/housesim/report.py --paths housesim-out/*.json    people drafted and stood down, by code path
"""
import json, sys
from pathlib import Path


def window(rows):
    """Minutes 60 to 80 if the run reaches them, else its last ten minutes."""
    late = [r for r in rows if 3600 <= r['t'] <= 4830]
    if late and rows[0]['t'] < 3600:
        return late
    return [r for r in rows if r['t'] >= rows[-1]['t'] - 600]


def metrics(path):
    d = json.loads(Path(path).read_text())
    rows = d['rows']
    late = window(rows)
    mean = lambda f: sum(f(r) for r in late) / len(late)
    ids = [str(h['i']) for h in rows[0]['houses']]
    flow = lambda book, key: sum(rows[-1]['ledger'][book].get(i, {}).get(key, 0) for i in ids)
    return {
        'run': d.get('name', Path(path).stem),
        'people': mean(lambda r: sum(h['people'] for h in r['houses'])),
        'soldiers': mean(lambda r: sum(h['soldiers'] for h in r['houses'])),
        'gold': mean(lambda r: sum(h['gold'] for h in r['houses'])),
        'canBan': mean(lambda r: sum(h['places'] > 1 and h['gold'] >= h['banCost'] for h in r['houses'])),
        'leagues': sum('leagued together' in line for line in d['logs']),
        'biggest': max(h['field'] for r in rows for h in r['houses']),
        'food': -flow('gold', 'food'),
        'drafted': flow('pop', 'drafted'),
        'stoodDown': flow('pop', 'stoodDown'),
        'newcomers': flow('pop', 'newcomers'),
        'wages': -flow('gold', 'wages'),
        'fell': d.get('fell'),
    }


def summary(paths):
    out = ['| run | people | soldiers | gold held | can pay ban (of 5) | house leagues | biggest field force | food bought (gold) | drafted | stood down | newcomers | wages (gold) | player fell (min) |',
           '|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|']
    for p in paths:
        m = metrics(p)
        out.append(f"| {m['run']} | {m['people']:.0f} | {m['soldiers']:.0f} | {m['gold']:.0f} | {m['canBan']:.1f} | {m['leagues']} | {m['biggest']} "
                   f"| {m['food']:.0f} | {m['drafted']:.0f} | {m['stoodDown']:.0f} | {m['newcomers']:.0f} | {m['wages']:.0f} | {m['fell'] or '-'} |")
    return '\n'.join(out)


def houses(path):
    d = json.loads(Path(path).read_text())
    rows = d['rows']
    out = [f"### {d.get('name')}", '', '| min | house | places | people | soldiers (in the field) | gold / ban | tax / wages a min | gold a min: in; food, wages, wares, training, ban | stance, stage | wars |',
           '|--:|---|--:|--:|--:|--:|--:|---|---|---|']
    prev = rows[0]
    for r in rows[1:]:
        if round(r['t'] / 60) % 5:
            continue
        mins = (r['t'] - prev['t']) / 60
        for h in r['houses']:
            i = str(h['i'])
            now, was = r['ledger']['gold'].get(i, {}), prev['ledger']['gold'].get(i, {})
            per = lambda k: (now.get(k, 0) - was.get(k, 0)) / mins
            gained = sum(per(k) for k in now if per(k) > 0)
            out.append(f"| {round(r['t'] / 60)} | {h['house']} | {h['places']}+{h['camps']} | {h['people']} | {h['soldiers']} ({h['field']}) | {h['gold']} / {h['banCost']} "
                       f"| {h['income']} / {h['wages']} | +{gained:.0f}; {-per('food'):.0f}, {-per('wages'):.0f}, {-per('wares'):.0f}, {-per('training'):.0f}, {-per('ban'):.0f} "
                       f"| {h['stance'] or '-'}, {h['stage']} | {', '.join(h['wars']) or '-'} |")
        prev = r
    return '\n'.join(out)


def paths_of(path):
    """People moved over the whole run, the five houses, by the code path that moved them."""
    d = json.loads(Path(path).read_text())
    last = d['rows'][-1]['ledger']
    ids = {str(h['i']) for h in d['rows'][0]['houses']}
    out = {}
    for i, book in last.get('by', {}).items():
        if i in ids:
            for k, v in book.items():
                out[k] = out.get(k, 0) + v
    return f"{d.get('name')}: " + ', '.join(f'{k} {v:.0f}' for k, v in sorted(out.items(), key=lambda x: -x[1]) if v >= 100)


if __name__ == '__main__':
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    if args[0] == '--paths':
        print('\n'.join(paths_of(p) for p in args[1:]))
    elif args[0] == '--houses':
        print('\n\n'.join(houses(p) for p in args[1:]))
    else:
        print(summary(args))
