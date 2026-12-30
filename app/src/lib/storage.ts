import type { AppState } from './types';

export const STORAGE_KEY = 'fontlab.v2';
const LEGACY_KEY = 'fontlab.v1';

export const DEFAULT_AR = 'التصميم الجيد يُرى قبل أن يُقرأ';
export const DEFAULT_LA = 'The quick brown fox jumps over the lazy dog';

export const initialState: AppState = {
  version: 2,
  theme: 'light',
  lab: {
    ar: DEFAULT_AR,
    la: DEFAULT_LA,
    size: 40,
    weight: 'auto',
    script: 'all',
    category: 'all',
    style: 'all',
    collection: 'open',
    query: '',
    sort: 'default',
    shuffleSeed: 1,
  },
  hidden: [],
  favorites: [],
  custom: [],
  palettes: [],
  scales: [],
  pairs: [],
  project: {
    name: 'حقيبة المصمم',
    tagline: 'نظام بصري كامل من خطوط وألوان ومقاسات',
    headingId: 'g:Alexandria',
    bodyId: 'g:IBM Plex Sans Arabic',
    paletteId: null,
    scaleId: null,
  },
  installDismissed: false,
};

/** يقرأ الحالة المحفوظة، ويحوّل إعدادات النسخة القديمة (fontlab.v1) لو موجودة. */
export function loadState(): AppState {
  const base: AppState = JSON.parse(JSON.stringify(initialState));
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<AppState>;
      return mergeState(base, saved);
    }
    const legacyRaw = localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Record<string, unknown>;
      base.lab.ar = typeof legacy.ar === 'string' ? legacy.ar : base.lab.ar;
      base.lab.la = typeof legacy.la === 'string' ? legacy.la : base.lab.la;
      base.lab.size = typeof legacy.size === 'number' ? legacy.size : base.lab.size;
      base.lab.weight = typeof legacy.weight === 'number' ? legacy.weight : 'auto';
      base.lab.script = legacy.script === 'arabic' || legacy.script === 'latin' ? legacy.script : 'all';
      base.lab.category =
        typeof legacy.cat === 'string' && legacy.cat !== 'all' ? (legacy.cat as AppState['lab']['category']) : 'all';
      base.theme = legacy.theme === 'dark' ? 'dark' : 'light';
    }
  } catch {
    /* تجاهل أي بيانات تالفة */
  }
  return base;
}

function mergeState(base: AppState, saved: Partial<AppState>): AppState {
  return {
    ...base,
    ...saved,
    version: 2,
    lab: { ...base.lab, ...(saved.lab || {}) },
    project: { ...base.project, ...(saved.project || {}) },
    hidden: Array.isArray(saved.hidden) ? saved.hidden : base.hidden,
    favorites: Array.isArray(saved.favorites) ? saved.favorites : base.favorites,
    custom: Array.isArray(saved.custom) ? saved.custom : base.custom,
    palettes: Array.isArray(saved.palettes) ? saved.palettes : base.palettes,
    scales: Array.isArray(saved.scales) ? saved.scales : base.scales,
    pairs: Array.isArray(saved.pairs) ? saved.pairs : base.pairs,
  };
}

let saveTimer: number | undefined;

/** حفظ مؤجَّل — التغييرات السريعة (كتابة، سحب سلایدر) تُحفظ مرة واحدة. */
export function saveState(state: AppState): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* التخزين ممتلئ أو ممنوع — التطبيق يكمل في الذاكرة */
    }
  }, 180);
}

export function clearState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* لا شيء */
  }
}
