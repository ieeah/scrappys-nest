# Scrappy's Nest — Handoff UI per sviluppatori

Riferimento visivo: `Scrappy's Nest - Design v3.dc.html` (scuro), `… v3 Chiaro.dc.html`, `… v3 Crema.dc.html`.
Stesse schermate, stessa struttura: cambiano solo i colori (vedi §2). Dati, nomi e percentuali nei mockup sono d'esempio.

---

## 1. Principi

1. **Righe, non card.** Le liste sono righe a tutta larghezza con filetto sottile. Le sezioni si separano con spazio e filetti, non con riquadri.
2. **Squadrato dove si opera, tondo dove si decide.**
   - Squadrati (raggio 0–4px): slot oggetto, righe, barre di progresso, stepper −/+, checkbox, selettori segmentati (Aggregata|Banco, griglia|lista), tab.
   - A pillola (raggio pieno): pulsanti primari e secondari, dock, voci della navigazione laterale, chip di stato.
   - Cerchi: hub di navigazione mobile, avatar, toggle.
3. **Il colore dice stato o rarità.** Ambra = azione principale. Ciano = avanzamento. Rosso = mancante a zero. Rarità solo su bordo e triangolo dello slot.
4. **Una superficie «in focus».** L'elemento selezionato (riga stash, banco aperto, POI, pass attivo) usa la superficie crema piena e squadrata (nel tema Crema è blu notte). Mai più di una per vista, tranne il dettaglio laterale desktop.
5. **Mobile = in partita, desktop = a tavolino.** Stessi dati, stessa logica; il desktop mostra più contesto insieme (elenco + dettaglio), il mobile un solo livello alla volta.

## 2. Token

### Colori

| Token | Scuro | Chiaro | Crema |
|---|---|---|---|
| `bg` | `#080C16` | `#F4F5F8` | `#EAE0CE` |
| `surface` (pannelli flottanti, dock) | `#0E1322` | `#FFFFFF` | `#F3EAD8` |
| `slot` (fondo icona) | `#121829` | `#EEF0F4` | `#DDD3C0` |
| `map-bg` | `#0A1020` | `#E6EAF0` | `#E3D9C5` |
| `text` | `#F4F6FA` | `#14161D` | `#14161D` |
| `muted` | `#8E98AD` | `#566074` | `#525663` |
| `hairline` | `rgba(255,255,255,.07–.13)` | `rgba(20,22,29,.07–.13)` | `rgba(20,22,29,.07–.13)` |
| `border-strong` | `rgba(255,255,255,.18–.25)` | `rgba(20,22,29,.18–.25)` | `rgba(20,22,29,.18–.25)` |
| `focus-bg` | `#EAE0CE` | `#EAE0CE` | `#101830` |
| `focus-inset` | `#D8CEBC` | `#D8CEBC` | `#0A1022` |
| `focus-track` | `#C9BFAE` | `#C9BFAE` | `#2C3652` |
| `focus-text` | `#14161D` | `#14161D` | `#F4F6FA` |
| `focus-muted` | `#525663` | `#525663` | `#8E98AD` |
| `ready-text` (numeri ok) | `#29B6F6` | `#0B7FA3` | `#0A6B87` (su focus: `#29B6F6`) |
| `danger-text` (0/N) | `#EF5350` | `#C62828` | `#B71C1C` (su focus: `#EF5350`) |
| `amber-text` (solo testo) | `#F5A600` | `#8A5A00` | `#7A4F00` |

Invarianti in tutti i temi:
- `amber` come sfondo pulsante: `#F5A600`, testo `#111318`.
- `progress`: `#1CA3C8`, testo su ciano `#04141A`.
- `hub`: cerchio `#14161D` con marchio bianco.
- Rarità: comune `139,149,165`, non comune `22,184,86`, raro `29,143,225`, epico `217,30,133`, leggendario `245,166,0`, amplificato `255,107,0`, blueprint `29,78,216`.
- Rami skill: Condizionamento `#00E65B` (chiaro/crema: `#0B8F43`), Mobilità `#F5B800` (`#A87200`), Sopravvivenza `#FF5A5A` (`#C62828`).

### Tipografia

| Uso | Font | Stile |
|---|---|---|
| Titolo pagina | Urbanist 800 | maiuscolo, 26px mobile / 30px desktop, `letter-spacing:-.01em` |
| Titolo riga / gruppo | Urbanist 800 | maiuscolo, 15–18px |
| Nav, tab, pulsanti, chip | Urbanist 700 | maiuscolo, 11–13px, `letter-spacing:.06em` |
| Corpo, nomi oggetto | Barlow 500–700 | 14–16px |
| Etichette di sezione | Barlow 700 | 11px, `letter-spacing:.08em` |
| Numeri, quantità, rank | JetBrains Mono 500/700, `tabular-nums` | posseduti `20–24px` 700, richiesti `13–14px` 500 |

### Raggi e linee
- Slot, righe, barre, tab: `0`. Segmentati, stepper, checkbox: `2px`. Pannello desktop: `4px`.
- Pulsanti, nav, chip stato: `999px`. Dock mobile: `32px`. Hub 64×64 circolare.
- Filetto riga 1px. Barre di progresso 3–6px, **senza** arrotondamento.

## 3. Componenti

**Slot oggetto** — quadrato (34–46px lista, a larghezza piena in griglia), bordo 1px del colore di rarità al 65%, gradiente dal basso al 30% di rarità, triangolo di rarità in basso a sinistra (11–18px, `clip-path`). Sfondi speciali già esistenti per Blueprint, Design e Amplificato. Mockup: sigla di due lettere al posto dell'icona.

**Riga stash (aggregata)** — slot · nome + riga «serve a» (`Officina III 4 · Ricerca II 3`) · barra 110px (solo desktop) · `posseduti/richiesti` · stepper. Altezza 62px desktop, 70px mobile. Riga selezionata = `focus`, a tutta larghezza (mobile: bordo a bordo dello schermo; desktop: fino ai bordi dell'area lista). Riga completata: opacità .45, in fondo.

**Gruppo per banco** — titolo + `LV 2 → 3` (mono) + stato a destra, barra segmentata (un segmento per livello, il livello corrente riempito in parte), poi righe senza «serve a».

**Stepper** — due quadrati 30–34px (desktop), mobile: due aree 34×44px. Il valore è tra i due.

**Selettori segmentati** — bordo 1px, voce attiva piena (`focus-bg`/`focus-text`). Coppie in testata stash: `▦ ☰` (griglia/lista) e `Aggregata | Banco`.

**Tab** — testo, sottolineatura 2px ambra sulla attiva, nessun contenitore.

**Pulsanti** — primario: pillola ambra 44–48px. Secondario: pillola con bordo 1.5px. Disabilitato: stessa forma, `#C4BCB0` con testo `#6B6A68`. Hold-to-complete: riquadro tasto `E` + anello che si riempie in 600ms.

**Navigazione desktop** — sidebar 220px con voci a pillola (bordo 1.5px solo su selezionata/hover), «« Riduci» in fondo. Ridotta = rail 68px con icone (tooltip crema in hover), «»» in fondo. Un solo comando di chiusura/apertura, scorciatoia `[`, stato per profilo.

**Navigazione mobile**
- *Hub* 64px in basso a destra, marchio a nido. Tap: salta tra le due pagine preferite (chip con la destinazione). Pressione prolungata (anello): pannello a griglia 3 colonne con tutte le sezioni, scelta con trascina-e-rilascia o tocco; target 76px.
- *Dock* alla sua sinistra, 64px, pillola: azioni della pagina (es. `Nel piano`, `Filtri`) + `⋯`.
- *Menu ⋯*: si apre verso l'alto sopra il dock. Contiene cambio profilo e azioni contestuali (incluso «Ordine»).
- Nessun arco/ventaglio: scartato per usabilità e accessibilità.

**Pannelli flottanti (mappa)** — a sinistra mappa+layer, a destra POI e piano raid. Entrambi richiudibili (`«` / `»`). La mappa occupa tutto lo spazio; legenda e zoom restano flottanti agli angoli.

**Sezioni cliccabili (profilo)** — ogni titolo di sezione ha `APRI →` e porta alla pagina di dettaglio: Albero delle abilità → Skill tree; Spedizione → Spedizioni; Collezioni → Collezioni; Reward pass → Reward pass; Profili → gestione profili; Moduli → impostazioni moduli.

## 4. Schermate

| Mockup | Schermata | Note |
|---|---|---|
| 3a | Stash aggregata, desktop | tabella a una colonna + colonna dettaglio 330px (superficie focus piena) |
| 3b | Stash per banco, desktop | due colonne di gruppi |
| 3c / 3k | Stash aggregata, mobile | lista / griglia 3 colonne uguali |
| 3d | Stash per banco, mobile | gruppi in sequenza |
| 3e / 3h | Banchi e liste, mobile / desktop | rank grande `01`, banco aperto in `focus`, desktop con livelli e azioni |
| 3f / 3i | Mappe, mobile / desktop | mobile: mappa a tutto schermo + scheda POI in basso; desktop: pannelli flottanti |
| 3g / 3j | Profilo e progressi, mobile / desktop | una riga di riepilogo al posto dei KPI; tre colonne separate da filetti |

**Stash: due viste dello stesso dato.** La vista *Aggregata* (predefinita) mostra ogni materiale **una sola volta** con il totale richiesto da tutte le liste; la scomposizione è solo informativa («serve a»). La vista *Per banco* è la lista della spesa divisa per banco/progetto/spedizione. Il selettore è in testata; la scelta si salva per profilo.

**Riordino priorità.** La priorità è globale (`listOrder`). Con un filtro attivo le liste nascoste restano come righe tratteggiate (ghost) durante il trascinamento; il numero di rank non cambia col filtro. Alternativa senza drag: `⋯` → «Sposta in cima / su / giù».

## 5. Mobile: aree sicure

Telaio di riferimento 390×844.
- Barra di stato 47px: la testata parte a 58px.
- Indicatore home 34px: dock e hub a 44px dal fondo.
- Usare `env(safe-area-inset-top/bottom)` e `dvh`; i valori sopra sono il fallback.
- Area contenuto utile: da ~58px a ~736px. Target minimo 44px.

## 6. Breakpoint desktop
`≥1280` sidebar aperta · `720–1279` rail automatica · `<720` sparisce, subentra l'hub mobile.

## 7. Cose da sostituire / aperte
- Icone degli oggetti: usare quelle reali (`public/icons`); nel mockup sono sigle.
- Icone di navigazione: usare Lucide come nell'app (nel mockup sono disegni semplificati).
- Marchio: bozza (tre archi nidificati + punto ambra). Da rifinire; idea futura: sagoma di Scrappy come spazio negativo.
- Non disegnati: griglia stash desktop, stato chiuso dei pannelli mappa, vista per banco in griglia.
- Il disclaimer di non affiliazione con Embark Studios resta nel footer di ogni pagina.

---

# Aggiornamento v4 — card oggetto reali, nuove pagine, dati e immagini

Mockup: `Scrappy's Nest - v4 Stash.dc.html`, `Scrappy's Nest - v4 Nuove pagine.dc.html` (solo tema scuro). Dati, icone e rarità vengono dal repo (`items.json`, `recipes.json`, `passes.json`, `public/icons`); quantità e progressi restano d'esempio.

## A. Card oggetto (`ItemCardFrameV2`, spigoli dritti)
Stessa struttura dell'app, senza arrotondamenti:
- Contenitore quadrato con bordo 2px del colore di rarità (`getRarityHex`).
- Contenuto: bagliore radiale dall'angolo in basso a sinistra (`hex40 → trasparente 85%`), icona centrata con padding ~10%, arco angolare solido di rarità (SVG `M 0 100 L 0 50 C 0 72 16 100 46 100 Z`).
- Sfondi dedicati: **Amplificato** (bande arancioni + gradiente), **Blueprint** (`blueprint-bg.jpg`, senza arco), **Design** (griglia a crocette su `#182336`).
- Barra inferiore (altezza `clamp(18px, 24%, 34px)`): icona di categoria a sinistra (65% dell'altezza), `×N` a destra.
- Badge in alto a sinistra (CraftBadge «Refiner Lv N», TraderBadge «Mercante»). **Su desktop nel pannello di dettaglio il badge sta sotto la card, non dentro.**
- Completato: velo verde al 12% e cerchio bianco con spunta verde.
Colori rarità dell'app: comune `#6C6C6C`, non comune `#26BF57`, raro `#00A8F2`, epico `#CC3099`, leggendario `#ffc600`, amplificato `#f59e0b`.

**Cella griglia nello Stash/Raid plan:** contenitore squadrato con bordo 1.5px (rarità al 40%), sfondo `surface`, padding 8; dentro card, nome centrato (13px/700), `posseduti/richiesti` mono, stepper orizzontale quadrato `− valore +` (30px desktop, 44px mobile).
**Riga lista:** miniatura quadrata con bordo di rarità e sfondo di categoria, **icona categoria 16px accanto al nome**, riga «serve a», barra, quantità, stepper.

## B. Stash — viste e intestazione
- Viste: aggregata / per banco × lista / griglia = 4 combinazioni (4a–4h). Selettore `▦ ☰` e `Aggregata | Per banco` sempre presenti.
- **Intestazione desktop:** titolo con il riepilogo `214 mancanti · 6 liste · 58% coperto` **sotto** il titolo (non accanto); i selettori a destra sulla stessa riga del titolo.
- **Per banco in griglia:** ogni banco è un gruppo (nome, livello, stato, barra a segmenti) seguito dalla griglia di card. Desktop: 6 colonne, gruppi in verticale. **Mobile: griglia a 2 colonne e striscia di tab scorrevole dei banchi** (Tutti · Funzionalità · Armi · Rifinitore · Avamposto · Ricerca · Scorte) con numero rosso dei materiali mancanti; la tab attiva sottolineata in ambra mostra un solo banco alla volta.
- Riga selezionata: sfondo `focus` esteso a tutta la larghezza dell'area (margini negativi pari al padding del contenitore; il contenitore non deve avere `overflow:hidden` che li tagli).

## C. Nuove pagine

**Raid plan (5a mobile, 5b desktop)**
- Mobile: nessuna tab. Griglia 3 colonne di card (nome, `Stash x/y` in ciano se coperto, stepper `− ×N +` 40px) e sotto la sezione **Obiettivi** con checklist. Tutto visibile insieme.
- Desktop: griglia 4 colonne (con badge «coperto / da cercare») + colonna destra con Obiettivi e «Mappa consigliata» in `focus`.
- Collegamento con lo Stash: il valore `Stash x/y` è lo stato globale del materiale.

**Collezioni (5c mobile, 5d desktop)**
- Tab Blueprint / Design / Stencil; **filtro Tutti / Mancanti / Completati** (nella riga delle tab su desktop, riga a parte su mobile).
- Barra di avanzamento della collezione in una riga propria sopra la griglia (desktop: sotto le tab, a tutta larghezza, etichetta `62 / 91 Blueprint`).
- Posseduto = card con velo verde e spunta, opacità .6; mancante = card piena. Mobile 3 colonne, desktop 6.

**Reward pass (5e mobile, 5f desktop)** — struttura dell'app (`PassLevelsGrid`): livelli in verticale, binario a sinistra, due tracce affiancate (Gratuita / Premium con lucchetto).
- **Sfondo spaziale invariato:** base `#04050d`, stelle (3 radial-gradient), alone per tier (5 temi, qui tier 1 indaco `80,96,230`), anello decorativo con bagliore, binario `rgba(255,255,255,.15)`. L'alone cambia in dissolvenza (700ms) al cambio di tier mentre si scorre.
- **Nessun contenitore attorno alle tracce:** i livelli scorrono a tutto schermo in verticale (su desktop dalla testata fino al bordo inferiore), con margini orizzontali ma senza bordo né riquadro.
- Pillola livello: cerchio con bordo del colore del tier; raggiunto = verde con spunta e riga a .4; prossimo = evidenziato in viola. Ricompense = card 64×64 (icona, categoria, `×N`), premium con lucchetto azzurro. Se manca l'icona: riquadro con il nome (come `fallbackText`).
- Desktop: colonna `focus` a destra con riepilogo del pass (tier, livelli, tracce, costo premium) e azioni.

**Catalogo + dettaglio (5g desktop, 5h mobile lista, 5i mobile dettaglio)**
- Righe: miniatura quadrata, nome, rarità colorata · tipo, chevron. Filtri a tab (Tutti, Materiali, Equip., Progetti, Cosmetici, Chiavi), ordinamento A-Z / Rarità / Valore, toggle Varianti / Tutte.
- Dettaglio (colonna `focus` desktop, bottom sheet mobile): card grande con badge, rarità, tipo, valore; **Fabbricazione** (stazione + livello + ingredienti con miniatura e `×N`, da `recipes.json`), **Riciclo**, **Serve a**; azioni «Aggiungi allo stash» e «Pianifica nel raid».

## D. Asset
Copiati dal repo: `public/icons/items/*.webp`, `public/icons/categories/*.webp`, `public/blueprint-bg.jpg`. Nei mockup il percorso è `public/…`. In produzione usare `iconUrl()` (variante `thumb` 128px per le righe piccole).

---

# Aggiornamento v5 — decisioni dal prototipo interattivo

Riferimento: `Scrappy's Nest - Prototipo.dc.html` (Stash, Banchi e liste, Raid plan, Collezioni, Catalogo). Le decisioni qui sotto sostituiscono quelle precedenti in caso di conflitto.

## Layout responsive: tre modalità
| Larghezza | Navigazione | Dettaglio |
|---|---|---|
| ≥ 1200px (desktop) | sidebar fissa 220px (riducibile a rail) | colonna destra **sempre aperta** (330px); senza selezione mostra «Seleziona un oggetto» + suggerimento |
| 760–1199px (tablet) | **drawer** da sinistra, aperto col pulsante «☰ Menu», sopra il contenuto con scrim | drawer da destra solo quando c'è una selezione, sopra il contenuto |
| < 760px (mobile) | hub + dock in basso | bottom sheet |
In tablet nessuna delle due barre riduce lo spazio del contenuto. In produzione preferire le container query alla larghezza della finestra.
**Nessun contenitore centrale con larghezza massima**: il contenuto usa tutta la larghezza disponibile.

## Stash
- **Lista:** miniatura 69px (+50%), nome 18px/700, «serve a» 14px, posseduti 26px mono / richiesti 14px; riga min 92px. Il nome si tronca con i puntini (mai sotto lo stepper).
- **Griglia:** colonne `repeat(auto-fill, minmax(150px, 190px))` allineate a sinistra: tante card quante ne entrano nella riga, mai oltre 190px. **Mobile: sempre 2 colonne** (`repeat(2, minmax(0,1fr))`).
- Riga selezionata: sfondo `focus` a tutta larghezza.
- Tieni premuto sull'icona (600ms): riempimento ambra dal basso, poi completa (o azzera se già completo) e mostra un toast.
- «Pianifica nel raid (+N)»: aggiunge N = max(1, mancanti) al Raid plan; il badge «Nel piano ×N» compare sulla riga.

## Banchi e liste
Righe con rank grande (01, 02…), nome, barra di avanzamento, stato (`Mancano N` / `Pronta a salire`) e freccia. Tocco = espande il banco in superficie `focus` con i materiali del prossimo livello (`posseduti/richiesti` letti dallo stash) e il pulsante **Sali al livello** (pillola ambra se tutto coperto, altrimenti disabilitato «Mancano N», stessa forma). Un solo banco aperto alla volta.

## Raid plan
Desktop e tablet: **oggetti a sinistra, obiettivi in colonna destra** (300px, filetto di separazione). Solo su mobile gli obiettivi vanno sotto gli oggetti. Card con stepper `− ×N +`, riga `Stash x/y` (ciano se coperto), obiettivi spuntabili.

## Collezioni
Tab Blueprint / Design, filtro Tutti / Mancanti / Completati, barra di avanzamento su riga propria. Tocco sulla card = segna/rimuove il possesso. Griglia `auto-fill minmax(110px,150px)`; mobile 3 colonne.

## Catalogo
Righe (miniatura 52px, nome, rarità colorata · tipo, chevron) con tab per categoria. Tocco = drawer dettaglio da destra (380px, `focus`) con card, rarità, tipo, **Fabbricazione** (stazione + livello + ingredienti) e **Riciclo** da `recipes.json`; se non c'è ricetta mostra un messaggio.

## Note di implementazione
- Immagini di righe/miniature: usare `background-image` o caricarle solo a dati pronti; evitare `<img src>` con segnaposto nel template iniziale.
- Il prototipo non salva lo stato; il valore per banco deriva dallo stash aggregato (min(posseduti, richiesti del banco)).
- Voci di menu non presenti nel prototipo: Skill tree, Reward pass, Spedizioni, Mappe, Impostazioni.

---

# Aggiornamento v6 — Raid plan adattivo, card scure, prototipo esteso

Mockup aggiornati: `v4 Stash` (lista 64px, griglia auto-fill) e `v4 Nuove pagine` (Raid plan 5a/5b). Prototipo: `Scrappy's Nest - Prototipo.dc.html` (Stash, Banchi e liste, Raid plan, Collezioni, Catalogo).

## Card oggetto: sfondo sempre scuro
`ItemCard` e le **miniature piccole** delle liste hanno sempre base scura (`#0B1020`) in qualsiasi tema; gli sfondi di rarità/blueprint/design/amplificato ci stanno sopra. (Per i Design la base diventa `#0B1020` invece di `#182336`: valutare.) L'angolo di rarità è un triangolo pieno a 45° (28% della larghezza) al posto dello spicchio curvo. Barra inferiore e testi della card sono bianchi.

## Raid plan — layout adattivo (sostituisce le versioni precedenti)
Oggetti e obiettivi **sempre affiancati**, anche su mobile, con precedenza alle card:
- **Obiettivi:** colonna `flex: 0 1 clamp(150px, 500px, calc(100vw / 3))`, minimo 150px. Le soglie (500px, un terzo) sono da tarare in sviluppo.
- **Oggetti:** colonna `flex: 1 1 150px`, griglia `repeat(auto-fill, minmax(150px, 1fr))`: occupa tutto lo spazio restante e scende a una colonna quando è stretto. Le card possono superare 150px quando c'è spazio.
- **Poco spazio** (< ~320px totali): `flex-wrap`, gli obiettivi vanno sotto le card.
- **Solo oggetti:** occupano tutta la larghezza. **Solo obiettivi:** tutta la larghezza. **Vuoto:** messaggio guida.
- Pulsanti in testata: «＋ Oggetto» (bordo) e «＋ Obiettivo» (ambra), pillole. Ogni obiettivo ha ✕ per rimuoverlo; oggetto a 0 = rimosso.
- Card Raid: card, nome 12px, `Stash x/y` (ciano se coperto), stepper `− ×N +` 36px.

## Prototipo — comportamenti
- Banchi e liste: righe con rank, avanzamento e stato; tocco espande il banco con i materiali (letti dallo stash) e «Sali al livello» (abilitato solo se tutto è coperto; incrementa il livello mostrato).
- Catalogo: tab per categoria, drawer dettaglio con fabbricazione/riciclo (ricette solo per Acceleratore Magnetico e Componenti elettrici).
- Intestazione Stash: i pulsanti «Aggregata / Per banco / ☰ Menu» non vanno a capo (`white-space:nowrap`).

---

# Aggiornamento v7 — Banchi e liste (desktop/mobile), Catalogo, responsive

Mockup: `v4 Nuove pagine` 5j (Banchi e liste desktop con accordion) e 5k (mobile espanso + tutti i livelli). Prototipo: `Scrappy's Nest - Prototipo.dc.html`.

## Banchi e liste
**Desktop (≥1200px) — master/detail**
- Colonna sinistra 380px: righe con rank (01…), nome, stato, barra, livello. La riga selezionata è **crema a tutta larghezza** della colonna; rank, nome, stato, barra (fondo `#C9BFAE`, riempimento teal) e livello cambiano schema colore.
- Pannello destro **scuro** (non un drawer crema): kicker ambra «BANCO · 02», nome grande, livello, pulsanti «Vedi nello stash» (outline) e «Sali al livello» / «Mancano N» (pillola, stessa forma da disabilitata).
- **Accordion a due sezioni** (si apre una alla volta, un clic sulla testata aperta la chiude):
  1. «Livello N · materiali e azioni» (aperta di default): binario dei livelli con **riquadri cliccabili** (completati pieni ciano, prossimo con bordo ambra, altri grigi, quello visualizzato con alone chiaro); cliccando un riquadro il pannello mostra i requisiti di quel livello. Due colonne: materiali (miniatura, barra, posseduti/richiesti) e azioni del livello.
  2. «Tutti i livelli»: una riga per livello con stato (Completato / Prossimo / Bloccato), **materiali (miniature con ×N) e azioni affiancati**; la riga del livello visualizzato ha una barra ambra a sinistra; clic sulla riga = mostra quel livello nella prima sezione. Il livello 1 non ha azioni.
**Tablet (760–1199px):** selezione = drawer crema da destra (nodi dei livelli, materiali, «Sali al livello»).
**Mobile:** il banco si espande sul posto (crema full-bleed): materiali, **azioni del livello**, pulsante «Tutti i livelli ▾/▴» che apre l'elenco verticale (stato, miniature, azioni), «Sali al livello».
Dati: requisiti reali da `workbenches.json` (Postazione di Funzionalità, Banco delle armi, Rifinitore, Avamposto, Stazione di ricerca); «Scorte di crafting» ha un solo livello. Le azioni mostrate sono esempi fissi.

## Catalogo
Dettaglio come **bottom sheet su mobile** (altezza max 82%) e drawer destro 380px su tablet/desktop.

## Stash desktop
La colonna di dettaglio resta aperta anche senza selezione (placeholder). Su tablet è un drawer che si apre alla selezione.

## Note
- Accordion: aperta/chiusa è stato locale per pannello; non persiste.
- Attenzione in sviluppo: i pannelli devono restare figli del contenitore flex principale (bug di chiusure nel prototipo l'aveva espulso).
