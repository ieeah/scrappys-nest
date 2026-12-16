# UI-SPEC.agent.md — Scrappy's Nest (redesign v3)

Scopo: specifica per un agente che implementa la UI. Fonte visiva: `Scrappy's Nest - Design v3*.dc.html` (3 temi). Se spec e mockup divergono, vince questo file; segnala la divergenza.
Stack: React 19, TS, Tailwind v4, Zustand, Lucide. Mobile-first. Lingua UI: `it` (resto via i18n esistente).

## Regole non negoziabili
1. Niente card contenitore. Liste = righe full-width con `border-bottom:1px` hairline. Sezioni = spazio + filetto.
2. Raggi: `rounded-none` per slot, righe, barre, tab. `rounded-[2px]` per stepper, checkbox, segmentati. `rounded-full` per CTA, nav, chip stato, dock (`rounded-[32px]`), hub, avatar, toggle. Pannello desktop `rounded-[4px]`.
3. Barre di progresso: 3–6px, senza raggio.
4. Max 1 superficie `focus` per vista (eccezione: colonna dettaglio desktop). `focus` = pieno, squadrato, a tutta larghezza del contenitore (mobile: bordo a bordo).
5. Ambra `#F5A600` solo come sfondo di CTA primaria, sottolineatura tab attiva, kicker/`APRI →` (testo con `amber-text`). Mai come testo su sfondo chiaro senza `amber-text`.
6. Nessun arco/ventaglio per la navigazione. Nessun `scrollIntoView`.
7. Tocco ≥44px su mobile. Rispetta `prefers-reduced-motion`.
8. Non inventare dati/etichette: usa lo store e i dataset esistenti. I valori nei mockup sono esempi.

## Token (CSS variables, 3 temi via `[data-theme="dark|light|cream"]`)
```yaml
dark:
  bg: "#080C16"; surface: "#0E1322"; slot: "#121829"; map-bg: "#0A1020"
  text: "#F4F6FA"; muted: "#8E98AD"
  hairline: "rgba(255,255,255,.08)"; border: "rgba(255,255,255,.18)"
  focus-bg: "#EAE0CE"; focus-inset: "#D8CEBC"; focus-track: "#C9BFAE"; focus-text: "#14161D"; focus-muted: "#525663"
  ready: "#29B6F6"; danger: "#EF5350"; amber-text: "#F5A600"
light:
  bg: "#F4F5F8"; surface: "#FFFFFF"; slot: "#EEF0F4"; map-bg: "#E6EAF0"
  text: "#14161D"; muted: "#566074"
  hairline: "rgba(20,22,29,.08)"; border: "rgba(20,22,29,.18)"
  focus-*: stesso di dark
  ready: "#0B7FA3"; danger: "#C62828"; amber-text: "#8A5A00"
cream:
  bg: "#EAE0CE"; surface: "#F3EAD8"; slot: "#DDD3C0"; map-bg: "#E3D9C5"
  text: "#14161D"; muted: "#525663"
  hairline: "rgba(20,22,29,.08)"; border: "rgba(20,22,29,.18)"
  focus-bg: "#101830"; focus-inset: "#0A1022"; focus-track: "#2C3652"; focus-text: "#F4F6FA"; focus-muted: "#8E98AD"
  ready: "#0A6B87"  # su focus: "#29B6F6"
  danger: "#B71C1C" # su focus: "#EF5350"
  amber-text: "#7A4F00"
all:
  cta: "#F5A600"; cta-text: "#111318"; progress: "#1CA3C8"; progress-text: "#04141A"
  disabled-bg: "#C4BCB0"; disabled-text: "#6B6A68"; hub-bg: "#14161D"; hub-mark: "#F4F6FA"
  rarity: {common: "139,149,165", uncommon: "22,184,86", rare: "29,143,225", epic: "217,30,133", legendary: "245,166,0", amplified: "255,107,0", blueprint: "29,78,216"}
  branch-dark: {conditioning: "#00E65B", mobility: "#F5B800", survival: "#FF5A5A"}
  branch-light-cream: {conditioning: "#0B8F43", mobility: "#A87200", survival: "#C62828"}
```
Nel tema cream, dentro `focus` usa le varianti `on-focus` di `ready`/`danger`.

Tipografia: titoli Urbanist 800 uppercase (26 mobile, 30 desktop); nav/tab/pulsanti Urbanist 700 uppercase `tracking .06em` 11–13px; corpo Barlow 14–16; numeri JetBrains Mono `tabular-nums` (posseduti 20–24px/700, richiesti 13–14px/500).

## Componenti (contratti)
- `ItemSlot({rarity, variant: 'default'|'blueprint'|'design'|'amplified', size})`: quadrato, bordo `rgba(rarity,.65)`, overlay `to top rgba(rarity,.3) → transparent 58%`, triangolo rarità `clip-path:polygon(0 0,0 100%,100% 100%)` in basso a sinistra. Riusa `ItemIcon` e `ItemCardFrameV2`.
- `StashRow({item, have, need, servesTo[], selected, done})`: slot · nome + `servesTo` (una riga, mono/muted) · barra (solo ≥md) · `have/need` · `Stepper`. h 62 desktop / 70 mobile. `selected` → `focus` full-bleed. `done` → `opacity:.45`, ordinata in fondo. Hold-to-complete sullo slot (`useHoldAction`, 600ms).
- `BenchGroup({list, level, target, status, segments, items[]})`: titolo + `LV a → b` (mono) + stato; barra segmentata (`ListProgressBar`); righe senza `servesTo`.
- `Stepper`: 2 quadrati (desktop 30px; mobile aree 34×44).
- `SegmentedControl`, `Tabs` (underline 2px `amber`), `Button` (`primary` pillola ambra 44–48 / `secondary` pillola bordo 1.5 / `disabled` stessa forma), `Toggle` (cerchio).
- `Sidebar({collapsed})`: 220px ⇄ rail 68px (icone Lucide, tooltip `focus` in hover). Voce attiva/hover: bordo 1.5px pillola; le altre senza bordo. UN solo comando: «« Riduci» / «»» in fondo; tasto `[`; stato per profilo. Breakpoint: ≥1280 aperta, 720–1279 rail, <720 nascosta.
- `MobileNav`: `Hub` (64px, bottom-right) + `Dock` (64px, `rounded-[32px]`, a sinistra) + `ContextMenu`.
  - Hub tap → `useQuickFavoritesNav` (due preferite) + chip destinazione. Hub long-press → `NavSheet` (griglia 3 col, tile 76px, tutte le sezioni; drag-release o tap; anello di avanzamento attorno all'hub).
  - Dock: azioni di pagina (max 2) + `⋯`. `ContextMenu` si apre verso l'alto: profili + azioni contestuali (incluso «Ordine»).
  - Riusa/estendi `FloatingNav`, `MorphingFloatingNav`, `nav/useFloatingNavState`, `RaidNavRadarButton`.
- `FloatingPanel({side:'left'|'right', collapsible})`: mappe desktop. Header con `«`/`»`, stato chiuso = solo maniglia. Mappa `absolute inset-0`.
- `SectionLink({title, to})`: titolo sezione + `APRI →` (amber-text), hover opacity .75, cursore pointer. Destinazioni: abilità→`#/skills`, spedizione→`#/expeditions`, collezioni→`#/collections`, pass→`#/reward-pass`, profili→impostazioni profili, moduli→impostazioni moduli.

## Comportamenti
- **Stash**: 2 viste per profilo, persistite (`stash-view-mode` per lista/griglia; nuova chiave per aggregata/banco).
  - `aggregata` (default): UNA riga per materiale con totale; `servesTo` = scomposizione per lista (sola lettura). Dettaglio per riga in sheet (mobile) / colonna destra (desktop) con elenco «Serve a» completo.
  - `per banco`: raggruppa per lista/banco/progetto/spedizione. Griglia non prevista in questa vista (nascondi il selettore ▦☰ o disabilita).
  - Selettore `▦ ☰` presente in tutte le viste stash.
- **Priorità liste**: globale (`listOrder`). Con filtro categoria le non visibili restano come ghost row tratteggiate durante il drag; rank invariato. Fallback senza drag: `⋯` → sposta in cima/su/giù. Dock in modalità riordino: `Annulla` / `Fine`.
- **Banco aperto** (liste): una sola riga in `focus` con materiali, azioni, CTA `Sali al livello N` (ambra se `canUpgrade`, altrimenti `disabled` con «Mancano N»).
- **Mappe**: mobile = mappa full-bleed + scheda POI `focus` in basso; desktop = pannelli flottanti richiudibili. POI → «Ti serve qui» (incrocio con mancanti) + CTA «Aggiungi al piano raid».
- **Profilo**: una riga di riepilogo in testata (niente KPI card); sezioni separate da filetti; ogni sezione è `SectionLink`.

## Mobile — aree sicure (telaio 390×844)
```
top inset 47  → header padding-top 58 (usa max(env(safe-area-inset-top), 47px) + 11px)
bottom inset 34 → dock/hub bottom 44 (usa max(env(safe-area-inset-bottom), 34px) + 10px)
dock/hub height 64; area contenuto utile ≈ 58 → 736
```
Usa `dvh/svh`. I contenuti scorrevoli devono finire sopra il dock (`padding-bottom ≈ 120`).

## Mappa schermate → file del repo (indicativa)
| Mockup | Pagina | File |
|---|---|---|
| 3a–3d, 3k | Stash | `pages/StashPage.tsx`, `InventoryCard`, `InventoryListItem`, `StashItemDetailSheet` |
| 3e, 3h | Banchi e liste | `pages/ListsPage.tsx`, `ListDetailPage.tsx`, `UnifiedListCard`, `SortableUnifiedListCard` |
| 3f, 3i | Mappe | `pages/MapsPage.tsx`, `data/map-*.json` |
| 3g, 3j | Profilo/progressi | `SettingsPage`, `SkillTreePage`, `CollectionsPage`, `RewardPassPage`, `ExpeditionPage` |
| nav | Navigazione | `FloatingNav`, `MorphingFloatingNav`, `components/nav/*` |

## Checklist di accettazione
- [ ] Nessuna card/box attorno a righe o sezioni; solo filetti.
- [ ] Raggi come da regola 2 (verifica pulsanti, stepper, segmentati, dock).
- [ ] 3 temi via variabili; contrasto testo ≥4.5:1 (≥3:1 solo titoli grandi).
- [ ] Stash: aggregata di default, 1 riga per materiale, selettori `▦☰` e `Aggregata|Banco` in testata.
- [ ] Riga selezionata full-bleed in mobile e desktop.
- [ ] Hub tap/long-press, dock, ⋯ verso l'alto; nessun arco.
- [ ] Sidebar: un solo comando di riduzione, in fondo; rail con icone.
- [ ] Mappa full-bleed con pannelli flottanti richiudibili.
- [ ] Aree sicure rispettate; tocco ≥44px.
- [ ] Footer con disclaimer Embark invariato.

## Da NON fare / aperto
- Non usare le sigle a due lettere né le icone SVG dei mockup in produzione (usa icone reali e Lucide).
- Il marchio è una bozza (3 archi nidificati + punto ambra): non rifinire senza indicazioni.
- Non progettati: griglia stash desktop, stato chiuso dei pannelli mappa, per-banco in griglia. Chiedi prima di inventarli.

---

## v4 — AGGIORNAMENTO (card reali, nuove pagine)
Fonte: `Scrappy's Nest - v4 Stash.dc.html`, `Scrappy's Nest - v4 Nuove pagine.dc.html` (solo scuro). Vince questo file in caso di divergenza.

### Regole aggiuntive
- Card oggetto = `ItemCardFrameV2` esistente con `borderRadius={0}`; non creare un componente nuovo. Contenitore `border-2` di rarità, nessun raggio/squircle. Contenitore esterno della cella (Stash/Raid/Collezioni griglia): `border 1.5px rarity@40%`, `bg surface`, padding 8, nessun raggio.
- Badge Refiner/Mercante: dentro la card (`topLeftSlot`) nelle griglie; nel pannello di dettaglio desktop spostali **sotto** la card.
- Righe lista: icona categoria 16px accanto al nome (`CategoryBadge bare`).
- Riga selezionata full-bleed: contenitore senza `overflow:hidden` oppure padding/margini negativi coerenti.
- Intestazione desktop: titolo + riepilogo in colonna (riepilogo sotto), selettori a destra sulla riga del titolo. Mobile invariato.

### Stash
```yaml
views: [aggregata-lista, aggregata-griglia, banco-lista, banco-griglia]
selectors: ["▦ ☰ (layout)", "Aggregata | Per banco (raggruppamento)"]
banco-griglia:
  desktop: gruppi in verticale, griglia 6 colonne per gruppo
  mobile: griglia 2 colonne + striscia tab scorrevole dei banchi (un banco alla volta), tab "Tutti" = tutti in sequenza; numero rosso = materiali mancanti
cell: { frame: ItemCardFrameV2, name: 13px/700 centrato, count: "have/need" mono, stepper: "− value +" quadrato (30px desktop, 44px mobile) }
```

### Pagine nuove
```yaml
raid-plan:
  mobile: no tabs; griglia 3 col card (stepper "− ×N +" h40) poi sezione Obiettivi (checklist) nella stessa vista
  desktop: griglia 4 col + colonna destra (Obiettivi, Mappa consigliata in focus)
  data: stash x/y = stato globale; badge coperto/da cercare
collezioni:
  tabs: [Blueprint, Design, Stencil]
  filtro: [Tutti, Mancanti, Completati]   # desktop: riga tab; mobile: riga propria
  progress: riga dedicata sopra la griglia (non affiancata alle tab)
  grid: mobile 3 col, desktop 6 col; posseduto = done overlay + opacity .6
reward-pass:
  struttura: PassLevelsGrid esistente (livelli verticali, binario, 2 tracce affiancate)
  background: INVARIATO (stelle, alone per tier a dissolvenza 700ms, anello con bagliore, #04050d)
  container: NESSUN box attorno alle tracce; scroll verticale fino ai bordi viewport, margini orizzontali ammessi
  reward-cell: ItemCardFrameV2 64x64 + categoria + xN; premium con lucchetto; icona mancante -> fallbackText
  desktop: colonna focus destra con riepilogo pass
catalogo:
  list-row: thumb quadrato + nome + "rarita · tipo" + chevron
  tabs: [Tutti, Materiali, Equip., Progetti, Cosmetici, Chiavi]; sort: [A-Z, Rarita, Valore]; toggle Varianti/Tutte
  detail: desktop colonna focus (350px), mobile bottom sheet; sezioni Fabbricazione (da recipes.json), Riciclo, Serve a; azioni Aggiungi allo stash / Pianifica nel raid
```

### Asset e dati
- Icone: `public/icons/items/*.webp` (thumb `sm/` 128px per righe piccole), categorie `public/icons/categories/*.webp`, `public/blueprint-bg.jpg`. Usa `iconUrl(icon, thumb)`.
- Rarità (app): common #6C6C6C, uncommon #26BF57, rare #00A8F2, epic #CC3099, legendary #ffc600, amplified #f59e0b.
- Dati reali usati nei mockup: nomi IT e rarità da `items.json`, ricette da `recipes.json`, livelli/ricompense da `passes.json` (Sentiero Gelido, 60 livelli, premium 1150 token). Quantità e progressi: esempi, non vincolanti.

### Checklist v4
- [ ] Nessuna card di rarità con raggio; bordo 2px; arco angolare presente tranne Amplificato/Blueprint.
- [ ] Stash: 4 viste, selettori in testata, riepilogo sotto il titolo su desktop.
- [ ] Banco-griglia mobile con striscia tab dei banchi.
- [ ] Raid plan mostra oggetti e obiettivi insieme su mobile.
- [ ] Collezioni con filtro Tutti/Mancanti/Completati; barra progresso su riga propria.
- [ ] Reward pass: sfondo spaziale intatto, nessun box attorno alle tracce.
- [ ] Catalogo: dettaglio con fabbricazione/riciclo/serve a.
- [ ] Nessun errore di immagine mancante (usa fallbackText).

---

## v5 — DECISIONI DAL PROTOTIPO (prevalgono sulle precedenti)
Fonte: `Scrappy's Nest - Prototipo.dc.html`.

```yaml
responsive:
  desktop (>=1200): sidebar fissa 220px (riducibile a rail 68px); detail column destra SEMPRE aperta 330px con placeholder "Seleziona un oggetto"
  tablet (760-1199): sidebar = drawer sinistro (pulsante "Menu", scrim); detail = drawer destro solo con selezione; entrambi sopra il contenuto, nessuno riduce il contenuto
  mobile (<760): hub+dock in basso; detail = bottom sheet
  implementazione: preferire container query; no max-width centrale (il contenuto usa tutta la larghezza)
stash:
  list: { thumb: 69px, name: 18px/700 ellipsis, serves: 14px, have: 26px mono, need: 14px mono, row-min-height: 92px }
  grid: { desktop: "repeat(auto-fill, minmax(150px, 190px)) justify-content:start", mobile: "repeat(2, minmax(0,1fr)) (sempre 2)" }
  hold: { duration: 600ms, feedback: fill dal basso ambra, on-complete: set have=need (o 0 se gia completo) + toast }
  plan: "Pianifica nel raid (+N)" -> raid[id] += max(1, need-have); chip "Nel piano xN" sulla riga
liste:
  row: rank 24px mono, name Urbanist 19px, barra 4px, status, arrow
  expand: un solo banco aperto; superficie focus con materiali (have dallo stash) + CTA "Sali al livello" (ambra) o disabled "Mancano N" (stessa forma pill)
raid-plan:
  desktop/tablet: oggetti | colonna obiettivi 300px (border-left hairline)
  mobile: obiettivi sotto gli oggetti
collezioni:
  grid: "repeat(auto-fill, minmax(110px,150px))"; mobile 3 colonne; tap = toggle posseduto; filtro Tutti/Mancanti/Completati; progress su riga propria
catalogo:
  row: thumb 52px + nome + "rarita colorata . tipo" + chevron; tab per categoria
  detail: drawer destro 380px (focus) con card, rarita, tipo, Fabbricazione (da recipes.json), Riciclo; fallback testuale se manca la ricetta
```
Regole tecniche: non usare `<img src>` con segnaposto nel template iniziale (caricare a dati pronti o usare `background-image`); nessuno stato persistito nel prototipo; valori per banco = min(posseduti stash, richiesti del banco).
Checklist v5: [ ] 3 modalità responsive · [ ] nessun contenitore centrale · [ ] griglia mobile sempre a 2 colonne · [ ] detail column desktop sempre aperta · [ ] raid plan a due colonne su desktop/tablet · [ ] drawer dettaglio catalogo.

---

## v6 — AGGIORNAMENTO
```yaml
item-card:
  base-background: "#0B1020 sempre (ItemCard e miniature piccole), qualsiasi tema"
  corner: "triangolo pieno 45deg, width 28%, clip-path polygon(0 0,0 100%,100% 100%)"
  note: "Design: base #0B1020 (prima #182336) - da valutare"
raid-plan:
  layout: "oggetti e obiettivi SEMPRE affiancati (anche mobile), flex-wrap per poco spazio"
  objectives-column: "flex: 0 1 clamp(150px, 500px, calc(100vw/3)); min-width: 150px"
  items-column: "flex: 1 1 150px; min-width: min(150px,100%); grid: repeat(auto-fill, minmax(150px,1fr))"
  only-items: "tutta la larghezza"
  only-objectives: "tutta la larghezza"
  empty: "messaggio guida"
  header-buttons: ["+ Oggetto (outline pill)", "+ Obiettivo (amber pill)"]
  objective-row: "checkbox + testo (wrap) + X rimuovi"
  item-cell: "ItemCard, nome 12px, 'Stash x/y' (cyan se coperto), stepper - xN + h36"
  tuning: "soglie 500px e 100vw/3 da tarare in sviluppo"
prototype:
  pages: [stash, banchi-e-liste, raid-plan, collezioni, catalogo]
  liste: "tap row = expand focus con materiali (have da stash) + CTA 'Sali al livello' (pill ambra) o disabled 'Mancano N' (stessa forma)"
  catalogo: "drawer destro 380px; ricette solo per magnetic-accelerator ed electrical-components"
  header-buttons: "white-space: nowrap su Aggregata/Per banco/Menu"
```
Checklist v6: [ ] card scure ovunque (anche miniature) · [ ] Raid plan affiancato con clamp e wrap · [ ] pulsanti + Oggetto / + Obiettivo · [ ] obiettivi rimovibili.

---

## v7 — AGGIORNAMENTO
```yaml
banchi-e-liste:
  desktop (>=1200):
    layout: "colonna lista 380px | pannello dettaglio scuro flex:1 (non drawer)"
    list-row-selected: "bg #EAE0CE full-bleed della colonna; testi dark; barra track #C9BFAE fill #0E87A8"
    pane-header: "kicker amber 'BANCO . NN', nome 32px, livello mono, buttons: [Vedi nello stash (outline pill)] [Sali al livello | Mancano N (pill, stessa forma)]"
    accordion: { sections: ["Livello N . materiali e azioni (default open)", "Tutti i livelli"], behavior: "una aperta alla volta; click sulla testata aperta la chiude (acc = null)" }
    level-nodes: "quadrati 40px cliccabili; done = fill #1CA3C8; next = border amber; others grey; viewed = box-shadow 0 0 0 3px rgba(255,255,255,.4)"
    all-levels-row: "label LV + stato | chips materiali (40px, xN) AFFIANCATI a azioni (checkbox); border-left 3px amber sul livello visualizzato; click = vista livello"
    level1: "nessuna azione"
  tablet (760-1199): "drawer crema da destra alla selezione"
  mobile (<760): "espansione inline crema full-bleed: materiali + azioni + toggle 'Tutti i livelli' (lista verticale con chips e azioni) + CTA"
  data: "requisiti per livello da workbenches.json; azioni = esempi; 'Scorte di crafting' = 1 livello"
catalogo: "dettaglio = bottom sheet su mobile (max-height 82vh), drawer destro 380px su tablet/desktop"
stash-desktop: "detail column 330px sempre visibile (placeholder 'Seleziona un oggetto'); tablet: drawer alla selezione"
implementation-warning: "detail panels e drawer devono restare figli del flex root; non chiudere il root prima"
```
Checklist v7: [ ] accordion con toggle di chiusura · [ ] nodi livello cliccabili · [ ] tutti i livelli con materiali e azioni affiancati · [ ] mobile con azioni e lista livelli · [ ] catalogo bottom sheet su mobile.
