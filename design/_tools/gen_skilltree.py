import json, html
import os
HERE=os.path.dirname(os.path.abspath(__file__))
PROJ=os.path.join(HERE,'..','project')
S = {x['id']: x for x in json.load(open(os.path.join(PROJ,'src','data','skills.json'),encoding='utf-8'))}
W, H = 1830, 1120
C = {'c': '#00E65B', 'm': '#F5B800', 's': '#FF5A5A'}
CG = {'c': 'rgba(0,230,91,.20)', 'm': 'rgba(245,184,0,.20)', 's': 'rgba(255,90,90,.22)'}
BR = {'c': 'Condizionamento', 'm': 'Mobilità', 's': 'Sopravvivenza'}
G = ['M6 15l6-6 6 6M6 20l6-6 6 6', 'M7 17L17 7M9 7h8v8', 'M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z',
     'M14.5 6.5a4 4 0 00-5 5L4 17l3 3 5.5-5.5a4 4 0 005-5l-2.5 2.5-2.5-.5-.5-2.5z', 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z',
     'M13 3L5 14h6l-1 7 8-11h-6z', 'M5 5h14v14H5zM12 8v8M8 12h8', 'M20 12a8 8 0 01-14 5M4 12a8 8 0 0114-5M18 4v3h-3M6 20v-3h3', 'M4 7l5 5-5 5M12 7l5 5-5 5', 'M5 12h2M11 12h2M17 12h2M8 6h2M14 6h2M8 18h2M14 18h2']
LOCK = 'M7 11V8a5 5 0 0110 0v3M5 11h14v9H5z'

nodes = {}   # id -> dict(x,y,k,b,sp,st,pts,max,g)
def N(i, x, y, k, b, st, pts=0, mx=5, sp=0, g=0):
    nodes[i] = dict(id=i, x=x, y=y, k=k, b=b, st=st, pts=pts, mx=mx, sp=sp, g=g)
# k: root / circ / dia ; st: max part av un lk
# --- Mobilità
N('mR', 915, 815, 'root', 'm', 'max', 1, 1, g=1)
N('m1l', 822, 695, 'circ', 'm', 'max', 5, g=8); N('m1r', 1008, 695, 'circ', 'm', 'max', 5, g=0)
N('m2l', 822, 575, 'circ', 'm', 'max', 5, g=7); N('m2r', 1008, 575, 'circ', 'm', 'part', 4, g=3)
N('mG', 915, 455, 'dia', 'm', 'max', 1, 1, sp=10, g=5)
N('ma1', 808, 322, 'circ', 'm', 'part', 3, g=1); N('ma2', 915, 322, 'circ', 'm', 'av', 0, g=4); N('ma3', 1021, 322, 'circ', 'm', 'av', 0, g=8)
N('mb1', 808, 188, 'circ', 'm', 'un', 0, g=2); N('mb2', 915, 188, 'circ', 'm', 'un', 0, g=9); N('mb3', 1021, 188, 'circ', 'm', 'un', 0, g=7)
N('mE1', 848, 61, 'dia', 'm', 'lk', 0, 1, sp=30); N('mE2', 982, 61, 'dia', 'm', 'lk', 0, 1, sp=40)
# --- Condizionamento
N('cR', 675, 910, 'root', 'c', 'max', 1, 1, g=3)
N('c1', 524, 890, 'circ', 'c', 'max', 5, g=7); N('c2', 438, 805, 'circ', 'c', 'part', 3, g=0)
N('cG', 419, 655, 'dia', 'c', 'lk', 0, 1, sp=10)
N('c3', 571, 672, 'circ', 'c', 'av', 0, g=8); N('c4', 656, 757, 'circ', 'c', 'av', 0, g=9)
N('cp', 306, 389, 'circ', 'c', 'un', g=3); N('cn', 401, 485, 'circ', 'c', 'un', g=1); N('cw', 325, 558, 'circ', 'c', 'un', g=6)
N('ch', 250, 634, 'circ', 'c', 'un', g=2); N('cb', 155, 539, 'circ', 'c', 'un', g=5); N('cs', 231, 464, 'circ', 'c', 'un', g=4)
N('cE1', 189, 327, 'dia', 'c', 'lk', 0, 1, sp=40); N('cE2', 94, 422, 'dia', 'c', 'lk', 0, 1, sp=30)
# --- Sopravvivenza (specchio di Condizionamento)
for k, v in list(nodes.items()):
    if v['b'] == 'c':
        nk = 's' + k[1:]
        d = dict(v); d['id'] = nk; d['x'] = W - v['x']; d['b'] = 's'
        nodes[nk] = d
for i, (st, pts) in {'sR': ('max', 1), 's1': ('part', 2), 's2': ('av', 0), 'sG': ('lk', 0), 's3': ('av', 0), 's4': ('av', 0)}.items():
    nodes[i]['st'] = st; nodes[i]['pts'] = pts
for i in ['sp', 'sn', 'sw', 'sh', 'sb', 'ss']: nodes[i]['st'] = 'un'
nodes['sE1']['sp'] = 30; nodes['sE2']['sp'] = 40; nodes['sE1']['st'] = 'lk'; nodes['sE2']['st'] = 'lk'
nodes['sR']['g'] = 3

# --- edges (grafo da prerequisiteNodeIds: radice -> 2 catene da 2 -> milestone (10 SP, 1 di 2) -> bus -> 3 catene da 2 -> bus -> 2 slot apex (30/40 SP, 1 di 3 ciascuno))
PATHS = []  # (a, b, via)
def P(a, b, via=()): PATHS.append((a, b, list(via)))
for a, b in [('mR','m1l'),('mR','m1r'),('m1l','m2l'),('m1r','m2r'),('m2l','mG'),('m2r','mG')]: P(a, b)
P('mG','ma1',[(915,408),(808,408)]); P('mG','ma2'); P('mG','ma3',[(915,408),(1021,408)])
for i in '123': P('ma'+i, 'mb'+i)
for t, bx in [('mb1',808),('mb2',915),('mb3',1021)]:
    for ee in ('mE1','mE2'): P(t, ee, [(bx,140),(915,140),(915,61)])
for a, b in [('cR','c1'),('c1','c2'),('c2','cG'),('cG','c3'),('c3','c4'),('c4','cR'),('ch','cb'),('cw','cs'),('cn','cp')]: P(a, b)
P('cG','ch',[(370,603),(295,679)]); P('cG','cw',[(370,603)]); P('cG','cn',[(370,603),(446,530)])
for t, bp in [('cb',(110,494)),('cs',(186,419)),('cp',(261,344))]:
    for ee in ('cE1','cE2'): P(t, ee, [bp,(186,419),(141,375)])
mir = lambda v: (W - v[0], v[1])
for a, b, via in list(PATHS):
    if a[0] == 'c' and b[0] == 'c' or (a[0] == 'c' and b[0] == 'c'):
        PATHS.append(('s' + a[1:], 's' + b[1:], [mir(p) for p in via]))

def ends_state(a, b):
    A, B = nodes[a], nodes[b]
    inv = lambda n: n['st'] in ('max', 'part')
    if inv(A) and inv(B): return 'on'
    if (inv(A) and B['st'] == 'av') or (inv(B) and A['st'] == 'av'): return 'open'
    return 'off'

def edge_paths():
    items = []
    for a, b, via in PATHS:
        A, B = nodes[a], nodes[b]
        pts = [(A['x'], A['y'])] + via + [(B['x'], B['y'])]
        d = 'M' + ' L'.join(f'{x},{y}' for x, y in pts)
        items.append((ends_state(a, b), A['b'], d))
    tr = {'c': 'M718,918 C830,935 905,960 905,1060 L905,1120', 'm': 'M915,858 L915,1120', 's': 'M1112,918 C1000,935 925,960 925,1060 L925,1120'}
    for b, d in tr.items(): items.append(('on', b, d))
    out = []
    for st in ('off', 'open', 'on'):
        for s_, b, d in items:
            if s_ != st: continue
            if st == 'off': col, w, op = '#3B4358', 3, 1
            elif st == 'open': col, w, op = C[b], 3, .6
            else: col, w, op = C[b], 5, 1
            out.append(f'<path d="{d}" stroke="{col}" stroke-width="{w}" stroke-opacity="{op}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
    return ''.join(out)
EDGES = edge_paths()

def glyph(p, sz=26, sw=2):
    return f'<svg width="{sz}" height="{sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{p}"/></svg>'

def node_html(n, sel=None, lod=False):
    c = C[n['b']]
    x, y, st, k = n['x'], n['y'], n['st'], n['k']
    cls = f"sk-n sk-{st} sk-{k}" + (' sk-sel' if sel == n['id'] else '')
    st_style = f"left:{x}px;top:{y}px;--c:{c};--cg:{CG[n['b']]}"
    if lod:
        return f'<div class="{cls}" style="{st_style}"></div>'
    if st == 'lk': inner = glyph(LOCK, 22)
    elif k == 'dia' and st == 'av': inner = '<b style="font:800 24px/1 Urbanist">?</b>'
    else: inner = glyph(G[n['g'] % len(G)], 40 if k == 'root' else 26, 1.8 if k == 'root' else 2)
    if k == 'dia': inner = f'<span style="display:grid;place-items:center;transform:rotate(-45deg)">{inner}</span>'
    out = f'<div class="{cls}" style="{st_style}">{inner}</div>'
    # pill
    if k == 'circ':
        pill = f"{n['pts']}/{n['mx']}"
        pc = {'max': 'sk-pf', 'part': 'sk-pp', 'av': 'sk-pa', 'un': 'sk-pu'}[st]
        out += f'<div class="sk-p {pc}" style="left:{x}px;top:{y+36}px;--c:{c}">{pill}</div>'
    elif k == 'dia' and n['sp']:
        pc = 'sk-pf' if st == 'max' else ('sk-pa' if st == 'av' else 'sk-pu')
        out += f'<div class="sk-p {pc}" style="left:{x}px;top:{y+31}px;--c:{c}">{n["sp"]} SP</div>'
    return out

def label_html(b, spent, lod=False):
    pos = {'c': (675, 985), 'm': (915, 628), 's': (1155, 985)}[b]
    if lod: return ''
    return (f'<div class="sk-lb" style="left:{pos[0]}px;top:{pos[1]}px;color:{C[b]}"><div class="t">{BR[b].upper()}</div><div class="v">{spent[b]}</div></div>')

def spent_by():
    s = {'c': 0, 'm': 0, 's': 0}
    for n in nodes.values(): s[n['b']] += n['pts']
    return s
SP = spent_by(); BASE = 76; AVAIL = BASE - sum(SP.values())

def world(sel=None, lod=False):
    return (f'<svg width="{W}" height="{H}" viewBox="0 0 {W} {H}" style="position:absolute;left:0;top:0" aria-hidden="true">{EDGES}</svg>'
            + ''.join(node_html(n, sel, lod) for n in nodes.values())
            + ''.join(label_html(b, SP, lod) for b in 'cms'))

def canvas(w, h, s, tx, ty, sel=None, extra='', lod=False, bg=True):
    glow = ('background:radial-gradient(ellipse at 50% 55%,rgba(245,184,0,.07),transparent 55%),radial-gradient(ellipse at 25% 70%,rgba(0,230,91,.07),transparent 50%),radial-gradient(ellipse at 78% 70%,rgba(255,90,90,.07),transparent 50%),#080C16' if bg else '')
    return (f'<div style="width:{w}px;height:{h}px;position:relative;overflow:hidden;{glow}">'
            f'<div style="position:absolute;left:0;top:0;width:{W}px;height:{H}px;transform-origin:0 0;transform:translate({tx}px,{ty}px) scale({s})">{world(sel, lod)}</div>{extra}</div>')

def seg(active, compact=False):
    items = [('t', 'Tridente', None, None)] + [(b, BR[b], C[b], SP[b]) for b in 'cms']
    out = []
    for key, name, col, v in items:
        on = key == active
        if compact:
            if key == 't':
                lab = f'<span>{name}</span>'
            elif on:
                lab = f'<span style="width:8px;height:8px;border-radius:50%;background:{col}"></span><span>{name}</span><b style="font:700 12px \'JetBrains Mono\';color:{col}">{v}</b>'
            else:
                lab = f'<span style="width:8px;height:8px;border-radius:50%;background:{col}"></span><b style="font:700 12px \'JetBrains Mono\';color:{col}">{v}</b>'
            al = f' aria-label="{name}"' if key != 't' else ''
            out.append(f'<button type="button"{al} class="sk-tab{" on" if on else ""}" style="height:40px;padding:0 {"14" if (on or key=="t") else "10"}px">{lab}</button>')
        else:
            if key == 't': lab = f'<span>{name}</span>'
            else: lab = f'<span style="width:8px;height:8px;border-radius:50%;background:{col}"></span><span>{name}</span><b style="font:700 12px \'JetBrains Mono\';color:{col}">{v}</b>'
            out.append(f'<button type="button" class="sk-tab{" on" if on else ""}" style="height:40px;padding:0 14px">{lab}</button>')
    return '<div style="display:inline-flex;gap:2px;padding:4px;background:rgba(14,19,34,.94);border:1px solid rgba(255,255,255,.18);border-radius:999px">' + ''.join(out) + '</div>'

ICO = {
 'plus': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
 'minus': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
 'fit': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
 'build': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6"/></svg>',
 'reset': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 108-8H8M8 1L4 4l4 3"/></svg>',
 'x': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
}
def zoom_ctrl(vertical=False):
    d = 'column' if vertical else 'row'
    b = lambda ic, lab: f'<button type="button" aria-label="{lab}" class="sk-ib">{ICO[ic]}</button>'
    return f'<div style="display:flex;flex-direction:{d};gap:2px;padding:4px;background:rgba(14,19,34,.94);border:1px solid rgba(255,255,255,.18);border-radius:{"28px" if vertical else "999px"}">{b("plus","Ingrandisci")}{b("minus","Riduci")}{b("fit","Adatta alla vista")}</div>'

def sp_chip():
    return (f'<div style="display:flex;align-items:baseline;gap:10px;padding:8px 16px;background:#0E1322;border:1px solid rgba(255,255,255,.18)"><span style="font:700 11px \'Barlow\';letter-spacing:.08em;color:#8E98AD">PUNTI DISPONIBILI</span>'
            f'<span style="font:700 22px \'JetBrains Mono\';color:#F5A600">{AVAIL}</span><span style="font:600 13px \'JetBrains Mono\';color:#8E98AD">/ {BASE}</span></div>')

def head_desktop(w):
    return (f'<div style="width:{w}px;height:76px;display:flex;align-items:center;justify-content:space-between;padding:0 24px;border-bottom:1px solid rgba(255,255,255,.1)">'
            '<div><div style="display:flex;align-items:center;gap:8px;font:700 11px \'Barlow\';letter-spacing:.1em;color:#8E98AD"><span style="width:8px;height:8px;border-radius:50%;background:#F5A600"></span>ARC RAIDERS · PROGRESSIONE</div>'
            '<div style="font:800 28px/1 \'Urbanist\';text-transform:uppercase;margin-top:5px">Skill tree</div></div>'
            f'<div style="display:flex;align-items:center;gap:12px">{sp_chip()}'
            f'<button type="button" class="sk-pill" style="color:#F4F6FA;border:1.5px solid rgba(255,255,255,.3)">{ICO["build"]}Build</button>'
            f'<button type="button" class="sk-pill" style="color:#FF7B78;border:1.5px solid rgba(239,83,80,.6)">{ICO["reset"]}Reset</button></div></div>')

STATUS = '<div style="position:absolute;top:0;left:0;right:0;height:47px;display:flex;align-items:flex-end;justify-content:space-between;padding:0 28px 8px;z-index:20;font:700 15px \'Barlow\';pointer-events:none"><span>9:41</span><span style="width:24px;height:12px;border:1.5px solid currentColor;border-radius:3px;padding:1px"><span style="display:block;width:80%;height:100%;background:currentColor;border-radius:1px"></span></span></div><div style="position:absolute;bottom:8px;left:50%;margin-left:-67px;width:134px;height:5px;border-radius:3px;background:currentColor;z-index:20;pointer-events:none"></div>'

def head_mobile():
    return ('<div style="padding:47px 16px 0;height:103px;display:flex;align-items:center;justify-content:space-between">'
            '<div><div style="font:700 10px \'Barlow\';letter-spacing:.1em;color:#8E98AD">ARC RAIDERS · PROGRESSIONE</div><div style="font:800 26px/1 \'Urbanist\';text-transform:uppercase;margin-top:4px">Skill tree</div></div>'
            f'<div style="display:flex;align-items:center;gap:8px"><div style="text-align:right;line-height:1"><div style="font:700 10px \'Barlow\';letter-spacing:.08em;color:#8E98AD">PUNTI</div><div style="margin-top:3px"><b style="font:700 20px \'JetBrains Mono\';color:#F5A600">{AVAIL}</b><span style="font:600 12px \'JetBrains Mono\';color:#8E98AD"> /{BASE}</span></div></div>'
            f'<button type="button" aria-label="Build" class="sk-ib" style="border:1px solid rgba(255,255,255,.25);border-radius:50%;width:44px;height:44px">{ICO["build"]}</button>'
            f'<button type="button" aria-label="Reset" class="sk-ib" style="border:1px solid rgba(239,83,80,.6);border-radius:50%;width:44px;height:44px;color:#FF7B78">{ICO["reset"]}</button></div></div>')

def pips(p, mx, c):
    return '<div style="display:flex;gap:4px">' + ''.join(f'<span style="flex:1;height:8px;border-radius:2px;background:{c if i < p else "rgba(255,255,255,.14)"}"></span>' for i in range(mx)) + '</div>'

def detail_body(sid, nid, pts, mx, bkey, cta=True, st_label='Raggiungibile'):
    s = S[sid]; c = C[bkey]
    pre = ', '.join(S[p]['name']['it'] for p in s['prerequisiteNodeIds'][:2])
    return (f'<div style="font:800 11px \'Urbanist\';letter-spacing:.1em;text-transform:uppercase;color:{c}">{BR[bkey]} · {"Major" if s["isMajor"] else "Minore"}</div>'
            f'<div style="font:800 26px/1.05 \'Urbanist\';text-transform:uppercase;margin-top:6px">{s["name"]["it"]}</div>'
            f'<div style="font-size:14px;line-height:1.4;color:#C4CBD9;margin-top:10px">{s["description"]["it"]}</div>'
            f'<div style="display:flex;justify-content:space-between;font:600 12px \'Barlow\';color:#8E98AD;margin:16px 0 6px"><span>Rango</span><b style="font:700 12px \'JetBrains Mono\';color:#F4F6FA">{pts}/{mx}</b></div>{pips(pts, mx, c)}'
            f'<div style="margin-top:14px;font-size:12px;color:#8E98AD;line-height:1.5"><b style="color:#C4CBD9">Impatta:</b> {s["impactedSkill"]["it"]}<br><b style="color:#C4CBD9">Richiede:</b> {pre} · {st_label}</div>'
            + (f'<div style="display:flex;gap:8px;margin-top:18px"><button type="button" aria-label="Rimuovi un punto" class="sk-ib" style="width:48px;height:48px;border:1.5px solid rgba(255,255,255,.3);border-radius:2px">{ICO["minus"]}</button>'
               f'<button type="button" style="flex:1;height:48px;border:0;border-radius:999px;background:#F5A600;color:#111318;font:800 13px \'Urbanist\';letter-spacing:.06em;text-transform:uppercase;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer">{ICO["plus"]}Aggiungi punto · 1 SP</button></div>' if cta else ''))

CSS = """
body{margin:0;background:#05080F;color:#F4F6FA;font-family:'Barlow',system-ui,sans-serif;-webkit-font-smoothing:antialiased}a{color:#F5A600}*{box-sizing:border-box}button{font-family:inherit;color:inherit;background:none;cursor:pointer}
.sk-n{position:absolute;width:62px;height:62px;margin:-31px 0 0 -31px;border-radius:50%;display:grid;place-items:center;border:2.5px solid var(--c)}
.sk-n.sk-root{width:88px;height:88px;margin:-44px 0 0 -44px}
.sk-n.sk-dia{width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:7px;transform:rotate(45deg)}
.sk-max{background:var(--c);color:#0A0F1A}.sk-part{background:var(--c);color:#0A0F1A}
.sk-av{background:#0E1322;color:var(--c);box-shadow:0 0 0 5px var(--cg)}
.sk-un,.sk-lk{background:#121829;color:#8E99AF;border-color:#6B7690}
.sk-sel{outline:3px solid #fff;outline-offset:5px}
.sk-p{position:absolute;transform:translateX(-50%);font:700 11px/16px 'JetBrains Mono',monospace;padding:0 7px;border-radius:999px;border:1.5px solid var(--c);white-space:nowrap}
.sk-pf{background:var(--c);color:#0A0F1A}.sk-pp{background:#0E1322;color:var(--c)}.sk-pa{background:#0E1322;color:var(--c);border-color:rgba(255,255,255,.35)}.sk-pu{background:#121829;color:#A4AEC2;border-color:#4A5468}
.sk-lb{position:absolute;transform:translateX(-50%);text-align:center;white-space:nowrap}.sk-lb .t{font:800 22px 'Urbanist';letter-spacing:.1em}.sk-lb .v{font:700 34px/1.1 'JetBrains Mono'}
.sk-tab{border:0;border-radius:999px;display:inline-flex;align-items:center;gap:7px;font:700 14px 'Barlow';color:#C4CBD9;white-space:nowrap}.sk-tab.on{background:rgba(255,255,255,.12);color:#fff;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55)}
.sk-ib{width:40px;height:40px;display:grid;place-items:center;border:0;border-radius:50%;color:#F4F6FA}
.sk-pill{height:44px;padding:0 18px;border-radius:999px;display:inline-flex;align-items:center;gap:8px;font:800 12px 'Urbanist';letter-spacing:.07em;text-transform:uppercase;background:transparent}
"""

def board(id_, title, w, h, inner, bg='#080C16', radius='20px'):
    return (f'<div id="{id_}" style="display:flex;flex-direction:column;gap:12px"><div style="font:700 12px \'JetBrains Mono\';color:#F5A600"><a href="#{id_}" style="text-decoration:none">{id_}</a> · {title}</div>'
            f'<div style="width:{w}px;height:{h}px;position:relative;overflow:hidden;background:{bg};border:1px solid rgba(255,255,255,.13);border-radius:{radius}">{inner}</div></div>')

boards = []
# 6a desktop tridente
cw, ch = 1440, 812
s = .72; tx = (cw - W * s) / 2; ty = 3
tool = f'<div style="position:absolute;left:20px;top:16px">{seg("t")}</div><div style="position:absolute;right:20px;top:16px">{zoom_ctrl()}</div><div style="position:absolute;left:20px;bottom:16px;font:500 12px \'Barlow\';color:#8E98AD">Trascina per spostare · rotella o pinch per zoomare · tocca un ramo per inquadrarlo</div>'
boards.append(board('6a', 'Skill tree — desktop, vista Tridente (fit)', 1440, 900, head_desktop(1440) + canvas(cw, ch, s, tx, ty, extra=tool), radius='4px'))
# 6b desktop focus + dettaglio
cw2 = 1440 - 330; s = .85; tx = cw2 / 2 - 915 * s; ty = 58
det = f'<div style="position:absolute;right:0;top:76px;bottom:0;width:330px;background:#0E1322;border-left:1px solid rgba(255,255,255,.13);padding:22px 20px">{detail_body("mob_2l", "ma3", 0, 5, "m")}</div>'
tool2 = f'<div style="position:absolute;left:20px;top:16px">{seg("m")}</div><div style="position:absolute;right:20px;top:16px">{zoom_ctrl()}</div>'
boards.append(board('6b', 'Skill tree — desktop, ramo Mobilità + dettaglio nodo (colonna 330)', 1440, 900, head_desktop(1440) + canvas(cw2, ch, s, tx, ty, sel='ma3', extra=tool2) + det, radius='4px'))
# 6c mobile overview
def card(b):
    tot = sum(1 for n in nodes.values() if n['b'] == b and n['k'] != 'root')
    return (f'<button type="button" style="width:100%;display:flex;align-items:center;gap:12px;padding:12px 14px;background:#0E1322;border:1px solid rgba(255,255,255,.14);border-left:4px solid {C[b]};text-align:left;min-height:64px"><span style="flex:1"><span style="display:block;font:800 15px \'Urbanist\';letter-spacing:.08em;text-transform:uppercase;color:{C[b]}">{BR[b]}</span><span style="display:block;font-size:12px;color:#8E98AD;margin-top:2px">{sum(1 for n in nodes.values() if n["b"]==b and n["st"] in ("max","part") and n["k"]!="root")}/{tot} abilità sbloccate</span></span><b style="font:700 26px \'JetBrains Mono\';color:{C[b]}">{SP[b]}</b><span style="color:#8E98AD">›</span></button>')
s = (390 - 32) / W
th = round(H * s)
area_top, area_bot = 155, 844 - 34 - 212 - 14
ty0 = area_top + (area_bot - area_top - th - 30) // 2
ov = (f'<div style="position:absolute;left:16px;right:16px;top:{ty0}px;height:{th}px;background:radial-gradient(ellipse at 50% 60%,rgba(245,184,0,.08),transparent 60%)"><div style="position:absolute;left:0;top:0;width:{W}px;height:{H}px;transform-origin:0 0;transform:scale({s})">{world(None, True)}</div></div>'
      f'<div style="position:absolute;left:16px;right:16px;top:{ty0+th+10}px;font:600 12px \'Barlow\';color:#8E98AD;text-align:center">Tocca un ramo per ingrandirlo</div>'
      f'<div style="position:absolute;left:16px;right:16px;bottom:48px;display:flex;flex-direction:column;gap:10px">{card("c")}{card("m")}{card("s")}</div>')
boards.append(board('6c', 'Skill tree — mobile, Tridente (albero centrato, schede ramo ancorate in basso)', 390, 844, STATUS + head_mobile() + f'<div style="padding:0 12px 0">{seg("t", True)}</div>' + ov, radius='28px'))
# 6d mobile Mobilità
ch_m = 844 - 103 - 52 - 34
s = .7; tx = 195 - 915 * s; ty = 12
ctrl = f'<div style="position:absolute;right:12px;bottom:12px">{zoom_ctrl(True)}</div>'
boards.append(board('6d', 'Skill tree — mobile, ramo Mobilità (zoom 70%, nodi ≥ 44px)', 390, 844, STATUS + head_mobile() + f'<div style="padding:6px 12px 6px">{seg("m", True)}</div>' + canvas(390, ch_m, s, tx, ty, extra=ctrl), radius='28px'))
# 6e mobile Condizionamento + bottom sheet
s = .62; tx = 195 - 450 * s; ty = 150 - 700 * s + 8
sheet = (f'<div style="position:absolute;left:0;right:0;bottom:0;background:#0E1322;border-top:1px solid rgba(255,255,255,.2);border-radius:0;padding:10px 20px 40px;z-index:5"><div style="width:40px;height:4px;border-radius:2px;background:rgba(255,255,255,.3);margin:0 auto 14px"></div>{detail_body("surv_6r", "c2", 3, 5, "c", st_label="Sbloccata")}</div>')
ctrl = f'<div style="position:absolute;right:12px;top:12px">{zoom_ctrl(True)}</div>'
boards.append(board('6e', 'Skill tree — mobile, ramo Condizionamento + bottom sheet dettaglio', 390, 844, STATUS + head_mobile() + f'<div style="padding:6px 12px 6px">{seg("c", True)}</div>' + canvas(390, 844 - 103 - 52, s, tx, ty, sel='c2', extra=ctrl) + sheet, radius='28px'))
# 6f legenda stati
def sample(st, k='circ', b='m', pts=0, mx=5, sp=0, lab=''):
    n = dict(id='x', x=60, y=46, k=k, b=b, st=st, pts=pts, mx=mx, sp=sp, g=1)
    return f'<div style="width:124px;height:160px;position:relative">{node_html(n)}<div style="position:absolute;left:0;right:0;top:112px;text-align:center;font:600 12px \'Barlow\';color:#C4CBD9;line-height:1.25">{lab}</div></div>'
leg = ('<div style="padding:24px"><div style="font:800 22px \'Urbanist\';text-transform:uppercase">Stati del nodo</div><div style="display:flex;gap:4px;margin-top:14px;flex-wrap:wrap">'
       + sample('max', pts=5, lab='Al massimo') + sample('part', pts=2, lab='Investito<br>parziale') + sample('av', lab='Raggiungibile<br>a 0 punti') + sample('un', lab='Non raggiungibile<br>(prerequisiti)')
       + sample('lk', 'dia', sp=30, mx=1, lab='Finale bloccato<br>da soglia SP') + sample('av', 'dia', sp=10, mx=1, lab='Soglia raggiunta<br>da scegliere') + sample('max', 'dia', sp=10, mx=1, lab='Scelta fatta<br>(mostra il glifo)') + '</div>'
       '<div style="font:800 22px \'Urbanist\';text-transform:uppercase;margin-top:18px">Connettori</div><div style="display:flex;gap:28px;margin-top:14px;font:600 12px \'Barlow\';color:#C4CBD9"><span><svg width="90" height="12"><path d="M4 6H86" stroke="#F5B800" stroke-width="5" stroke-linecap="round"/></svg><br>Percorso attivo</span><span><svg width="90" height="12"><path d="M4 6H86" stroke="#F5B800" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/></svg><br>Prossimo sbloccabile</span><span><svg width="90" height="12"><path d="M4 6H86" stroke="#3B4358" stroke-width="3" stroke-linecap="round"/></svg><br>Non attivo</span></div>'
       '<div style="font:600 12px \'Barlow\';color:#8E98AD;margin-top:20px;max-width:820px;line-height:1.5">Glifi: segnaposto. Le icone reali delle abilità non sono nel repo e vanno aggiunte. Bordo bianco esterno = nodo selezionato. Colori ramo da token (verde, giallo, rosso); i nodi non raggiungibili usano bordo #6B7690 (≥ 3:1 su #121829).</div></div>')
boards.append(board('6f', 'Legenda stati nodo e connettori', 960, 440, leg, bg='#0E1322', radius='4px'))
# 6g reset
reset = ('<div style="position:absolute;inset:0;background:rgba(5,8,15,.72);display:grid;place-items:center"><div style="width:340px;background:#14161D;border:1px solid rgba(255,255,255,.18);padding:24px">'
         '<div style="font:800 11px \'Urbanist\';letter-spacing:.1em;color:#FF7B78">RESET</div><div style="font:800 24px/1.05 \'Urbanist\';text-transform:uppercase;margin-top:6px">Azzerare le abilità?</div>'
         f'<div style="font-size:14px;line-height:1.45;color:#C4CBD9;margin-top:10px">Questo azzererà i {sum(SP.values())} punti allocati nello Skill tree e li renderà di nuovo disponibili.</div>'
         '<div style="display:flex;gap:8px;margin-top:20px"><button type="button" class="sk-pill" style="flex:1;justify-content:center;color:#F4F6FA;border:1.5px solid rgba(255,255,255,.3)">Annulla</button><button type="button" class="sk-pill" style="flex:1;justify-content:center;background:#EF5350;color:#14161D;border:1.5px solid #EF5350">Azzera</button></div></div></div>')
boards.append(board('6g', 'Conferma reset', 420, 300, reset, bg='#080C16', radius='4px'))
# 6h build (ipotesi)
def build_row(n, a, b, c_, act=False):
    return (f'<div style="display:flex;align-items:center;gap:12px;padding:12px 14px;border:1.5px solid {"#F5A600" if act else "rgba(255,255,255,.14)"};background:#0E1322"><div style="flex:1"><div style="font:700 15px \'Barlow\'">{n}</div><div style="font:600 12px \'JetBrains Mono\';margin-top:3px"><span style="color:{C["c"]}">{a}</span> · <span style="color:{C["m"]}">{b}</span> · <span style="color:{C["s"]}">{c_}</span></div></div>'
            '<button type="button" class="sk-pill" style="height:44px;color:#F4F6FA;border:1.5px solid rgba(255,255,255,.3)">Carica</button></div>')
bld = ('<div style="padding:16px 20px 0"><div style="width:40px;height:4px;border-radius:2px;background:rgba(255,255,255,.3);margin:0 auto 14px"></div><div style="display:flex;justify-content:space-between;align-items:center"><div style="font:800 24px \'Urbanist\';text-transform:uppercase">Build</div><button type="button" aria-label="Chiudi" class="sk-ib">' + ICO['x'] + '</button></div>'
       '<div style="font-size:13px;color:#8E98AD;margin:4px 0 14px">Salva la distribuzione attuale o caricane una. Ipotesi da validare.</div>'
       '<div style="display:flex;flex-direction:column;gap:8px">' + build_row('Corrente (non salvata)', SP['c'], SP['m'], SP['s'], True) + build_row('Raid veloce', 12, 41, 23) + build_row('Tank carico', 36, 10, 30) + '</div>'
       '<div style="display:flex;gap:8px;margin-top:16px"><button type="button" class="sk-pill" style="flex:1;justify-content:center;background:#F5A600;color:#111318;border:0">Salva build</button><button type="button" class="sk-pill" style="flex:1;justify-content:center;color:#F4F6FA;border:1.5px solid rgba(255,255,255,.3)">Condividi codice</button></div></div>')
boards.append(board('6h', 'Build — bottom sheet (ipotesi, da validare)', 390, 560, bld, bg='#0E1322', radius='24px'))


def pick_card(sid, g, disabled=False, stacked=False, slot_note=''):
    sk = S[sid]
    ic = f'<div style="width:{56 if stacked else 76}px;height:{56 if stacked else 76}px;flex:none;border-radius:12px;border:2px solid #4A5468;background:#0A0F1A;display:grid;place-items:center;color:#F4F6FA">{glyph(G[g], 30 if stacked else 38, 1.8)}</div>'
    nm = f'<div style="font:800 {18 if stacked else 20}px/1.05 \'Urbanist\';text-transform:uppercase">{sk["name"]["it"]}</div><div style="font:700 11px \'Barlow\';letter-spacing:.08em;color:#8E98AD;margin-top:4px">ABILITÀ PRINCIPALE</div>'
    ds = f'<div style="font-size:14px;line-height:1.45;color:#C4CBD9">{sk["description"]["it"]}</div>'
    if disabled:
        btn = '<button type="button" disabled class="sk-pill" style="width:100%;justify-content:center;border:1.5px solid rgba(255,255,255,.18);color:#8E98AD;cursor:default">Già scelta · ' + slot_note + '</button>'
    else:
        btn = f'<button type="button" class="sk-pill" style="width:100%;justify-content:center;background:#F5A600;color:#111318;border:0">{ICO["plus"]}Sblocca perk</button>'
    op = '.55' if disabled else '1'
    if stacked:
        return f'<div style="background:#121829;border:1px solid rgba(255,255,255,.12);padding:14px;opacity:{op}"><div style="display:flex;gap:12px;align-items:center">{ic}<div>{nm}</div></div><div style="margin:10px 0 12px">{ds}</div>{btn}</div>'
    return f'<div style="flex:1;min-width:0;background:#121829;border:1px solid rgba(255,255,255,.12);padding:24px 22px 22px;display:flex;flex-direction:column;opacity:{op}"><div style="display:grid;place-items:center">{ic}</div><div style="text-align:center;margin-top:16px">{nm}</div><div style="margin-top:12px;flex:1">{ds}</div><div style="border-top:1px solid rgba(255,255,255,.1);margin-top:16px;padding-top:16px">{btn}</div></div>'
def pick_head(eyebrow, title, pad=28):
    return (f'<div style="display:flex;align-items:center;gap:14px;padding:{pad}px;border-bottom:1px solid rgba(255,255,255,.1)"><span style="width:12px;height:12px;border-radius:50%;background:{C["c"]};flex:none"></span><div style="flex:1"><div style="font:700 12px \'Barlow\';letter-spacing:.08em;color:#A4AEC2">{eyebrow}</div><div style="font:800 28px/1 \'Urbanist\';text-transform:uppercase;margin-top:4px">{title}</div></div><button type="button" aria-label="Chiudi" class="sk-ib">{ICO["x"]}</button></div>')
dim = 'rgba(5,8,15,.72)'
m2 = pick_head('CONDIZIONAMENTO · MILESTONE 10 SP', 'Scegli abilità milestone') + '<div style="display:flex;gap:16px;padding:24px 28px 28px">' + pick_card('cond_7l', 2) + pick_card('cond_mules_gallop', 6) + '</div>'
boards.append(board('6i', 'Scelta milestone 10 SP — desktop (1 di 2)', 820, 470, m2, bg='#0E1322', radius='4px'))
m3 = pick_head('CONDIZIONAMENTO · MILESTONE 30 SP', 'Scegli abilità apex') + '<div style="display:flex;gap:16px;padding:24px 28px 28px">' + pick_card('surv_7l', 5) + pick_card('cond_weapon_bash', 3) + pick_card('cond_bull_rush', 1) + '</div>'
boards.append(board('6j', 'Scelta apex 30 SP — desktop (1 di 3)', 1120, 470, m3, bg='#0E1322', radius='4px'))
m4 = pick_head('CONDIZIONAMENTO · MILESTONE 40 SP', 'Scegli abilità apex') + '<div style="display:flex;gap:16px;padding:24px 28px 28px">' + pick_card('surv_7l', 5, disabled=True, slot_note='slot 30 SP') + pick_card('cond_weapon_bash', 3) + pick_card('cond_bull_rush', 1) + '</div>'
boards.append(board('6k', 'Scelta apex 40 SP — secondo slot, la skill già scelta non è selezionabile (ipotesi da guide)', 1120, 470, m4, bg='#0E1322', radius='4px'))
def msheet(h, eyebrow, title, cards):
    return (f'<div style="position:absolute;inset:0;background:{dim}"></div><div style="position:absolute;left:0;right:0;bottom:0;background:#0E1322;border-top:1px solid rgba(255,255,255,.2);border-radius:0"><div style="width:40px;height:4px;border-radius:2px;background:rgba(255,255,255,.3);margin:10px auto 0"></div>'
            + pick_head(eyebrow, title, 16).replace('font:800 28px', 'font:800 24px') + f'<div style="display:flex;flex-direction:column;gap:10px;padding:14px 16px 40px">{cards}</div></div>')
boards.append(board('6l', 'Scelta milestone 10 SP — mobile (bottom sheet)', 390, 640, msheet(0, 'CONDIZIONAMENTO · MILESTONE 10 SP', 'Scegli abilità milestone', pick_card('cond_7l', 2, stacked=True) + pick_card('cond_mules_gallop', 6, stacked=True)), bg='#080C16', radius='28px'))
boards.append(board('6m', 'Scelta apex 30 SP — mobile (bottom sheet, scroll interno)', 390, 844, msheet(0, 'CONDIZIONAMENTO · MILESTONE 30 SP', 'Scegli abilità apex', pick_card('surv_7l', 5, stacked=True) + pick_card('cond_weapon_bash', 3, stacked=True) + pick_card('cond_bull_rush', 1, stacked=True)), bg='#080C16', radius='28px'))

page = ('<!DOCTYPE html>\n<html lang="it">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Scrappy\'s Nest - v4 Skill tree</title>\n<script src="./support.js"></script>\n</head>\n<body>\n<x-dc>\n<helmet>\n'
        '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Urbanist:wght@600;700;800&display=swap" rel="stylesheet">\n'
        f'<style>{CSS}</style>\n</helmet>\n<section style="display:flex;flex-wrap:wrap;gap:56px 64px;width:3060px;padding:64px;align-items:flex-start">\n'
        '<div style="flex-basis:100%;font:500 12px \'JetBrains Mono\';letter-spacing:.12em;color:#8E98AD">V4 · SKILL TREE — LAYOUT DA BETA (TRIDENTE), HEADER COMPATTO, MOBILE A RAMO, CONTRASTO NODI · DATI DI ESEMPIO</div>\n'
        + '\n'.join(boards) + '\n</section>\n</x-dc>\n<script type="text/x-dc" data-dc-script>\nclass Component extends DCLogic {\n  renderVals() { return {}; }\n}\n</script>\n</body>\n</html>\n')
open(os.path.join(PROJ,"Scrappy's Nest - v4 Skill tree.dc.html"), 'w', encoding='utf-8').write(page)
print(len(page), SP, AVAIL)
