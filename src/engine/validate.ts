import { DEFAULT_PASS_TRACKS, isExpedition } from './lists';
import type { CompletedRewardPass, LevelRequirement, PassTrackDef, ActionContext, ActionStep, ActionTranslation, CarryItem, CheckboxAction, ItemRequirement, List, ListBase, ListLevel, ListTranslation, ListType, Profile, Reward, TieredAction, RaidPlanState, RaidAction, RaidItem } from '@/types';

/**
 * Runtime validation / sanitization at the deserialization boundary.
 *
 * Everything that enters the app from an untrusted source — localStorage (which the user, an
 * extension, or another tab can tamper with) and imported JSON files — passes through here before
 * touching the store. Hand-rolled guards (no dependency: same zero-lockfile-risk rationale as cn()).
 *
 * Policy: be lenient on load (drop bad entries, keep the good ones so a partially-corrupt profile
 * still opens) and structurally strict on import (reject a malformed file wholesale, but sanitize
 * its contents). The same guards will validate remote sync payloads later.
 */

// ── primitives ──────────────────────────────────────────────────────────────

export const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Finite number ≥ min (default 0), else null. */
const asNonNegInt = (v: unknown, min = 0): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.floor(v) : null;

const asNonEmptyString = (v: unknown): string | null =>
  typeof v === 'string' && v.length > 0 ? v : null;

// ── record sanitizers (keep only valid entries) ──────────────────────────────

/** `Record<string, number>` keeping finite values ≥ 0 (inventory, currentLevels). */
export const sanitizeNumberRecord = (v: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (!isObject(v)) return out;
  for (const [k, val] of Object.entries(v)) {
    const n = asNonNegInt(val);
    if (n !== null) out[k] = n;
  }
  return out;
};

/** `Record<string, number[]>` keeping arrays of finite ints ≥ 0 (targetLevels). */
export const sanitizeNumberArrayRecord = (v: unknown): Record<string, number[]> => {
  const out: Record<string, number[]> = {};
  if (!isObject(v)) return out;
  for (const [k, val] of Object.entries(v)) {
    if (!Array.isArray(val)) continue;
    const nums = val.map(n => asNonNegInt(n)).filter((n): n is number => n !== null);
    out[k] = nums;
  }
  return out;
};

/** `Record<string, boolean>` keeping boolean values (activeModules). */
export const sanitizeBoolRecord = (v: unknown): Record<string, boolean> => {
  const out: Record<string, boolean> = {};
  if (!isObject(v)) return out;
  for (const [k, val] of Object.entries(v)) {
    if (typeof val === 'boolean') out[k] = val;
  }
  return out;
};

export const sanitizeStringArray = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : [];

// ── domain shapes ────────────────────────────────────────────────────────────

// Legacy rewards were free text ({ label }): without an itemId they can't be represented
// anymore and are dropped on import/load.
const validateReward = (v: unknown): Reward | null => {
  if (!isObject(v)) return null;
  const itemId = asNonEmptyString(v.itemId);
  if (itemId === null) return null;
  const quantity = asNonNegInt(v.quantity, 1);
  const track = asNonEmptyString(v.track);
  return { itemId, quantity: quantity !== null && quantity > 0 ? quantity : 1, ...(track !== null ? { track } : {}) };
};

/** Tracce di un pass: id e nome obbligatori, id univoci; senza tracce valide il pass non è utilizzabile. */
const validatePassTracks = (v: unknown): PassTrackDef[] => {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const tracks: PassTrackDef[] = [];
  for (const raw of v) {
    if (!isObject(raw)) continue;
    const id = asNonEmptyString(raw.id);
    const name = asNonEmptyString(raw.name);
    if (id === null || name === null || seen.has(id)) continue;
    seen.add(id);
    const track: PassTrackDef = { id, name };
    if (raw.locked === true) track.locked = true;
    if (isObject(raw.translations)) {
      const translations: Record<string, { name?: string }> = {};
      for (const [lang, tr] of Object.entries(raw.translations)) {
        const trName = isObject(tr) ? asNonEmptyString(tr.name) : null;
        if (trName !== null) translations[lang] = { name: trName };
      }
      if (Object.keys(translations).length > 0) track.translations = translations;
    }
    tracks.push(track);
  }
  return tracks;
};

const validateRewardsArray = (v: unknown): Reward[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const rewards = v.map(validateReward).filter((r): r is Reward => r !== null);
  return rewards.length > 0 ? rewards : undefined;
};

/** Mappe richieste e oggetti da portare (campi opzionali di azioni e step): copia solo quelli validi. */
const applyActionContext = (v: Record<string, unknown>, out: ActionContext): void => {
  if (Array.isArray(v.maps)) {
    const maps = [...new Set(v.maps.filter((m): m is string => typeof m === 'string' && m.length > 0))];
    if (maps.length > 0) out.maps = maps;
  }
  if (Array.isArray(v.carryItems)) {
    const carryItems: CarryItem[] = [];
    for (const raw of v.carryItems) {
      if (!isObject(raw)) continue;
      const itemId = asNonEmptyString(raw.itemId);
      if (itemId === null) continue;
      const quantity = asNonNegInt(raw.quantity, 1);
      carryItems.push({ itemId, quantity: quantity ?? 1 });
    }
    if (carryItems.length > 0) out.carryItems = carryItems;
  }
};

const validateRequirement = (v: unknown): ItemRequirement | null => {
  if (!isObject(v)) return null;
  const itemId = asNonEmptyString(v.itemId);
  const quantity = asNonNegInt(v.quantity);
  if (itemId === null || quantity === null) return null;
  const out: ItemRequirement = { itemId, quantity };
  const rewards = validateRewardsArray(v.rewards);
  if (rewards) out.rewards = rewards;
  return out;
};

const validateAction = (v: unknown): CheckboxAction | null => {
  if (!isObject(v)) return null;
  const id = asNonEmptyString(v.id);
  const label = asNonEmptyString(v.label);
  if (id === null || label === null) return null;
  const out: CheckboxAction = { id, label };
  if (isObject(v.translations)) {
    const translations: Record<string, ActionTranslation> = {};
    for (const [lang, tr] of Object.entries(v.translations)) {
      if (isObject(tr)) {
        const trLabel = asNonEmptyString(tr.label);
        if (trLabel !== null) {
          translations[lang] = { label: trLabel };
        }
      }
    }
    if (Object.keys(translations).length > 0) {
      out.translations = translations;
    }
  }
  const rewards = validateRewardsArray(v.rewards);
  if (rewards) out.rewards = rewards;
  applyActionContext(v, out);
  return out;
};

const validateActionStep = (v: unknown): ActionStep | null => {
  if (!isObject(v)) return null;
  const id = asNonEmptyString(v.id);
  const label = asNonEmptyString(v.label);
  if (!id || label === null) return null;
  const out: ActionStep = { id, label };
  if (isObject(v.translations)) {
    const translations: Record<string, ActionTranslation> = {};
    for (const [lang, tr] of Object.entries(v.translations)) {
      if (isObject(tr)) {
        const trLabel = asNonEmptyString(tr.label);
        if (trLabel !== null) {
          translations[lang] = { label: trLabel };
        }
      }
    }
    if (Object.keys(translations).length > 0) {
      out.translations = translations;
    }
  }
  const rewards = validateRewardsArray(v.rewards);
  if (rewards) out.rewards = rewards;
  applyActionContext(v, out);
  return out;
};

const validateTieredAction = (v: unknown): TieredAction | null => {
  if (!isObject(v)) return null;
  const id = asNonEmptyString(v.id);
  const label = asNonEmptyString(v.label);
  if (!id || label === null) return null;
  const steps = Array.isArray(v.steps)
    ? v.steps.map(validateActionStep).filter((s): s is ActionStep => s !== null)
    : [];
  const out: TieredAction = { id, label, steps };
  if (isObject(v.translations)) {
    const translations: Record<string, ActionTranslation> = {};
    for (const [lang, tr] of Object.entries(v.translations)) {
      if (isObject(tr)) {
        const trLabel = asNonEmptyString(tr.label);
        if (trLabel !== null) {
          translations[lang] = { label: trLabel };
        }
      }
    }
    if (Object.keys(translations).length > 0) {
      out.translations = translations;
    }
  }
  return out;
};

const validateLevelRequirement = (v: unknown): LevelRequirement | null => {
  if (!isObject(v)) return null;
  const listId = asNonEmptyString(v.listId);
  const level = asNonNegInt(v.level, 1);
  return listId === null || level === null ? null : { listId, level };
};

const validateLevel = (v: unknown): ListLevel | null => {
  if (!isObject(v)) return null;
  const level = asNonNegInt(v.level, 1);
  if (level === null) return null;
  const requirementItemIds = Array.isArray(v.requirementItemIds)
    ? v.requirementItemIds.map(validateRequirement).filter((r): r is ItemRequirement => r !== null)
    : [];
  const actions = Array.isArray(v.actions)
    ? v.actions.map(validateAction).filter((a): a is CheckboxAction => a !== null)
    : undefined;
  const tieredActions = Array.isArray(v.tieredActions)
    ? v.tieredActions.map(validateTieredAction).filter((a): a is TieredAction => a !== null)
    : undefined;
  const requires = Array.isArray(v.requires)
    ? v.requires.map(validateLevelRequirement).filter((r): r is LevelRequirement => r !== null)
    : [];
  const rewards = validateRewardsArray(v.rewards);
  const out: ListLevel = { level, requirementItemIds };
  if (requires.length > 0) out.requires = requires;
  if (actions && actions.length > 0) out.actions = actions;
  if (tieredActions && tieredActions.length > 0) out.tieredActions = tieredActions;
  if (rewards && rewards.length > 0) out.rewards = rewards;
  return out;
};

const LIST_TYPES: ListType[] = ['workbench', 'project', 'quest', 'custom', 'expedition', 'pass'];

const asIsoDateString = (v: unknown): string | undefined => {
  if (typeof v !== 'string' || !v) return undefined;
  const parsed = Date.parse(v);
  return Number.isNaN(parsed) ? undefined : v;
};

/** Validate a full `List` definition. Returns null if structurally unusable. */
export const validateList = (v: unknown): List | null => {
  if (!isObject(v)) return null;
  const id = asNonEmptyString(v.id);
  const name = typeof v.name === 'string' ? v.name : null;
  if (id === null || name === null) return null;

  const levels = Array.isArray(v.levels)
    ? v.levels.map(validateLevel).filter((l): l is ListLevel => l !== null)
    : [];
  if (levels.length === 0) return null;

  const maxFromLevels = Math.max(...levels.map(l => l.level));
  const maxLevel = asNonNegInt(v.maxLevel, 1) ?? maxFromLevels;

  const base: ListBase = { id, name, maxLevel, levels };
  const description = asNonEmptyString(v.description);
  if (description !== null) base.description = description;

  if (isObject(v.translations)) {
    const translations: Record<string, ListTranslation> = {};
    for (const [lang, tr] of Object.entries(v.translations)) {
      if (isObject(tr)) {
        const trName = asNonEmptyString(tr.name);
        const trDesc = asNonEmptyString(tr.description);
        if (trName !== null || trDesc !== null) {
          translations[lang] = {
            ...(trName !== null ? { name: trName } : {}),
            ...(trDesc !== null ? { description: trDesc } : {}),
          };
        }
      }
    }
    if (Object.keys(translations).length > 0) {
      base.translations = translations;
    }
  }
  // `listType` è obbligatorio: senza un tipo valido (e non custom) la lista è un banco ('workbench').
  const listType: ListType =
    v.custom === true
      ? 'custom'
      : typeof v.listType === 'string' && LIST_TYPES.includes(v.listType as ListType)
        ? (v.listType as ListType)
        : 'workbench';

  let out: List;
  switch (listType) {
    case 'custom':
      out = { ...base, listType, custom: true };
      break;
    case 'expedition': {
      out = { ...base, listType, expeditionIndex: asNonNegInt(v.expeditionIndex, 1) ?? 1 };
      if (isObject(v.damageChallenge)) {
        const validatedDamage = validateTieredAction(v.damageChallenge);
        if (validatedDamage) out.damageChallenge = validatedDamage;
      }
      break;
    }
    case 'quest': {
      out = { ...base, listType };
      const trader = asNonEmptyString(v.trader);
      if (trader !== null) out.trader = trader;
      break;
    }
    case 'pass': {
      const tracks = validatePassTracks(v.tracks);
      // Un pass senza tracce valide non ha senso: ripiega sulle due tracce di partenza.
      out = { ...base, listType, tracks: tracks.length > 0 ? tracks : DEFAULT_PASS_TRACKS.map((t) => ({ ...t })) };
      const cost = asNonNegInt(v.premiumCostTokens);
      if (cost !== null) out.premiumCostTokens = cost;
      if (typeof v.active === 'boolean') out.active = v.active;
      // Le ricompense di una traccia non dichiarata non hanno una colonna dove comparire: si scartano.
      // Quelle senza traccia (file scritti a mano) vanno alla prima, resa esplicita: riordinare le
      // tracce in seguito non ne cambia il significato.
      const trackIds = new Set(out.tracks.map((t) => t.id));
      const firstTrackId = out.tracks[0].id;
      out.levels = out.levels.map((lvl) => {
        if (!lvl.rewards) return lvl;
        const rewards = lvl.rewards
          .filter((r) => !r.track || trackIds.has(r.track))
          .map((r) => (r.track ? r : { ...r, track: firstTrackId }));
        const { rewards: _dropped, ...rest } = lvl;
        void _dropped;
        return rewards.length > 0 ? { ...rest, rewards } : rest;
      });
      break;
    }
    default:
      out = { ...base, listType };
  }
  if (v.shared === true) out.shared = true;
  if (typeof v.extractionWiped === 'boolean') out.extractionWiped = v.extractionWiped;
  if (Array.isArray(v.prerequisites)) out.prerequisites = sanitizeStringArray(v.prerequisites);
  const expirationDate = asIsoDateString(v.expirationDate);
  if (expirationDate) out.expirationDate = expirationDate;
  return out;
};

/**
 * Validates whether an expedition index is valid among a collection of expeditions.
 * Rules:
 * 1. Must be an integer >= 1
 * 2. No duplicates
 * 3. Gradual / Sequential without gaps (e.g. index 2 requires index 1, index 3 requires index 2, etc.)
 */
export function validateExpeditionIndex(
  targetIndex: number,
  currentExpeditionId: string,
  allExpeditions: List[],
): { isValid: boolean; error: string | null } {
  if (typeof targetIndex !== 'number' || !Number.isInteger(targetIndex) || targetIndex < 1) {
    return {
      isValid: false,
      error: "L'indice deve essere un numero intero maggiore o uguale a 1.",
    };
  }

  const otherExpeditions = allExpeditions.filter(isExpedition).filter(e => e.id !== currentExpeditionId);
  const otherIndices = new Set(
    otherExpeditions
      .map(e => e.expeditionIndex)
      .filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0),
  );

  if (otherIndices.has(targetIndex)) {
    return {
      isValid: false,
      error: `L'indice ${targetIndex} è già presente in un'altra spedizione (duplicato non consentito).`,
    };
  }

  for (let i = 1; i < targetIndex; i++) {
    if (!otherIndices.has(i)) {
      return {
        isValid: false,
        error: `Non puoi inserire l'indice ${targetIndex} perché l'indice ${i} non esiste. Gli indici devono essere graduali e continui (nessun salto).`,
      };
    }
  }

  return {
    isValid: true,
    error: null,
  };
}

export const validateProfile = (v: unknown): Profile | null => {
  if (!isObject(v)) return null;
  const id = asNonEmptyString(v.id);
  const name = typeof v.name === 'string' ? v.name : null;
  if (id === null || name === null) return null;
  return { id, name };
};

// ── v — schema builder ────────────────────────────────────────────────────────
//
// Mini-libreria di validazione componibile senza dipendenze esterne.
// Ogni schema espone `.parse(value, fallback)` che restituisce il valore
// validato oppure il fallback — non lancia mai. `.nullable()` e `.optional()`
// wrappano qualsiasi schema per accettare null/undefined.
//
// Policy: lenient on load — v.object valida campo per campo e fa fallback solo
// sui campi non validi, coerente con sanitizeProfileState (keep the good ones).

/** Tipo inferito da uno schema: `v.infer<typeof mySchema>`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type infer<S> = S extends Schema<any> ? ReturnType<S['_type']> : never;

abstract class Schema<T> {
  /** Usato solo per l'inferenza TypeScript — non chiamarlo a runtime. */
  abstract _type(): T;

  /** Valida `value`. Restituisce il valore validato, o `INVALID` se non valido. Mai lancia. */
  abstract _validate(value: unknown): T | typeof INVALID;

  parse(value: unknown, fallback: T): T {
    try {
      const result = this._validate(value);
      return result !== INVALID ? (result as T) : fallback;
    } catch {
      return fallback;
    }
  }

  /** Restituisce uno schema che accetta anche `null`. */
  nullable(): NullableSchema<T> {
    return new NullableSchema(this);
  }

  /** Restituisce uno schema che accetta anche `undefined`. */
  optional(): OptionalSchema<T> {
    return new OptionalSchema(this);
  }
}

/** Sentinella interna: distingue "campo non valido" da "campo validato come undefined/null". */
const INVALID = Symbol('INVALID');

class NullableSchema<T> extends Schema<T | null> {
  private readonly inner: Schema<T>;
  constructor(inner: Schema<T>) {
    super();
    this.inner = inner;
  }
  _type(): T | null { return null as T | null; }
  _validate(value: unknown): T | null | typeof INVALID {
    if (value === null) return null;
    return this.inner._validate(value) as T | null | typeof INVALID;
  }
}

class OptionalSchema<T> extends Schema<T | undefined> {
  private readonly inner: Schema<T>;
  constructor(inner: Schema<T>) {
    super();
    this.inner = inner;
  }
  _type(): T | undefined { return undefined; }
  _validate(value: unknown): T | undefined | typeof INVALID {
    if (value === undefined) return undefined;
    return this.inner._validate(value) as T | undefined | typeof INVALID;
  }
  /** Override: il fallback può essere `undefined` e il risultato valido anche. */
  parse(value: unknown, fallback: T | undefined): T | undefined {
    try {
      const result = this._validate(value);
      return result !== INVALID ? (result as T | undefined) : fallback;
    } catch {
      return fallback;
    }
  }
}

class StringSchema extends Schema<string> {
  _type(): string { return ''; }
  _validate(value: unknown): string | typeof INVALID {
    return typeof value === 'string' && value.length > 0 ? value : INVALID;
  }
}

class NumberSchema extends Schema<number> {
  private readonly min: number;
  constructor(min: number = -Infinity) {
    super();
    this.min = min;
  }
  _type(): number { return 0; }
  _validate(value: unknown): number | typeof INVALID {
    if (typeof value !== 'number' || !Number.isFinite(value)) return INVALID;
    const n = Math.floor(value);
    return n >= this.min ? n : INVALID;
  }
}

class BooleanSchema extends Schema<boolean> {
  _type(): boolean { return false; }
  _validate(value: unknown): boolean | typeof INVALID {
    return typeof value === 'boolean' ? value : INVALID;
  }
}

class LiteralSchema<T extends string | number | boolean> extends Schema<T> {
  private readonly expected: T;
  constructor(expected: T) {
    super();
    this.expected = expected;
  }
  _type(): T { return this.expected; }
  _validate(value: unknown): T | typeof INVALID {
    return value === this.expected ? this.expected : INVALID;
  }
}

class OneOfSchema<T extends string | number | boolean> extends Schema<T> {
  private readonly values: readonly T[];
  constructor(values: readonly T[]) {
    super();
    this.values = values;
  }
  _type(): T { return this.values[0]; }
  _validate(value: unknown): T | typeof INVALID {
    return this.values.includes(value as T) ? (value as T) : INVALID;
  }
}

type SchemaShape = Record<string, Schema<unknown>>;
type ShapeOutput<S extends SchemaShape> = { [K in keyof S]: ReturnType<S[K]['_type']> };

class ObjectSchema<S extends SchemaShape> extends Schema<ShapeOutput<S>> {
  private readonly shape: S;
  constructor(shape: S) {
    super();
    this.shape = shape;
  }
  _type(): ShapeOutput<S> { return {} as ShapeOutput<S>; }

  _validate(value: unknown): ShapeOutput<S> | typeof INVALID {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return INVALID;
    const obj = value as Record<string, unknown>;
    const out = {} as ShapeOutput<S>;
    for (const key of Object.keys(this.shape) as Array<keyof S>) {
      const parsed = this.shape[key]._validate(obj[key as string]);
      // Mappa INVALID → undefined come sentinella interna per il campo (gestita in parse)
      (out as Record<string, unknown>)[key as string] = parsed === INVALID ? undefined : parsed;
    }
    return out;
  }

  /** Override: fallback campo per campo (lenient). */
  parse(value: unknown, fallback: ShapeOutput<S>): ShapeOutput<S> {
    try {
      const result = this._validate(value);
      if (result === INVALID) return fallback;
      const out = {} as ShapeOutput<S>;
      for (const key of Object.keys(this.shape) as Array<keyof S>) {
        const fieldVal = (result as Record<string, unknown>)[key as string];
        (out as Record<string, unknown>)[key as string] =
          fieldVal !== undefined ? fieldVal : (fallback as Record<string, unknown>)[key as string];
      }
      return out;
    } catch {
      return fallback;
    }
  }
}

class ArraySchema<T> extends Schema<T[]> {
  private readonly item: Schema<T>;
  constructor(item: Schema<T>) {
    super();
    this.item = item;
  }
  _type(): T[] { return []; }
  _validate(value: unknown): T[] | typeof INVALID {
    if (!Array.isArray(value)) return INVALID;
    const out: T[] = [];
    for (const el of value) {
      const parsed = this.item._validate(el);
      if (parsed !== INVALID) out.push(parsed as T);
    }
    return out;
  }
}

/** Namespace del schema builder. */
export const v = {
  /** Stringa non vuota. */
  string: (): StringSchema => new StringSchema(),
  /** Numero finito, opzionalmente con soglia `min` (default: nessun limite inferiore). Floorizzato. */
  number: (opts?: { min?: number }): NumberSchema => new NumberSchema(opts?.min),
  /** Booleano esatto (`true`/`false`). */
  boolean: (): BooleanSchema => new BooleanSchema(),
  /** Letterale esatto. */
  literal: <T extends string | number | boolean>(val: T): LiteralSchema<T> => new LiteralSchema(val),
  /** Uno tra un insieme fisso di valori (union di letterali). */
  oneOf: <T extends string | number | boolean>(values: readonly T[]): OneOfSchema<T> => new OneOfSchema(values),
  /** Oggetto con schema per ciascuna chiave. Fallback campo per campo (lenient). */
  object: <S extends SchemaShape>(shape: S): ObjectSchema<S> => new ObjectSchema(shape),
  /** Array con filtraggio degli elementi non validi. */
  array: <T>(item: Schema<T>): ArraySchema<T> => new ArraySchema(item),
  /** Helper di tipo: `v.infer<typeof mySchema>` → tipo TypeScript corrispondente. */
  infer: undefined as unknown as <S>(schema: S) => S extends Schema<infer T> ? T : never,
} as const;

/** Voce dell'archivio dei pass completati: id e data obbligatori (un eventuale `name` dei salvataggi precedenti si ignora). */
export const validateCompletedRewardPass = (v: unknown): CompletedRewardPass | null => {
  if (!isObject(v)) return null;
  const id = asNonEmptyString(v.id);
  const completedAt = asIsoDateString(v.completedAt);
  if (id === null || completedAt === undefined) return null;
  return { id, completedAt };
};

export const validateRaidAction = (v: unknown): RaidAction | null => {
  if (!isObject(v)) return null;
  const id = asNonEmptyString(v.id);
  const text = typeof v.text === 'string' ? v.text : null;
  const completed = typeof v.completed === 'boolean' ? v.completed : false;
  const createdAt = typeof v.createdAt === 'number' && Number.isFinite(v.createdAt) ? v.createdAt : Date.now();
  if (!id || text === null) return null;
  const src = isObject(v.source) ? v.source : null;
  const listId = src ? asNonEmptyString(src.listId) : null;
  const actionId = src ? asNonEmptyString(src.actionId) : null;
  const level = src && typeof src.level === 'number' && Number.isFinite(src.level) ? Math.floor(src.level) : null;
  const source = listId && actionId && level !== null ? { listId, level, actionId } : undefined;
  return { id, text, completed, createdAt, ...(source ? { source } : {}) };
};

export const validateRaidItem = (v: unknown): RaidItem | null => {
  if (!isObject(v)) return null;
  const id = asNonEmptyString(v.id);
  const itemId = asNonEmptyString(v.itemId);
  const targetQuantity = typeof v.targetQuantity === 'number' && Number.isFinite(v.targetQuantity) ? Math.max(1, Math.floor(v.targetQuantity)) : 1;
  const foundQuantity = typeof v.foundQuantity === 'number' && Number.isFinite(v.foundQuantity) ? Math.max(0, Math.floor(v.foundQuantity)) : 0;
  if (!id || !itemId) return null;
  return { id, itemId, targetQuantity, foundQuantity };
};

export const validateRaidPlan = (v: unknown): RaidPlanState | null => {
  if (!isObject(v)) return null;
  const isRaidRunning = typeof v.isRaidRunning === 'boolean' ? v.isRaidRunning : false;
  const actions = Array.isArray(v.actions) ? v.actions.map(validateRaidAction).filter((a): a is RaidAction => a !== null) : [];
  const items = Array.isArray(v.items) ? v.items.map(validateRaidItem).filter((i): i is RaidItem => i !== null) : [];
  const preferredViewMode = v.preferredViewMode === 'grid' || v.preferredViewMode === 'list' ? v.preferredViewMode : undefined;
  const updatedAt = typeof v.updatedAt === 'number' && Number.isFinite(v.updatedAt) ? v.updatedAt : Date.now();
  return { isRaidRunning, actions, items, preferredViewMode, updatedAt };
};
