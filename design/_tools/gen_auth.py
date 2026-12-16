import html, os
HERE=os.path.dirname(os.path.abspath(__file__)); PROJ=os.path.join(HERE,'..','project')
A='#F5A600'; M='#8E98AD'; BG='#080C16'; SF='#0E1322'; CY='#29B6F6'; RD='#FF5A5A'; GR='#00E65B'
def e(s): return html.escape(s,quote=False)
CSS="""body{margin:0;background:#05080F;color:#F4F6FA;font-family:'Barlow',system-ui,sans-serif;-webkit-font-smoothing:antialiased}a{color:#F5A600}*{box-sizing:border-box}button{font-family:inherit;color:inherit;background:none;cursor:pointer}
.u{font-family:'Urbanist';text-transform:uppercase}.lbl{font:700 11px 'Barlow';letter-spacing:.1em;color:#8E98AD;text-transform:uppercase}
.btn{height:48px;padding:0 22px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:10px;font:800 13px 'Urbanist';letter-spacing:.07em;text-transform:uppercase;border:1.5px solid rgba(255,255,255,.4);white-space:nowrap}.btn.p{background:#F5A600;color:#111318;border-color:#F5A600}.btn.d{color:#FF7B78;border-color:rgba(239,83,80,.6)}.btn.s{height:40px;padding:0 18px;font-size:12px}
.fld{display:flex;flex-direction:column;gap:6px}.fld .in{height:48px;border:1.5px solid rgba(255,255,255,.25);background:#0E1322;display:flex;align-items:center;justify-content:space-between;padding:0 14px;font:500 15px 'Barlow';color:#F4F6FA}.fld .in.ph{color:#6B7690}.fld .in.f{border-color:#F5A600;box-shadow:0 0 0 3px rgba(245,166,0,.18)}.fld .in.er{border-color:#FF5A5A}.fld .er-t{font:600 12.5px 'Barlow';color:#FF7B78;display:flex;gap:6px;align-items:center}.fld .hint{font:500 12.5px 'Barlow';color:#8E98AD}
.or{display:flex;align-items:center;gap:12px;font:700 11px 'Barlow';letter-spacing:.1em;color:#6B7690}.or:before,.or:after{content:'';flex:1;height:1px;background:rgba(255,255,255,.12)}
.cb{width:20px;height:20px;border:1.5px solid #8E98AD;flex:none;display:grid;place-items:center;font-size:12px}.cb.on{background:#F5A600;border-color:#F5A600;color:#111318}
.ban{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border:1px solid;border-left-width:4px;background:#0E1322;font:500 13.5px/1.4 'Barlow'}
.pw{display:flex;gap:4px;margin-top:2px}.pw i{height:4px;flex:1;background:#2A3144}.pw i.on{background:var(--c)}
"""
def board(id_,title,w,h,inner,radius='4px',extra=''):
    return f'<div id="{id_}" style="display:flex;flex-direction:column;gap:12px"><div style="font:700 12px \'JetBrains Mono\';color:#F5A600"><a href="#{id_}" style="text-decoration:none">{id_}</a> · {e(title)}</div><div style="width:{w}px;height:{h}px;position:relative;overflow:hidden;background:{BG};border:1px solid rgba(255,255,255,.13);border-radius:{radius};{extra}">{inner}</div></div>'
def fld(l,v='',ph=False,state='',err='',hint='',right=''):
    c='in'+(' ph' if ph else '')+(' f' if state=='f' else '')+(' er' if state=='er' else '')
    return f'<div class="fld"><div class="lbl">{l}</div><div class="{c}"><span>{v}</span>{right}</div>'+(f'<div class="er-t"><span>⚠</span>{err}</div>' if err else '')+(f'<div class="hint">{hint}</div>' if hint else '')+'</div>'
eye='<span class="m" style="color:#8E98AD;font:600 12px \'JetBrains Mono\'">MOSTRA</span>'
def oauth(n,ic): return f'<div class="btn" style="width:100%"><span style="width:20px;height:20px;border-radius:50%;background:#F4F6FA;color:#111318;display:grid;place-items:center;font:800 11px \'Urbanist\'">{ic}</span>Continua con {n}</div>'
def logo(sz=15): return f'<div class="u" style="font:800 {sz}px/1.05 \'Urbanist\'">Scrappy\'s<br>Nest</div>'
def brand(h=800):
    return f'<div style="width:560px;flex:none;position:relative;border-right:1px solid rgba(255,255,255,.1);padding:40px 44px;display:flex;flex-direction:column;background:linear-gradient(180deg,rgba(8,12,22,.55),rgba(8,12,22,.92)),url(./public/blueprint-bg.jpg) center/cover">{logo(20)}<div style="margin-top:auto"><div class="lbl" style="color:{A}">ARC Raiders · Companion</div><div class="u" style="font:800 40px/1.02 \'Urbanist\';margin-top:10px">Il tuo stash,<br>ovunque sei.</div><div style="font-size:15px;line-height:1.5;color:#C4CBD9;margin-top:14px;max-width:380px">Sincronizza profili, liste e skill tree tra i tuoi dispositivi. Senza account tutto resta sul dispositivo.</div><div style="display:flex;gap:18px;margin-top:22px;font:700 12px \'JetBrains Mono\';color:{M}"><span><b style="color:#F4F6FA">214</b> mancanti</span><span><b style="color:#F4F6FA">6</b> liste</span><span><b style="color:#F4F6FA">79</b> punti</span></div></div></div>'
def desk(form,w=1280,h=800):
    return '<div style="display:flex;width:100%;height:100%">'+brand()+f'<div style="flex:1;display:flex;align-items:center;justify-content:center;padding:40px"><div style="width:400px;display:flex;flex-direction:column;gap:18px">{form}</div></div></div>'
def ttl(t,s): return f'<div><div class="u" style="font:800 30px/1 \'Urbanist\'">{t}</div><div style="font-size:14.5px;color:#A4AEC2;margin-top:8px;line-height:1.45">{s}</div></div>'
def lnk(t,a): return f'<div style="font-size:14px;color:{M};text-align:center">{t} <b style="color:{A}">{a}</b></div>'
guest=f'<div style="font:700 12px \'Urbanist\';letter-spacing:.07em;text-transform:uppercase;text-align:center;color:#C4CBD9;text-decoration:underline;text-underline-offset:4px">Continua senza account</div>'
# desktop forms
login=ttl('Accedi','Riprendi da dove avevi lasciato.')+oauth('Google','G')+oauth('Discord','D')+'<div class="or">OPPURE</div>'+fld('Email','nome@esempio.it',True)+fld('Password','••••••••••',False,right=eye)+f'<div style="display:flex;justify-content:space-between;align-items:center;font-size:13.5px"><span style="display:flex;gap:8px;align-items:center"><span class="cb on">✓</span>Resta connesso</span><b style="color:{A}">Password dimenticata?</b></div><div class="btn p">Accedi</div>'+lnk('Non hai un account?','Registrati')+guest
signup=ttl('Crea account','Salva i tuoi profili sul cloud e usali su ogni dispositivo.')+oauth('Google','G')+oauth('Discord','D')+'<div class="or">OPPURE</div>'+fld('Email','nome@esempio.it',True)+fld('Password','Stash2026!x',False,right=eye)+f'<div class="pw" style="--c:{GR}"><i class="on"></i><i class="on"></i><i class="on"></i><i></i></div><div class="hint" style="font:500 12.5px \'Barlow\';color:{M};margin-top:-8px">Buona · almeno 10 caratteri</div><div style="display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.4;color:#C4CBD9"><span class="cb on" style="margin-top:1px">✓</span><span>Accetto <b style="color:{A}">Termini</b> e <b style="color:{A}">Privacy</b></span></div><div class="btn p">Crea account</div>'+lnk('Hai già un account?','Accedi')
forgot=f'<div style="font:700 13px \'Barlow\';color:{M}">‹ Torna ad Accedi</div>'+ttl('Password dimenticata','Inserisci la tua email: ti inviamo un link per reimpostarla.')+fld('Email','nome@esempio.it',True,'f')+'<div class="btn p">Invia link</div>'
sent=f'<div style="width:64px;height:64px;border:1.5px solid {A};display:grid;place-items:center;color:{A};font-size:28px">✉</div>'+ttl('Controlla la posta','Abbiamo inviato un link a <b style="color:#fff">nome@esempio.it</b>. Vale 60 minuti.')+f'<div class="btn">Apri app di posta</div><div style="font-size:14px;color:{M};text-align:center">Non è arrivata? <b style="color:{A}">Invia di nuovo</b> <span style="color:#6B7690">· tra 24 s</span></div><div style="font:700 13px \'Barlow\';color:{M};text-align:center">‹ Usa un’altra email</div>'
reset=ttl('Nuova password','Scegline una che non usi altrove.')+fld('Nuova password','Dragone-7-Stash',False,'f',right=eye)+f'<div class="pw" style="--c:{GR}"><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i></div>'+fld('Conferma password','Dragone-7-Stash',False,right=eye)+'<div class="btn p">Salva password</div>'
errs=ttl('Accedi','Stati di errore del modulo.')+f'<div class="ban" style="border-color:{RD}55;border-left-color:{RD}"><span style="color:{RD}">⚠</span><span>Email o password non corretti. Controlla e riprova.</span></div>'+fld('Email','nome@esempio.it',False,'er','Formato non valido')+fld('Password','••••••',False,'er','Almeno 10 caratteri',right=eye)+'<div class="btn p">Accedi</div>'
D=[]
D.append(board('8a','Accedi — desktop (#15)',1280,800,desk(login)))
D.append(board('8b','Registrati — desktop, con forza password',1280,800,desk(signup)))
D.append(board('8c','Password dimenticata — desktop',1280,800,desk(forgot)))
D.append(board('8d','Email inviata — desktop',1280,800,desk(sent)))
D.append(board('8e','Reimposta password (dal link) — desktop',1280,800,desk(reset)))
D.append(board('8f','Errori di validazione e credenziali — desktop',1280,800,desk(errs)))
for b in range(len(D)): pass
# migration (first login with local data)
def prof(i,n,s,on,tag=''): return f'<div style="display:flex;align-items:center;gap:14px;padding:14px 16px;border:1.5px solid {A if on else "rgba(255,255,255,.14)"};background:{SF if on else "transparent"}"><span class="cb{" on" if on else ""}">{"✓" if on else ""}</span><span style="width:36px;height:36px;border-radius:50%;border:1.5px solid rgba(255,255,255,.35);display:grid;place-items:center;font:800 12px \'Urbanist\'">{i}</span><div style="flex:1"><b style="font:700 15px \'Barlow\'">{n}</b><div style="font-size:12.5px;color:{M}">{s}</div></div>{tag}</div>'
tg=lambda t,c,b:f'<span style="display:inline-flex;height:24px;padding:0 10px;border-radius:999px;align-items:center;font:700 11px \'Urbanist\';letter-spacing:.06em;text-transform:uppercase;color:{c};background:{b}">{t}</span>'
mig=f'<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 30%,rgba(245,166,0,.06),transparent 60%),{BG}"><div style="width:620px;border:1px solid rgba(255,255,255,.18);background:#121829;border-top:3px solid {A};padding:32px 36px;display:flex;flex-direction:column;gap:18px"><div><div class="lbl" style="color:{A}">Primo accesso · francesco@esempio.it</div><div class="u" style="font:800 28px/1.05 \'Urbanist\';margin-top:8px">Trovati 2 profili su questo dispositivo</div><div style="font-size:14.5px;color:#C4CBD9;margin-top:10px;line-height:1.5">Scegli quali caricare sul tuo account. Quelli non selezionati restano solo locali e non vengono toccati.</div></div><div style="display:flex;flex-direction:column;gap:8px">{prof("P1","Profilo 1","79/84 punti · pass 34/60 · 214 mancanti",1,tg("Nuovo",CY,"rgba(41,182,246,.12)"))}{prof("P2","Profilo 2","12/84 punti · nessun pass",1,tg("Nuovo",CY,"rgba(41,182,246,.12)"))}</div><div style="padding:12px 14px;border:1px solid rgba(255,255,255,.12);font-size:13px;color:#C4CBD9;line-height:1.45"><b style="color:#fff">Sul cloud c’è già 1 profilo</b> («Principale», 40/84 punti). Non verrà sovrascritto: i profili caricati si aggiungono.</div><div style="display:flex;gap:10px;justify-content:space-between;align-items:center"><span style="font:700 12px \'Urbanist\';letter-spacing:.07em;text-transform:uppercase;color:#C4CBD9;text-decoration:underline;text-underline-offset:4px">Non ora</span><div style="display:flex;gap:10px"><span class="btn s">Scegli più tardi</span><span class="btn s p">Carica 2 profili</span></div></div></div></div>'
D.append(board('8g','Primo accesso — migra profili locali sul cloud (ipotesi)',1280,800,mig,extra=''))
# modals
def dlg(t,body,btns,danger=False,w=480): return f'<div style="width:{w}px;background:#121829;border:1px solid rgba(255,255,255,.2);border-top:3px solid {"#EF5350" if danger else A};padding:26px 28px"><div class="u" style="font:800 22px/1.1 \'Urbanist\'">{t}</div><div style="font-size:14px;line-height:1.5;color:#C4CBD9;margin-top:12px">{body}</div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:24px">{btns}</div></div>'
scrim=lambda i,w,h:f'<div style="width:{w}px;height:{h}px;background:rgba(5,8,15,.82);display:grid;place-items:center">{i}</div>'
D.append(board('8h','Modale — sessione scaduta',720,380,scrim(dlg('Sessione scaduta','Per sicurezza sei stato disconnesso. Le modifiche non sincronizzate (<b style="color:#fff">3</b>) restano sul dispositivo: accedi di nuovo per inviarle.','<span class="btn s">Continua offline</span><span class="btn s p">Accedi</span>'),720,380)))
D.append(board('8i','Modale — esci dall’account',720,380,scrim(dlg('Esci dall’account','I dati restano sul cloud. Su questo dispositivo vengono rimossi i profili sincronizzati, salvo quelli solo locali.',f'<span class="btn s">Annulla</span><span class="btn s d">Esci</span>',True),720,380)))
D.append(board('8j','Modale — elimina account (conferma forte)',720,460,scrim(dlg('Elimina account','Cancella <b style="color:#fff">definitivamente</b> account e profili sul cloud. I dati locali restano. Non si può annullare.<div class="fld" style="margin-top:16px"><div class="lbl">Scrivi ELIMINA per confermare</div><div class="in ph">ELIMINA</div></div>',f'<span class="btn s">Annulla</span><span class="btn s d" style="opacity:.5">Elimina account</span>',True),720,460)))
# mobile
def mob(inner):
    sb='<div style="position:absolute;top:0;left:0;right:0;height:47px;display:flex;align-items:flex-end;justify-content:space-between;padding:0 28px 8px;z-index:20;font:700 15px \'Barlow\';pointer-events:none"><span>9:41</span><span style="width:24px;height:12px;border:1.5px solid currentColor;border-radius:3px;padding:1px"><span style="display:block;width:80%;height:100%;background:currentColor;border-radius:1px"></span></span></div><div style="position:absolute;bottom:8px;left:50%;margin-left:-67px;width:134px;height:5px;border-radius:3px;background:currentColor;z-index:20"></div>'
    return sb+f'<div style="position:absolute;inset:0;padding:64px 20px 36px;display:flex;flex-direction:column;gap:16px">{inner}</div>'
mhead=lambda: f'<div style="display:flex;align-items:center;justify-content:space-between">{logo(15)}<span style="font:700 12px \'Urbanist\';letter-spacing:.07em;text-transform:uppercase;color:#C4CBD9">Salta</span></div>'
M1=mhead()+ttl('Accedi','Riprendi da dove avevi lasciato.').replace('30px','26px')+oauth('Google','G')+oauth('Discord','D')+'<div class="or">OPPURE</div>'+fld('Email','nome@esempio.it',True)+fld('Password','••••••••••',False,right=eye)+f'<div style="text-align:right;font:700 13.5px \'Barlow\';color:{A}">Password dimenticata?</div><div style="margin-top:auto;display:flex;flex-direction:column;gap:12px"><div class="btn p">Accedi</div>{lnk("Non hai un account?","Registrati")}</div>'
M2=mhead()+ttl('Crea account','Salva i profili sul cloud.').replace('30px','26px')+oauth('Google','G')+'<div class="or">OPPURE</div>'+fld('Email','nome@esempio.it',True,'f')+fld('Password','Stash',False,'er','Almeno 10 caratteri',right=eye)+f'<div class="pw" style="--c:{RD}"><i class="on"></i><i></i><i></i><i></i></div><div style="display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.4;color:#C4CBD9"><span class="cb" style="margin-top:1px"></span><span>Accetto <b style="color:{A}">Termini</b> e <b style="color:{A}">Privacy</b></span></div><div style="margin-top:auto;display:flex;flex-direction:column;gap:12px"><div class="btn p" style="opacity:.45">Crea account</div>{lnk("Hai già un account?","Accedi")}</div>'
M3=f'<div style="margin-top:40px;width:64px;height:64px;border:1.5px solid {A};display:grid;place-items:center;color:{A};font-size:28px">✉</div>'+ttl('Controlla la posta','Link inviato a <b style="color:#fff">nome@esempio.it</b>. Vale 60 minuti.').replace('30px','26px')+f'<div style="margin-top:auto;display:flex;flex-direction:column;gap:12px"><div class="btn p">Apri app di posta</div><div style="font-size:14px;color:{M};text-align:center">Non è arrivata? <b style="color:{A}">Invia di nuovo</b> <span style="color:#6B7690">· 24 s</span></div></div>'
M4=f'<div class="lbl" style="color:{A};margin-top:20px">Primo accesso</div><div class="u" style="font:800 24px/1.05 \'Urbanist\'">2 profili su questo dispositivo</div><div style="font-size:14px;color:#C4CBD9;line-height:1.45">Scegli quali caricare. Gli altri restano solo locali.</div><div style="display:flex;flex-direction:column;gap:8px">{prof("P1","Profilo 1","79/84 pt · pass 34/60",1)}{prof("P2","Profilo 2","12/84 pt",1)}</div><div style="padding:12px 14px;border:1px solid rgba(255,255,255,.12);font-size:12.5px;color:#C4CBD9;line-height:1.4"><b style="color:#fff">Sul cloud c’è già 1 profilo.</b> Non viene sovrascritto.</div><div style="margin-top:auto;display:flex;flex-direction:column;gap:10px"><div class="btn p">Carica 2 profili</div><div class="btn">Scegli più tardi</div></div>'
D.append(board('8k','Accedi — mobile',390,844,mob(M1),'28px'))
D.append(board('8l','Registrati — mobile, validazione in corso',390,844,mob(M2),'28px'))
D.append(board('8m','Email inviata — mobile',390,844,mob(M3),'28px'))
D.append(board('8n','Primo accesso, migra profili — mobile',390,844,mob(M4),'28px'))

# ---- magic link + OTP ----
def seg(a,b,on):
    c=lambda t,o:f'<div style="flex:1;height:40px;display:flex;align-items:center;justify-content:center;border-radius:999px;font:800 12px \'Urbanist\';letter-spacing:.07em;text-transform:uppercase;{"background:#F5A600;color:#111318" if o else "color:#C4CBD9"}">{t}</div>'
    return f'<div style="display:flex;padding:3px;border:1.5px solid rgba(255,255,255,.25);border-radius:999px;background:#0E1322">{c(a,on==0)}{c(b,on==1)}</div>'
def otp(vals,active=-1,err=False,w=52):
    bx=''
    for i in range(6):
        v=vals[i] if i<len(vals) else ''
        bd=RD if err else (A if i==active else 'rgba(255,255,255,.25)')
        sh='box-shadow:0 0 0 3px rgba(245,166,0,.18);' if (i==active and not err) else ''
        bx+=f'<div style="width:{w}px;height:{w+8}px;border:1.5px solid {bd};{sh}background:#0E1322;display:grid;place-items:center;font:800 26px \'JetBrains Mono\'">{v}</div>'
        if i==2: bx+='<div style="width:10px;align-self:center;height:2px;background:#6B7690"></div>'
    return f'<div style="display:flex;gap:8px;justify-content:center">{bx}</div>'
mlogin=ttl('Accedi','Ricevi un link o un codice via email. Nessuna password.')+seg('Password','Link via email',1)+fld('Email','nome@esempio.it',False,'f')+'<div class="hint" style="font:500 12.5px \'Barlow\';color:#8E98AD;margin-top:-8px">Se non hai un account, lo creiamo al primo accesso.</div><div class="btn p">Invia link e codice</div><div class="or">OPPURE</div>'+oauth('Google','G')+lnk('Preferisci la password?','Usa password')
msent=f'<div style="width:64px;height:64px;border:1.5px solid {A};display:grid;place-items:center;color:{A};font-size:28px">✉</div>'+ttl('Controlla la posta','Abbiamo inviato un link e un codice a <b style="color:#fff">nome@esempio.it</b>. Apri il link su questo dispositivo, oppure inserisci qui il codice a 6 cifre (vale 10 minuti).')+f'<div class="fld"><div class="lbl">Codice</div>{otp([],0)}</div><div class="btn p" style="opacity:.45">Verifica</div><div class="btn">Apri app di posta</div>'+f'<div style="font-size:14px;color:{M};text-align:center">Non è arrivata? <b style="color:{A}">Invia di nuovo</b> <span style="color:#6B7690">· tra 24 s</span></div><div style="font:700 13px \'Barlow\';color:{M};text-align:center">‹ Usa un’altra email</div>'
motp=f'<div style="font:700 13px \'Barlow\';color:{M}">‹ Indietro</div>'+ttl('Inserisci il codice','Codice a 6 cifre inviato a <b style="color:#fff">nome@esempio.it</b>. Vale 10 minuti.')+otp(['4','8','2','1'],4)+f'<div class="btn p" style="opacity:.45">Verifica</div><div style="font-size:14px;color:{M};text-align:center">Nessun codice? <b style="color:{A}">Invia di nuovo</b> <span style="color:#6B7690">· tra 24 s</span></div>'
motpe=f'<div style="font:700 13px \'Barlow\';color:{M}">‹ Indietro</div>'+ttl('Inserisci il codice','Codice a 6 cifre inviato a <b style="color:#fff">nome@esempio.it</b>.')+otp(['4','8','2','1','7','0'],-1,True)+f'<div class="er-t" style="justify-content:center"><span>⚠</span>Codice non valido. Restano 2 tentativi.</div><div class="btn p">Verifica</div><div style="font-size:14px;color:{M};text-align:center"><b style="color:{A}">Invia un nuovo codice</b></div>'
mexp=f'<div style="width:64px;height:64px;border:1.5px solid {RD};display:grid;place-items:center;color:{RD};font-size:28px">⏱</div>'+ttl('Link scaduto','Il link è scaduto o è già stato usato. Ne serve uno nuovo.')+'<div class="btn p">Invia un nuovo link</div>'+lnk('','Torna ad Accedi')
mok=f'<div style="width:64px;height:64px;border:1.5px solid {GR};display:grid;place-items:center;color:{GR};font-size:30px">✓</div>'+ttl('Accesso effettuato','Stai entrando come <b style="color:#fff">nome@esempio.it</b>…')+f'<div style="height:4px;background:#2A3144"><div style="width:60%;height:100%;background:{A}"></div></div>'
D.append(board('8o','Accedi con link via email — desktop (tab «Link via email»)',1280,800,desk(mlogin)))
D.append(board('8p','Link e codice inviati — desktop',1280,800,desk(msent)))
D.append(board('8q','Inserisci codice OTP — desktop (in corso)',1280,800,desk(motp)))
D.append(board('8r','Codice OTP errato — desktop',1280,800,desk(motpe)))
D.append(board('8s','Link scaduto o già usato — desktop',1280,800,desk(mexp)))
D.append(board('8t','Accesso riuscito (link aperto) — desktop',1280,800,desk(mok)))
key=lambda k:f'<div style="height:46px;display:grid;place-items:center;font:600 22px \'Barlow\'">{k}</div>'
pad='<div style="margin:0 -20px -36px;padding:8px 8px 30px;background:#121829;border-top:1px solid rgba(255,255,255,.12);display:grid;grid-template-columns:repeat(3,1fr)">'+''.join(key(k) for k in '123456789')+key('')+key('0')+key('⌫')+'</div>'
mM1=mhead()+ttl('Accedi','Ricevi un link o un codice via email.').replace('30px','26px')+seg('Password','Link via email',1)+fld('Email','nome@esempio.it',False,'f')+'<div style="margin-top:auto;display:flex;flex-direction:column;gap:12px"><div class="btn p">Invia link e codice</div>'+lnk('Preferisci la password?','Usa password')+'</div>'
mM2=f'<div style="font:700 13px \'Barlow\';color:{M};margin-top:6px">‹ Indietro</div>'+ttl('Inserisci il codice','Inviato a <b style="color:#fff">nome@esempio.it</b>. Vale 10 minuti.').replace('30px','26px')+otp(['4','8','2'],3,w=42)+f'<div style="font-size:14px;color:{M};text-align:center">Nessun codice? <b style="color:{A}">Invia di nuovo</b> <span style="color:#6B7690">· 24 s</span></div><div style="margin-top:auto"></div>'+pad
mM3=f'<div style="font:700 13px \'Barlow\';color:{M};margin-top:6px">‹ Indietro</div>'+ttl('Inserisci il codice','Inviato a <b style="color:#fff">nome@esempio.it</b>.').replace('30px','26px')+otp(['4','8','2','1','7','0'],-1,True,w=42)+f'<div class="er-t" style="justify-content:center"><span>⚠</span>Codice non valido. Restano 2 tentativi.</div><div class="btn p">Verifica</div><div style="text-align:center;font:700 13.5px \'Barlow\';color:{A}">Invia un nuovo codice</div><div style="margin-top:auto"></div>'+pad
D.append(board('8u','Accedi con link — mobile',390,844,mob(mM1),'28px'))
D.append(board('8v','Codice OTP — mobile (tastierino numerico)',390,844,mob(mM2),'28px'))
D.append(board('8w','Codice OTP errato — mobile',390,844,mob(mM3),'28px'))
page=f'''<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Scrappy's Nest - v4 Auth</title>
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
<div style="flex-basis:100%;font:500 12px 'JetBrains Mono';letter-spacing:.12em;color:#8E98AD">V4 · AUTH — ACCEDI, REGISTRATI, MAGIC LINK E OTP, RECUPERO PASSWORD, PRIMO ACCESSO, SESSIONE (#15) · PROVIDER (GOOGLE, DISCORD) E MIGRAZIONE: IPOTESI · SOLO TEMA SCURO</div>
{chr(10).join(D)}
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
open(os.path.join(PROJ,"Scrappy's Nest - v4 Auth.dc.html"),'w',encoding='utf-8').write(page); print(len(page))
