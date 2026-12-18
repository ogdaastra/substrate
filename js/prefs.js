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

// Effects: 'calm' (the default) or 'full', the original look.
export const FX_KEY = 'substrate.fx';

export function loadFx(store) {
  try { return store.getItem(FX_KEY) === 'full' ? 'full' : 'calm'; } catch { return 'calm'; }
}

export function saveFx(store, fx) {
  try { store.setItem(FX_KEY, fx === 'full' ? 'full' : 'calm'); } catch { /* private mode */ }
}
