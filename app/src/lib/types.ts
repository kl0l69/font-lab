export type Script = 'arabic' | 'latin';
export type Category = 'sans' | 'serif' | 'display' | 'slab' | 'script';
export type Source = 'google' | 'fontshare' | 'local' | 'hosted';
export type SortKey = 'default' | 'az' | 'za' | 'random';

/** عائلة خط من الحقيبة (خط ويب من Google Fonts أو Fontshare). */
export interface Family {
  id: string;
  name: string;
  /** اسم العائلة كما يُستخدم داخل font-family */
  family: string;
  source: Source;
  script: Script;
  category: Category;
  weights: number[];
  designers: string;
  googleFamily?: string | null;
  fontshareSlug?: string | null;
  index?: number;
  /** ofl = مفتوح المصدر (مسموح التوزيع) · itf = ITF Free Font (مش مسموح) */
  license?: 'ofl' | 'itf' | 'mine';
  style?: string | null;
  /** ملفات الخط المستضافة مع الموقع (مفتوحة أو خطوط المستخدم) */
  hosted?: { weight: number; file: string }[] | null;
  /** خط من مجموعة المستخدم الخاصة */
  mine?: boolean;
  licenseName?: string | null;
  licenseFile?: string | null;
}

/** خط أضافه المستخدم: الملف نفسه محفوظ في IndexedDB. */
export interface CustomFont {
  id: string;
  /** الاسم اللي اختاره المستخدم */
  name: string;
  /** اسم عائلة داخلي ثابت لا يتغيّر حتى لو الاسم اتغيّر */
  family: string;
  fileName: string;
  format: string;
  script: Script;
  category: Category;
  weight: number;
  sizeBytes: number;
  addedAt: number;
}

export interface Palette {
  id: string;
  name: string;
  colors: string[];
  mode: string;
  createdAt: number;
}

export interface Scale {
  id: string;
  name: string;
  base: number;
  ratio: number;
  steps: number;
  fontId: string | null;
  weight: number;
  createdAt: number;
}

export interface Pair {
  id: string;
  name: string;
  headingId: string;
  bodyId: string;
  paletteId: string | null;
  note: string;
  createdAt: number;
}

export interface Project {
  name: string;
  tagline: string;
  headingId: string | null;
  bodyId: string | null;
  paletteId: string | null;
  scaleId: string | null;
}

export interface LabSettings {
  ar: string;
  la: string;
  size: number;
  weight: 'auto' | number;
  script: 'all' | Script;
  category: 'all' | Category;
  style: 'all' | string;
  /** المكتبة المفتوحة أو خطوط المستخدم */
  collection: 'open' | 'mine';
  query: string;
  sort: SortKey;
  shuffleSeed: number;
}

export interface AppState {
  version: 2;
  theme: 'light' | 'dark';
  lab: LabSettings;
  hidden: string[];
  favorites: string[];
  custom: CustomFont[];
  palettes: Palette[];
  scales: Scale[];
  pairs: Pair[];
  project: Project;
  installDismissed: boolean;
}

/** عنصر موحّد للعرض في الشبكة والقوائم. */
export interface FontItem {
  id: string;
  name: string;
  family: string;
  script: Script;
  category: Category;
  weights: number[];
  source: Source;
  designers: string;
  custom: boolean;
  license: 'ofl' | 'itf' | 'mine';
  style?: string | null;
  hosted?: { weight: number; file: string }[] | null;
  mine?: boolean;
  licenseName?: string | null;
  licenseFile?: string | null;
  slug?: string | null;
  googleFamily?: string | null;
}
