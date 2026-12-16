# design/

Snapshot del lavoro di design di Scrappy's Nest (mockup, design system, spec UI, riferimenti).
**Non fa parte della build**: la cartella sta fuori da `src/` e `public/`, non è importata da `index.html`, ed è fuori dal perimetro di `tsc` (`include: ["src"]`) ed ESLint (solo `**/*.{ts,tsx}`).
Serve per versionare l'evoluzione del design e come riferimento.

## Fonti (versione viva)

- Artifact Claude "Arc Benches Design System": https://claude.ai/artifact/3ykLUZ3FbKMMkvzZXJ7xmU
- Figma "Scrappy's Nest - Design System": https://www.figma.com/design/fUit46yXT949j3okyQeERG (vedi `figma/README.md`)

Questa cartella è una copia: in caso di divergenza fa fede l'artifact/Figma. Snapshot del 2026-12-16 (artifact versione `1797439332-4483`).

## Struttura

| Percorso | Contenuto |
|---|---|
| `project/*.dc.html` | Pagine di design (formato Claude Design). `Design v1/v2/v3(+Chiaro/Crema)`, `Prototipo`, `Test Stash per banco`, `v4 Stash`, `v4 Nuove pagine` (5a–5k), `v4 Skill tree` (6a–6m) |
| `project/ItemCard.dc.html` | Componente card oggetto condiviso |
| `project/compat.json`, `support.js`, `v4-data.js` | Runtime e dati di esempio usati dalle pagine |
| `project/docs/` | `UI-HANDOFF.md`, `UI-SPEC.agent.md`, `FIGMA-COMPONENTI.md`, `figma-tokens.json` |
| `project/github.md` | Note sul repo collegato |
| `project/public/`, `project/src/data/` | Copia degli asset/dati referenziati dalle pagine (icone, `items/recipes/passes/skills/traders.json`). Duplicati di quelli del progetto: servono solo perché i percorsi relativi delle pagine restino validi |
| `project/uploads/` | Design book di riferimento, disegni annotati (`draw-*`) e screenshot della beta (`pasted-*`) |
| `figma/README.md` | Mappa del file Figma (id, variabili, componenti, mockup, lacune) |
| `_tools/` | `gen.py` + `data.js`: generatore della pagina Skill tree (vedi sotto) |

## Aprire le pagine

I `.dc.html` richiedono il runtime Claude Design/artifact (`support.js` carica React/Babel da CDN): non si aprono come HTML statico. Per consultarli usare l'artifact collegato, oppure ricaricare la cartella `project/` in un artifact di tipo Design.

## Rigenerare la pagina Skill tree

```powershell
cd design/_tools
Copy-Item ../project/src/data/skills.json .   # gen.py legge skills.json dalla cwd
python gen.py                                  # scrive skilltree.dc.html nella cwd
```

Poi copiare `skilltree.dc.html` in `project/` con il nome `Scrappy's Nest - v4 Skill tree.dc.html`. (`skills.json` copiato in `_tools/` e l'output vanno cancellati/ignorati dopo l'uso.)

## Aggiornare lo snapshot

1. Scaricare da artifact i file cambiati in `project/` (stessa struttura di percorsi).
2. Aggiornare `figma/README.md` se cambia il file Figma.
3. Committare le sole modifiche in `design/`.

## Decisioni di design ancora ipotetiche

- 6k: skill scelta nello slot 30 SP non selezionabile nello slot 40 SP (dedotto dalle guide, da verificare in gioco).
- 6h: Build sheet (ipotesi).
- Glifi delle skill: placeholder, mancano le icone reali.
