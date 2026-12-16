# Specifica — Outpost e requisiti tra liste (#87)

Stato: **decisioni prese e implementate (2026-10-11)**. Riguarda l'Outpost, i suoi legami con Research Station e Gunsmith e il meccanismo generale dei requisiti di livello su altre liste.

## 1. Modello di progressione (ARC Raiders)
Le dipendenze formano un grafo aciclico orientato, a senso unico: ciò che sta più in alto non dipende da ciò che sta sotto.

| Nodo | Livelli | Dipende da |
|---|---|---|
| **Sheltered Retreat** (progetto, 3 fasi: foto alla fattoria, consegna materiali, danni ad ARC volanti e Bully) | 3 | livello giocatore 18 (solo informativo) |
| **Outpost** | 4 (0 = bloccato, 1 = stanza base, 2–4 = moduli) | Lvl 1 richiede Sheltered Retreat completato; Lvl 2–4 solo materiali |
| **Research Station** | 4 | Lvl N richiede Outpost ≥ N (tetto infrastrutturale) |
| **Gunsmith** | 4 | Lvl 1–3 indipendenti; Lvl 4 richiede Outpost ≥ 4, non la Research Station |
| **Weapon Amplification** | per arma | Gunsmith 4 (innesto) e Research Station 4 (perk): fuori dalle liste, solo pagina informativa (#92) |

L'Outpost può salire con la Research Station a 0: nessun vincolo in senso inverso.

## 2. Come lo rappresentano le liste
- **`sheltered-retreat`** (`projects.json`): era la lista `outpost` a 3 livelli, rinominata («Rifugio protetto»). La descrizione riporta il livello giocatore 18 come informazione: l'app non lo controlla.
- **`outpost`** (`workbenches.json`): lista `workbench` a 4 livelli. Lvl 1 senza materiali, con `requires` su `sheltered-retreat` Lvl 3. Lvl 2: 3 Steel Cable, 20 Sheet Metal, 3 Cable Stripper. Lvl 3: 3 Epoxy Bucket, 35 Planks, 3 Hand Drill. Lvl 4: 40 Sheet Metal, 3 Laser Level, 3 Insulation Roll.
- **Research Station** e **Gunsmith**: le azioni di testo «N Outpost rooms installed» diventano `requires` su `outpost` (Research Lvl 1–4 → Outpost 1–4, Gunsmith Lvl 4 → Outpost 4). I materiali restano.
- Un primo livello con `requires` non è «già sbloccato»: `getBaseLevel` parte da 0.

## 3. Meccanismo: `ListLevel.requires`
`requires?: { listId: string; level: number }[]` su ogni livello: per sbloccarlo, la lista indicata deve essere almeno a quel livello. È una **condizione derivata**, non un'azione da spuntare.

- **Salire** (`setModuleCurrentLevel`): si ferma al livello appena sotto il primo con un requisito non soddisfatto (`maxReachableLevel`); se non cambia nulla non si sottrae nulla. «Completa potenziamento» (`upgradeModule`) è rifiutato e `getAvailableUpgradesPure` non propone il livello.
- **Scendere**: le liste i cui livelli già raggiunti richiedono livelli ora più alti scendono a catena al livello appena sotto il primo violato (`getCascadeLowering`; Sheltered Retreat → Outpost → Research Station → Gunsmith), e perdono i progressi dei livelli lasciati (azioni, passi, consegne); i materiali non tornano nell'inventario. **La UI chiede prima conferma**, elencando le liste che scenderanno.
- **Stash**: i materiali di un livello bloccato restano nel fabbisogno (gli oggetti si raccolgono in anticipo); è il potenziamento a essere bloccato.
- **Dati**: `validateLevel` conserva `requires`; il test `seedRequirements.test.ts` verifica che ogni requisito punti a una lista esistente, a un livello raggiungibile e senza cicli.

## 4. Interfaccia
- **Card di «Banchi e Liste»**: i requisiti del livello successivo compaiono come chip («Richiede Outpost Lvl 2», ambra se non soddisfatto, verde se soddisfatto). Salire oltre un livello bloccato spiega cosa serve; scendere con dipendenti apre la conferma.
- **Pagina di dettaglio**: chip su ogni livello e gli stessi controlli sul selettore del livello corrente.
- **Dev**: editor «Requisiti su altre liste» per ogni livello in Gestione Liste.

## 4.1 Evoluzione Architetturale & Decisione sul Nuovo Portale
In sede di revisione architetturale per il portale Next.js (2026-11-24, vedi [architettura-pagine-e-navigazione.md](architettura-pagine-e-navigazione.md)), sono state valutate due opzioni per l'Outpost:
1. **Opzione A (Adottata):** L'Outpost non ha una pagina autonoma a sé stante; vive come lista primaria a livelli all'interno di **Banchi e Liste** (`/lists`), conservando la logica dei requisiti a cascata (`requires`) già implementata.
2. **Opzione B (Prospettiva post-rework Spedizioni):** In attesa del rework ufficiale delle Spedizioni (previsto a inizio 2027), se le meccaniche di gioco collegheranno l'Outpost al ciclo stagionale temporaneo di estrazione/wipe, l'Outpost potrà essere promosso a macro-wrapper del rifugio temporaneo, isolando i progressi stagionali da quelli permanenti.

## 4.2 Prerequisito su lista scaduta (#186)
Un requisito su una lista **scaduta** (`expirationDate` passata) non può più essere soddisfatto facendo salire quella lista dall'app: l'utente potrebbe averla completata in gioco senza tracciarla, e non va costretto a cercarla tra le liste scadute.
- **Semantica**: dichiarare completato il requisito **porta davvero la lista richiesta al livello richiesto** (`max(attuale, richiesto)`) tramite `setModuleCurrentLevel(..., deductMaterials = false)`: nessun materiale sottratto, azioni dei livelli superati spuntate come per ogni salita. È progresso normale e persistente, visibile ovunque; **non esiste uno stato a parte**, quindi nessuna migrazione e abbassare il livello della lista dipendente non lo annulla. Salendo valgono i vincoli di sempre (`maxReachableLevel`: se la lista scaduta ha a sua volta requisiti non soddisfatti si ferma sotto).
- **Store**: `completeRequirement({ listId, level })` in `progressSlice`; ignorata se la lista richiesta non esiste o non è scaduta; non abbassa mai una lista già oltre il livello.
- **Motore**: `describeRequirements(requires, currentLevels, nameOf, isExpired?)` aggiunge `listId` e `completable` (non soddisfatto e lista richiesta scaduta).
- **UI**: [RequirementChips](../../src/components/RequirementChips.tsx) mostra, solo per i requisiti `completable`, un pulsante (≥44px) «Segna X Lvl N come completato» con una nota; il tap apre una `ConfirmActionModal` perché l'azione non si annulla con un tap: per tornare indietro si abbassa a mano il livello della lista scaduta (con la discesa a catena di sempre). Dopo la conferma il chip diventa verde perché la lista è davvero al livello. Presente nelle card di Banchi e Liste (livello successivo) e nel dettaglio lista.

## 5. Fuori scope
- **Weapon Amplification** (WA1, WA2): decisione del 2026-10-11, sarà una **pagina informativa** (come funzionano le armi, amplificazioni possibili e costi per arma, i due gate), **senza tracker** né stato per arma: niente `weapon_tier` né perk salvati. Vedi #92.
- **Research Bench** (15 nodi `Research`) e **arredi** (69 `Furniture`, 100 `Design`): restano in #87. Gli arredi saranno solo informativi nella pagina dell'Outpost (#116). In Collezioni → Arredamento (#91) si terrà traccia dei **design trovati**, come per i blueprint; **non** degli arredi attivi nell'Outpost.

## 6. Correlate
#87, #92, #91, [azioni-di-livello.md](azioni-di-livello.md).
