// Small UI preferences kept apart from the save file, so a hard reset
// leaves them alone. Every read and write swallows storage errors.

export const FOLD_KEY = 'substrate.folds';

// Which prestige folds the player left open (true) or closed (false).
export function loadFolds(store) {
  try {
    const v = JSON.parse(store.getItem(FOLD_KEY) || '{}');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out = {};
    for (const [k, on] of Object.entries(v)) if (typeof on === 'boolean') out[k] = on;
    return out;
  } catch {
    return {};
  }
}

export function saveFolds(store, folds) {
  try { store.setItem(FOLD_KEY, JSON.stringify(folds)); } catch { /* private mode */ }
}
