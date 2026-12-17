export interface MeaningEntry {
  text: string;
  isBold?: boolean;
}

export interface RelatedWordEntry {
  /** どういう形か（例: 派生語, 同音異義語, 対義語, 類義語, 慣用表現） */
  relationType: string;
  word: string;
  kanji: string;
  partOfSpeech: string;
  conjugation: string;
  meanings: MeaningEntry[];
  notes: string;
}

export interface WordItem {
  id: number;
  /** ① 単語（見出し語・仮名表記） */
  word: string;
  /** ② 漢字等 */
  kanji: string;
  /** ③ 品詞（例: 動, 形, 形動, 名, 副, 助動 など） */
  partOfSpeech: string;
  /** ④ 活用の種類（例: シク活用, カ行四段, 名詞 など） */
  conjugation: string;
  /** ⑤ 意味（生テキスト／検索用） */
  meaning: string;
  /** ⑤ 番号付き意味リスト（丸付き数字・太字対応） */
  meanings?: MeaningEntry[];
  /** ⑥ 備考・補足 */
  notes: string;
  /** ⑦ 派生語・同音異義語などの追加枠 */
  relatedForms?: RelatedWordEntry[];
  isCustomEdited?: boolean;
  isCustomAdded?: boolean;
  rawCsvLine?: string;
}

export const RELATION_TYPE_PRESETS = [
  '派生語',
  '同音異義語',
  '対義語',
  '類義語',
  '慣用表現',
  '関連語',
] as const;

export type SoundType = 'chime' | 'bell' | 'marimba' | 'beep' | 'ping' | 'whistle';

/**
 * 'word_and_timer': 古文単語・漢字等・品詞・活用の種類・意味・備考とタイマーを表示
 * 'timer_only': タイマーと単語番号（No.○○）のみを表示（紙の単語帳用）
 */
export type ScreenDisplayMode = 'word_and_timer' | 'timer_only';

/**
 * 意味の表示タイミング:
 * 'immediate': 最初から表示 (0秒)
 * 'after_delay': 単語表示から指定秒数後に表示 (思い出す練習用)
 * 'last_seconds': タイムアップ直前の指定秒数で表示 (答え合わせ)
 * 'manual': タップまたはキー操作で手動オープン
 */
export type MeaningTimingMode = 'immediate' | 'after_delay' | 'last_seconds' | 'manual';

export type TimeMoodMode = 'auto' | 'morning' | 'day' | 'evening' | 'night';

export interface TimerSettings {
  /** 1単語あたりの秒数 (5 - 20秒、管理者解除時は0.5 - 60秒) */
  intervalSeconds: number;
  /** 単語切り替えクールタイム (1.0秒) */
  cooldownSeconds: number;
  /** 開始単語番号 */
  rangeStart: number;
  /** 終了単語番号 */
  rangeEnd: number;
  /** 表示モード: 単語＋タイマー or タイマーのみ（番号のみ） */
  displayMode: ScreenDisplayMode;
  /** タイムアップ時アラート音 */
  soundEnabled: boolean;
  /** サウンド種類 */
  soundType: SoundType;
  /** 音量 (0.0 - 1.0) */
  soundVolume: number;
  /** ② 漢字等を表示するか */
  showKanji: boolean;
  /** ③ 品詞・④ 活用の種類を表示するか */
  showConjugation: boolean;
  /** ⑤ 意味を表示するか */
  showMeaning: boolean;
  /** ⑥ 備考・補足を表示するか */
  showNotes: boolean;
  /** 意味を表示するタイミングモード */
  meaningTimingMode: MeaningTimingMode;
  /** 意味表示の遅延秒数または残り秒数 (デフォルト: 2秒) */
  meaningDelaySeconds: number;
  /** シャッフル再生 */
  shuffle: boolean;
  /** ループ再生 */
  loop: boolean;
  /** 1日の学習目標語数 */
  dailyWordGoal?: number;
  /** 時間帯演出モード（auto / morning / day / evening / night） */
  timeMoodMode?: TimeMoodMode;
  /** ブラウザ復習リマインド通知の有効化 */
  reminderNotificationEnabled?: boolean;
  /** 自作CSVのテキスト（任意） */
  customCsvText?: string;
  customCsvName?: string;
  /** [管理者設定] お知らせバナー */
  systemNotice?: string;
  /** [管理者設定] タイマー倍速チート (1, 2, 3, 5, 10) */
  speedMultiplier?: number;
  /** [管理者設定] タイマー時間制限解除 (0.5秒〜60秒) */
  unrestrictedTimeRange?: boolean;
}

export type TimerPhase = 'idle' | 'word' | 'cooldown' | 'paused' | 'finished';

/** 1回ごとの学習セッション記録 */
export interface LearningSessionRecord {
  id: string;
  timestamp: number;
  dateFormatted: string;
  dateKey: string; // YYYY-MM-DD
  durationSeconds: number;
  wordsCount: number;
  rangeStart: number;
  rangeEnd: number;
  displayMode: ScreenDisplayMode;
  completed: boolean;
  correctCount?: number;
  totalQuestions?: number;
}

/** ユーザーの学習プロファイル（ニックネームや累計データ） */
export interface UserLearningProfile {
  userId: string;
  nickname: string;
  totalStudySeconds: number;
  todayStudySeconds: number;
  totalWordsLearned: number;
  todayWordsLearned?: number;
  todayWordsDate?: string;
  streakDays: number;
  lastActiveTimestamp: number;
  lastStudyDate: string; // YYYY-MM-DD
}

/** 古文単語の章・パート定義 */
export interface KobunPartDefinition {
  id: string;
  name: string;
  shortName: string;
  start: number;
  end: number;
}

export const KOBUN_CHAPTERS: KobunPartDefinition[] = [
  { id: 'ch1', name: '第一章 (1〜46)', shortName: '第一章', start: 1, end: 46 },
  { id: 'ch2', name: '第二章 (47〜116)', shortName: '第二章', start: 47, end: 116 },
  { id: 'ch3', name: '第三章 (117〜146)', shortName: '第三章', start: 117, end: 146 },
  { id: 'ch4', name: '第四章 (147〜231)', shortName: '第四章', start: 147, end: 231 },
  { id: 'ch5', name: '第五章 (232〜289)', shortName: '第五章', start: 232, end: 289 },
  { id: 'ch6', name: '第六章 (290〜318)', shortName: '第六章', start: 290, end: 318 },
  { id: 'ch7', name: '第七章 (319〜380)', shortName: '第七章', start: 319, end: 380 },
];

export function getKobunPart(id: number, _totalWords?: number): KobunPartDefinition | undefined {
  const matched = KOBUN_CHAPTERS.find(ch => id >= ch.start && id <= ch.end);
  if (matched) return matched;
  if (id > 380) {
    return { id: 'extra', name: `追補 (381〜${id})`, shortName: '追補', start: 381, end: id };
  }
  return KOBUN_CHAPTERS[0];
}
