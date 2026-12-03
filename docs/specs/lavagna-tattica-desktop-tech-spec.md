# Specifica Tecnica: Lavagna Tattica Desktop (Pannelli Flessibili & Widget)

Specifica tecnica per l'architettura della feature **Lavagna Tattica (Raid Planning)** per la versione Desktop di *Scrappy's Nest* (Next.js & Supabase).

---

## 1. Obiettivo & Perimetro

Costruire una lavagna tattica interattiva Desktop suddivisa in tre fasi cronologiche distinte del raid, consentendo all'utente di riorganizzare liberamente la disposizione e le dimensioni dei pannelli via splitter trascinabili e drag-and-drop:

1. **Briefing Pre-Raid**: selezione mappa, quests/contratti, equipaggiamento/chiavi necessarie, definizione percorsi e obiettivi.
2. **In-Raid**: consultazione immediata e *glanceable* (mappa tattica, checklist azioni a tocco rapido, card oggetti da cercare/estrarre).
3. **Debriefing Post-Raid**: registrazione bottino estratto, spunta azioni completate e commit/consolidamento verso inventario e progressi globali.

> **Vincolo di perimetro**: Questa architettura a pannelli divisibili si applica specificamente al viewport Desktop. Su mobile la visualizzazione adotta un layout lineare a schede/drawer verticali.

---

## 2. Strutture Dati Coinvolte (`src/engine/tactical/types.ts`)

Conformemente alle regole di progetto, tutte le definizioni adottano `type` (nessuna `interface`).

```ts
export type TacticalPhase = 'briefing' | 'in_raid' | 'debriefing';

export type SplitDirection = 'horizontal' | 'vertical';

export type LeafNode = {
  type: 'leaf';
  id: string;
  widgetId: string;
};

export type SplitNode = {
  type: 'split';
  id: string;
  direction: SplitDirection;
  sizes: number[];
  children: LayoutNode[];
};

export type LayoutNode = SplitNode | LeafNode;

export type TacticalWidgetDefinition = {
  id: string;
  phase: TacticalPhase;
  titleKey: string;
  descriptionKey: string;
  defaultSlotId: string;
  component: React.ComponentType;
};

export type TacticalProfileLayout = {
  id: string;
  name: string;
  updatedAt: string;
  layouts: Record<TacticalPhase, LayoutNode>;
};

export type TacticalLayoutStoreState = {
  activeProfileId: string;
  profiles: Record<string, TacticalProfileLayout>;
  swapWidgets: (phase: TacticalPhase, sourceWidgetId: string, targetSlotId: string) => void;
  updateSizes: (phase: TacticalPhase, splitNodeId: string, sizes: number[]) => void;
  resetPhaseLayout: (phase: TacticalPhase) => void;
  exportProfile: (profileId: string) => string;
  importProfile: (jsonString: string) => boolean;
};
```

---

## 3. Firme e Interfacce Principali

### 3.1 Motore di Albero Layout (`src/engine/tactical/layoutTree.ts`)

```ts
/**
 * Scambia il widget presente nello slot di destinazione con il widget sorgente.
 * Se il widget sorgente si trovava già in un altro slot dello stesso albero, i due widget si invertono.
 */
export type SwapWidgetInTreeFn = (
  root: LayoutNode,
  sourceWidgetId: string,
  targetSlotId: string
) => LayoutNode;

/**
 * Aggiorna le proporzioni percentuali di uno split node dato il suo ID.
 */
export type UpdateSplitSizesFn = (
  root: LayoutNode,
  splitNodeId: string,
  sizes: number[]
) => LayoutNode;

/**
 * Trova ricorsivamente tutti i widgetId attualmente visibili nell'albero.
 */
export type GetActiveWidgetsInTreeFn = (root: LayoutNode) => string[];
```

### 3.2 Componenti Core

* **`TacticalBoardView`** (`src/features/tactical/TacticalBoardView.tsx`):
  ```ts
  export type TacticalBoardViewProps = {
    phase: TacticalPhase;
  };
  ```
  Gestisce la toolbar superiore (cambio fase, reset layout, switch/import profilo) e il contenitore a tutto schermo.

* **`PanelNodeRenderer`** (`src/features/tactical/PanelNodeRenderer.tsx`):
  ```ts
  export type PanelNodeRendererProps = {
    node: LayoutNode;
    phase: TacticalPhase;
    onSwap: (sourceWidgetId: string, targetSlotId: string) => void;
    onResize: (splitId: string, sizes: number[]) => void;
  };
  ```
  Renderizza ricorsivamente `PanelGroup` e `PanelResizeHandle` (da `react-resizable-panels`) o il foglio `LeafPanel`.

* **`LeafPanel`** (`src/features/tactical/LeafPanel.tsx`):
  ```ts
  export type LeafPanelProps = {
    leaf: LeafNode;
    phase: TacticalPhase;
    onSwap: (sourceWidgetId: string, targetSlotId: string) => void;
  };
  ```
  Applica la classe CSS `@container`, l'header trascinabile (HTML5 Drag & Drop) e racchiude il widget in un `ErrorBoundary`.

---

## 4. File da Creare o Modificare

### File da Creare
1. `src/engine/tactical/types.ts`: modelli TypeScript per nodi albero, fasi e profili di layout.
2. `src/engine/tactical/layoutTree.ts`: funzioni pure per navigazione, resize e swap dei nodi nell'albero.
3. `src/engine/tactical/defaultLayouts.ts`: configurazioni di layout predefinite per Briefing, In-Raid e Debriefing.
4. `src/features/tactical/store/useTacticalLayoutStore.ts`: store Zustand persistito con profili personalizzabili.
5. `src/features/tactical/components/TacticalBoardView.tsx`: pagina/container desktop della lavagna tattica.
6. `src/features/tactical/components/PanelNodeRenderer.tsx`: renderer ricorsivo basato su `react-resizable-panels`.
7. `src/features/tactical/components/LeafPanel.tsx`: contenitore slot con header drag handle e `@container`.
8. `src/features/tactical/registry.ts`: catalogo dei widget tattici registrati.
9. `src/features/tactical/widgets/`: cartella per i singoli componenti widget (Mappa, Checklist, Item Targets, Debrief, Loadout).

### File da Modificare
1. `package.json`: aggiunta dipendenza `react-resizable-panels`.
2. `src/locales/it.ts` e `src/locales/en.ts`: etichette localizzate per sezioni, controlli layout e widget.
3. `AGENTS.md`: censimento della specifica tecnica nei layered docs.

---

## 5. Trade-off e Scelte Architetturali

| Approccio | Valutazione | Motivazione della Scelta |
|---|---|---|
| **Pannelli Adiacenti con Splitter (`react-resizable-panels`)** | **Selezionato (Raccomandato)** | Zero spazi vuoti, riempimento 100% dell'area desktop, ridimensionamento fluido e compatibile con React 19 / SSR. |
| Griglia Libera a Coordinate $X/Y$ (`react-grid-layout`) | *Scartato* | Genera buchi antiestetici tra i pannelli; richiede calcoli di collisione complessi e continuo riallineamento manuale. |
| Docker a schede tipo IDE pesante (`dockview` / GoldenLayout) | *Scartato* | Curva di apprendimento eccessiva per l'utente finale, bundle size considerevole e complessità superflua rispetto a un layout a tiling fisso. |
| Media Queries standard per i Widget | *Scartato* | Le media query leggono solo la larghezza del viewport globale, fallendo quando un widget viene ridimensionato dentro uno slot stretto su uno schermo largo 4K. |
| **CSS Container Queries (`@container`)** | **Selezionato** | Permette a ogni widget di cambiare layout interno (flex-row vs flex-col, densità dati) in base alle dimensioni effettive del proprio slot. |

---

## 6. Piano di Verifica & Test

1. **Test Unitari su `layoutTree.ts`**:
   * Verifica che lo swap di due widget tra slot foglia mantenga intatta la struttura delle percentuali `sizes`.
   * Verifica che l'aggiornamento dei `sizes` rispetti la somma delle quote percentuali.
2. **Test di Comportamento UI**:
   * Drag & drop dell'header del widget da uno slot a un altro: inversione immediata dei componenti senza flickering.
   * Trascinamento dello splitter: ridimensionamento simultaneo e reattività dei widget interni tramite `@container`.
   * Reset del layout: ripristino istantaneo dello schema di default per la fase attiva.
3. **Persistenza & Sanity**:
   * Ricaricamento pagina: mantenimento delle proporzioni e della disposizione salvata nel profilo.
   * Export / Import JSON del profilo senza perdita di nodi o ID orfani.
