# Roadmap & Catalogo Issue — Nuovo Repository Next.js ("Scrappy's Nest vNext")

Documento di pianificazione completa per l'avvio **da zero** del nuovo repository di **Scrappy's Nest**, costruito in progressione **bottom-up** a partire da tutto ciò che è stato sviluppato, validato e progettato nel repository sandbox (`v0.1.0` → `v0.7.0`, Era 1–3).

> **Stack Target Definito:**
> - **Frontend & Server:** Next.js App Router (TypeScript strict), React Server Components (RSC) + Client Islands, Tailwind CSS v4, `@base-ui-components/react` (Design System `v4` proprietario).
> - **Database & ORM:** **Neon Postgres** (Serverless, zero pause su inattività) + **Drizzle ORM** (schema derivato da `scripts/db/schema.ts`).
> - **Autenticazione:** **Better-Auth** (Magic Link Email via Resend/SMTP + OAuth Discord/Google) con supporto Guest offline su `localStorage` e migrazione al primo login.
> - **Asset Storage:** **Cloudflare R2** (`arc-assets`, zero egress) per tile mappe e icone WebP.
> - **Hosting:** compatibile **Vercel Hobby** e **Cloudflare Workers (`@opennextjs/cloudflare`)** — runtime server privo di dipendenze `fs`/`sharp` nelle route dell'app.

---

## Indice Milestone

| Milestone | Obiettivo | Issue incluse | Totale |
|---|---|---|---|
| **0.0.0 — Foundation, DB, Auth & Design System** | Infrastruttura, Drizzle/Neon, Pipeline/Seed, Engine puro, Better-Auth, Design System `v4` + Base UI | `#N01` – `#N20` | 20 |
| **0.1.0 — Core Companion** | App Shell, Navigazione, Stash (4 viste), Banchi/Liste/Progetti, Catalogo Master-Detail, Impostazioni & Multi-Profilo | `#N21` – `#N39` | 19 |
| **0.2.0 — Progressione & Raid** | Reward Pass, Collezioni, Guardaroba, Armi Amplificate, Spedizioni, Trofei, Quest Tracker, Pianificazione Raid & Lavagna Tattica | `#N40` – `#N54` | 15 |
| **0.3.0 — Codex, Mappe & Economia** | Codex/Bestiario ARC, Commercianti & Offerte settimanali, Mappe interattive R2 + Itinerari + Eventi Live, Skill Tree | `#N55` – `#N64` | 10 |
| **1.0.0 — Admin, Condivisione & Lancio** | Backoffice `/admin`, Condivisione link SSR/OG, Calcolatori, Role Maker, Onboarding/Guide, Telemetria & Polish finale | `#N65` – `#N73` | 9 |
| **Backlog — Post-1.0 (`1.x` / `2.x`)** | PWA, Voto community meta, Role Maker standalone, Wrapper mobile nativo | `#N74` – `#N77` | 4 |

**Totale: 77 issue**

---

## Milestone `0.0.0` — Foundation, DB, Auth & Design System

### Livello 0 — Repository, Runtime & Storage

#### #N01 · Setup Next.js App Router, Tooling & Runtime Boundary
- **Milestone:** `0.0.0` · **Dipende da:** nessuna
- **Riferimenti:** `docs/specs/transizione-next-supabase.md`, `ADR-005`, `#28`, `docs/3_BACKLOG.md` (test DOM)
- **Descrizione:** Inizializzare il repository Next.js App Router con TypeScript strict (`type` al posto di `interface`), Tailwind CSS v4 (`@tailwindcss/vite` / PostCSS v4), ESLint, Vitest + `jsdom` + Testing Library per test di hook/componenti. Configurare il progetto affinché le route server e i Route Handlers siano compatibili sia con Vercel sia con Cloudflare Workers (`workerd`, zero `fs`/`sharp` in runtime).
- **Criteri di accettazione:**
  - Build di produzione (`next build`) e type-check passano senza errori.
  - Vitest configurato con ambiente `node` (per `engine/`) e `jsdom` (per hook/UI).
  - ESLint include regola `no-restricted-imports` che impedisce a `packages/engine/` di importare `react`, `next`, store o browser API.

#### #N02 · Setup Neon Postgres, Drizzle ORM & Schema Catalogo/Utente
- **Milestone:** `0.0.0` · **Dipende da:** `#N01`
- **Riferimenti:** `scripts/db/schema.ts`, `docs/specs/schema-postgres-e-seed-era2.md`, `ADR-009`, `#14`
- **Descrizione:** Configurare il driver serverless HTTP di Neon e Drizzle ORM (`drizzle-kit`). Portare lo schema relazionale completo: 16 tabelle `catalog_*` su 5 livelli topologici (`catalog_maps`, `catalog_traders`, `catalog_skills`, `catalog_codex_entries`, `catalog_weapon_research`, `catalog_map_floors`, `catalog_map_pois`, `catalog_skill_edges`, `catalog_items` con `is_virtual_base`, `base_item_id`, `unlocks_item_id`, `upstream_ids`, `is_deprecated`, `catalog_item_recipes`, `catalog_item_salvage_sources`, `catalog_trader_offers`, `catalog_lists`, `catalog_list_prerequisites`, `catalog_list_levels`, `catalog_list_level_requirements`, `catalog_list_level_rewards`) e 6 tabelle `user_*` (`user_profiles`, `user_stash_items` con `CHECK quantity >= 0`, `user_collections`, `user_list_progress`, `user_custom_lists`, `user_raid_plans`) con `ON DELETE RESTRICT` verso il catalogo.
- **Criteri di accettazione:**
  - Migrazioni Drizzle generate ed eseguite su branch Neon di sviluppo.
  - Tutte le FK, vincoli `CHECK` e indici principali verificati.

#### #N03 · Setup Cloudflare R2 (`arc-assets`) & Helper URL Asset
- **Milestone:** `0.0.0` · **Dipende da:** `#N01`
- **Riferimenti:** `docs/specs/mappe-interattive.md`, `docs/specs/confronto-stack-backend-supabase-vs-neon.md`
- **Descrizione:** Configurare il bucket Cloudflare R2 pubblico per ospitare le piramidi di tile delle mappe (`maps/{mapId}/{z}/{y}/{x}.jpg`) e le icone WebP degli oggetti/categorie (`icons/items/`, `icons/items/sm/`, `icons/categories/`), evitando di appesantire `public/` del repository. Creare l'helper `assetUrl()` / `iconUrl()` (variante `thumb` 128px e full 256px) con cache-control lungo.
- **Criteri di accettazione:**
  - Endpoint CDN pubblico configurato con CORS e caching immutabile.
  - Script CLI per sync/upload incrementale degli asset su R2 (con `sharp` confinato alla CLI, mai nel runtime Next.js).

---

### Livello 1 — Pipeline Dati, Seed & Engine Puro

#### #N04 · Porting Pipeline Ingestione Upstream (`scripts/`)
- **Milestone:** `0.0.0` · **Dipende da:** `#N03`
- **Riferimenti:** `scripts/fetch-all.mjs`, `ADR-010`, `#97`, `#103`, `#104`, `#105`, `#106`
- **Descrizione:** Portare la pipeline CLI di estrazione e normalizzazione dati (`fetch-items`, `fetch-translations` RaidTheory + fallback ARC Tracker, `fetch-skills`, `fetch-quests`, `fetch-recipes`, `fetch-arc-maps`, `fetch-category-icons`, `sync-custom-items`, `patch-diff.mjs`) con supporto `--refresh`, `--fail-fast`, retry/backoff, `upstream-aliases.json` e override locali. Aggiungere fallback automatico su fonte secondaria quando un'API upstream fallisce.
- **Criteri di accettazione:**
  - Esecuzione completa della pipeline con report per singolo step (`__SYNC_SUMMARY__`).
  - Fallimento di una fonte non corrompe i dati locali esistenti.

#### #N05 · Porting Validatore Integrità Dataset & Scaffale Persistente
- **Milestone:** `0.0.0` · **Dipende da:** `#N04`
- **Riferimenti:** `scripts/validate-dataset.mjs`, `scripts/lib/dataset-validator.mjs`, `scripts/lib/shelf-filter.mjs`
- **Descrizione:** Portare il validatore referenziale e DAG (11 regole `ERROR` bloccanti + 5 `WARNING`, flag `--fail-on-error`, `--strict`, `--json`) e il filtro **Scaffale persistente** (`sync-shelf.json`) che esclude dal dataset e dalle segnalazioni i record parcheggiati in attesa di revisione.
- **Criteri di accettazione:**
  - `validate-dataset.mjs --fail-on-error` esce con `0` sul dataset consolidato.
  - Test unitari su `shelf-filter` e `dataset-validator` verdi.

#### #N06 · Generatore Seed SQL Idempotente per Neon Postgres
- **Milestone:** `0.0.0` · **Dipende da:** `#N02`, `#N05`
- **Riferimenti:** `scripts/generate-seed.mjs`, `docs/specs/schema-postgres-e-seed-era2.md`, `ADR-009`
- **Descrizione:** Portare il generatore idempotente di `seed.sql` e `seed-lite.sql` (singola transazione `BEGIN...COMMIT`, `INSERT ... ON CONFLICT DO UPDATE` ordinato L0→L4, soft-deprecation `is_deprecated = true` al posto di `DELETE` per preservare i progressi utente, flag `--force`).
- **Criteri di accettazione:**
  - Esecuzione ripetuta di `seed.sql` sul DB Neon è 100% idempotente.
  - Nessun record utente viene rotto da aggiornamenti di catalogo.

#### #N07 · Porting Engine Puro a Zero Dipendenze (`packages/engine`) & Fix `validateRaidItem`
- **Milestone:** `0.0.0` · **Dipende da:** `#N01`
- **Riferimenti:** `src/engine/*`, `docs/3_BACKLOG.md` (`validateRaidItem`)
- **Descrizione:** Trasferire 1:1 tutti i moduli puri dell'engine (`materials`, `crafting`, `expeditions`, `skills`, `quests`, `lists`, `collections`, `baseItems`, `pickableItems`, `rewardPass`, `traders`, `fuzzy`, `validate`, `raidPlan`, `maps`, `sections`, `listIssues`, `outfitParts`, `rarity`, `skillLayout`) nel nuovo repo con barrel export e test boundary. Risolvere contestualmente il bug in `validateRaidItem` che scartava `fromStash` e `stashBaseTarget` all'import/ricarica.
- **Criteri di accettazione:**
  - Tutte le suite unitarie dell'engine + `engineBoundary.test.ts` passano.
  - `validateRaidItem` preserva `fromStash` e `stashBaseTarget`.

---

### Livello 2 — Autenticazione, Persistenza & Sync

#### #N08 · Setup Better-Auth (Magic Link Email + OAuth) su Neon/Drizzle
- **Milestone:** `0.0.0` · **Dipende da:** `#N02`
- **Riferimenti:** `docs/specs/confronto-stack-backend-supabase-vs-neon.md`, `#15`, `design/project/Scrappy's Nest - v4 Auth.dc.html`
- **Descrizione:** Integrare Better-Auth con Drizzle adapter su Neon Postgres, configurando:
  - Plugin `magicLink` + `magicLinkClient` collegato a provider transazionale (Resend o SMTP) tramite `sendMagicLink`.
  - Provider OAuth (Discord e Google) con collegamento account su stessa email.
  - Route `/api/auth/[...all]` e pagine `(auth)/login` e `(auth)/callback` allineate al design `v4`.
- **Criteri di accettazione:**
  - Login/registrazione funzionanti via Magic Link e OAuth su runtime Next.js.
  - Sessioni sicure via cookie HttpOnly; accesso alle Server Actions protetto.

#### #N09 · Persistenza Guest Locale, Hydration-Safe & Migrazione Guest → Cloud
- **Milestone:** `0.0.0` · **Dipende da:** `#N07`, `#N08`
- **Riferimenti:** `ADR-001`, `ADR-005`, `#15`
- **Descrizione:** Garantire l'uso immediato dell'app anche senza login tramite stato client su `localStorage` (`safeLS` namespaced per profilo) con rendering dei dati profilo posticipato al mount per evitare hydration mismatch SSR/CSR. Implementare al primo login il flusso di migrazione automatica (o scelta merge/sostituzione) dei profili guest nelle tabelle `user_*` su Neon.
- **Criteri di accettazione:**
  - Zero errori di hydration React/Next.js al caricamento in modalità guest.
  - Un utente guest che effettua login con Magic Link o OAuth ritrova intatti Stash, liste, pass, collezioni e skill tree sul cloud.

#### #N10 · Sync Cloud Offline-First & Risoluzione Conflitti (LWW)
- **Milestone:** `0.0.0` · **Dipende da:** `#N09`
- **Riferimenti:** `docs/specs/transizione-next-supabase.md`, `#16`
- **Descrizione:** Implementare il motore di sincronizzazione tra cache locale ottimistica e Neon Postgres tramite Server Actions / Route Handlers: debounce (~2s) sulle mutazioni utente, coda offline su `localStorage`/IndexedDB per riprovare al ritorno online, e risoluzione conflitti *Last-Write-Wins* basata su `updated_at`.
- **Criteri di accettazione:**
  - Modifiche rapide su stepper/checkbox non saturano il backend.
  - Modifiche offline vengono sincronizzate automaticamente al ripristino della rete.

#### #N11 · Export / Import Backup JSON Multi-Profilo (v3+)
- **Milestone:** `0.0.0` · **Dipende da:** `#N07`, `#N09`
- **Riferimenti:** `changelog/0.5.0.md`, `#74`, `src/engine/validate.ts`
- **Descrizione:** Portare e potenziare il sistema di portabilità JSON (retrocompatibile v1/v2/v3) con validazione Zod e sanitizzazione completa di tutti i campi profilo (stash, livelli, `checkedActions`, `listOrder`, spedizioni, skill tree, pass attivi/completati, collezioni separatamente tipizzate, preferenze).
- **Criteri di accettazione:**
  - Export e import funzionano sia in modalità guest sia per utenti autenticati (con sync verso DB).

---

### Livello 3 — Design System `v4` & Componenti Base UI

#### #N12 · Design Tokens, 3 Temi (`dark`, `light`, `cream`), Tipografia & Reduced Motion
- **Milestone:** `0.0.0` · **Dipende da:** `#N01`
- **Riferimenti:** `design/project/docs/figma-tokens.json`, `UI-HANDOFF.md`, `UI-SPEC.agent.md`, `#124`, `#126`, `#115`
- **Descrizione:** Definire i token semantici CSS per i 3 temi (`[data-theme="dark|light|cream"]`), caricare i font (`Urbanist`, `Barlow`, `JetBrains Mono` con `tabular-nums`), gestire `<meta name="theme-color">`, `color-scheme`, `accent-color`, `scrollbar-color` e supporto `prefers-reduced-motion` + override in-app (`auto`/`reduce`/`normal`).
- **Criteri di accettazione:**
  - Cambio tema istantaneo senza flash al caricamento (script inline pre-hydration per `data-theme`).
  - Tutti i contrasti rispettano le specifiche `UI-SPEC.agent.md`.

#### #N13 · Primitivi UI di Controllo & Form su Base UI
- **Milestone:** `0.0.0` · **Dipende da:** `#N12`
- **Riferimenti:** `#162`, `design/project/docs/FIGMA-COMPONENTI.md`, `UI-HANDOFF.md`
- **Descrizione:** Implementare i primitivi headless-first su `@base-ui-components/react`: `Button`, `Field`, `Input`, `SearchInput`, `Textarea`, `Switch`, `Checkbox`, `Select`, `SegmentedControl`, `Callout`, rispettando la geometria `v4` (`rounded-full` su CTA/pillole, `rounded-[2px]` su checkbox/segmentati, colori semantici `#F5A600`, `#1CA3C8`, `ready`, `danger`).
- **Criteri di accettazione:**
  - Zero markup Tailwind duplicato inline nelle viste.
  - Accessibilità tastiera, focus-visible e stati disabled conformi a Base UI.

#### #N14 · Componenti Presentazione & Feedback (`StatCard`, `Chip`, `EmptyState`, `Skeleton`)
- **Milestone:** `0.0.0` · **Dipende da:** `#N12`
- **Riferimenti:** `#163`, `UI-HANDOFF.md`, `#125`
- **Descrizione:** Implementare `StatCard`, `Chip` (rimovibili/cliccabili), `EmptyState`, `Skeleton`, barre di progresso segmentate (`3–6px`, `rounded-none`) e `ScrollableFadeContainer` (affordance visiva di scorrimento orizzontale + drag mouse desktop per elenchi di tab/pill).
- **Criteri di accettazione:**
  - Componenti riutilizzabili e privi di logica di dominio specifica.

#### #N15 · Sistema Overlay Nativo (`<dialog>` / Base UI Dialog), `Drawer` a Step & `BottomSheet`
- **Milestone:** `0.0.0` · **Dipende da:** `#N13`
- **Riferimenti:** `#121`, `#122`, `ADR-003`, `ADR-011`, `docs/3_BACKLOG.md` (WCAG 2.5.3)
- **Descrizione:** Costruire `Modal`, `BottomSheet` (`max-h-[82dvh]`) e `Drawer` (direzione apertura coerente col trigger: `from="top"` / `from="bottom"` / `from="right"`) su `<dialog>` / Base UI Dialog:
  - Uso di `overscroll-behavior: contain` invece dello scroll lock su `html`/`body`.
  - Supporto nativo alla navigazione interna a step (`onBack`, `titleSlot`, `scrollBody`, mantenimento scroll della vista precedente).
  - Conformità WCAG 2.5.3 (*Label in Name*): l'`aria-label` del pulsante «Indietro» contiene sempre il testo visibile.
- **Criteri di accettazione:**
  - Focus trap, chiusura `Esc` e click backdrop gestiti nativamente senza bug iOS/Android.

#### #N16 · `ItemCardFrameV2`, Sfondi Speciali & Badge (`CraftBadge`, `TraderBadge`)
- **Milestone:** `0.0.0` · **Dipende da:** `#N03`, `#N12`
- **Riferimenti:** `ItemCard.dc.html`, `UI-HANDOFF.md` v6, `#44`, `#75`, `#129`, `#150`, `docs/3_BACKLOG.md` (`Design` pattern)
- **Descrizione:** Implementare `ItemCardFrameV2` secondo `v6`: `borderRadius={0}`, base sempre scura `#0B1020` in tutti e 3 i temi, bordo `2px` rarità, bagliore radiale dal basso, triangolo 45° (28% larghezza), barra inferiore con icona categoria + `×N` e stato `ItemCompletedOverlay`. Implementare sfondi dedicati per Amplificati (4 bande arancioni), Blueprint (`blueprint-bg.jpg`) e Design (pattern griglia `#182336` con scalatura coerente anche su icone piccole). Integrare `CraftBadge` (tutti i 7 banchi, modalità `level-only`/`strict`) e `TraderBadge`.
- **Criteri di accettazione:**
  - Rendering coerente su griglie mobile/desktop e su icone piccole in vista lista.

#### #N17 · Controlli Interattivi Touch-First (`QuantityStepper`, `ActionSlider`, `HoldAction`)
- **Milestone:** `0.0.0` · **Dipende da:** `#N13`
- **Riferimenti:** `#8`, `#137`, `docs/3_BACKLOG.md` (`fadeMs`), `UI-HANDOFF.md`
- **Descrizione:** Implementare `QuantityStepper` (`30px` desktop / `44px` mobile, pressione prolungata progressiva, input numerico mobile-safe), `ActionSlider` lineare con slot `headerAction` e `useHoldAction` (400–600ms con `HoldProgressOverlay`, `touch-pan-y` per non bloccare lo scroll verticale, prevenzione context menu su long-press e `transitionDuration` allineata a `holdExit.fadeMs`).
- **Criteri di accettazione:**
  - Lo scroll verticale su mobile non si blocca mai toccando le card o gli stepper.

#### #N18 · `ItemDetailSheet` & `ItemRecipeDetails` (5 Tab + Reverse Salvage + Back Stack)
- **Milestone:** `0.0.0` · **Dipende da:** `#N15`, `#N16`, `#N07`
- **Riferimenti:** `ItemDetailSheet`, `ADR-011`, `#113`, `#173`, `docs/specs/base-items-e-varianti-followup.md`
- **Descrizione:** Implementare il pannello/sheet di dettaglio oggetto scomposto in `ItemDetailHeader`, `ItemDetailContent`, `useItemDetailNavigation` (con Back Stack tra materiali, Base Item ↔ livelli `I–IV` ↔ varianti amplificate ↔ Blueprint/Design `unlocks_item_id`) e le 5 tab di `ItemRecipeDetails` (Fabbricazione rifugio/in-raid, Potenziamenti `I→IV` + rami Amplificazione, Riparazione rifugio/in-raid livello-per-livello, Riciclo rifugio/in-raid, Come ottenerlo + ricerca inversa riciclo).
- **Criteri di accettazione:**
  - Navigazione ricorsiva tra oggetti e ritorno indietro fluida senza perdere stato.

#### #N19 · `ItemPicker` Contestuale & `ItemQuantityModal`
- **Milestone:** `0.0.0` · **Dipende da:** `#N15`, `#N17`, `#N07`
- **Riferimenti:** `#47`, `#88`, `src/engine/pickableItems.ts`
- **Descrizione:** Implementare `ItemPicker` per i contesti (`raid`, `custom_list`, `dev_action`, `dev_list`, `reward`) con pool contestuali, filtro `deprecated`, Base Items vs varianti, relevance ranking, cap `MAX_VISIBLE_RESULTS = 50`, barra di ricerca ancorata in basso su mobile e `ItemQuantityModal` (parte da 0 con reset automatico).
- **Criteri di accettazione:**
  - Nessun item cosmetico/deprecato trapela nei picker standard; ricerche istantanee su mobile.

#### #N20 · UI Kit & Component Playground (`/admin/ui-kit`)
- **Milestone:** `0.0.0` · **Dipende da:** `#N13`, `#N14`, `#N15`, `#N16`
- **Riferimenti:** `#141`, `design/project/docs/FIGMA-COMPONENTI.md`
- **Descrizione:** Creare una pagina playground interattiva (accessibile solo in dev/admin) per ispezionare e testare tutti i primitivi Base UI, `ItemCardFrameV2`, badge, modali/drawer e controlli nei 3 temi (`dark`, `light`, `cream`) e alle diverse densità.
- **Criteri di accettazione:**
  - Tutti i componenti del Design System `v4` ispezionabili in un'unica vista comparativa.

---

## Milestone `0.1.0` — Core Companion (Shell, Stash, Banchi, Liste, Catalogo & Impostazioni)

### App Shell & Navigazione

#### #N21 · Route Groups Next.js App Router, Layout Responsive a 3 Breakpoint & Redirect `/`
- **Milestone:** `0.1.0` · **Dipende da:** `#N12`, `#N20`
- **Riferimenti:** `docs/specs/architettura-pagine-e-navigazione.md`, `UI-HANDOFF.md`, `#51`, `#134`, `#135`, `#136`
- **Descrizione:** Impostare i Route Groups `(auth)`, `(shell)` (con `(raid)`, `(shelter)`, `(progression)`, `(collections)`, `(compendium)`) e `(admin)`. Implementare il layout responsive `v4`: Desktop (`≥1200px`) con sidebar sinistra fissa `220px` (collassabile a rail `68px` con tasto `[`) e area centrale senza `max-width` rigido; Tablet (`760–1199px`) con sidebar in drawer da sinistra (`☰ Menu`); Mobile (`<760px`) con safe area inset. La root `/` reindirizza direttamente a `/stash` o alla pagina preferita del profilo (**nessuna Dashboard generica**).
- **Criteri di accettazione:**
  - Nessun layout shift o overlap su 390×844, tablet e desktop ≥1200px.

#### #N22 · Navigazione Mobile (`Hub`, `NavSheet`, `Dock`) & Stile Classico vs Morphing
- **Milestone:** `0.1.0` · **Dipende da:** `#N21`, `#N15`
- **Riferimenti:** `UI-HANDOFF.md`, `#5`, `#7`, `#68`, `#152`
- **Descrizione:** Implementare la navigazione touch-first mobile: `Hub` circolare `64px` (tap rapido alterna le 2 pagine preferite `quickFavorites`, pressione prolungata apre `NavSheet` a 3 colonne tile `76px`), `Dock` azioni `64px` (`⋯` apre menu verso l'alto), scelta stile barra Classico vs Morphing a molla, posizionamento destra/sinistra e auto-hide all'apertura di drawer/modali o tastiera virtuale (`useVirtualKeyboardOpen`).
- **Criteri di accettazione:**
  - Tutte le aree di tocco ≥44px; rispetto di `reduced-motion`.

#### #N23 · Command Palette Desktop (`Cmd+K`)
- **Milestone:** `0.1.0` · **Dipende da:** `#N21`, `#N19`
- **Riferimenti:** `docs/specs/architettura-pagine-e-navigazione.md`
- **Descrizione:** Implementare la Command Palette desktop attivabile con `Cmd+K` / `Ctrl+K` per saltare istantaneamente a pagine, banchi, liste, oggetti del catalogo, quest o voci del Codex tramite ricerca fuzzy.
- **Criteri di accettazione:**
  - Navigazione 100% da tastiera (`↑/↓`, `Enter`, `Esc`).

#### #N24 · Internazionalizzazione Completa (`i18n` IT/EN) & Footer Legale
- **Milestone:** `0.1.0` · **Dipende da:** `#N12`
- **Riferimenti:** `#21`, `#49`, `#54`, `#140`, `#149`
- **Descrizione:** Impostare il sistema `i18n` tipizzato (italiano riferimento primario + inglese, estensibile ad altre lingue senza assunzioni binarie rigide), aggiornamento dinamico `document.documentElement.lang`, `Intl.Collator` per ordinamenti e `AppFooter` con disclaimer di non-affiliazione Embark Studios e attribuzioni dati (MetaForge, RaidTheory, ARC Tracker).
- **Criteri di accettazione:**
  - Zero stringhe UI o attributi `aria-*` hardcoded nei componenti.

---

### Stash (`/stash`)

#### #N25 · Logica & Mutazioni Stash (Fabbisogni Aggregati, Deduzione & Conflitti)
- **Milestone:** `0.1.0` · **Dipende da:** `#N07`, `#N10`
- **Riferimenti:** `changelog/0.1.0.md`, `#10`, `#158`, `src/engine/materials.ts`
- **Descrizione:** Collegare l'engine Stash alle Server Actions / cache reattiva: calcolo in tempo reale di richiesti, posseduti, mancanti, spendibili e consegne parziali (`item_<id>`); deduzione automatica dall'inventario al level-up di banchi/liste/fasi con modale di conferma in caso di conflitto con altri moduli attivi (`hasDeductionConflict`).
- **Criteri di accettazione:**
  - Nessuna doppia deduzione su consegne parziali; coerenza tra inventario locale e Neon DB.

#### #N26 · Stash 4 Viste (`Aggregata`/`Per Banco` × `Lista`/`Griglia`) & Detail Column Desktop
- **Milestone:** `0.1.0` · **Dipende da:** `#N25`, `#N16`, `#N17`, `#N18`
- **Riferimenti:** `UI-HANDOFF.md` v4–v6, `#19`, `#43`, `#46`, `design/project/Scrappy's Nest - v4 Stash.dc.html`
- **Descrizione:** Implementare `/stash` secondo le specifiche `v4–v6`:
  - 4 viste selezionabili: `Aggregata / Per Banco` × `Lista / Griglia` (mobile sempre 2 colonne con striscia tab banchi in `banco-griglia`; desktop `auto-fill minmax(150px, 190px)` o 6 colonne e colonna dettaglio destra `330px` sempre aperta su desktop).
  - Righe lista con miniatura `69px`, nome `18px/700`, «serve a», barra `110px`, stepper `30px`/`44px` e gesto hold-to-complete.
- **Criteri di accettazione:**
  - Tap singolo apre dettaglio (colonna dx desktop / drawer tablet / bottom sheet mobile); hold completa al 100% o azzera.

#### #N27 · Azioni nello Stash (`ActionSlider`, Finestra Attiva & Pillola «Pianifica»)
- **Milestone:** `0.1.0` · **Dipende da:** `#N25`, `#N17`
- **Riferimenti:** `#42`, `#111`, `#139`, `#187`, `docs/specs/azioni-di-livello.md`
- **Descrizione:** Mostrare nello Stash le `requirementActions` filtrate alla sola finestra attiva (`lvl.level <= current + 1`), completabili via checkbox / `ActionSlider`, incluse nel filtro «Completati» (con possibilità di annullamento) e dotate di pillola «Pianifica» per inviarle al Raid Plan.
- **Criteri di accettazione:**
  - Azioni future fuori finestra non appaiono nello Stash; spunte sincronizzate bidirezionalmente con le liste.

#### #N28 · Filtri Stash, Ordinamento Multi-Criterio & Preferenze Fonte Lista
- **Milestone:** `0.1.0` · **Dipende da:** `#N26`, `#N27`
- **Riferimenti:** `#69`, `#93`, `changelog/0.3.0.md`
- **Descrizione:** Implementare i filtri scorrevoli (`Tutte`, categorie, `Craftabili`, `Acquistabili` con banner limiti mercanti, `Completati`, `🎯 Nel Piano` con contatore dinamico), ordinamento bidirezionale e priorità multi-criterio configurabile (`Lista → Livello` vs `Livello → Lista`). Aggiungere preferenza in Impostazioni per scegliere quali tipologie di lista alimentano il fabbisogno dello Stash (`#93`).
- **Criteri di accettazione:**
  - Disattivando una fonte lista (es. Progetti), i relativi fabbisogni spariscono immediatamente dallo Stash.

#### #N29 · Raggruppamento Stash per Mappa & Evidenziazione Oggetti Quest
- **Milestone:** `0.1.0` · **Dipende da:** `#N26`
- **Riferimenti:** `#81`, `#161`
- **Descrizione:** Aggiungere in `/stash` l'opzione di raggruppamento per mappa di drop/loot (`#81`) e la visualizzazione dedicata/badge per gli oggetti richiesti dalle quest attive, distinguendo i materiali da portare in raid (`carry`) da quelli da consegnare (`consegna`) lungo l'orizzonte del ramo (`#161`).
- **Criteri di accettazione:**
  - Chiarezza immediata su quali oggetti cercare in quale mappa e per quali quest.

#### #N30 · Vista Aggregata per Banco
- **Milestone:** `0.1.0` · **Dipende da:** `#N26`
- **Riferimenti:** `#26`, `design/project/Scrappy's Nest - Test Stash per banco.dc.html`
- **Descrizione:** Implementare la vista aggregata per banco che raggruppa fabbisogni, stato completamento e potenziamenti disponibili banco per banco in un'unica panoramica operativa.
- **Criteri di accettazione:**
  - Passaggio fluido tra vista globale e vista per singolo banco.

---

### Banchi, Liste & Progetti (`/lists`, `/lists/[id]`)

#### #N31 · Modello Unificato `List`, Prerequisiti (`requires`) & Sblocco Liste Scadute
- **Milestone:** `0.1.0` · **Dipende da:** `#N07`, `#N10`
- **Riferimenti:** `ADR-002`, `#72`, `#73`, `#79`, `#158`, `#186`, `docs/specs/outpost-e-requisiti-tra-liste.md`
- **Descrizione:** Implementare lo store/sync delle liste con unione discriminata su `listType` (`workbench`, `project`, `expedition`, `quest`, `pass`, custom, shared), `getBaseLevel`, `extractionWiped` (azzerato solo su reset/prestigio), `ListProgressBar` con allocazione a cascata (*waterfall*) e `requires` tra liste (salendo blocca al requisito, scendendo fa cascade con conferma, e su lista richiesta scaduta permette «Segna X Lvl N come completato» senza detrarre materiali `#186`).
- **Criteri di accettazione:**
  - Parità di calcolo 100% tra materiali, azioni e scaglioni anche a card chiusa.

#### #N32 · Pagina `/lists` Master/Detail (`v7`) & Liste Disattivate
- **Milestone:** `0.1.0` · **Dipende da:** `#N31`, `#N14`, `#N15`
- **Riferimenti:** `UI-HANDOFF.md` v7, `#114`, `#160`
- **Descrizione:** Implementare `/lists` in elenco unico ordinato per priorità globale con `ListTypeBadge` e rango `#N`:
  - Desktop: Master `380px` con riga selezionata crema full-bleed + pannello scuro a destra con 2 accordion mutualmente esclusivi (*Livello N · materiali e azioni* con nodi `40px` cliccabili + *Tutti i livelli*).
  - Tablet: drawer crema da destra; Mobile: espansione inline crema full-bleed.
  - Liste disattivate (`activeModules[id] === false`) riconoscibili a card chiusa (bordo ambra tratteggiato, badge Inattivo, griglia desaturata).
- **Criteri di accettazione:**
  - Layout master/detail fedele a `UI-HANDOFF.md` v7 su tutti i 3 breakpoint.

#### #N33 · Drag & Drop Riordinabile (`@dnd-kit`), Supporto Tastiera & Ghost Card Drag-Reveal
- **Milestone:** `0.1.0` · **Dipende da:** `#N32`
- **Riferimenti:** `#4`, `#114`, `changelog/0.5.1.md`
- **Descrizione:** Integrare `@dnd-kit` con `PointerSensor`, `TouchSensor` e `KeyboardSensor` (`#4`, accessibilità tastiera completa con annunci ARIA), collasso temporaneo della card trascinata, `slotCenterCollision` e **Ghost Card Drag-Reveal** per mostrare i segnaposto delle liste filtrate durante il riordino.
- **Criteri di accettazione:**
  - L'utente può riordinare qualsiasi lista sia con touch/mouse sia esclusivamente da tastiera.

#### #N34 · Editor Liste Custom, Riordinamento Azioni & Azioni Composte
- **Milestone:** `0.1.0` · **Dipende da:** `#N31`, `#N19`
- **Riferimenti:** `#47`, `#156`, `#108`
- **Descrizione:** Implementare creazione, modifica e duplicazione delle liste custom (`user_custom_lists`) con toggle `extractionWiped`, aggiunta materiali via `ItemQuantityModal`, supporto al riordinamento touch/tastiera delle azioni e definizione di azioni composte (macro-azioni con sotto-azioni lineari o libere `#156`) + cestino/ripristino per liste eliminate.
- **Criteri di accettazione:**
  - Liste custom sincronizzate su Neon DB per utenti autenticati e in `localStorage` per guest.

#### #N35 · Pagina Dettaglio Lista (`/lists/[id]`) URL-Addressable
- **Milestone:** `0.1.0` · **Dipende da:** `#N31`, `#N18`
- **Riferimenti:** `docs/specs/architettura-pagine-e-navigazione.md`, `#171`, `#188`
- **Descrizione:** Creare la rotta dedicata `/lists/[id]` con panoramica completa dei livelli, `TieredActionTimeline` per scaglioni, chip per mappe e oggetti da portare vincolati alle azioni, prerequisiti `requires` e pulsanti «Pianifica» per mancanti e singole azioni.
- **Criteri di accettazione:**
  - URL condivisibile e ricaricabile direttamente tramite Next.js App Router.

---

### Catalogo (`/items`, `/items/[id]`)

#### #N36 · Catalogo Oggetti Master-Detail (`/items`, `@detail/[id]`, `/items/[id]`) & Indice Ricerca
- **Milestone:** `0.1.0` · **Dipende da:** `#N07`, `#N16`, `#N18`, `#N21`
- **Riferimenti:** `docs/specs/architettura-pagine-e-navigazione.md`, `UI-HANDOFF.md`, `#11`, `#142`, `#171`, `design/project/Scrappy's Nest - v4 Catalogo e dettaglio.dc.html`
- **Descrizione:** Implementare `/items` con rendering SSR/RSC dal catalogo Neon:
  - Desktop: Master-Detail con route parallela `@detail/[id]` (colonna destra `350–380px`).
  - Mobile/Deep-link: rotta `/items/[id]` o bottom sheet `82vh`.
  - Pre-calcolo indice di ricerca multilingua e token normalizzati (`#142`) per match istantanei accent-insensitive + chip «motivo del match» e virtualizzazione per liste lunghe (`#11`).
- **Criteri di accettazione:**
  - Zero lag alla digitazione su mobile anche con >1.500 item; URL aggiornabile al click su un oggetto.

#### #N37 · Raggruppamento Varianti d'Arma (`Base Items`), Oggetti `deprecated` & Filtri Catalogo
- **Milestone:** `0.1.0` · **Dipende da:** `#N36`
- **Riferimenti:** `#143`, `#12`, `#13`, `#183`
- **Descrizione:** Implementare filtri per categoria/rarità, ordinamento bidirezionale, toggle «Nascondi cosmetici/non droppabili», toggle «Raggruppa varianti» (mostra Base Items puliti nascondendo i duplicati `I–IV` o gestisce ID condivisi come `canto`/`rascal`) e visualizzazione chiara degli item `is_deprecated`.
- **Criteri di accettazione:**
  - Contatori coerenti in ogni combinazione di filtri; nessuna arma senza livelli trattata erroneamente come Base Item (`dolabra` esclusa).

---

### Impostazioni & Multi-Profilo (`/settings`, `/account`)

#### #N38 · Gestione Account (`/account`) & Multi-Profilo Locale/Cloud
- **Milestone:** `0.1.0` · **Dipende da:** `#N08`, `#N09`
- **Riferimenti:** `#15`, `#148`, `design/project/Scrappy's Nest - v4 Auth.dc.html`
- **Descrizione:** Creare `/account` per gestire il profilo utente autenticato (sessioni attive, provider collegati Magic Link / Discord / Google, logout, eliminazione account) e il selettore/gestore multi-profilo (creazione, rinomina, switch rapido, profilo di avvio/principale) sincronizzato con `user_profiles`.
- **Criteri di accettazione:**
  - Cambio profilo istantaneo con isolamento completo dei progressi per profilo.

#### #N39 · Pagina Impostazioni (`/settings`) & Sistema Moduli Attivabili (`isSectionActive`)
- **Milestone:** `0.1.0` · **Dipende da:** `#N11`, `#N22`, `#N24`, `#N38`
- **Riferimenti:** `#41`, `#102`, `#148`, `design/project/Scrappy's Nest - v4 Impostazioni.dc.html`
- **Descrizione:** Costruire `/settings` con la nuova grafica `v4` suddivisa in sezioni modulari:
  - Aspetto (3 temi `dark`/`light`/`cream`, `reduced-motion`, densità griglia, `craftingBadgeMode`).
  - Navigazione & Ergonomia (stile barra, 2 pagine preferite, lato barra).
  - Moduli Attivabili per Profilo (`isSectionActive`: core sempre attivi, macro-moduli e sotto-moduli con conferma se contengono dati, protezione rotte App Router).
  - Priorità Stash & Filtri Fonte Lista (`#93`), Configurazione Reward Pass, Backup v3 e Reset progressi.
- **Criteri di accettazione:**
  - Ogni preferenza salvata su `user_profiles.settings` (cloud o localStorage guest) e applicata in tempo reale.

---

## Milestone `0.2.0` — Progressione & Pianificazione Raid

### Reward Pass (`/passes`, `/passes/[id]`)

#### #N40 · Motore & Stato Reward Pass (Pass Attivo, Storico & Pass Ritirati)
- **Milestone:** `0.2.0` · **Dipende da:** `#N07`, `#N31`
- **Riferimenti:** `docs/specs/reward-pass-tech-spec.md`, `ADR-008`, `#85`, `#90`, `#112`
- **Descrizione:** Gestire lo stato `active_reward_pass_id` e `completed_reward_passes` per profilo: un solo pass attivo alla volta, cambio libero mantenendo i livelli già raggiunti per ogni pass, passaggio automatico o modale di scelta (`ChoosePassModal`) al completamento e `InactivePassNotice` per pass ritirati (`active: false`).
- **Criteri di accettazione:**
  - Cambiando pass e tornando indietro, il livello raggiunto viene preservato.

#### #N41 · Pagina `/passes` & `PassLevelsGrid` Spaziale a 5 Tier
- **Milestone:** `0.2.0` · **Dipende da:** `#N40`, `#N16`
- **Riferimenti:** `changelog/0.7.0.md`, `UI-HANDOFF.md` v4, `design/project/Scrappy's Nest - v4 Nuove pagine.dc.html`
- **Descrizione:** Implementare `/passes` e `/passes/[id]` con griglia verticale dal Livello 1 in alto al massimo in basso, binario a sinistra, colonna Premium dorata leggendaria con lucchetto su tracce a pagamento, sfondo spaziale `#04050d` a 5 tier in dissolvenza `700ms` via `IntersectionObserver` e scroll automatico centrato sul tier corrente all'apertura.
- **Criteri di accettazione:**
  - Allineamento CSS Grid uniforme anche con più tracce e ricompense di altezze diverse.

#### #N42 · `PassStackDrawer` a 2 Step & Outfit a Pezzi (`outfitParts`)
- **Milestone:** `0.2.0` · **Dipende da:** `#N41`, `#N15`, `#N18`
- **Riferimenti:** `#184`, `ADR-011`, `src/engine/outfitParts.ts`
- **Descrizione:** Implementare lo stacking delle ricompense multiple tramite `@container` con apertura in `PassStackDrawer`: un solo `Drawer` con vista elenco + vista dettaglio `ItemDetailSheet`, pulsante «Indietro» (WCAG 2.5.3) e preservazione dello scroll. Integrare i badge/contorni di `outfitParts` per distinguere il completo principale dai suoi componenti.
- **Criteri di accettazione:**
  - Nessuna sovrapposizione di modali/drawer né perdita dello scroll tornando alla lista.

#### #N43 · Supporto Reward Track Parallele a Punti (Eventi Stagionali / Merits)
- **Milestone:** `0.2.0` · **Dipende da:** `#N41`
- **Riferimenti:** `#180` (estensione per il nuovo portale), `changelog/0.7.0.md`
- **Descrizione:** Supportare nativamente i Reward Pass / Track basati su valuta evento accumulabile (es. *Meriti* per *Fiamme Tremolanti*) con soglie punti per livello e collegamento ai progetti evento collegati.
- **Criteri di accettazione:**
  - Progressione a punti calcolata e visualizzata coerentemente accanto ai pass standard.

---

### Collezioni, Guardaroba & Armi Amplificate

#### #N44 · Hub Unificato `/collections` (Blueprint, Design Arredi, Stencil Armi)
- **Milestone:** `0.2.0` · **Dipende da:** `#N16`, `#N18`, `#N21`
- **Riferimenti:** `#91`, `#145`, `UI-HANDOFF.md` v4–v5, `user_collections`
- **Descrizione:** Implementare `/collections` con barra progresso globale (`X / N • Y%`), tab `Blueprint` / `Design` / `Stencil`, filtri `Tutti` / `Mancanti` / `Completati`, categorie specifiche, toggle Griglia (`auto-fill minmax(110px, 150px)`) / Lista, ricerca multilingua e persistenza su `user_collections`. Redirect da eventuali vecchi link `#/blueprints` o `/blueprints`.
- **Criteri di accettazione:**
  - Registri separati per tipologia e sincronizzati su Neon DB.

#### #N45 · Collegamento Bidirezionale `unlocks_item_id` tra Blueprint/Design e Oggetti
- **Milestone:** `0.2.0` · **Dipende da:** `#N44`, `#N18`
- **Riferimenti:** `#164`, `docs/specs/base-items-e-varianti-followup.md`
- **Descrizione:** Mostrare nel dettaglio oggetto quale Blueprint o Design lo sblocca (con stato possesso dell'utente) e nel dettaglio Blueprint/Design l'oggetto o arredo sbloccato con navigazione diretta via Back Stack.
- **Criteri di accettazione:**
  - Collegamento bidirezionale verificato su tutte le voci con `unlocks_item_id`.

#### #N46 · Pagina Guardaroba (`/wardrobe`) & Distinzione Completo / Toggle / Colori
- **Milestone:** `0.2.0` · **Dipende da:** `#N44`
- **Riferimenti:** `#131`, `#109`, `design/project/Scrappy's Nest - v4 Nuove pagine.dc.html`
- **Descrizione:** Creare l'album cosmetico `/wardrobe` per censire e tracciare Outfit, aspetto Raider, Zaini/charm, cosmetici Scartino ed Emote, distinguendo gerarchicamente i completi principali dai relativi toggle e varianti colore subordinate (`#109`).
- **Criteri di accettazione:**
  - I toggle e i colori non appaiono come completi indipendenti ma raggruppati sotto l'outfit padre.

#### #N47 · Tracker Armi Amplificate & Research Station (`/weapons/tracker`)
- **Milestone:** `0.2.0` · **Dipende da:** `#N18`, `#N44`
- **Riferimenti:** `#92`, `#165`, `catalog_weapon_research`
- **Descrizione:** Creare la pagina dedicata `/weapons/tracker` per tracciare le 15 ricerche della Research Station (`weapon-amplification-research`) e visualizzare i rami di amplificazione disponibili per ogni arma al Livello IV con costi e materiali richiesti.
- **Criteri di accettazione:**
  - Stato delle ricerche sincronizzato con il tab *Potenziamenti* del dettaglio arma.

---

### Spedizioni, Trofei & Quest Tracker

#### #N48 · Pagina `/expeditions` (6 Fasi, Damage Challenge, Catch-Up & Prestigio)
- **Milestone:** `0.2.0` · **Dipende da:** `#N31`, `#N25`
- **Riferimenti:** `docs/specs/spedizioni.md`, `docs/specs/azioni-di-livello.md`, `#17`, `src/engine/expeditions.ts`
- **Descrizione:** Implementare `/expeditions` e `/expeditions/[id]`: carovana attiva a 6 fasi sequenziali (solo fase corrente interagibile), fabbisogno scalare su `completedExpeditionsCount`, Damage Challenge a 5 scaglioni (`TieredActionTimeline`), catch-up lineare fino a 15 SP permanenti, `consecutiveStreak`, finestra di partenza automatica su timestamp ISO UTC e flusso di conferma prestigio (che azzera stash e liste `extractionWiped: true`).
- **Criteri di accettazione:**
  - Scalatura inventario con controllo conflitti alla consegna fase e pulizia azioni al reset prestigio.

#### #N49 · Revisione UX/UI Spedizioni & Struttura Outpost
- **Milestone:** `0.2.0` · **Dipende da:** `#N48`, `#N32`
- **Riferimenti:** `#146`, `#87`, `docs/specs/outpost-e-requisiti-tra-liste.md`
- **Descrizione:** Applicare la revisione UX/UI delle spedizioni (`#146`: chiarezza su pregresso, vincoli, requisiti di livello e progressione tra spedizioni consecutive) e consolidare l'Outpost come lista primaria integrabile con moduli/arredi e prerequisiti `requires`.
- **Criteri di accettazione:**
  - Flusso spedizioni chiaro anche per nuovi giocatori senza ambiguità su cosa si perde al prestigio.

#### #N50 · Bacheca dei Trofei (`/trophies`)
- **Milestone:** `0.2.0` · **Dipende da:** `#N40`, `#N48`, `#N31`
- **Riferimenti:** `#70`, `docs/specs/architettura-pagine-e-navigazione.md`
- **Descrizione:** Creare `/trophies` come archivio storico dei traguardi raggiunti dal profilo: spedizioni concluse (con date e streak), banchi portati al massimo livello, progetti completati e Reward Pass terminati (`completed_reward_passes`).
- **Criteri di accettazione:**
  - I dati storici restano consultabili anche dopo prestigio/wipe di stagione.

#### #N51 · Quest Tracker (`/quests`, `/quests/[id]`) & Azioni In-Raid Componibili
- **Milestone:** `0.2.0` · **Dipende da:** `#N31`, `#N07`
- **Riferimenti:** `#58`, `#106`, `docs/specs/in-raid-actions-architecture.md`, `src/engine/quests.ts`
- **Descrizione:** Costruire il Quest Tracker completo per le 123 quest narrative dei commercianti (`quests.json` / `catalog_lists` tipo `quest`): elenco filtrabile per trader/stato, albero/grafo interattivo delle dipendenze (`previousQuestIds` / `nextQuestIds`, `graphPosition`), dettagli ricompense e supporto al modello componibile `QuestInRaidSequence` (`atomic`, `tiered`, `group` lineare/parallelo con quorum `requiredCount`, `choice` OR e flag `singleRaid`).
- **Criteri di accettazione:**
  - Completamento di una quest aggiorna automaticamente lo sblocco delle successive e alimenta gli obiettivi in-raid.

---

### Pianificazione Raid (`/raid`)

#### #N52 · Pagina `/raid` Modalità Semplificata (Oggetti + Obiettivi, Focus Mode & Dock)
- **Milestone:** `0.2.0` · **Dipende da:** `#N17`, `#N19`, `#N22`, `#N25`
- **Riferimenti:** `UI-HANDOFF.md` v6, `#117`, `#169`, `docs/specs/architettura-pagine-e-navigazione.md`
- **Descrizione:** Implementare `/raid` in modalità operativa standard: colonne oggetti (`flex: 1 1 150px`) e obiettivi testuali spot affiancate, vista Griglia/Lista, aggiunta rapida `+ Oggetto` / `+ Obiettivo`, gestione batch con checkbox/spinner, Focus Mode fullscreen topside con Wake Lock (`useWakeLock`), gesto hold-to-complete 400ms e Dock unificato con pulsante Radar luminoso quando il piano è popolato.
- **Criteri di accettazione:**
  - Utilizzabile con una sola mano su mobile durante il raid senza blocco dello schermo.

#### #N53 · Sincronizzazione Bidirezionale Stash ↔ Raid & Estensione Completa `AddToRaidPlanButton`
- **Milestone:** `0.2.0` · **Dipende da:** `#N52`, `#N27`, `#N35`, `#N41`, `#N48`
- **Riferimenti:** `#157`, `#169`, `#187`, `#188`, `docs/3_BACKLOG.md` (residui `#188` e pulizia stale)
- **Descrizione:** Implementare l'allineamento completo Stash ↔ Raid:
  - `fromStash`, contesto `Stash: owned/required`, banner disallineamento (*Aggiorna*/*Ignora*), preservazione extra manuali, `applyRaidPlanToStash`.
  - Collegamento bidirezionale `checkedActions` con `source: { listId, level, actionId }` e `pruneStaleLinkedRaidActions` invocato su **ogni** cambio livello (inclusi Reward Pass e reset Spedizioni, risolvendo il gap di `3_BACKLOG.md`).
  - Estendere `AddToRaidPlanButton` («Pianifica») anche a passi di `TieredActionTimeline`, Spedizioni, Reward Pass, ricette e requisiti tra liste (`requires`).
- **Criteri di accettazione:**
  - Zero azioni orfane o stale nel Raid Plan dopo qualsiasi cambio livello/reset.

#### #N54 · Lavagna Tattica Desktop (`/raid` Modalità Completa a 3 Fasi)
- **Milestone:** `0.2.0` · **Dipende da:** `#N52`, `#N53`
- **Riferimenti:** `docs/specs/lavagna-tattica-desktop-tech-spec.md`, `docs/specs/architettura-pagine-e-navigazione.md`
- **Descrizione:** Implementare la modalità desktop avanzata di `/raid` dietro feature flag (con switch fluido tra Modalità Semplificata e Completa): flusso a 3 fasi (*Briefing Pre-Raid*, *In-Raid HUD* per 2° monitor glanceable, *Debriefing Post-Raid* con check-in rapido su Pass/Spedizioni/Collezioni), layout a pannelli ridimensionabili (`react-resizable-panels`), drag & drop swap widget, CSS Container Queries (`@container`) ed export/import configurazioni lavagna.
- **Criteri di accettazione:**
  - Widget adattivi al ridimensionamento dei pannelli; stato sincronizzato con lo store principale.

---

## Milestone `0.3.0` — Codex, Mappe Interattive & Economia

### Codex & Commercianti

#### #N55 · Codex di Speranza (`/codex`, `/codex/[section]/[slug]`)
- **Milestone:** `0.3.0` · **Dipende da:** `#N21`, `#N24`
- **Riferimenti:** `#57`, `#64`, `src/data/codex.json`
- **Descrizione:** Implementare `/codex` con navigazione per le 5 sezioni (*History*, *People*, *Toledo*, *ARC*, *Topside* — 88 voci EN/IT), ricerca full-text, pagine SSR SEO-friendly `/codex/[section]/[slug]` e cross-link con oggetti, mappe e quest.
- **Criteri di accettazione:**
  - Pagine statiche/RSC indicizzabili e navigabili senza JS client pesante.

#### #N56 · Bestiario Macchine ARC (Punti Deboli, Loot Table % & Fazioni)
- **Milestone:** `0.3.0` · **Dipende da:** `#N55`, `#N04`
- **Riferimenti:** `#64`, `docs/VERSIONING.md` (0.6.5 / Era 4)
- **Descrizione:** Estrarre/completare il dataset `codex-enemies` (macchine ARC, punti deboli, resistenze, loot table con probabilità di drop) e integrare le schede interattive nel Codex con link diretti agli oggetti droppati in `/items/[id]` e ricerca inversa nel dettaglio oggetto.
- **Criteri di accettazione:**
  - Dal dettaglio di un componente ARC (es. *Leaper Pulse Unit*) è visibile quale macchina lo droppa.

#### #N57 · Commercianti & Economia (`/traders`, `/traders/[id]`)
- **Milestone:** `0.3.0` · **Dipende da:** `#N18`, `#N21`
- **Riferimenti:** `#94`, `src/engine/traders.ts`, `src/data/traders.json`
- **Descrizione:** Creare `/traders` e `/traders/[id]` per i mercanti di Speranza (Celeste, Tian Wen, Shani, Lance, Apollo + scheda *Inviato Nomade*): catalogo merci fisse, costi, limiti di acquisto giornalieri, countdown deterministico al reset `00:00 UTC` e collegamento bidirezionale con `TraderBadge` e Stash.
- **Criteri di accettazione:**
  - Countdown e limiti giornalieri sempre allineati all'orario UTC.

#### #N58 · Offerte a Rotazione Settimanale (Cassio / Ermal) via Backend
- **Milestone:** `0.3.0` · **Dipende da:** `#N57`, `#N02`
- **Riferimenti:** `#147`
- **Descrizione:** Aggiungere su Neon DB e nella UI `/traders` il supporto alle offerte settimanali dinamiche dei mercanti a rotazione (Cassio / Ermal), con finestra di validità temporale e aggiornamento gestibile dal backoffice `/admin`.
- **Criteri di accettazione:**
  - Le offerte scadute vengono nascoste automaticamente; quelle attive alimentano anche `TraderBadge`.

---

### Mappe Interattive (`/maps`, `/maps/[mapId]`)

#### #N59 · Core Mappe Interattive (`Leaflet CRS.Simple`, Tile su R2 & Floor Switcher)
- **Milestone:** `0.3.0` · **Dipende da:** `#N03`, `#N21`
- **Riferimenti:** `docs/specs/mappe-interattive.md`, `#61`, `#170`
- **Descrizione:** Implementare `/maps` e `/maps/[mapId]` con Leaflet caricato dinamicamente (`L.CRS.Simple` $4096 \times 4096$), tile pyramid servite da Cloudflare R2 (`maps/{mapId}/{z}/{y}/{x}.jpg`) e **Floor Switcher** nativo per cambiare piano in-place (es. Stella Montis L1/L2, Blue Gate Underground) senza perdere zoom né posizione.
- **Criteri di accettazione:**
  - Pan e pinch-to-zoom fluidi su mobile e desktop; zero tile pesanti nel bundle o in `public/`.

#### #N60 · Layer POI (49.962 Marker), Clustering, Filtri & Collegamento Stash/Quest
- **Milestone:** `0.3.0` · **Dipende da:** `#N59`, `#N02`
- **Riferimenti:** `#170`, `docs/specs/mappe-interattive.md`, `catalog_map_pois`
- **Descrizione:** Caricare i POI filtrati per mappa/piano da Postgres (con Edge Cache), aggiungere clustering dinamico per livello di zoom, filtri per categoria/aree di loot e collegamento bidirezionale con Stash e Quest Tracker (clicca su una quest o su un materiale e visualizza i POI pertinenti sulla mappa).
- **Criteri di accettazione:**
  - Rendering fluido senza freeze DOM anche sulle mappe più dense.

#### #N61 · Pin Posizione Giocatore, Radar POI Vicini & Spawn Tips Visivi
- **Milestone:** `0.3.0` · **Dipende da:** `#N60`
- **Riferimenti:** `#167`, `#59`
- **Descrizione:** Aggiungere la possibilità di piazzare un pin giocatore sulla mappa con radar dei POI vicini entro un raggio configurabile (`#167`), e integrare le schede visive **Spawn Tips** (*"Dove trovo questo oggetto"*, `#59`) con screenshot in-game/mappa collegabili dai dettagli oggetto e dalle mappe.
- **Criteri di accettazione:**
  - Filtro istantaneo dei POI nel raggio attorno al pin e consultazione rapida degli Spawn Tips.

#### #N62 · Pianificazione Itinerari Tattici & Waypoint su Mappa
- **Milestone:** `0.3.0` · **Dipende da:** `#N60`, `#N33`
- **Riferimenti:** `#118`, `docs/specs/mappe-interattive.md`
- **Descrizione:** Implementare la creazione di itinerari tattici sulla mappa distinguendo **Waypoints fissi** (quest/obiettivi) da **Hotspots RNG**, con gesture long-press/drag per aggiungere/spostare tappe, riordino via `@dnd-kit` in bottom drawer parziale (con compensazione automatica del viewport mappa) e calcolo percorso ottimizzato (TSP con vincoli DAG).
- **Criteri di accettazione:**
  - Il drawer inferiore non copre i waypoint selezionati grazie al `panBy` compensativo della mappa.

#### #N63 · Condizioni Mappe & Eventi Live (`/live`)
- **Milestone:** `0.3.0` · **Dipende da:** `#N59`, `#N02`
- **Riferimenti:** `#55`, `docs/specs/architettura-pagine-e-navigazione.md`
- **Descrizione:** Creare la vista `/live` (e widget di stato sulle mappe) per mostrare condizioni ambientali attive ed eventi live multi-regione con caching 24h lato server e preferenze notifiche/filtri utente.
- **Criteri di accettazione:**
  - Dati eventi serviti con cache server-side senza chiamate dirette dal client alle API upstream.

---

### Skill Tree (`/skills`, `/skills/[id]`)

#### #N64 · Skill Tree Interattivo (`/skills`, `/skills/[id]`) & `MilestoneModal` i18n
- **Milestone:** `0.3.0` · **Dipende da:** `#N15`, `#N24`, `#N07`
- **Riferimenti:** `#62`, `#89`, `#189`, `docs/3_BACKLOG.md` (`MilestoneModal` i18n), `src/engine/skills.ts`
- **Descrizione:** Implementare il canvas vettoriale a tridente (45 nodi su 3 rami: *Condizionamento*, *Mobilità*, *Sopravvivenza*) con pan/zoom fluido, soglie autentiche (10/30/40 SP), guardia DAG su decremento, budget 76 + 0–15 SP extra + Sandbox, dettaglio nodo in `Drawer` e `MilestoneModal` in `BottomSheet` **completamente internazionalizzata (`it`/`en`)** e adattiva 2–3 colonne tra 640px e 767px (risolvendo il debito di `3_BACKLOG.md`).
- **Criteri di accettazione:**
  - Zero testi hardcoded in italiano in `MilestoneModal`; stato allocazioni sincronizzato con Neon DB.

---

## Milestone `1.0.0` — Admin, Condivisione, Telemetria & Lancio Pubblico

### Backoffice `/admin`

#### #N65 · Area Riservata `/admin`, Guard Ruoli & Fallback Pipeline Dati
- **Milestone:** `1.0.0` · **Dipende da:** `#N04`, `#N06`, `#N08`
- **Riferimenti:** `#65`, `#97`, `docs/specs/architettura-pagine-e-navigazione.md`
- **Descrizione:** Creare il layout protetto `(admin)` accessibile solo ad utenti con ruolo `admin` su Neon/Better-Auth: dashboard di controllo stato dataset/seed, stato storage R2, trigger/monitoraggio pipeline sync con fallback automatico sulle fonti secondarie (`#97`).
- **Criteri di accettazione:**
  - Utenti non admin ricevono `403`/`404` sia sulle pagine sia sulle Server Actions/API di `/admin`.

#### #N66 · Gestione `/admin/overrides`, `/admin/translations`, Scaffale & Editor Quest
- **Milestone:** `1.0.0` · **Dipende da:** `#N65`, `#N05`
- **Riferimenti:** `#45`, `#76`, `#149`, `DevSyncPage`, `DevOverridesPage`, `DevTranslationsPage`
- **Descrizione:** Portare in `/admin` gli strumenti editoriali essenziali sul nuovo DB: gestione override catalogo e riconciliazione `upstream_ids` (`/admin/overrides`), editor traduzioni multi-lingua (`/admin/translations`), gestione Scaffale anomalie (`sync-shelf`), editor visuale albero dipendenze delle quest (`#76`) e moderazione eventuali POI/Spawn Tips UGC.
- **Criteri di accettazione:**
  - Le modifiche approvate in `/admin` aggiornano direttamente le tabelle `catalog_*` o generano patch pulite.

#### #N67 · Sanitizzazione Progressi al Cambio Catalogo & Drawer Notifiche Utente
- **Milestone:** `1.0.0` · **Dipende da:** `#N66`, `#N10`
- **Riferimenti:** `#182`
- **Descrizione:** Quando un aggiornamento catalogo/liste modifica requisiti, livelli o depreca entità (`is_deprecated`), eseguire una sanitizzazione sicura dei progressi utente senza perdere dati validi e informare il giocatore tramite un discreto drawer/centro notifiche delle variazioni applicate al proprio profilo.
- **Criteri di accettazione:**
  - Nessun crash client o stato corrotto dopo l'aggiornamento di una lista o l'aggiunta di un livello.

---

### Condivisione, Calcolatori, Onboarding & Polish Finale

#### #N68 · Condivisione Liste & Progetti via Link (`/share/[token]`) con SSR Open Graph
- **Milestone:** `1.0.0` · **Dipende da:** `#N34`, `#N02`
- **Riferimenti:** `docs/specs/condivisione-liste-link.md`, `#25`, `user_custom_lists.is_shared`
- **Descrizione:** Implementare la generazione di link di condivisione (`share_token` UUID) per liste custom e configurazioni, pagina pubblica `/share/[token]` renderizzata SSR con meta-tag Open Graph dinamici (anteprime ricche su Discord/social) e pulsante «Importa nel mio rifugio» che crea una copia indipendente sul profilo dell'utente.
- **Criteri di accettazione:**
  - Link leggibili anche da utenti guest senza login; anteprima Discord mostra titolo e riepilogo materiali.

#### #N69 · Condivisione Build Skill Tree via Link (`/skills/share/[token]`)
- **Milestone:** `1.0.0` · **Dipende da:** `#N64`, `#N68`
- **Riferimenti:** `#98`
- **Descrizione:** Permettere di condividere una build completa dello Skill Tree tramite URL dedicato/token con rendering in sola lettura, conteggio punti per ramo, meta-tag Open Graph dinamici e pulsante «Applica / Clona nel mio Skill Tree».
- **Criteri di accettazione:**
  - La build condivisa si apre istantaneamente senza sovrascrivere la build personale finché l'utente non conferma l'import.

#### #N70 · Sezione Calcolatori Deterministici (`/calculators`)
- **Milestone:** `1.0.0` · **Dipende da:** `#N25`, `#N57`, `#N07`
- **Riferimenti:** `#168`, `docs/specs/architettura-pagine-e-navigazione.md`
- **Descrizione:** Implementare `/calculators` con strumenti deterministici (senza AI) per ottimizzare gli slot dello Stash, calcolare la convenienza riciclo vs vendita/acquisto dai commercianti e stimare i materiali prioritari da tenere o riciclare in base ai fabbisogni attivi del profilo.
- **Criteri di accettazione:**
  - Tutti i calcoli basati sui moduli puri di `packages/engine/` e coperti da unit test.

#### #N71 · Role Maker (`/role-maker`) — Meccaniche, UI & Revisione Contenuti
- **Milestone:** `1.0.0` · **Dipende da:** `#N21`, `#N38`
- **Riferimenti:** `#23`, `#33`, `#37`, `#101`, `RoleMakerModal`
- **Descrizione:** Portare e rifinire il Role Maker nella rotta dedicata `/role-maker`: randomizer di archetipi, biografia, tratti, fobie, regole operative in-raid, condizioni di vittoria e loadout coerenti con il gameplay attuale (`#37`), persistenza `activePersonalityId` su profilo e strumenti admin per revisionare i testi/lore (`#101`).
- **Criteri di accettazione:**
  - Vincoli di loadout allineati agli item reali di `catalog_items`.

#### #N72 · Tour Onboarding Interattivo & Sezione Guide (`/guides`, `/guides/[slug]`)
- **Milestone:** `1.0.0` · **Dipende da:** `#N26`, `#N32`, `#N52`
- **Riferimenti:** `#20`, `#100`, `docs/specs/architettura-pagine-e-navigazione.md`, `docs/specs/gameplay-tips-and-strategies.md`
- **Descrizione:** Implementare il tour guidato interattivo al primo accesso (Stash → Banchi/Liste → Pianificazione Raid, saltabile e riavviabile da Impostazioni) e la sezione redazionale `/guides` (MDX/contenuti strutturati con widget dinamici collegati allo stato del giocatore, assorbendo i suggerimenti in-app `#100`).
- **Criteri di accettazione:**
  - Il tour non blocca mai l'uso dell'app su mobile e rispetta `reduced-motion`.

#### #N73 · Telemetria First-Party Cookieless, View Transitions & Audit Pre-Lancio (`1.0.0`)
- **Milestone:** `1.0.0` · **Dipende da:** `#N54`, `#N68`, `#N72`
- **Riferimenti:** `#27`, `#66`, `#67`, `docs/specs/lavagna-tattica-desktop-tech-spec.md`
- **Descrizione:** Implementare la telemetria first-party cookieless via Route Handlers verso Neon (tassonomia eventi `#67`, inclusa telemetria d'uso della Lavagna Tattica Desktop), abilitare View Transitions sulle transizioni chiave (`#27`), verificare copertura test DOM/E2E ed eseguire audit finale pre-lancio su accessibilità (WCAG AA), SEO, performance (LCP/INP) e conformità legale.
- **Criteri di accettazione:**
  - Zero cookie di tracciamento terze parti; Lighthouse Performance/Accessibility ≥95 su mobile e desktop.

---

## Milestone `Backlog` — Evoluzioni Post-1.0 (`1.x` / `2.x`)

#### #N74 · Supporto PWA Completo (Manifest, Service Worker & Installabilità)
- **Milestone:** `Backlog` · **Dipende da:** `#N10`, `#N73`
- **Riferimenti:** `#29`
- **Descrizione:** Aggiungere Web App Manifest completo, icone mascherabili e Service Worker per installazione su iOS/Android/Desktop e caching offline resiliente dell'app shell.

#### #N75 · Voto Community su Valore & Meta degli Oggetti
- **Milestone:** `Backlog` · **Dipende da:** `#N08`, `#N70`
- **Riferimenti:** `#172`
- **Descrizione:** Consentire agli utenti autenticati di votare utilità/meta degli oggetti per alimentare segnali aggregati nei calcolatori Stash e nelle schede catalogo.

#### #N76 · Role Maker Micro-App Autonoma su Sottodominio Dedicato
- **Milestone:** `Backlog` · **Dipende da:** `#N71`
- **Riferimenti:** `#38`
- **Descrizione:** Esporre il Role Maker anche come esperienza pubblica standalone su sottodominio dedicato con link rapidi di condivisione build/ruolo.

#### #N77 · Wrapper Mobile Nativo (Capacitor / Expo)
- **Milestone:** `Backlog` · **Dipende da:** `#N74`
- **Riferimenti:** `#40`
- **Descrizione:** Valutare e impacchettare un wrapper nativo iOS/Android per distribuzione store e integrazioni native avanzate (es. notifiche push eventi live).
