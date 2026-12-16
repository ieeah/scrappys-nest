# ADR 011 — Navigazione Interna ai Drawer (viste a step in un solo overlay)

* **Data**: 2026-12-16
* **Stato**: Approvato
* **Riferimenti**: [ADR 003](003-regola-direzione-drawer.md), issue #184

---

## Contesto

Nel Reward Pass il `Drawer` delle ricompense stackate di un livello apriva, al tocco di una riga, `ItemDetailSheet` sopra di sé: due overlay con lo stesso `z-50` si sovrapponevano. Il fix provvisorio smontava la lista mentre il dettaglio era aperto, ma alla chiusura la lista si ri-animava e perdeva la posizione di scroll.

## Decisione

Un solo overlay con due **viste a step** dentro il `Drawer` (`PassStackDrawer`):

* `Drawer` resta retrocompatibile e guadagna props opzionali: `titleSlot` (intestazione custom), `onBack` + `backLabel` (pulsante «Indietro» a sinistra, area 44px) e `scrollBody` (con `false` il corpo non scorre e ogni vista ha il proprio scroller).
* Lo stato è una funzione pura di transizioni (`openStackDrawer`, `openRewardDetail`, `backToList` in `src/lib/passStackDrawer.ts`); la vista dettaglio ricorda la riga di provenienza.
* La lista resta sempre montata e, quando inattiva, è `inert` con `content-visibility: hidden` (mai `display: none`, che azzererebbe lo scroll); il dettaglio si monta solo quando serve. L'altezza del pannello è fissa tra le viste.
* La logica di `ItemDetailSheet` è estratta in `useItemDetailNavigation`, `ItemDetailHeader` e `ItemDetailContent`, riusati dal wrapper `ItemDetailSheet` (invariato per gli altri usi) e dal Drawer.
* «Indietro» torna alla lista; Esc, tap fuori e X chiudono tutto; riaprendo si riparte dalla lista. Nessuna voce di history del browser.
* La direzione resta quella dettata dal trigger ([ADR 003](003-regola-direzione-drawer.md)).

## Conseguenze

* Nessuno stack di overlay coordinati: niente z-index in conflitto, un solo focus trap e un solo scroll lock.
* Nessuna ri-animazione del pannello né perdita di scroll passando lista → dettaglio → lista.
* Il pattern è riusabile da altri Drawer con navigazione interna senza nuove dipendenze (animazioni solo CSS, nessun timer aggiuntivo).
* La lista inattiva resta nel DOM (costo di memoria trascurabile per poche righe); il suo `scrollTop` viene salvato e ripristinato come ripiego se il browser lo azzera.

## Alternative scartate

* **Slot a viste generico nel `Drawer`**: astrazione prematura con un solo consumatore; `titleSlot`/`onBack`/`scrollBody` bastano.
* **Overlay coordinati** (chiudere e riaprire due overlay): ri-animazione, scroll perso, focus e scroll lock da coordinare.
* **Tenere il fix provvisorio** (`stackDrawer && !detail`): ri-animazione e perdita dello scroll al ritorno, nessun «Indietro» esplicito.
