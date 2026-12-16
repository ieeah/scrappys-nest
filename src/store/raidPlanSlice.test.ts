import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from './index';
import { getRaidPlanTargetStatus, isRaidActionCompleted, raidActionSourceKey } from '@/engine/raidPlan';

describe('raidPlanSlice — allineamento Stash <-> Raid', () => {
  beforeEach(() => {
    useAppStore.setState((s) => ({
      ...s,
      inventory: {},
      raidPlan: {
        isRaidRunning: false,
        actions: [],
        items: [],
        updatedAt: Date.now(),
      },
    }));
  });

  it('1. Item aggiunto ex novo nel Raid (!fromStash): syncRaidWithStash non lo modifica né lo rimuove', () => {
    const store = useAppStore.getState();
    store.addRaidItem('elephant-obelisk', 10);

    let items = useAppStore.getState().raidPlan.items;
    expect(items).toHaveLength(1);
    expect(items[0].fromStash).toBeUndefined();
    expect(items[0].targetQuantity).toBe(10);

    // Anche se lo Stash cambia o non richiede quell'item, syncRaidWithStash lo lascia intatto
    useAppStore.getState().syncRaidWithStash();
    items = useAppStore.getState().raidPlan.items;
    expect(items).toHaveLength(1);
    expect(items[0].targetQuantity).toBe(10);
  });

  it('2. Item aggiunto dallo Stash (fromStash: true): si riallinea quando cambia lo Stash', () => {
    const store = useAppStore.getState();
    const totalReq = store.getTotalRequiredMaterials();
    const firstRequiredId = Object.keys(totalReq)[0];
    const reqQty = totalReq[firstRequiredId];
    expect(reqQty).toBeGreaterThan(2);

    store.addRaidItem(firstRequiredId, reqQty, { fromStash: true });
    expect(useAppStore.getState().raidPlan.items[0].fromStash).toBe(true);
    expect(useAppStore.getState().raidPlan.items[0].stashBaseTarget).toBe(reqQty);

    // Simula che nello Stash siano stati aggiunti 2 pezzi
    useAppStore.setState((s) => ({
      inventory: { ...s.inventory, [firstRequiredId]: 2 },
    }));

    useAppStore.getState().syncRaidWithStash();
    const synced = useAppStore.getState().raidPlan.items[0];
    expect(synced.targetQuantity).toBe(reqQty - 2);
    expect(synced.stashBaseTarget).toBe(reqQty - 2);
  });

  it('3. Caso misto: aggiunto dallo Stash (reqQty), aumentato manualmente (+5 nel Raid), poi Stash coperto di 2 -> preserva il +5', () => {
    const store = useAppStore.getState();
    const totalReq = store.getTotalRequiredMaterials();
    const itemId = Object.keys(totalReq)[0];
    const reqQty = totalReq[itemId];

    store.addRaidItem(itemId, reqQty, { fromStash: true });
    const raidItemId = useAppStore.getState().raidPlan.items[0].id;

    // Utente modifica manualmente il target nel Raid a reqQty + 5
    useAppStore.getState().updateRaidItemTarget(raidItemId, reqQty + 5);

    // Poi nello Stash aggiunge 2 unità
    useAppStore.setState((s) => ({
      inventory: { ...s.inventory, [itemId]: 2 },
    }));

    useAppStore.getState().syncRaidWithStash();
    const synced = useAppStore.getState().raidPlan.items[0];
    expect(synced.targetQuantity).toBe(reqQty - 2 + 5);
    expect(synced.stashBaseTarget).toBe(reqQty - 2);
    expect(synced.fromStash).toBe(true);
  });

  it('4. Caso misto 2: Stash coperto al 100%, ma nel Raid cerano +5 extra manuali -> restano i 5 extra e fromStash diventa false', () => {
    const store = useAppStore.getState();
    const totalReq = store.getTotalRequiredMaterials();
    const itemId = Object.keys(totalReq)[0];
    const reqQty = totalReq[itemId];

    store.addRaidItem(itemId, reqQty, { fromStash: true });
    const raidItemId = useAppStore.getState().raidPlan.items[0].id;
    useAppStore.getState().updateRaidItemTarget(raidItemId, reqQty + 5);

    // Stash copre tutto il fabbisogno
    useAppStore.setState((s) => ({
      inventory: { ...s.inventory, [itemId]: reqQty },
    }));

    useAppStore.getState().syncRaidWithStash();
    const synced = useAppStore.getState().raidPlan.items[0];
    expect(synced.targetQuantity).toBe(5);
    expect(synced.fromStash).toBe(false);
    expect(synced.stashBaseTarget).toBeUndefined();
  });

  it('5. applyRaidPlanToStash: aggiunge trovati allo Stash, scala targetQuantity e stashBaseTarget, resetta foundQuantity a 0', () => {
    const store = useAppStore.getState();
    const totalReq = store.getTotalRequiredMaterials();
    const itemId = Object.keys(totalReq)[0];
    const reqQty = totalReq[itemId];

    store.addRaidItem(itemId, reqQty, { fromStash: true });
    const raidItemId = useAppStore.getState().raidPlan.items[0].id;

    useAppStore.getState().setRaidItemFoundQuantity(raidItemId, 2);
    useAppStore.getState().applyRaidPlanToStash();

    const state = useAppStore.getState();
    expect(state.inventory[itemId]).toBe(2);
    expect(state.raidPlan.items[0].foundQuantity).toBe(0);
    expect(state.raidPlan.items[0].targetQuantity).toBe(Math.max(1, reqQty - 2));
    expect(state.raidPlan.items[0].stashBaseTarget).toBe(Math.max(0, reqQty - 2));
  });

  it('6. applyRaidPlanToStash non tocca né scala un item non richiesto dallo Stash', () => {
    const store = useAppStore.getState();
    store.addRaidItem('elephant-obelisk', 10);
    const id = useAppStore.getState().raidPlan.items[0].id;
    useAppStore.getState().setRaidItemFoundQuantity(id, 3);

    useAppStore.getState().applyRaidPlanToStash();
    const item = useAppStore.getState().raidPlan.items[0];
    expect(item.targetQuantity).toBe(10);
    expect(item.foundQuantity).toBe(3);
  });

  it('7. ignoreStashDiff salva lo snapshot ignorato e syncRaidWithStash lo pulisce', () => {
    const store = useAppStore.getState();
    store.ignoreStashDiff({ fabric: 10 });
    expect(useAppStore.getState().raidPlan.ignoredStashSnapshot).toEqual({ fabric: 10 });

    store.syncRaidWithStash();
    expect(useAppStore.getState().raidPlan.ignoredStashSnapshot).toBeUndefined();
  });
});

describe('raidPlanSlice — aggiunta da Stash, banchi, progetti e liste (#187, #188)', () => {
  const source = { listId: 'expedition-damage', level: 1, actionId: 'a1' };

  beforeEach(() => {
    useAppStore.setState((s) => ({
      ...s,
      inventory: {},
      checkedActions: {},
      raidPlan: { isRaidRunning: false, actions: [], items: [], updatedAt: Date.now() },
    }));
  });

  it('addRaidAction con source non crea duplicati', () => {
    useAppStore.getState().addRaidAction('Recupera la batteria', source);
    useAppStore.getState().addRaidAction('Recupera la batteria', source);
    const { actions } = useAppStore.getState().raidPlan;
    expect(actions).toHaveLength(1);
    expect(actions[0].source).toEqual(source);
  });

  it('le azioni spot senza source restano indipendenti', () => {
    useAppStore.getState().addRaidAction('Promemoria');
    useAppStore.getState().addRaidAction('Promemoria');
    expect(useAppStore.getState().raidPlan.actions).toHaveLength(2);
  });

  it('ensureRaidItem aggiunge la quantità mancante una sola volta', () => {
    useAppStore.getState().ensureRaidItem('metal-parts', 7);
    useAppStore.getState().ensureRaidItem('metal-parts', 7);
    const { items } = useAppStore.getState().raidPlan;
    expect(items).toHaveLength(1);
    expect(items[0].targetQuantity).toBe(7);
    expect(items[0].fromStash).toBeUndefined();
  });

  it('il completamento di un\'azione collegata vive in checkedActions (bidirezionale)', () => {
    useAppStore.setState({
      currentLevels: { 'expedition-damage': 0 },
    });
    useAppStore.getState().addRaidAction('Azione', source);
    const planned = useAppStore.getState().raidPlan.actions[0];
    expect(isRaidActionCompleted(planned, useAppStore.getState().checkedActions)).toBe(false);

    // spunta dal Piano Raid -> si riflette nella lista
    useAppStore.getState().toggleRaidAction(planned.id);
    const key = raidActionSourceKey(source);
    expect(useAppStore.getState().checkedActions[key]).toBe(true);
    expect(isRaidActionCompleted(planned, useAppStore.getState().checkedActions)).toBe(true);
    expect(useAppStore.getState().raidPlan.actions[0].completed).toBe(false);

    // spunta dalla lista -> si riflette nel Piano Raid
    useAppStore.getState().toggleAction(source.listId, source.level, source.actionId);
    expect(isRaidActionCompleted(planned, useAppStore.getState().checkedActions)).toBe(false);
  });

  it('resetRaidPlanProgress non tocca lo stato delle azioni collegate', () => {
    useAppStore.setState({ checkedActions: { [raidActionSourceKey(source)]: true } });
    useAppStore.getState().addRaidAction('Azione', source);
    useAppStore.getState().addRaidAction('Spot');
    const spotId = useAppStore.getState().raidPlan.actions[1].id;
    useAppStore.getState().toggleRaidAction(spotId);
    useAppStore.getState().resetRaidPlanProgress();
    expect(useAppStore.getState().checkedActions[raidActionSourceKey(source)]).toBe(true);
    expect(useAppStore.getState().raidPlan.actions[1].completed).toBe(false);
  });

  it('applyRaidPlanToStash rimuove le azioni collegate già spuntate nella lista', () => {
    useAppStore.setState({ checkedActions: { [raidActionSourceKey(source)]: true } });
    useAppStore.getState().addRaidAction('Azione', source);
    useAppStore.getState().addRaidAction('Ancora da fare', { ...source, actionId: 'a2' });
    useAppStore.getState().applyRaidPlanToStash();
    const { actions } = useAppStore.getState().raidPlan;
    expect(actions.map(a => a.source?.actionId)).toEqual(['a2']);
  });

  it('getRaidPlanTargetStatus: oggetti (ignora quantità 0) e azioni', () => {
    const plan = { items: [], actions: [] as ReturnType<typeof useAppStore.getState>['raidPlan']['actions'] };
    const itemsTarget = {
      kind: 'items' as const,
      items: [
        { itemId: 'a', quantity: 3 },
        { itemId: 'b', quantity: 0 },
        { itemId: 'c', quantity: 1 },
      ],
    };
    expect(getRaidPlanTargetStatus(itemsTarget, plan)).toEqual({ total: 2, planned: 0 });

    useAppStore.getState().ensureRaidItem('a', 3);
    const { raidPlan } = useAppStore.getState();
    expect(getRaidPlanTargetStatus(itemsTarget, raidPlan)).toEqual({ total: 2, planned: 1 });

    const actionTarget = { kind: 'action' as const, text: 'x', source };
    expect(getRaidPlanTargetStatus(actionTarget, raidPlan)).toEqual({ total: 1, planned: 0 });
    useAppStore.getState().addRaidAction('x', source);
    expect(getRaidPlanTargetStatus(actionTarget, useAppStore.getState().raidPlan)).toEqual({ total: 1, planned: 1 });
  });
});

describe('raidPlanSlice — pulizia delle azioni di lista non più completabili', () => {
  it('eliminando una lista custom escono dal piano le sue azioni collegate, non le altre', () => {
    const custom = { id: 'custom-x', type: 'custom', levels: [], maxLevel: 0 };
    useAppStore.setState((s) => ({
      ...s,
      customLists: [custom as never],
      raidPlan: {
        isRaidRunning: false,
        items: [],
        updatedAt: 1,
        actions: [
          { id: 'a', text: 'Collegata', completed: false, createdAt: 1, source: { listId: 'custom-x', level: 1, actionId: 'z' } },
          { id: 'b', text: 'Spot', completed: false, createdAt: 1 },
        ],
      },
    }));
    useAppStore.getState().deleteCustomList('custom-x');
    expect(useAppStore.getState().raidPlan.actions.map((a) => a.id)).toEqual(['b']);
  });
});

