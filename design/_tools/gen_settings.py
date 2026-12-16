import html
import os
HERE=os.path.dirname(os.path.abspath(__file__))
PROJ=os.path.join(HERE,'..','project')
A='#F5A600'; M='#8E98AD'; BG='#080C16'; SF='#0E1322'; LN='rgba(255,255,255,.1)'; CY='#29B6F6'; RD='#FF5A5A'; GR='#00E65B'
def e(s): return html.escape(s,quote=False)
CSS="""body{margin:0;background:#05080F;color:#F4F6FA;font-family:'Barlow',system-ui,sans-serif;-webkit-font-smoothing:antialiased}a{color:#F5A600}*{box-sizing:border-box}button{font-family:inherit;color:inherit;background:none;cursor:pointer}
.u{font-family:'Urbanist';text-transform:uppercase}.m{font-family:'JetBrains Mono'}
.sw{width:44px;height:26px;border-radius:13px;background:#2A3144;position:relative;flex:none}.sw:after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#C4CBD9}
.sw.on{background:#F5A600}.sw.on:after{left:21px;background:#111318}
.seg{display:inline-flex;border:1.5px solid rgba(255,255,255,.25);border-radius:999px;padding:3px;gap:2px}.seg span{padding:0 14px;height:32px;display:grid;place-items:center;border-radius:999px;font:700 12px 'Urbanist';letter-spacing:.05em;text-transform:uppercase;color:#C4CBD9;white-space:nowrap}.seg span.on{background:#F4F6FA;color:#111318}
.chip{height:34px;padding:0 14px;border-radius:999px;display:inline-flex;align-items:center;gap:7px;font:700 12px 'Barlow';border:1.5px solid rgba(255,255,255,.25);color:#C4CBD9;white-space:nowrap}.chip.on{border-color:#F5A600;background:rgba(245,166,0,.12);color:#fff}
.btn{height:40px;padding:0 18px;border-radius:999px;display:inline-flex;align-items:center;gap:8px;font:800 12px 'Urbanist';letter-spacing:.07em;text-transform:uppercase;border:1.5px solid rgba(255,255,255,.4);white-space:nowrap}.btn.p{background:#F5A600;color:#111318;border-color:#F5A600}.btn.d{color:#FF7B78;border-color:rgba(239,83,80,.6)}
.sel{height:40px;padding:0 14px;border:1.5px solid rgba(255,255,255,.25);background:#0E1322;display:inline-flex;align-items:center;justify-content:space-between;gap:12px;font:600 14px 'Barlow';min-width:200px}
.lbl{font:700 11px 'Barlow';letter-spacing:.1em;color:#8E98AD;text-transform:uppercase}
.row{display:flex;align-items:center;gap:20px;padding:16px 0;border-bottom:1px solid rgba(255,255,255,.08)}.row .t{flex:1;min-width:0}.row .t b{display:block;font:700 15px 'Barlow'}.row .t small{display:block;font-size:12.5px;color:#8E98AD;margin-top:3px;line-height:1.35}
.pill{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border-radius:999px;font:700 11px 'Urbanist';letter-spacing:.06em;text-transform:uppercase}
.dot{width:8px;height:8px;border-radius:50%;display:inline-block}
"""
def board(id_,title,w,h,inner,radius='4px'):
    return f'<div id="{id_}" style="display:flex;flex-direction:column;gap:12px"><div style="font:700 12px \'JetBrains Mono\';color:#F5A600"><a href="#{id_}" style="text-decoration:none">{id_}</a> · {e(title)}</div><div style="width:{w}px;height:{h}px;position:relative;overflow:hidden;background:{BG};border:1px solid rgba(255,255,255,.13);border-radius:{radius};{"display:flex;" if radius=="4px" else ""}">{inner}</div></div>'
NAV=['Stash','Banchi e liste','Raid plan','Collezioni','Skill tree','Reward pass','Spedizioni','Mappe','Catalogo','Impostazioni']
def side(active='Impostazioni'):
    it=''.join(f'<div style="height:36px;padding:0 12px;border-radius:999px;display:flex;align-items:center;font:700 12px \'Urbanist\';letter-spacing:.06em;text-transform:uppercase;'+('border:1.5px solid rgba(255,255,255,.65);background:#0E1322;color:#fff' if n==active else 'color:#8E98AD')+f'">{n}</div>' for n in NAV)
    return f'<div style="width:220px;flex:none;border-right:1px solid {LN};padding:22px 12px;display:flex;flex-direction:column;gap:2px"><div class="u" style="font:800 15px/1.05 \'Urbanist\';padding:0 10px 20px">Scrappy\'s<br>Nest</div>{it}<div style="margin-top:auto;height:34px;padding:0 12px;display:flex;align-items:center;gap:8px;font:700 11px \'Urbanist\';letter-spacing:.05em;text-transform:uppercase;color:{M}"><span class="m" style="font-size:13px">«</span>Riduci</div></div>'
def sw(on): return f'<span class="sw{" on" if on else ""}"></span>'
def seg(opts,sel): return '<span class="seg">'+''.join(f'<span class="{"on" if o==sel else ""}">{o}</span>' for o in opts)+'</span>'
def sel(v,w=None): return f'<span class="sel" style="{"min-width:"+str(w)+"px" if w else ""}"><span>{v}</span><span class="m" style="color:{M}">▾</span></span>'
def chip(t,on): return f'<span class="chip{" on" if on else ""}">{("✓ " if on else "")+t}</span>'
def row(t,s,ctl): return f'<div class="row"><div class="t"><b>{t}</b><small>{s}</small></div>{ctl}</div>'
def sync(kind):
    d={'ok':('#00E65B','rgba(0,230,91,.12)','Sincronizzato'),'run':(CY,'rgba(41,182,246,.12)','Sincronizzo…'),'off':('#C4CBD9','rgba(255,255,255,.08)','Offline · in coda'),'err':(RD,'rgba(255,90,90,.12)','Errore di sync'),'conf':(A,'rgba(245,166,0,.14)','Conflitto')}[kind]
    return f'<span class="pill" style="color:{d[0]};background:{d[1]}"><span class="dot" style="background:{d[0]}"></span>{d[2]}</span>'
def hdr(t,sub,right=''): return f'<div style="display:flex;align-items:center;gap:20px"><div><div class="u" style="font:800 30px/1 \'Urbanist\'">{t}</div><div style="font-size:14px;color:{M};margin-top:6px">{sub}</div></div><div style="margin-left:auto;display:flex;gap:8px;align-items:center">{right}</div></div>'
SECS=[('Profilo e account','👤'),('Moduli','▦'),('Stash e liste','☰'),('Reward pass','★'),('Aspetto','☾'),('Dati e backup','⇩')]
def subnav(active):
    h=''.join(f'<div style="height:40px;padding:0 14px;display:flex;align-items:center;gap:10px;font:700 13px \'Barlow\';border-left:3px solid {A if n==active else "transparent"};background:{"#0E1322" if n==active else "transparent"};color:{"#fff" if n==active else "#A4AEC2"}"><span style="width:16px;text-align:center;color:{M}">{i}</span>{n}</div>' for n,i in SECS)
    return f'<div style="width:240px;flex:none;border-right:1px solid {LN};padding:26px 0 0;display:flex;flex-direction:column;gap:2px"><div class="lbl" style="padding:0 16px 10px">Sezioni</div>{h}</div>'
def card(title,inner,extra=''): return f'<div style="border:1px solid rgba(255,255,255,.12);background:{SF};padding:20px 24px;{extra}"><div class="lbl" style="margin-bottom:4px">{title}</div>{inner}</div>'
def desk(active,content,w=1440,h=900,head=None):
    return board_inner(active,content)
def board_inner(active,content): return side()+subnav(active)+f'<div style="flex:1;min-width:0;padding:26px 36px 0;overflow:hidden;display:flex;flex-direction:column;gap:18px">{content}</div>'
# ---- desktop sections
def sec_stash():
    c=hdr('Stash e liste','Come lo Stash calcola mancanti e craftabilità · salvato per profilo')
    c+=card('Badge craftabilità',row('Modalità del badge «fabbricabile»','Rigorosa: serve livello banco <em style="font-style:normal;color:#fff;font-weight:700">e</em> blueprint posseduto. Solo livello: ignora i blueprint.',seg(['Rigorosa','Solo livello'],'Rigorosa')).replace('class="row"','class="row" style="border:0"'))
    c+=card('Fonti della domanda',f'<div style="font-size:12.5px;color:{M};margin:3px 0 12px">Quali liste contribuiscono ai «mancanti» dello Stash.</div><div style="display:flex;gap:10px;flex-wrap:wrap">'+chip('Banchi',1)+chip('Progetti',1)+chip('Liste personalizzate',1)+chip('Spedizioni',1)+chip('Quest',0)+'</div><div style="font:600 12px \'JetBrains Mono\';color:'+M+';margin-top:12px">Mancanti con queste fonti: <b style="color:#F4F6FA">214</b> · con tutte: <b style="color:#F4F6FA">231</b></div>')
    c+=card('Vista predefinita',row('Raggruppamento','Aggregata mostra un totale per oggetto; Per banco/lista separa i fabbisogni.',seg(['Aggregata','Per banco','Per lista'],'Aggregata')).replace('class="row"','class="row" style="border:0"')+row('Densità griglia','Dimensione delle card nello Stash e nel Catalogo.',seg(['Compatta','Normale','Ampia'],'Normale')).replace('class="row"','class="row" style="border:0;border-top:1px solid rgba(255,255,255,.08)"'))
    return c
def sec_acc():
    c=hdr('Profilo e account','Profili locali e sincronizzazione cloud',sync('ok'))
    prof=''.join(f'<div style="display:flex;align-items:center;gap:14px;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.08)"><span style="width:36px;height:36px;border-radius:50%;border:1.5px solid rgba(255,255,255,.35);display:grid;place-items:center;font:800 12px \'Urbanist\'">{i}</span><div style="flex:1"><b style="font:700 15px \'Barlow\'">{n}</b><div style="font-size:12px;color:{M}">{s}</div></div>{a}</div>' for i,n,s,a in [('P1','Profilo 1','79/84 punti · pass 34/60 · attivo',sync('ok')),('P2','Profilo 2','12/84 punti · nessun pass','<span class="pill" style="color:#C4CBD9;background:rgba(255,255,255,.08)">Solo locale</span>'),('SQ','Squadra · condiviso','Sola lettura · da Marco','<span class="pill" style="color:'+CY+';background:rgba(41,182,246,.12)">Condiviso</span>')])
    c+=card('Profili',prof+'<div style="display:flex;gap:8px;padding-top:16px"><span class="btn">＋ Nuovo profilo</span><span class="btn">Gestisci…</span></div>')
    c+=card('Account',f'<div style="display:flex;align-items:center;gap:16px;padding:14px 0"><span style="width:48px;height:48px;border-radius:50%;background:{A};color:#111318;display:grid;place-items:center;font:800 18px \'Urbanist\'">F</span><div style="flex:1"><b style="font:700 16px \'Barlow\'">francesco@esempio.it</b><div style="font-size:12.5px;color:{M}">Accedi con Google · ultima sync 2 min fa</div></div><span class="btn">Sincronizza ora</span><span class="btn d">Esci</span></div>'+row('Sincronizzazione in background','Salva le modifiche sul cloud appena sei online.',sw(1)).replace('class="row"','class="row" style="border-bottom:0;border-top:1px solid rgba(255,255,255,.08)"'))
    return c
def sec_main():
    c=hdr('Impostazioni','Preferenze globali e per profilo · Profilo 1',sync('ok'))
    mods=[('Raid plan','Obiettivi e oggetti da portare',1),('Spedizioni','Fasi, partenza e streak',1),('Reward pass','Progressione del pass attivo',1),('Role maker','Ruoli e build',0),('Mappe','Mappe interattive e POI',1),('Skill tree','Punti abilità e build',1)]
    g='<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 40px">'+''.join(row(t,s,sw(o)) for t,s,o in mods)+'</div>'
    c+=card('Moduli attivi',g)
    c+=card('Reward pass',row('Pass attivo','«Nessuno» nasconde il modulo e le ricompense.',sel('Frozen Trail',220))+f'<div style="display:flex;align-items:center;gap:20px;padding:16px 0 4px"><div style="flex:1"><div style="display:flex;justify-content:space-between;font:700 12px \'JetBrains Mono\'"><span style="color:{M}">LIVELLO</span><span>34 / 60</span></div><div style="height:6px;background:#2A3144;margin-top:8px"><div style="width:57%;height:100%;background:{CY}"></div></div></div><span class="btn d">Azzera progresso pass</span></div>')
    c+=card('Aspetto',row('Lingua','',sel('Italiano',180))+row('Tema','',seg(['Scuro','Chiaro','Crema'],'Scuro'))+row('Pagina iniziale','Aperta all’avvio.',sel('Stash',180)).replace('border-bottom:1px solid rgba(255,255,255,.08)','border-bottom:0'))
    return c
def sec_data():
    c=hdr('Dati e backup','Esporta, importa e azzera i dati del profilo')
    c+=card('Backup',row('Esporta backup JSON','Stash, liste, skill tree, pass e preferenze di Profilo 1.','<span class="btn">⇩ Esporta</span>')+row('Importa backup','Sostituisce o unisce ai dati del profilo attivo.','<span class="btn">⇧ Importa…</span>'))
    c+=card('Zona pericolosa',row('Azzera stash','Imposta a 0 tutte le quantità. Le liste restano.','<span class="btn d">Azzera stash</span>')+row('Azzera profilo','Cancella stash, liste, skill tree e pass di questo profilo.','<span class="btn d">Azzera profilo</span>'),'border-color:rgba(239,83,80,.4)')
    return c
# ---- boards
boards=[]
boards.append(board('7a','Impostazioni — desktop, panoramica (#148)',1440,900,board_inner('Moduli',sec_main())))
boards.append(board('7b','Impostazioni — Stash e liste (filtri fonti #93, badge #75, vista #26)',1440,900,board_inner('Stash e liste',sec_stash())))
boards.append(board('7c','Impostazioni — Profilo, account e sync (#15, #16)',1440,900,board_inner('Profilo e account',sec_acc())))
boards.append(board('7d','Impostazioni — Dati e backup',1440,900,board_inner('Dati e backup',sec_data())))
# ---- mobile
def mob(inner,dock=True):
    sb='<div style="position:absolute;top:0;left:0;right:0;height:47px;display:flex;align-items:flex-end;justify-content:space-between;padding:0 28px 8px;z-index:20;font:700 15px \'Barlow\';pointer-events:none"><span>9:41</span><span style="width:24px;height:12px;border:1.5px solid currentColor;border-radius:3px;padding:1px"><span style="display:block;width:80%;height:100%;background:currentColor;border-radius:1px"></span></span></div><div style="position:absolute;bottom:8px;left:50%;margin-left:-67px;width:134px;height:5px;border-radius:3px;background:currentColor;z-index:20"></div>'
    d=''
    if dock: d=f'<div style="position:absolute;left:16px;right:96px;bottom:44px;height:64px;background:rgba(14,19,34,.96);border:1px solid rgba(255,255,255,.18);border-radius:32px;display:flex;align-items:center;gap:6px;padding:0 8px"><div style="flex:1;height:46px;display:grid;place-items:center;font:700 12px \'Urbanist\';letter-spacing:.05em;text-transform:uppercase;background:{A};color:#111318;border-radius:999px">Backup</div><div style="flex:1;text-align:center;font:700 12px \'Urbanist\';letter-spacing:.05em;text-transform:uppercase">Profili</div><div style="width:44px;text-align:center;font:700 14px \'JetBrains Mono\'">⋯</div></div><div style="position:absolute;right:16px;bottom:44px;width:64px;height:64px;border-radius:50%;border:1.5px solid rgba(255,255,255,.5);background:#0E1322;display:grid;place-items:center"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#F5A600" stroke-width="2" stroke-linecap="round"><path d="M5 15a7 7 0 0114 0M8.5 15a3.5 3.5 0 017 0"/><circle cx="12" cy="15" r="1" fill="#F5A600"/></svg></div>'
    return sb+inner+d
def mrow(t,s,ctl='<span class="m" style="color:#8E98AD">›</span>',ic=''): return f'<div style="display:flex;align-items:center;gap:14px;padding:14px 0;border-bottom:1px solid rgba(255,255,255,.08)">{ic}<div style="flex:1;min-width:0"><b style="font:700 15px \'Barlow\'">{t}</b>'+(f'<div style="font-size:12.5px;color:{M};margin-top:2px;line-height:1.3">{s}</div>' if s else '')+f'</div>{ctl}</div>'
def mtitle(t,sub='',back=False): return f'<div style="padding:58px 16px 8px">'+(f'<div style="font:700 13px \'Barlow\';color:{M};margin-bottom:8px">‹ Impostazioni</div>' if back else '')+f'<div class="u" style="font:800 26px/1 \'Urbanist\'">{t}</div>'+(f'<div style="font-size:13px;color:{M};margin-top:6px">{sub}</div>' if sub else '')+'</div>'
def grp(t): return f'<div class="lbl" style="padding:18px 16px 4px">{t}</div>'
ico=lambda s:f'<span style="width:34px;height:34px;border-radius:50%;border:1.5px solid rgba(255,255,255,.25);display:grid;place-items:center;color:{M};font-size:14px">{s}</span>'
m1=mtitle('Impostazioni','Profilo 1')+f'<div style="margin:6px 16px 0;padding:12px 14px;border:1px solid rgba(255,255,255,.12);background:{SF};display:flex;align-items:center;gap:12px"><span style="width:38px;height:38px;border-radius:50%;background:{A};color:#111318;display:grid;place-items:center;font:800 15px \'Urbanist\'">F</span><div style="flex:1"><b style="font:700 14px \'Barlow\'">francesco@esempio.it</b><div style="margin-top:4px">{sync("ok")}</div></div><span class="m" style="color:{M}">›</span></div>'
m1+=grp('Profilo')+'<div style="padding:0 16px">'+mrow('Profili','3 profili · Profilo 1 attivo',ic=ico('👤'))+mrow('Moduli','5 di 6 attivi',ic=ico('▦'))+'</div>'+grp('App')+'<div style="padding:0 16px">'+mrow('Stash e liste','Rigorosa · 4 fonti',ic=ico('☰'))+mrow('Reward pass','Frozen Trail · liv. 34',ic=ico('★'))+mrow('Aspetto','Scuro · Italiano',ic=ico('☾'))+mrow('Dati e backup','',ic=ico('⇩'))+'</div>'
boards.append(board('7e','Impostazioni — mobile, indice a gruppi',390,844,mob(m1),'28px'))
m2=mtitle('Stash e liste','Salvato per profilo',True)+grp('Badge craftabilità')+f'<div style="padding:4px 16px 0">{seg(["Rigorosa","Solo livello"],"Rigorosa")}<div style="font-size:12.5px;color:{M};margin-top:8px;line-height:1.35">Rigorosa: livello banco e blueprint posseduto.</div></div>'+grp('Fonti della domanda')+'<div style="padding:6px 16px 0;display:flex;flex-wrap:wrap;gap:8px">'+chip('Banchi',1)+chip('Progetti',1)+chip('Liste personalizzate',1)+chip('Spedizioni',1)+chip('Quest',0)+f'</div><div class="m" style="padding:10px 16px 0;font-size:11px;color:{M}">Mancanti: <b style="color:#F4F6FA">214</b> · con tutte: <b style="color:#F4F6FA">231</b></div>'+grp('Vista predefinita')+f'<div style="padding:4px 16px 0;display:flex;flex-direction:column;align-items:flex-start;gap:12px">{seg(["Aggregata","Per banco","Per lista"],"Aggregata")}{seg(["Compatta","Normale","Ampia"],"Normale")}</div>'
boards.append(board('7f','Impostazioni — mobile, sezione Stash e liste',390,844,mob(m2),'28px'))
m3=mtitle('Account e sync','Cloud · Supabase',True)+f'<div style="margin:8px 16px 0;padding:16px;border:1px solid rgba(255,255,255,.12);background:{SF}"><div style="display:flex;align-items:center;gap:12px"><span style="width:44px;height:44px;border-radius:50%;background:{A};color:#111318;display:grid;place-items:center;font:800 17px \'Urbanist\'">F</span><div style="flex:1"><b style="font:700 15px \'Barlow\'">francesco@esempio.it</b><div style="font-size:12px;color:{M}">Google · ultima sync 2 min fa</div></div></div><div style="display:flex;gap:8px;margin-top:14px"><span class="btn" style="flex:1;justify-content:center">Sincronizza ora</span><span class="btn d">Esci</span></div></div>'+grp('Stato')+'<div style="padding:0 16px">'+mrow('Sincronizzazione in background','Salva sul cloud quando sei online.',sw(1))+mrow('Solo Wi‑Fi','Evita i dati mobili.',sw(0))+'</div>'+grp('Profili sul cloud')+'<div style="padding:0 16px">'+mrow('Profilo 1','79/84 punti',sync('ok'))+mrow('Profilo 2','Solo locale','<span class="chip" style="height:30px">Carica</span>')+mrow('Squadra · condiviso','da Marco','<span class="pill" style="color:'+CY+';background:rgba(41,182,246,.12)">Condiviso</span>')+'</div>'
boards.append(board('7g','Impostazioni — mobile, account e sync',390,844,mob(m3),'28px'))
# ---- modals
def dlg(t,body,btns,w=480,danger=False): return f'<div style="width:{w}px;background:#121829;border:1px solid rgba(255,255,255,.2);{"border-top:3px solid #EF5350;" if danger else "border-top:3px solid "+A+";"}padding:26px 28px"><div class="u" style="font:800 22px/1.1 \'Urbanist\'">{t}</div><div style="font-size:14px;line-height:1.5;color:#C4CBD9;margin-top:12px">{body}</div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:24px">{btns}</div></div>'
def scrim(inner,w,h): return f'<div style="width:{w}px;height:{h}px;background:rgba(5,8,15,.82);display:grid;place-items:center">{inner}</div>'
mw=1440
boards.append(board('7h','Modale — azzera progresso pass (desktop)',720,420,scrim(dlg('Azzera progresso pass','Il livello torna a 0 e le ricompense segnate come ritirate vengono perse. Il pass attivo resta <b style="color:#fff">Frozen Trail</b>.','<span class="btn">Annulla</span><span class="btn d" style="background:rgba(239,83,80,.15)">Azzera pass</span>',danger=True),720,420)))
boards.append(board('7i','Modale — importa backup (desktop)',720,420,scrim(dlg('Importa backup','<div style="display:flex;align-items:center;gap:12px;padding:12px;border:1.5px dashed rgba(255,255,255,.3);margin-bottom:14px"><span class="m" style="color:'+A+'">{ }</span><div style="flex:1"><b style="color:#fff">scrappys-nest-profilo1.json</b><div style="font-size:12px;color:'+M+'">v0.6.9 · 214 mancanti · 6 liste · 79 punti</div></div><span style="color:'+GR+'">✓ valido</span></div>'+seg(['Sostituisci','Unisci'],'Unisci')+'<div style="font-size:12.5px;color:'+M+';margin-top:8px">Unisci mantiene i dati esistenti e somma le quantità maggiori.</div>','<span class="btn">Annulla</span><span class="btn p">Importa</span>'),720,420)))
sheet=lambda t,b,btns: f'<div style="position:absolute;inset:0;background:rgba(5,8,15,.82)"></div><div style="position:absolute;left:0;right:0;bottom:0;background:#121829;border-top:3px solid #EF5350;border-radius:0;padding:14px 20px 40px"><div style="width:44px;height:4px;border-radius:2px;background:rgba(255,255,255,.3);margin:0 auto 18px"></div><div class="u" style="font:800 22px/1.1 \'Urbanist\'">{t}</div><div style="font-size:14px;line-height:1.5;color:#C4CBD9;margin-top:10px">{b}</div><div style="display:flex;flex-direction:column;gap:8px;margin-top:20px">{btns}</div></div>'
mb=mob(m1.replace('padding:58px','padding:58px'),False)
boards.append(board('7j','Modale — azzera profilo, bottom sheet (mobile)',390,844,mob(m2,False)+sheet('Azzera profilo','Cancella stash, liste, skill tree e pass di <b style="color:#fff">Profilo 1</b>. Non si può annullare. Scrivi il nome per confermare.',f'<div class="sel" style="width:100%;color:{M}">Profilo 1</div><span class="btn d" style="justify-content:center;height:48px;opacity:.5">Azzera profilo</span><span class="btn" style="justify-content:center;height:48px">Annulla</span>'),'28px'))
# ---- primitives & sync states
prim=f'<div style="padding:32px 36px;display:flex;flex-direction:column;align-items:flex-start;gap:26px;width:100%"><div class="lbl">Switch</div><div style="display:flex;gap:16px;align-items:center">{sw(0)}{sw(1)}</div><div class="lbl">Segmented</div>{seg(["Rigorosa","Solo livello"],"Solo livello")}<div class="lbl">Chip multi-selezione</div><div style="display:flex;gap:10px">{chip("Banchi",1)}{chip("Quest",0)}</div><div class="lbl">Select</div>{sel("Frozen Trail",260)}<div class="lbl">Bottoni</div><div style="display:flex;gap:10px"><span class="btn p">Primario</span><span class="btn">Secondario</span><span class="btn d">Distruttivo</span></div><div class="lbl">Stato sincronizzazione (#16)</div><div style="display:flex;gap:10px;flex-wrap:wrap">{sync("ok")}{sync("run")}{sync("off")}{sync("err")}{sync("conf")}</div></div>'
boards.append(board('7k','Primitivi Impostazioni + stati di sync (#162, #16)',720,720,prim))
# ---- conflict banner
conf=f'<div style="padding:32px 36px;width:100%;display:flex;flex-direction:column;gap:18px"><div class="lbl">Banner sync — in testata, sotto il titolo</div>'
for k,t,s,a in [('run','Sincronizzazione in corso','Le modifiche di Profilo 1 vengono caricate.',''),('off','Sei offline','3 modifiche in coda: si sincronizzano appena torni online.',''),('err','Sync non riuscita','Server non raggiungibile. Riprovo tra 30 s.','<span class="btn" style="height:34px">Riprova</span>'),('conf','Conflitto su Profilo 1','Stash modificato su due dispositivi. Scegli quale versione tenere.','<span class="btn" style="height:34px">Locale</span><span class="btn p" style="height:34px">Cloud</span>')]:
    col={'run':CY,'off':'#C4CBD9','err':RD,'conf':A}[k]
    conf+=f'<div style="display:flex;align-items:center;gap:14px;padding:12px 16px;border:1px solid {col}55;border-left:4px solid {col};background:{SF}">{sync(k)}<div style="flex:1"><b style="font:700 14px \'Barlow\'">{t}</b><div style="font-size:12.5px;color:{M}">{s}</div></div>{a}</div>'
conf+='</div>'
boards.append(board('7l','Banner di stato sync (ipotesi su #16)',720,420,conf))
page=f'''<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Scrappy's Nest - v4 Impostazioni</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Urbanist:wght@600;700;800&display=swap" rel="stylesheet">
<style>{CSS}</style>
</helmet>
<section style="display:flex;flex-wrap:wrap;gap:56px 64px;width:3060px;padding:64px;align-items:flex-start">
<div style="flex-basis:100%;font:500 12px 'JetBrains Mono';letter-spacing:.12em;color:#8E98AD">V4 · IMPOSTAZIONI E PROFILI — REDESIGN #148 (0.8.0) · ACCOUNT/SYNC #15 #16 · SOLO TEMA SCURO · DATI DI ESEMPIO</div>
{chr(10).join(boards)}
</section>
</x-dc>
<script type="text/x-dc" data-dc-script>
class Component extends DCLogic {{
  renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''
open(os.path.join(PROJ,"Scrappy's Nest - v4 Impostazioni.dc.html"),'w',encoding='utf-8').write(page); print(len(page))
