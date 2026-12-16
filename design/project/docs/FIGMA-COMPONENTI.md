# Scheda componenti — Scrappy's Nest (per Figma)

Ricostruire come componenti con varianti. Tutti i colori dai token di `figma-tokens.json` (modalità: dark / light / cream). Regola: squadrato dove si opera, pillola dove si decide.

## ItemCard (quadrata)
- Dimensioni: 1:1; in griglia min 150px, max ~190px (mobile: 2 colonne fisse). Raggio 0.
- Base **sempre** `#0B1020` (anche nei temi chiari). Bordo 2px del colore di rarità.
- Varianti: rarity = common | uncommon | rare | epic | legendary | amplified | blueprint · kind = default | blueprint | design | amplified · stato = default | done (opacità .5).
- Layer: sfondo (gradiente dal basso al 30% di rarità) · icona (contain, 85%) · badge in alto (Refiner / Mercante, opzionale) · triangolo di rarità in basso a sinistra (pieno, 45°, 28% della larghezza) · barra inferiore con icona categoria + «×N».
- Miniatura (liste): quadrato 34–52px, bordo 2px rarità, base `#0B1020`, icona 85%.

## StashRow
- Altezza 62 (desktop) / 70 (mobile), larghezza piena, filetto 1px sotto. Raggio 0.
- Contenuto: miniatura 50% più grande della versione 1 · nome (Barlow 700 16) + «serve a» (mono 12, muted) · barra 110px (solo desktop) · `have/need` (mono 20/700 + 13/500) · Stepper.
- Varianti: stato = default | selected (focus-bg, full-bleed, testi focus-*) | done (.45).

## Stepper
- Due quadrati 30px (desktop) / aree 34×44 (mobile), raggio 2, bordo 1px; valore tra i due.

## Button
- Primary: pillola, h 44–48, fill `cta`, testo `cta-text`, Urbanist 700 12–13 maiuscolo +0.06em.
- Secondary: pillola, h 40–44, bordo 1.5px.
- Disabled: stessa forma, fill `disabled-bg`, testo `disabled-text`.
- Hold-to-complete: riquadro tasto «E» + anello 600ms.

## SegmentedControl / Tabs
- Segmented: raggio 2, bordo 1px, attiva piena `focus-bg`/`focus-text`. Istanze: ▦☰ e Aggregata | Banco.
- Tabs: testo, sottolineatura 2px `cta` sulla attiva, niente contenitore.

## Navigazione
- **Sidebar** 220px ⇄ rail 68px. Voce = pillola h 36, bordo 1.5px solo su attiva/hover. «« Riduci» in fondo. Varianti: expanded | collapsed.
- **Mobile**: Hub 64px cerchio (`hub-bg`) in basso a destra · Dock 64px pillola raggio 32 a sinistra (azioni + ⋯) · NavSheet a griglia 3 colonne, tile 76px (long-press).
- Aree sicure: top 47 (header da 58), bottom 34 (dock a 44).

## BenchRow (Banchi e liste)
- Rank mono 22–24 · nome Urbanist 800 16–19 maiuscolo · barra 4px senza raggio · livello mono 10–12. Stato: default | selected (crema full-bleed, testi scuri, track `#C9BFAE`, fill `#0E87A8`).
- LevelNode: quadrato 40px; done = fill `progress`; next = bordo `cta`; locked = bordo grigio; viewed = alone 3px bianco al 40%.
- Accordion header: h 48, filetto sopra, freccia ▴/▾ a destra; una sezione aperta alla volta, clic sull'aperta = chiude.
- LevelRow (Tutti i livelli): etichetta LV + stato (84px) · chips materiali 40px con ×N · azioni (checkbox 14px).

## RaidPlan
- Colonna oggetti `flex:1 1 150px` con griglia `auto-fill minmax(150px,1fr)` · colonna obiettivi `clamp(150px, 500px, 100vw/3)` min 150 · flex-wrap per poco spazio. Cella oggetto: ItemCard + nome 12 + «Stash x/y» + stepper h36.

## Pannelli
- DetailColumn 330px (stash, sempre aperta con placeholder) · Drawer 380px (catalogo, tablet) · BottomSheet max 82vh (mobile) · FloatingPanel mappe richiudibile «/».
- Superficie focus: `focus-bg`, squadrata, una per vista.

## Convenzioni Figma suggerite
- Variabili: collezioni «Theme» (dark/light/cream), «Rarity», «Size», «Radius».
- Auto layout ovunque; nessuna card contenitore attorno alle righe, solo filetti.
- Frame: Mobile 390×844 · Tablet 820×1180 · Desktop 1280×800.
