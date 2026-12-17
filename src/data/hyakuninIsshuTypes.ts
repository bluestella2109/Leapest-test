export type HyakuninSeasonTag = '春' | '夏' | '秋' | '冬' | '恋' | '雑';

export interface HyakuninMorpheme {
  /** 単語（文節内の自立語・付属語ごと） */
  surface: string;
  /** 品詞（名・代・動・形・形動・副・連体・接・感・助動・格助・接助・係助・副助・終助・間助・接頭・接尾） */
  pos: string;
  /** 活用の種類（例: 四段・下二・上二・上一・下一・カ変・サ変・ナ変・ラ変・ク活・シク活・ナリ活・タリ活・特殊型） */
  conjType?: string;
  /** 活用形（未然・連用・終止・連体・已然・命令・語幹） */
  conjForm?: string;
  /** この単語・助動詞・助詞の意味・働き（例: 過去・完了・存続・打消・推量・詠嘆・理由・逆接・掛詞） */
  meaning: string;
}

export interface HyakuninPoem {
  id: number;
  kamiNoKu: string;
  shimoNoKu: string;
  reading: string;
  author: string;
  kimariji: string;
  seasonTag: HyakuninSeasonTag;
  modernTranslation: string;
  commentary: string;
  rhetoricalDevices: string[];
  tokens: HyakuninMorpheme[];
}

export interface HyakuninProgress {
  masteredIds: number[];
  favoriteIds: number[];
}

const HYAKUNIN_PROGRESS_KEY = 'kobuntimer_hyakunin_progress_v1';

export function loadHyakuninProgress(): HyakuninProgress {
  try {
    const raw = localStorage.getItem(HYAKUNIN_PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        masteredIds: Array.isArray(parsed.masteredIds) ? parsed.masteredIds : [],
        favoriteIds: Array.isArray(parsed.favoriteIds) ? parsed.favoriteIds : [],
      };
    }
  } catch {
    // ignore
  }
  return { masteredIds: [], favoriteIds: [] };
}

export function saveHyakuninProgress(progress: HyakuninProgress): void {
  try {
    localStorage.setItem(HYAKUNIN_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore
  }
}

export function toggleHyakuninMastered(id: number): HyakuninProgress {
  const cur = loadHyakuninProgress();
  const exists = cur.masteredIds.includes(id);
  const next: HyakuninProgress = {
    ...cur,
    masteredIds: exists ? cur.masteredIds.filter(x => x !== id) : [...cur.masteredIds, id],
  };
  saveHyakuninProgress(next);
  return next;
}

export function toggleHyakuninFavorite(id: number): HyakuninProgress {
  const cur = loadHyakuninProgress();
  const exists = cur.favoriteIds.includes(id);
  const next: HyakuninProgress = {
    ...cur,
    favoriteIds: exists ? cur.favoriteIds.filter(x => x !== id) : [...cur.favoriteIds, id],
  };
  saveHyakuninProgress(next);
  return next;
}
