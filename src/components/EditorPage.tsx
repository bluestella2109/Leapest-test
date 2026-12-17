import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Plus,
  Search,
  Save,
  Trash2,
  Check,
  AlertCircle,
  Copy,
  RotateCw,
  LogOut,
  FileSpreadsheet,
  Sliders,
  BookOpen,
  Upload,
  Download,
  Image as ImageIcon,
  Sparkles,
  CheckCircle2,
  Code2,
  Bold,
  TableProperties,
  Flower2,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import {
  WordItem,
  TimerSettings,
  MeaningEntry,
  RelatedWordEntry,
  KOBUN_CHAPTERS,
  getKobunPart,
} from '../types';
import {
  JodoshiEntry,
  JodoshiConnectionGroup,
  JodoshiConjugationFormName,
  JodoshiMeaningItem,
  JODOSHI_CONNECTION_GROUPS,
  serializeJodoshiMeanings,
  hasBoldJodoshiMeaning,
  parseBracketedExampleSentence,
  formatBracketedExampleSentence,
} from '../data/jodoshiData';
import {
  DEFAULT_JODOSHI_SHEET_URL,
  JodoshiExampleRecord,
  syncAllJodoshiViaGas,
  syncAllJodoshiExamplesViaGas,
  extractAllExampleRecords,
} from '../utils/jodoshiSheets';
import {
  HyakuninPoem,
  HyakuninSeasonTag,
} from '../data/hyakuninIsshuTypes';
import {
  parseHyakuninTokensCell,
  serializeHyakuninTokensCell,
  serializeHyakuninToCsv,
} from '../utils/hyakuninSheets';
import {
  WordOverrideMap,
  logoutAdmin,
  injectSampleLearningData,
  addBonusStudyTime,
  getSessionAdminPass,
} from '../utils/admin';
import { clearAllStoredSessions } from '../utils/history';
import { parseCsv, generateCsvString } from '../utils/csv';
import {
  DEFAULT_GOOGLE_SHEET_URL,
  DEFAULT_UNIFIED_SHEET_URL,
  extractSpreadsheetId,
} from '../utils/googleSheets';
import {
  GOOGLE_APPS_SCRIPT_TEMPLATE,
  isValidGasWebAppUrl,
  saveServerGasUrl,
  fetchWordsFromGas,
  syncAllWordsViaGas,
} from '../utils/gas';
import {
  getSiteLogoSrc,
  saveCustomSiteLogo,
  hasCustomSiteLogo,
  DEFAULT_LOGO_PATH,
} from '../utils/logo';
import {
  parseMeaningEntries,
  formatMeaningsPlain,
  stripMeaningMarkers,
} from '../utils/meaning';
import { AdminDebugPanel, WordOverridePatch } from './AdminDebugPanel';
import { PosConjugationWizard } from './PosConjugationWizard';
import { MeaningListEditor } from './MeaningListEditor';
import { RelatedFormsEditor } from './RelatedFormsEditor';
import { PartOfSpeechBadge } from './PartOfSpeechBadge';
import { GoogleSignInButton } from './GoogleSignInButton';
import { SiteLogo } from './SiteLogo';
import {
  VerticalConjugationTable,
  CONJUGATION_ROWS,
  UnderlinedSentence,
} from './JodoshiSharedViews';

type EditorTabId = 'words' | 'jodoshi' | 'hyakunin' | 'gas_sync' | 'system';
const JODOSHI_CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
const HYAKUNIN_SEASONS: HyakuninSeasonTag[] = ['春', '夏', '秋', '冬', '恋', '雑'];

interface EditorPageProps {
  masterWords: WordItem[];
  settings: TimerSettings;
  onUpdateSettings: (next: TimerSettings) => void;
  onBackToHome: () => void;
  onLoggedOut: () => void;
  // Sync & GAS
  gasUrl: string;
  onSaveGasUrl: (url: string) => void;
  sheetUrl: string;
  onSaveSheetUrl: (url: string) => void;
  onSyncSheet: () => Promise<void>;
  isSyncingSheet: boolean;
  lastSyncedTime: number | null;
  rawCsvText: string;
  // Word mutations (already push to GAS/Sheet)
  wordOverrides: WordOverrideMap;
  onAddWord: (word: Omit<WordItem, 'isCustomAdded'>) => Promise<{ ok: boolean; gasSynced: boolean; error?: string } | void> | void;
  onSaveWordOverride: (id: number, patch: WordOverridePatch) => Promise<{ ok: boolean; gasSynced: boolean; error?: string } | void> | void;
  onDeleteWord: (id: number) => Promise<void> | void;
  onClearAllWordOverrides: () => void;
  onForceSyncWithCsv: () => Promise<void>;
  // OAuth Fallback
  isGoogleAuthenticated: boolean;
  googleUserEmail: string | null;
  editSheetUrl: string;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onSaveEditSheetUrl: (url: string) => void;
  // Jodoshi Sync & CRUD
  masterJodoshi: JodoshiEntry[];
  jodoshiGasUrl: string;
  onSaveJodoshiGasUrl: (url: string) => void;
  jodoshiSheetUrl: string;
  onSaveJodoshiSheetUrl: (url: string) => void;
  onSyncJodoshi: () => Promise<void>;
  isSyncingJodoshi: boolean;
  lastJodoshiSyncedTime: number | null;
  onAddJodoshi: (entry: JodoshiEntry) => Promise<{ ok: boolean; gasSynced: boolean; error?: string } | void> | void;
  onSaveJodoshiOverride: (id: number, entry: JodoshiEntry) => Promise<{ ok: boolean; gasSynced: boolean; error?: string } | void> | void;
  onDeleteJodoshi: (id: number) => Promise<void> | void;
  onSaveJodoshiExample: (record: JodoshiExampleRecord) => Promise<{ ok: boolean; gasSynced: boolean; error?: string } | void> | void;
  onDeleteJodoshiExample: (exampleId: string) => Promise<{ ok: boolean; gasSynced: boolean } | void> | void;
  // Hyakunin Isshu Sync & CRUD
  masterHyakunin: HyakuninPoem[];
  hyakuninGasUrl: string;
  onSaveHyakuninGasUrl: (url: string) => void;
  hyakuninSheetUrl: string;
  onSaveHyakuninSheetUrl: (url: string) => void;
  onSyncHyakunin: () => Promise<void>;
  isSyncingHyakunin: boolean;
  lastHyakuninSyncedTime: number | null;
  onAddHyakunin: (poem: HyakuninPoem) => Promise<{ ok: boolean; gasSynced: boolean; error?: string } | void> | void;
  onSaveHyakuninOverride: (id: number, poem: HyakuninPoem) => Promise<{ ok: boolean; gasSynced: boolean; error?: string } | void> | void;
  onDeleteHyakunin: (id: number) => Promise<void> | void;
  onSyncAllHyakunin: () => Promise<{ ok: boolean; updatedCount: number; appendedCount: number }>;
  unifiedSheetUrl: string;
  onSaveUnifiedSheetUrl: (url: string) => Promise<void> | void;
  discoveredTabs?: {
    wordsUrl: string;
    jodoshiUrl: string;
    examplesUrl: string | null;
    kanbunUrl?: string | null;
    okijiUrl?: string | null;
    hyakuninUrl?: string | null;
  } | null;
}

export const EditorPage: React.FC<EditorPageProps> = ({
  masterWords,
  settings,
  onUpdateSettings,
  onBackToHome,
  onLoggedOut,
  gasUrl,
  onSaveGasUrl,
  sheetUrl,
  onSaveSheetUrl,
  onSyncSheet,
  isSyncingSheet,
  lastSyncedTime,
  rawCsvText,
  wordOverrides,
  onAddWord,
  onSaveWordOverride,
  onDeleteWord,
  onClearAllWordOverrides,
  onForceSyncWithCsv,
  isGoogleAuthenticated,
  googleUserEmail,
  editSheetUrl,
  onSignInGoogle,
  onSignOutGoogle,
  onSaveEditSheetUrl,
  masterJodoshi,
  jodoshiGasUrl,
  onSaveJodoshiGasUrl,
  jodoshiSheetUrl,
  onSaveJodoshiSheetUrl,
  onSyncJodoshi,
  isSyncingJodoshi,
  lastJodoshiSyncedTime,
  onAddJodoshi,
  onSaveJodoshiOverride,
  onDeleteJodoshi,
  onSaveJodoshiExample,
  onDeleteJodoshiExample,
  masterHyakunin,
  hyakuninGasUrl,
  onSaveHyakuninGasUrl,
  hyakuninSheetUrl,
  onSaveHyakuninSheetUrl,
  onSyncHyakunin,
  isSyncingHyakunin,
  lastHyakuninSyncedTime,
  onAddHyakunin,
  onSaveHyakuninOverride,
  onDeleteHyakunin,
  onSyncAllHyakunin,
  unifiedSheetUrl,
  onSaveUnifiedSheetUrl,
  discoveredTabs,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTabId>('words');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedChapter, setSelectedChapter] = useState<string>('all');

  // Mobile/Tablet master-detail view toggle
  const [mobileShowForm, setMobileShowForm] = useState(false);

  // Word Editor Form State
  const nextSuggestedId = useMemo(
    () => (masterWords.length > 0 ? Math.max(...masterWords.map(w => w.id)) + 1 : 1),
    [masterWords]
  );

  const [editingMode, setEditingMode] = useState<'new' | 'edit'>(() =>
    masterWords.length > 0 ? 'edit' : 'new'
  );
  const [formId, setFormId] = useState<number>(() => masterWords[0]?.id ?? 1);
  const [formWord, setFormWord] = useState('');
  const [formKanji, setFormKanji] = useState('');
  const [formPos, setFormPos] = useState('');
  const [formConj, setFormConj] = useState('');
  const [formMeanings, setFormMeanings] = useState<MeaningEntry[]>([{ text: '', isBold: false }]);
  const [formNotes, setFormNotes] = useState('');
  const [formRelated, setFormRelated] = useState<RelatedWordEntry[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [isSavingWord, setIsSavingWord] = useState(false);

  // GAS & Sheet Settings State
  const [gasInput, setGasInput] = useState(gasUrl);
  const [gasFeedback, setGasFeedback] = useState<string | null>(null);
  const [isTestingGas, setIsTestingGas] = useState(false);
  const [isPushingAllGas, setIsPushingAllGas] = useState(false);
  const [showGasTemplate, setShowGasTemplate] = useState(() => !isValidGasWebAppUrl(gasUrl));
  const [copiedScript, setCopiedScript] = useState(false);

  const [unifiedSheetInput, setUnifiedSheetInput] = useState(
    unifiedSheetUrl || DEFAULT_UNIFIED_SHEET_URL
  );
  const [sheetUrlInput, setSheetUrlInput] = useState(sheetUrl || DEFAULT_GOOGLE_SHEET_URL);
  const [editSheetUrlInput, setEditSheetUrlInput] = useState(editSheetUrl);

  // Jodoshi Sync & Editor State
  const [jSearchQuery, setJSearchQuery] = useState('');
  const [jSelectedConn, setJSelectedConn] = useState<'all' | JodoshiConnectionGroup>('all');
  const [jMobileShowForm, setJMobileShowForm] = useState(false);

  const jNextSuggestedId = useMemo(
    () => (masterJodoshi.length > 0 ? Math.max(...masterJodoshi.map(e => e.id)) + 1 : 1),
    [masterJodoshi]
  );

  const [jEditingMode, setJEditingMode] = useState<'new' | 'edit'>(() =>
    masterJodoshi.length > 0 ? 'edit' : 'new'
  );
  const [jFormId, setJFormId] = useState<number>(() => masterJodoshi[0]?.id ?? 1);
  const [jFormWord, setJFormWord] = useState('');
  const [jFormConnGroup, setJFormConnGroup] = useState<JodoshiConnectionGroup>('未然形');
  const [jFormKindLabel, setJFormKindLabel] = useState('');
  const [jFormConjType, setJFormConjType] = useState('');
  const [jFormConnDetail, setJFormConnDetail] = useState('');
  const [jFormConj, setJFormConj] = useState({
    mizen: '―',
    renyo: '―',
    shushi: '―',
    rentai: '―',
    izen: '―',
    meirei: '―',
  });
  const [jFormMeanings, setJFormMeanings] = useState<JodoshiMeaningItem[]>([
    { number: '①', label: '', gloss: '', isBold: false, tip: '', mnemonic: '' },
  ]);
  const [jFormMnemonic, setJFormMnemonic] = useState('');
  const [jFormError, setJFormError] = useState<string | null>(null);
  const [isSavingJodoshi, setIsSavingJodoshi] = useState(false);

  // Jodoshi Example Editor State ([] bracket notation for underlined span)
  const [exEditingId, setExEditingId] = useState<string | null>(null);
  const [exBracketedSentence, setExBracketedSentence] = useState('');
  const [exContextMeaning, setExContextMeaning] = useState('');
  const [exConjForm, setExConjForm] = useState<JodoshiConjugationFormName>('終止形');
  const [exTranslation, setExTranslation] = useState('');
  const [exSource, setExSource] = useState('');
  const [exGrammarNote, setExGrammarNote] = useState('');
  const [exAliases, setExAliases] = useState('');
  const [exError, setExError] = useState<string | null>(null);
  const [isSavingExample, setIsSavingExample] = useState(false);
  const exInputRef = useRef<HTMLInputElement | null>(null);

  const [jSheetUrlInput, setJSheetUrlInput] = useState(
    jodoshiSheetUrl || DEFAULT_JODOSHI_SHEET_URL
  );
  const [jGasInput, setJGasInput] = useState(jodoshiGasUrl);
  const [isPushingAllJodoshi, setIsPushingAllJodoshi] = useState(false);
  const [isPushingAllExamples, setIsPushingAllExamples] = useState(false);
  const [jGasFeedback, setJGasFeedback] = useState<string | null>(null);

  // Hyakunin Isshu Sync & Editor State
  const [hSearchQuery, setHSearchQuery] = useState('');
  const [hSelectedSeason, setHSelectedSeason] = useState<'all' | HyakuninSeasonTag>('all');
  const [hMobileShowForm, setHMobileShowForm] = useState(false);

  const hNextSuggestedId = useMemo(
    () => (masterHyakunin.length > 0 ? Math.max(...masterHyakunin.map(p => p.id)) + 1 : 1),
    [masterHyakunin]
  );

  const [hEditingMode, setHEditingMode] = useState<'new' | 'edit'>(() =>
    masterHyakunin.length > 0 ? 'edit' : 'new'
  );
  const [hFormId, setHFormId] = useState<number>(() => masterHyakunin[0]?.id ?? 1);
  const [hFormKami, setHFormKami] = useState('');
  const [hFormShimo, setHFormShimo] = useState('');
  const [hFormReading, setHFormReading] = useState('');
  const [hFormAuthor, setHFormAuthor] = useState('');
  const [hFormKimariji, setHFormKimariji] = useState('');
  const [hFormSeason, setHFormSeason] = useState<HyakuninSeasonTag>('春');
  const [hFormTrans, setHFormTrans] = useState('');
  const [hFormComm, setHFormComm] = useState('');
  const [hFormRhetText, setHFormRhetText] = useState('');
  const [hFormTokensText, setHFormTokensText] = useState('');
  const [hFormError, setHFormError] = useState<string | null>(null);
  const [isSavingHyakunin, setIsSavingHyakunin] = useState(false);
  const [isPushingAllHyakunin, setIsPushingAllHyakunin] = useState(false);
  const [hSheetUrlInput, setHSheetUrlInput] = useState(hyakuninSheetUrl);
  const [hGasInput, setHGasInput] = useState(hyakuninGasUrl);
  const [hGasFeedback, setHGasFeedback] = useState<string | null>(null);

  // Logo & CSV State
  const [logoSrc, setLogoSrc] = useState<string>(() => getSiteLogoSrc());
  const [customLogoExists, setCustomLogoExists] = useState(() => hasCustomSiteLogo());
  const [noticeInput, setNoticeInput] = useState(settings.systemNotice || '');

  const csvFileInputRef = useRef<HTMLInputElement | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setGasInput(gasUrl);
  }, [gasUrl]);

  useEffect(() => {
    setUnifiedSheetInput(unifiedSheetUrl || DEFAULT_UNIFIED_SHEET_URL);
  }, [unifiedSheetUrl]);

  useEffect(() => {
    setEditSheetUrlInput(editSheetUrl);
  }, [editSheetUrl]);

  useEffect(() => {
    setJGasInput(jodoshiGasUrl);
  }, [jodoshiGasUrl]);

  useEffect(() => {
    setJSheetUrlInput(jodoshiSheetUrl || DEFAULT_JODOSHI_SHEET_URL);
  }, [jodoshiSheetUrl]);

  useEffect(() => {
    setHGasInput(hyakuninGasUrl);
  }, [hyakuninGasUrl]);

  useEffect(() => {
    setHSheetUrlInput(hyakuninSheetUrl);
  }, [hyakuninSheetUrl]);

  const loadWordIntoForm = (item: WordItem) => {
    setEditingMode('edit');
    setFormId(item.id);
    setFormWord(item.word);
    setFormKanji(item.kanji || '');
    setFormPos(item.partOfSpeech || '');
    setFormConj(item.conjugation || '');
    const m =
      item.meanings && item.meanings.length > 0
        ? item.meanings
        : parseMeaningEntries(item.meaning || '');
    setFormMeanings(m.length > 0 ? m : [{ text: '', isBold: false }]);
    setFormNotes(item.notes || '');
    setFormRelated(item.relatedForms || []);
    setFormError(null);
    setMobileShowForm(true);
  };

  const startNewWordForm = () => {
    setEditingMode('new');
    setFormId(nextSuggestedId);
    setFormWord('');
    setFormKanji('');
    setFormPos('');
    setFormConj('');
    setFormMeanings([{ text: '', isBold: false }]);
    setFormNotes('');
    setFormRelated([]);
    setFormError(null);
    setMobileShowForm(true);
  };

  // Initialize form on first mount when words exist
  const initializedFormRef = useRef(false);
  useEffect(() => {
    if (!initializedFormRef.current && masterWords.length > 0) {
      initializedFormRef.current = true;
      const first = masterWords[0];
      setEditingMode('edit');
      setFormId(first.id);
      setFormWord(first.word);
      setFormKanji(first.kanji || '');
      setFormPos(first.partOfSpeech || '');
      setFormConj(first.conjugation || '');
      const m =
        first.meanings && first.meanings.length > 0
          ? first.meanings
          : parseMeaningEntries(first.meaning || '');
      setFormMeanings(m.length > 0 ? m : [{ text: '', isBold: false }]);
      setFormNotes(first.notes || '');
      setFormRelated(first.relatedForms || []);
    }
  }, [masterWords]);

  const filteredWords = useMemo(() => {
    return masterWords.filter(w => {
      const ch = KOBUN_CHAPTERS.find(c => c.id === selectedChapter);
      if (ch && (w.id < ch.start || w.id > ch.end)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          String(w.id) === q ||
          w.word.toLowerCase().includes(q) ||
          (w.kanji || '').toLowerCase().includes(q) ||
          w.meaning.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [masterWords, selectedChapter, searchQuery]);

  // Jodoshi form helpers
  const resetExampleForm = () => {
    setExEditingId(null);
    setExBracketedSentence('');
    setExContextMeaning('');
    setExConjForm('終止形');
    setExTranslation('');
    setExSource('');
    setExGrammarNote('');
    setExAliases('');
    setExError(null);
  };

  const loadJodoshiIntoForm = (entry: JodoshiEntry) => {
    setJEditingMode('edit');
    setJFormId(entry.id);
    setJFormWord(entry.word);
    setJFormConnGroup(entry.connectionGroup);
    setJFormKindLabel(entry.kindGroupLabel || '');
    setJFormConjType(entry.conjugationType || '');
    setJFormConnDetail(entry.connectionDetail || '');
    setJFormConj({ ...entry.conjugations });
    setJFormMeanings(
      entry.meanings.length > 0
        ? entry.meanings.map((m, i) => ({
            number: m.number || JODOSHI_CIRCLED_NUMS[i] || `${i + 1}.`,
            label: m.label,
            gloss: m.gloss || '',
            isBold: Boolean(m.isBold),
            tip: m.tip || '',
            mnemonic: m.mnemonic || '',
          }))
        : [{ number: '①', label: '', gloss: '', isBold: false, tip: '', mnemonic: '' }]
    );
    setJFormMnemonic(entry.mnemonic || '');
    setJFormError(null);
    resetExampleForm();
    setJMobileShowForm(true);
  };

  const startNewJodoshiForm = () => {
    setJEditingMode('new');
    setJFormId(jNextSuggestedId);
    setJFormWord('');
    setJFormConnGroup('未然形');
    setJFormKindLabel('');
    setJFormConjType('特殊型');
    setJFormConnDetail('');
    setJFormConj({
      mizen: '―',
      renyo: '―',
      shushi: '―',
      rentai: '―',
      izen: '―',
      meirei: '―',
    });
    setJFormMeanings([{ number: '①', label: '', gloss: '', isBold: false, tip: '', mnemonic: '' }]);
    setJFormMnemonic('');
    setJFormError(null);
    resetExampleForm();
    setJMobileShowForm(true);
  };

  const initializedJodoshiFormRef = useRef(false);
  useEffect(() => {
    if (!initializedJodoshiFormRef.current && masterJodoshi.length > 0) {
      initializedJodoshiFormRef.current = true;
      const first = masterJodoshi[0];
      setJEditingMode('edit');
      setJFormId(first.id);
      setJFormWord(first.word);
      setJFormConnGroup(first.connectionGroup);
      setJFormKindLabel(first.kindGroupLabel || '');
      setJFormConjType(first.conjugationType || '');
      setJFormConnDetail(first.connectionDetail || '');
      setJFormConj({ ...first.conjugations });
      setJFormMeanings(
        first.meanings.length > 0
          ? first.meanings.map((m, i) => ({
              number: m.number || JODOSHI_CIRCLED_NUMS[i] || `${i + 1}.`,
              label: m.label,
              gloss: m.gloss || '',
              isBold: Boolean(m.isBold),
              tip: m.tip || '',
              mnemonic: m.mnemonic || '',
            }))
          : [{ number: '①', label: '', gloss: '', isBold: false, tip: '', mnemonic: '' }]
      );
      setJFormMnemonic(first.mnemonic || '');
    }
  }, [masterJodoshi]);

  const loadHyakuninIntoForm = (poem: HyakuninPoem) => {
    setHEditingMode('edit');
    setHFormId(poem.id);
    setHFormKami(poem.kamiNoKu);
    setHFormShimo(poem.shimoNoKu);
    setHFormReading(poem.reading);
    setHFormAuthor(poem.author);
    setHFormKimariji(poem.kimariji);
    setHFormSeason(poem.seasonTag);
    setHFormTrans(poem.modernTranslation);
    setHFormComm(poem.commentary);
    setHFormRhetText((poem.rhetoricalDevices || []).join(' | '));
    setHFormTokensText(serializeHyakuninTokensCell(poem.tokens || []));
    setHFormError(null);
    setHMobileShowForm(true);
  };

  const startNewHyakuninForm = () => {
    setHEditingMode('new');
    setHFormId(hNextSuggestedId);
    setHFormKami('');
    setHFormShimo('');
    setHFormReading('');
    setHFormAuthor('');
    setHFormKimariji('');
    setHFormSeason('春');
    setHFormTrans('');
    setHFormComm('');
    setHFormRhetText('');
    setHFormTokensText('');
    setHFormError(null);
    setHMobileShowForm(true);
  };

  const initializedHyakuninFormRef = useRef(false);
  useEffect(() => {
    if (!initializedHyakuninFormRef.current && masterHyakunin.length > 0) {
      initializedHyakuninFormRef.current = true;
      const first = masterHyakunin[0];
      setHEditingMode('edit');
      setHFormId(first.id);
      setHFormKami(first.kamiNoKu);
      setHFormShimo(first.shimoNoKu);
      setHFormReading(first.reading);
      setHFormAuthor(first.author);
      setHFormKimariji(first.kimariji);
      setHFormSeason(first.seasonTag);
      setHFormTrans(first.modernTranslation);
      setHFormComm(first.commentary);
      setHFormRhetText((first.rhetoricalDevices || []).join(' | '));
      setHFormTokensText(serializeHyakuninTokensCell(first.tokens || []));
    }
  }, [masterHyakunin]);

  const filteredHyakunin = useMemo(() => {
    return masterHyakunin.filter(p => {
      if (hSelectedSeason !== 'all' && p.seasonTag !== hSelectedSeason) return false;
      if (hSearchQuery.trim()) {
        const q = hSearchQuery.toLowerCase().trim();
        return (
          String(p.id) === q ||
          p.kamiNoKu.toLowerCase().includes(q) ||
          p.shimoNoKu.toLowerCase().includes(q) ||
          p.reading.toLowerCase().includes(q) ||
          p.author.toLowerCase().includes(q) ||
          p.kimariji.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [masterHyakunin, hSelectedSeason, hSearchQuery]);

  const filteredJodoshi = useMemo(() => {
    return masterJodoshi.filter(e => {
      if (jSelectedConn !== 'all' && e.connectionGroup !== jSelectedConn) return false;
      if (jSearchQuery.trim()) {
        const q = jSearchQuery.toLowerCase().trim();
        const meaningsText = e.meanings.map(m => `${m.label} ${m.gloss} ${m.tip || ''}`).join(' ');
        return (
          String(e.id) === q ||
          e.word.toLowerCase().includes(q) ||
          e.kindGroupLabel.toLowerCase().includes(q) ||
          meaningsText.toLowerCase().includes(q) ||
          (e.mnemonic || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [masterJodoshi, jSelectedConn, jSearchQuery]);

  const jPreviewEntry: JodoshiEntry = useMemo(
    () => ({
      id: jFormId,
      word: jFormWord.trim() || '（未入力）',
      connectionGroup: jFormConnGroup,
      kindGroupId: `preview_${jFormId}`,
      kindGroupLabel: jFormKindLabel.trim() || jFormMeanings[0]?.label || '助動詞',
      meaningsRaw: serializeJodoshiMeanings(jFormMeanings),
      meanings: jFormMeanings,
      conjugations: jFormConj,
      conjugationType: jFormConjType.trim() || '特殊型',
      connectionDetail: jFormConnDetail.trim() || jFormConnGroup,
      mnemonic: jFormMnemonic.trim(),
      identificationTip: '',
      examples: [],
    }),
    [
      jFormId,
      jFormWord,
      jFormConnGroup,
      jFormKindLabel,
      jFormMeanings,
      jFormConj,
      jFormConjType,
      jFormConnDetail,
      jFormMnemonic,
    ]
  );

  const showToast = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 4000);
  };

  const handleSaveWordForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedMeanings = formMeanings.filter(m => m.text.trim().length > 0);
    if (!formWord.trim() || cleanedMeanings.length === 0) {
      setFormError('「単語」と「意味（1つ以上）」は必須です。');
      return;
    }

    const cleanedRelated = formRelated.filter(r => r.word.trim().length > 0);
    const plainMeaning = formatMeaningsPlain(cleanedMeanings);
    const existing = masterWords.find(w => w.id === formId);

    setFormError(null);
    setIsSavingWord(true);
    try {
      if (editingMode === 'new' && !existing) {
        const res = await onAddWord({
          id: formId,
          word: formWord.trim(),
          kanji: formKanji.trim(),
          partOfSpeech: formPos.trim(),
          conjugation: formConj.trim(),
          meaning: plainMeaning,
          meanings: cleanedMeanings,
          notes: formNotes.trim(),
          relatedForms: cleanedRelated,
        });
        setEditingMode('edit');
        if (!res || res.gasSynced) {
          showToast(
            isValidGasWebAppUrl(gasUrl)
              ? `No.${formId}「${formWord.trim()}」を保存し、スプレッドシートへリアルタイム反映しました。`
              : `No.${formId}「${formWord.trim()}」を保存しました。`
          );
        }
      } else {
        const res = await onSaveWordOverride(formId, {
          word: formWord.trim(),
          kanji: formKanji.trim(),
          partOfSpeech: formPos.trim(),
          conjugation: formConj.trim(),
          meaning: plainMeaning,
          meanings: cleanedMeanings,
          notes: formNotes.trim(),
          relatedForms: cleanedRelated,
        });
        if (!res || res.gasSynced) {
          showToast(
            isValidGasWebAppUrl(gasUrl)
              ? `No.${formId}「${formWord.trim()}」を更新し、スプレッドシートへリアルタイム反映しました。`
              : `No.${formId}「${formWord.trim()}」を更新しました。`
          );
        }
      }
    } finally {
      setIsSavingWord(false);
    }
  };

  const handleDeleteCurrentWord = async () => {
    await onDeleteWord(formId);
    showToast(`No.${formId} を削除しました。`);
    startNewWordForm();
  };

  const handleSaveAndTestGas = async () => {
    const trimmed = gasInput.trim();
    if (!trimmed) {
      onSaveGasUrl('');
      await saveServerGasUrl('', getSessionAdminPass());
      setGasFeedback('GAS連携URLを解除しました。');
      return;
    }
    if (!isValidGasWebAppUrl(trimmed)) {
      setGasFeedback('https://script.google.com/macros/ から始まるウェブアプリURLを入力してください。');
      return;
    }

    setIsTestingGas(true);
    setGasFeedback(null);
    try {
      const result = await fetchWordsFromGas(trimmed);
      onSaveGasUrl(trimmed);
      await saveServerGasUrl(trimmed, getSessionAdminPass());
      setGasFeedback(`接続成功！現在 ${result.words.length} 語を読み込みました。以降は編集内容がリアルタイムでシートへ反映されます。`);
      await onSyncSheet();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '接続に失敗しました。';
      setGasFeedback(`接続エラー: ${msg}`);
    } finally {
      setIsTestingGas(false);
    }
  };

  const handlePushAllToGas = async () => {
    if (!isValidGasWebAppUrl(gasUrl) || masterWords.length === 0) return;
    setIsPushingAllGas(true);
    setGasFeedback(null);
    try {
      const res = await syncAllWordsViaGas(gasUrl, masterWords);
      setGasFeedback(
        `スプレッドシートへ全単語を同期しました（更新 ${res.updatedCount}件 ／ 新規追記 ${res.appendedCount}件）。`
      );
      await onSyncSheet();
    } catch (err) {
      setGasFeedback(err instanceof Error ? err.message : '一括同期に失敗しました。');
    } finally {
      setIsPushingAllGas(false);
    }
  };

  const effectiveJodoshiGasUrl = jodoshiGasUrl.trim() || gasUrl.trim();
  const jodoshiGasActive = isValidGasWebAppUrl(effectiveJodoshiGasUrl);
  const effectiveHyakuninGasUrl = hyakuninGasUrl.trim() || gasUrl.trim();
  const hyakuninGasActive = isValidGasWebAppUrl(effectiveHyakuninGasUrl);

  const handleSaveHyakuninForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hFormKami.trim() || !hFormShimo.trim()) {
      setHFormError('「上の句」と「下の句」は必須です。');
      return;
    }
    const existing = masterHyakunin.find(p => p.id === hFormId);
    const rhetoricalDevices = hFormRhetText
      .split(/\n|\||\s*\/\s*/)
      .map(s => s.trim())
      .filter(Boolean);
    const tokens = parseHyakuninTokensCell(hFormTokensText, existing?.tokens || []);
    const builtPoem: HyakuninPoem = {
      id: hFormId,
      kamiNoKu: hFormKami.trim(),
      shimoNoKu: hFormShimo.trim(),
      reading: hFormReading.trim() || `${hFormKami.trim()} ${hFormShimo.trim()}`,
      author: hFormAuthor.trim() || '詠み人知らず',
      kimariji: hFormKimariji.trim() || hFormKami.trim().slice(0, 2),
      seasonTag: hFormSeason,
      modernTranslation: hFormTrans.trim(),
      commentary: hFormComm.trim(),
      rhetoricalDevices,
      tokens,
    };

    setHFormError(null);
    setIsSavingHyakunin(true);
    try {
      if (hEditingMode === 'new' && !existing) {
        const res = await onAddHyakunin(builtPoem);
        setHEditingMode('edit');
        if (!res || res.gasSynced) {
          showToast(
            hyakuninGasActive
              ? `百人一首 第${hFormId}番を保存し、シートへ反映しました。`
              : `百人一首 第${hFormId}番を保存しました。`
          );
        }
      } else {
        const res = await onSaveHyakuninOverride(hFormId, builtPoem);
        if (!res || res.gasSynced) {
          showToast(
            hyakuninGasActive
              ? `百人一首 第${hFormId}番を更新し、シートへ反映しました。`
              : `百人一首 第${hFormId}番を更新しました。`
          );
        }
      }
    } finally {
      setIsSavingHyakunin(false);
    }
  };

  const handleDeleteCurrentHyakunin = async () => {
    await onDeleteHyakunin(hFormId);
    showToast(`百人一首 第${hFormId}番を削除しました。`);
    startNewHyakuninForm();
  };

  const handlePushAllHyakuninToGas = async () => {
    if (!isValidGasWebAppUrl(effectiveHyakuninGasUrl) || masterHyakunin.length === 0) return;
    setIsPushingAllHyakunin(true);
    setHGasFeedback(null);
    try {
      const res = await onSyncAllHyakunin();
      setHGasFeedback(
        `百人一首シートへ全件同期しました（更新 ${res.updatedCount}件 ／ 新規追記 ${res.appendedCount}件）。`
      );
      await onSyncHyakunin();
    } catch (err) {
      setHGasFeedback(err instanceof Error ? err.message : '百人一首の一括同期に失敗しました。');
    } finally {
      setIsPushingAllHyakunin(false);
    }
  };

  const handleDownloadHyakuninCsv = () => {
    const csvStr = serializeHyakuninToCsv(masterHyakunin);
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', '百人一首データ.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveJodoshiForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedMeanings: JodoshiMeaningItem[] = jFormMeanings
      .filter(m => m.label.trim().length > 0)
      .map((m, idx) => ({
        number: JODOSHI_CIRCLED_NUMS[idx] || `${idx + 1}.`,
        label: m.label.trim(),
        gloss: (m.gloss || '').trim(),
        isBold: Boolean(m.isBold),
        tip: (m.tip || '').trim(),
        mnemonic: (m.mnemonic || '').trim(),
      }));

    if (!jFormWord.trim() || cleanedMeanings.length === 0) {
      setJFormError('「助動詞」と「意味（1つ以上）」は必須です。');
      return;
    }

    const existing = masterJodoshi.find(item => item.id === jFormId);
    const meaningsRaw = serializeJodoshiMeanings(cleanedMeanings);
    const identificationTip =
      cleanedMeanings
        .map(m => (m.tip ? `${m.number}${m.label}：${m.tip}` : ''))
        .filter(Boolean)
        .join(' ／ ') ||
      existing?.identificationTip ||
      `${jFormConnDetail.trim() || jFormConnGroup}に接続する。`;

    const builtEntry: JodoshiEntry = {
      id: jFormId,
      word: jFormWord.trim(),
      connectionGroup: jFormConnGroup,
      kindGroupId: existing?.kindGroupId || `custom_${jFormId}`,
      kindGroupLabel:
        jFormKindLabel.trim() || existing?.kindGroupLabel || cleanedMeanings[0].label,
      meaningsRaw,
      meanings: cleanedMeanings,
      conjugations: {
        mizen: jFormConj.mizen.trim() || '―',
        renyo: jFormConj.renyo.trim() || '―',
        shushi: jFormConj.shushi.trim() || '―',
        rentai: jFormConj.rentai.trim() || '―',
        izen: jFormConj.izen.trim() || '―',
        meirei: jFormConj.meirei.trim() || '―',
      },
      conjugationType: jFormConjType.trim() || '特殊型',
      connectionDetail: jFormConnDetail.trim() || jFormConnGroup,
      mnemonic: jFormMnemonic.trim(),
      identificationTip,
      examples:
        existing?.examples && existing.examples.length > 0
          ? existing.examples
          : [
              {
                id: `custom-${jFormId}-1`,
                sentence: `${jFormWord.trim()}（${jFormConnDetail.trim() || jFormConnGroup}に接続）`,
                underlineText: jFormWord.trim().replace(/〈.*〉/, ''),
                baseForm: jFormWord.trim(),
                contextMeaning: cleanedMeanings[0]?.label || '助動詞',
                conjugationForm: '終止形',
                translation: cleanedMeanings[0]?.gloss || cleanedMeanings[0]?.label || '',
                source: '追加助動詞',
                grammarNote: jFormMnemonic.trim() || identificationTip,
              },
            ],
    };

    setJFormError(null);
    setIsSavingJodoshi(true);
    try {
      if (jEditingMode === 'new' && !existing) {
        const res = await onAddJodoshi(builtEntry);
        setJEditingMode('edit');
        if (!res || res.gasSynced) {
          showToast(
            jodoshiGasActive
              ? `助動詞 No.${jFormId}「${builtEntry.word}」を保存し、シートへ反映しました。`
              : `助動詞 No.${jFormId}「${builtEntry.word}」を保存しました。`
          );
        }
      } else {
        const res = await onSaveJodoshiOverride(jFormId, builtEntry);
        if (!res || res.gasSynced) {
          showToast(
            jodoshiGasActive
              ? `助動詞 No.${jFormId}「${builtEntry.word}」を更新し、シートへ反映しました。`
              : `助動詞 No.${jFormId}「${builtEntry.word}」を更新しました。`
          );
        }
      }
    } finally {
      setIsSavingJodoshi(false);
    }
  };

  const handleDeleteCurrentJodoshi = async () => {
    await onDeleteJodoshi(jFormId);
    showToast(`助動詞 No.${jFormId} を削除しました。`);
    startNewJodoshiForm();
  };

  const handlePushAllJodoshiToGas = async () => {
    const targetGas = effectiveJodoshiGasUrl;
    if (!isValidGasWebAppUrl(targetGas) || masterJodoshi.length === 0) return;
    setIsPushingAllJodoshi(true);
    setJGasFeedback(null);
    try {
      const res = await syncAllJodoshiViaGas(targetGas, masterJodoshi);
      setJGasFeedback(
        `助動詞シートへ全件同期しました（更新 ${res.updatedCount}件 ／ 新規追記 ${res.appendedCount}件）。`
      );
      await onSyncJodoshi();
    } catch (err) {
      setJGasFeedback(err instanceof Error ? err.message : '助動詞の一括同期に失敗しました。');
    } finally {
      setIsPushingAllJodoshi(false);
    }
  };

  const activeEditingVerb = useMemo(
    () => masterJodoshi.find(item => item.id === jFormId) || null,
    [masterJodoshi, jFormId]
  );

  const allExampleRecords = useMemo(
    () => extractAllExampleRecords(masterJodoshi),
    [masterJodoshi]
  );

  const exPreviewParsed = useMemo(
    () => parseBracketedExampleSentence(exBracketedSentence),
    [exBracketedSentence]
  );

  const handleWrapSelectionInBrackets = () => {
    const input = exInputRef.current;
    if (!input) return;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    if (start === end) return;
    const cleanText = exBracketedSentence;
    const selected = cleanText.slice(start, end);
    if (!selected) return;
    const withoutOldBrackets = cleanText.replace(/[\[［\]］]/g, '');
    // Compute position cleanly when brackets didn't precede or simply replace directly
    const nextStr = `${cleanText.slice(0, start)}[${selected}]${cleanText.slice(end)}`;
    if (withoutOldBrackets.length > 0 && nextStr.match(/\[/g)?.length === 1) {
      setExBracketedSentence(nextStr);
    } else {
      const strippedBefore = cleanText.slice(0, start).replace(/[\[［\]］]/g, '');
      const strippedSel = selected.replace(/[\[［\]］]/g, '');
      const strippedAfter = cleanText.slice(end).replace(/[\[［\]］]/g, '');
      setExBracketedSentence(`${strippedBefore}[${strippedSel}]${strippedAfter}`);
    }
  };

  const handleSaveExampleClick = async () => {
    const parsed = parseBracketedExampleSentence(exBracketedSentence);
    if (!parsed.sentence) {
      setExError('例文を入力してください。');
      return;
    }
    if (!parsed.underlineText) {
      setExError('アンダーラインを引く助動詞の部分を [ ] で囲んでください（例：咲け[り]し花も）。');
      return;
    }
    if (!exContextMeaning.trim()) {
      setExError('文中の意味を入力してください。');
      return;
    }
    setExError(null);
    setIsSavingExample(true);
    try {
      const aliases = exAliases
        .split(/[、,/／]+/)
        .map(s => s.trim())
        .filter(Boolean);
      const record: JodoshiExampleRecord = {
        id: exEditingId || `custom-ex-${jFormId}-${Date.now()}`,
        jodoshiId: jFormId,
        baseForm: jFormWord.trim() || activeEditingVerb?.word || '',
        sentence: parsed.sentence,
        underlineText: parsed.underlineText,
        underlineIndex: parsed.underlineIndex,
        bracketedSentence: formatBracketedExampleSentence(
          parsed.sentence,
          parsed.underlineText,
          parsed.underlineIndex
        ),
        contextMeaning: exContextMeaning.trim(),
        ...(aliases.length > 0 ? { meaningAliases: aliases } : {}),
        conjugationForm: exConjForm,
        translation: exTranslation.trim(),
        ...(exSource.trim() ? { source: exSource.trim() } : {}),
        grammarNote: exGrammarNote.trim(),
        isCustomExample: true,
      };
      const res = await onSaveJodoshiExample(record);
      resetExampleForm();
      showToast(
        res && !res.gasSynced
          ? '例文を端末に保存しました（シート反映にはGASコード更新が必要です）。'
          : '例文を保存し、スプレッドシートの「例文」タブへ反映しました。'
      );
    } finally {
      setIsSavingExample(false);
    }
  };

  const handlePushAllExamplesToGas = async () => {
    const targetGas = effectiveJodoshiGasUrl;
    if (!isValidGasWebAppUrl(targetGas) || allExampleRecords.length === 0) return;
    setIsPushingAllExamples(true);
    setJGasFeedback(null);
    try {
      const res = await syncAllJodoshiExamplesViaGas(targetGas, allExampleRecords);
      setJGasFeedback(
        `「例文」タブへ全 ${allExampleRecords.length} 例文を同期しました（更新 ${res.updatedCount}件 ／ 新規追記 ${res.appendedCount}件）。`
      );
      await onSyncJodoshi();
    } catch (err) {
      setJGasFeedback(
        err instanceof Error ? err.message : '例文タブの一括同期に失敗しました。GASコードが最新かご確認ください。'
      );
    } finally {
      setIsPushingAllExamples(false);
    }
  };

  const handleCopyScript = () => {
    navigator.clipboard?.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2500);
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const dataUrl = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (dataUrl.startsWith('data:image/')) {
        saveCustomSiteLogo(dataUrl);
        setLogoSrc(dataUrl);
        setCustomLogoExists(true);
        showToast('サイトロゴとホームアイコンを更新しました。');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const text = typeof ev.target?.result === 'string' ? ev.target.result : '';
      const parsed = parseCsv(text);
      if (parsed.length > 0) {
        onUpdateSettings({
          ...settings,
          customCsvText: text,
          customCsvName: file.name,
        });
        showToast(`${file.name} から ${parsed.length} 語を読み込みました。`);
      } else {
        showToast('有効な単語行が見つかりませんでした。');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadCsv = () => {
    const csvStr = generateCsvString(masterWords);
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', '古文単語データ.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleLogout = () => {
    logoutAdmin();
    onLoggedOut();
  };

  const gasActive = isValidGasWebAppUrl(gasUrl);

  return (
    <div className="min-h-screen washi-canvas text-[#1F1B18] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FCF9F2]/95 backdrop-blur-md border-b border-[#D4CBB8] px-3 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToHome}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-semibold text-[#1F1B18] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>ホームへ</span>
            </button>
            <SiteLogo className="w-8 h-8" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-mincho text-base sm:text-lg font-bold text-[#1F1B18]">
                  編集者専用ページ
                </h1>
                <span
                  className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                    gasActive
                      ? 'bg-[#ECFDF5] border border-[#2F5D46]/40 text-[#2F5D46]'
                      : 'bg-[#FEF3C7] border border-[#D97706]/40 text-[#92400E]'
                  }`}
                >
                  {gasActive ? 'GASリアルタイム連携中' : 'GAS未接続（読込のみ）'}
                </span>
              </div>
              <p className="text-[11px] text-[#5C544B] hidden sm:block">
                単語の追加・修正・削除をスプレッドシートへ即時反映します
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('words');
                startNewWordForm();
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>新規単語</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('jodoshi');
                startNewJodoshiForm();
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1E3F5A] hover:bg-[#163046] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>新規助動詞</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('hyakunin');
                startNewHyakuninForm();
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#2F5D46] hover:bg-[#234735] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>新規和歌</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-medium text-[#5C544B] hover:text-[#1F1B18] flex items-center gap-1.5 cursor-pointer"
              title="編集者ログアウト"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ログアウト</span>
            </button>
          </div>
        </div>

        {/* Clean 5-Tab Switcher */}
        <div className="max-w-7xl mx-auto mt-2.5 flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'words', label: '単語編集', icon: BookOpen },
            { id: 'jodoshi', label: '助動詞編集', icon: TableProperties },
            { id: 'hyakunin', label: '百人一首編集', icon: Flower2 },
            { id: 'gas_sync', label: 'スプレッドシート・GAS連携', icon: FileSpreadsheet },
            { id: 'system', label: 'システム・点検', icon: Sliders },
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as EditorTabId)}
                className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  active
                    ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18]'
                    : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B] hover:text-[#1F1B18]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {statusBanner && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#2F5D46] text-[#FCF9F2] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 max-w-[92vw]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6">
        <div key={activeTab} className="animate-tab-slide">
        {/* TAB 1: SIMPLE INTUITIVE WORD EDITOR */}
        {activeTab === 'words' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT PANEL: Word List */}
            <section
              className={`lg:col-span-5 wa-card rounded-2xl p-4 space-y-3 ${
                mobileShowForm ? 'hidden lg:block' : 'block'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mincho text-sm font-bold text-[#1F1B18]">
                  登録単語一覧（{filteredWords.length}件）
                </h2>
                <button
                  type="button"
                  onClick={startNewWordForm}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-[#B83B2A] text-[#FCF9F2] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新しく追加</span>
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#6B635B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="番号・単語・漢字・意味で絞り込む..."
                  className="w-full h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg pl-9 pr-3 text-xs text-[#1F1B18] focus:outline-none focus:border-[#1E3F5A]"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSelectedChapter('all')}
                  className={`px-2.5 py-1.5 rounded-md whitespace-nowrap cursor-pointer border ${
                    selectedChapter === 'all'
                      ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A] font-semibold'
                      : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B]'
                  }`}
                >
                  全章
                </button>
                {KOBUN_CHAPTERS.map(ch => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChapter(ch.id)}
                    className={`px-2.5 py-1.5 rounded-md whitespace-nowrap cursor-pointer border ${
                      selectedChapter === ch.id
                        ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A] font-semibold'
                        : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B]'
                    }`}
                  >
                    {ch.shortName}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 max-h-[60vh] lg:max-h-[68vh] overflow-y-auto pr-1">
                {filteredWords.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#6B635B]">
                    単語が見つかりませんでした
                  </div>
                ) : (
                  filteredWords.map(w => {
                    const active = editingMode === 'edit' && formId === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => loadWordIntoForm(w)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[#FDF2F0] border-[#B83B2A]'
                            : 'bg-[#F5F0E6] border-[#E5DEC9] hover:border-[#B8AFA0]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#1E3F5A] shrink-0">
                              No.{w.id}
                            </span>
                            <span className="font-mincho font-bold text-sm text-[#1F1B18] truncate">
                              {w.word}
                            </span>
                            {w.kanji && (
                              <span className="text-[11px] text-[#5C544B] truncate">
                                【{w.kanji}】
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#5C544B] truncate mt-0.5">
                            {stripMeaningMarkers(w.meaning)}
                          </div>
                        </div>
                        {(w.partOfSpeech || w.conjugation) && (
                          <PartOfSpeechBadge
                            partOfSpeech={w.partOfSpeech}
                            conjugation={w.conjugation}
                            size="sm"
                          />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {/* RIGHT PANEL: Clean Numbered Form */}
            <section
              className={`lg:col-span-7 wa-card rounded-2xl p-4 sm:p-6 ${
                mobileShowForm ? 'block' : 'hidden lg:block'
              }`}
            >
              <form onSubmit={handleSaveWordForm} className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5DEC9]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileShowForm(false)}
                      className="lg:hidden min-h-[38px] px-2.5 py-1 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>一覧へ</span>
                    </button>
                    <h2 className="font-mincho text-base font-bold text-[#1F1B18]">
                      {editingMode === 'new' ? '新しい単語を登録' : `No.${formId} を編集`}
                    </h2>
                    <span className="text-[11px] text-[#5C544B]">
                      {getKobunPart(formId)?.shortName}
                    </span>
                  </div>

                  {editingMode === 'edit' && (
                    <button
                      type="button"
                      onClick={handleDeleteCurrentWord}
                      className="min-h-[36px] px-3 py-1 rounded-lg border border-[#B83B2A]/35 text-[#B83B2A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>削除</span>
                    </button>
                  )}
                </div>

                {/* No. + ① 単語 + ② 漢字等 */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">番号 (No.)</label>
                    <input
                      type="number"
                      min={1}
                      value={formId}
                      onChange={e => setFormId(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      disabled={editingMode === 'edit'}
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] disabled:opacity-65 rounded-xl px-3 font-mono font-bold text-sm text-[#1F1B18]"
                    />
                  </div>

                  <div className="sm:col-span-5 space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">単語（必須）</label>
                    <input
                      type="text"
                      value={formWord}
                      onChange={e => setFormWord(e.target.value)}
                      placeholder="例: をかし"
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 font-mincho font-bold text-sm text-[#1F1B18]"
                    />
                  </div>

                  <div className="sm:col-span-4 space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">漢字等</label>
                    <input
                      type="text"
                      value={formKanji}
                      onChange={e => setFormKanji(e.target.value)}
                      placeholder="例: 可笑し"
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-sm text-[#1F1B18]"
                    />
                  </div>
                </div>

                {/* 品詞・活用の種類 (Button Wizard) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#5C544B] block">
                    品詞・活用の種類（ボタン選択）
                  </label>
                  <PosConjugationWizard
                    partOfSpeech={formPos}
                    conjugation={formConj}
                    onChange={(p, c) => {
                      setFormPos(p);
                      setFormConj(c);
                    }}
                  />
                </div>

                {/* 意味（太字チェック） */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#5C544B] block">
                    意味（項目ごとに太字チェック可）
                  </label>
                  <MeaningListEditor meanings={formMeanings} onChange={setFormMeanings} />
                </div>

                {/* 備考・補足 */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#5C544B] block">備考・補足</label>
                  <input
                    type="text"
                    value={formNotes}
                    onChange={e => setFormNotes(e.target.value)}
                    placeholder="語源・接続・覚えるコツなど（任意）"
                    className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-sm text-[#1F1B18]"
                  />
                </div>

                {/* ⑦ 派生語・同音異義語などの枠 */}
                <RelatedFormsEditor forms={formRelated} onChange={setFormRelated} />

                {formError && (
                  <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#B83B2A] text-xs font-semibold text-[#8C2A1C] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="submit"
                    disabled={isSavingWord}
                    className="flex-1 min-h-[48px] px-6 py-3 rounded-xl bg-[#B83B2A] hover:bg-[#9E3021] disabled:opacity-60 text-[#FCF9F2] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {isSavingWord
                        ? 'スプレッドシートへ反映中...'
                        : gasActive
                        ? '保存してスプレッドシートへ即時反映'
                        : '保存する'}
                    </span>
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {/* TAB 2: JODOSHI (AUXILIARY VERB) EDITOR */}
        {activeTab === 'jodoshi' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT PANEL: Jodoshi List */}
            <section
              className={`lg:col-span-5 wa-card rounded-2xl p-4 space-y-3 ${
                jMobileShowForm ? 'hidden lg:block' : 'block'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mincho text-sm font-bold text-[#1F1B18]">
                  登録助動詞一覧（{filteredJodoshi.length}件）
                </h2>
                <button
                  type="button"
                  onClick={startNewJodoshiForm}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-[#1E3F5A] text-[#FCF9F2] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新しく追加</span>
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#6B635B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={jSearchQuery}
                  onChange={e => setJSearchQuery(e.target.value)}
                  placeholder="番号・助動詞・意味・覚え方で絞り込む..."
                  className="w-full h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg pl-9 pr-3 text-xs text-[#1F1B18] focus:outline-none focus:border-[#1E3F5A]"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setJSelectedConn('all')}
                  className={`px-2.5 py-1.5 rounded-md whitespace-nowrap cursor-pointer border ${
                    jSelectedConn === 'all'
                      ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A] font-semibold'
                      : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B]'
                  }`}
                >
                  全件
                </button>
                {JODOSHI_CONNECTION_GROUPS.map(conn => (
                  <button
                    key={conn}
                    type="button"
                    onClick={() => setJSelectedConn(conn)}
                    className={`px-2.5 py-1.5 rounded-md whitespace-nowrap cursor-pointer border ${
                      jSelectedConn === conn
                        ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A] font-semibold'
                        : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B]'
                    }`}
                  >
                    {conn}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 max-h-[60vh] lg:max-h-[68vh] overflow-y-auto pr-1">
                {filteredJodoshi.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#6B635B]">
                    助動詞が見つかりませんでした
                  </div>
                ) : (
                  filteredJodoshi.map(entry => {
                    const active = jEditingMode === 'edit' && jFormId === entry.id;
                    const hasBold = hasBoldJodoshiMeaning(entry);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => loadJodoshiIntoForm(entry)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[#FDF2F0] border-[#B83B2A]'
                            : 'bg-[#F5F0E6] border-[#E5DEC9] hover:border-[#B8AFA0]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#1E3F5A] shrink-0">
                              No.{entry.id}
                            </span>
                            <span className="font-mincho font-bold text-sm text-[#1F1B18] truncate">
                              {entry.word}
                            </span>
                            {hasBold && (
                              <span className="px-1.5 py-0.5 rounded bg-[#B83B2A]/15 text-[#B83B2A] text-[10px] font-bold shrink-0">
                                太字あり
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#5C544B] truncate mt-0.5">
                            {entry.meanings.map(m => `${m.number}${m.label}`).join(' ／ ')}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-[#EAE2D0] text-[10px] font-semibold text-[#5C544B] shrink-0">
                          {entry.connectionGroup}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {/* RIGHT PANEL: Jodoshi Editor Form */}
            <section
              className={`lg:col-span-7 wa-card rounded-2xl p-4 sm:p-6 ${
                jMobileShowForm ? 'block' : 'hidden lg:block'
              }`}
            >
              <form onSubmit={handleSaveJodoshiForm} className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5DEC9]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setJMobileShowForm(false)}
                      className="lg:hidden min-h-[38px] px-2.5 py-1 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>一覧へ</span>
                    </button>
                    <h2 className="font-mincho text-base font-bold text-[#1F1B18]">
                      {jEditingMode === 'new'
                        ? '新しい助動詞を登録'
                        : `助動詞 No.${jFormId}「${jFormWord}」を編集`}
                    </h2>
                  </div>

                  {jEditingMode === 'edit' && (
                    <button
                      type="button"
                      onClick={handleDeleteCurrentJodoshi}
                      className="min-h-[36px] px-3 py-1 rounded-lg border border-[#B83B2A]/35 text-[#B83B2A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>削除</span>
                    </button>
                  )}
                </div>

                {/* No. + 助動詞 + 接続グループ */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">番号 (No.)</label>
                    <input
                      type="number"
                      min={1}
                      value={jFormId}
                      onChange={e => setJFormId(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      disabled={jEditingMode === 'edit'}
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] disabled:opacity-65 rounded-xl px-3 font-mono font-bold text-sm text-[#1F1B18]"
                    />
                  </div>

                  <div className="sm:col-span-5 space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">
                      助動詞（必須）
                    </label>
                    <input
                      type="text"
                      value={jFormWord}
                      onChange={e => setJFormWord(e.target.value)}
                      placeholder="例: む〈ん〉"
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 font-mincho font-bold text-sm text-[#1F1B18]"
                    />
                  </div>

                  <div className="sm:col-span-4 space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">接続グループ</label>
                    <select
                      value={jFormConnGroup}
                      onChange={e => setJFormConnGroup(e.target.value as JodoshiConnectionGroup)}
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-xs font-semibold text-[#1F1B18]"
                    >
                      {JODOSHI_CONNECTION_GROUPS.map(g => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 種類グループ名 + 活用の型 + 接続の詳細 */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">種類グループ名</label>
                    <input
                      type="text"
                      value={jFormKindLabel}
                      onChange={e => setJFormKindLabel(e.target.value)}
                      placeholder="例: 受身・尊敬・自発・可能"
                      className="w-full h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-xs text-[#1F1B18]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">活用の型</label>
                    <input
                      type="text"
                      value={jFormConjType}
                      onChange={e => setJFormConjType(e.target.value)}
                      placeholder="例: 四段型 / 下二段型 / 特殊型"
                      className="w-full h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-xs text-[#1F1B18]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">接続の詳細</label>
                    <input
                      type="text"
                      value={jFormConnDetail}
                      onChange={e => setJFormConnDetail(e.target.value)}
                      placeholder="例: 活用語の未然形"
                      className="w-full h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-xs text-[#1F1B18]"
                    />
                  </div>
                </div>

                {/* 活用形入力 + 縦向きリアルタイムプレビュー */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#5C544B]">
                      活用表（未然形→命令形）
                    </label>
                    <span className="text-[11px] text-[#6B635B]">
                      「/」で左右分割（例: ざら/(ず)）、〈〉で左列別形（例: む〈ん〉）
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                    <div className="md:col-span-7 grid grid-cols-2 gap-2.5">
                      {CONJUGATION_ROWS.map(row => (
                        <div key={row.key} className="space-y-1">
                          <label className="text-[11px] font-bold text-[#5C544B] block">
                            {row.label}
                          </label>
                          <input
                            type="text"
                            value={jFormConj[row.key] === '◯' ? '―' : jFormConj[row.key]}
                            onChange={e =>
                              setJFormConj(prev => ({ ...prev, [row.key]: e.target.value }))
                            }
                            placeholder="―"
                            className="w-full h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs font-mincho font-semibold text-[#1F1B18]"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="md:col-span-5">
                      <div className="text-[10px] font-bold text-[#6B635B] mb-1">
                        縦書きプレビュー
                      </div>
                      <VerticalConjugationTable entry={jPreviewEntry} compact />
                    </div>
                  </div>
                </div>

                {/* 意味（太字トグル + 意味ごとの見分け方） */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#5C544B]">
                      意味一覧（番号ごとに太字設定・見分け方を設定可）
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setJFormMeanings(prev => [
                          ...prev,
                          {
                            number: JODOSHI_CIRCLED_NUMS[prev.length] || `${prev.length + 1}.`,
                            label: '',
                            gloss: '',
                            isBold: false,
                            tip: '',
                          },
                        ])
                      }
                      className="px-2.5 py-1 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-[11px] font-semibold text-[#1F1B18] flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>意味を追加</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {jFormMeanings.map((m, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-[#F5F0E6]/85 border border-[#DDD4C0] space-y-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mincho font-bold text-sm text-[#B83B2A] w-6 text-center shrink-0">
                            {JODOSHI_CIRCLED_NUMS[idx] || `${idx + 1}.`}
                          </span>
                          <input
                            type="text"
                            value={m.label}
                            onChange={e =>
                              setJFormMeanings(prev =>
                                prev.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it))
                              )
                            }
                            placeholder="意味ラベル（例: 推量）"
                            className="flex-1 min-w-[110px] h-9 bg-[#FCF9F2] border border-[#CFC5B0] rounded-lg px-2.5 text-xs font-semibold text-[#1F1B18]"
                          />
                          <input
                            type="text"
                            value={m.gloss}
                            onChange={e =>
                              setJFormMeanings(prev =>
                                prev.map((it, i) => (i === idx ? { ...it, gloss: e.target.value } : it))
                              )
                            }
                            placeholder="現代語訳（例: 〜だろう）"
                            className="flex-[1.3] min-w-[140px] h-9 bg-[#FCF9F2] border border-[#CFC5B0] rounded-lg px-2.5 text-xs text-[#1F1B18]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setJFormMeanings(prev =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, isBold: !it.isBold } : it
                                )
                              )
                            }
                            className={`h-9 px-2.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                              m.isBold
                                ? 'bg-[#B83B2A] text-[#FCF9F2] border-[#B83B2A]'
                                : 'bg-[#FCF9F2] text-[#5C544B] border-[#CFC5B0] hover:text-[#1F1B18]'
                            }`}
                            title="この意味を太字強調する"
                          >
                            <Bold className="w-3.5 h-3.5" />
                            <span>太字</span>
                          </button>
                          {jFormMeanings.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setJFormMeanings(prev => prev.filter((_, i) => i !== idx))
                              }
                              className="h-9 px-2 rounded-lg border border-[#B83B2A]/30 text-[#B83B2A] hover:bg-[#FDF2F0] cursor-pointer"
                              title="この意味を削除"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="pl-8 space-y-1.5">
                          <input
                            type="text"
                            value={m.tip || ''}
                            onChange={e =>
                              setJFormMeanings(prev =>
                                prev.map((it, i) => (i === idx ? { ...it, tip: e.target.value } : it))
                              )
                            }
                            placeholder="見分け方（任意：例「主語が一人称で文末にあるとき」）"
                            className="w-full h-9 bg-[#FCF9F2] border border-[#DDD4C0] rounded-lg px-2.5 text-[11px] text-[#1E3F5A]"
                          />
                          <input
                            type="text"
                            value={m.mnemonic || ''}
                            onChange={e =>
                              setJFormMeanings(prev =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, mnemonic: e.target.value } : it
                                )
                              )
                            }
                            placeholder="この意味の覚え方（任意：例「一人称なら『〜しよう』と意志！」）"
                            className="w-full h-9 bg-[#FFFDF7] border border-[#E7D3B0] rounded-lg px-2.5 text-[11px] text-[#6E471B]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 備考・覚え方 */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#5C544B] block">
                    全体の備考・覚え方（シートのM列に保存）
                  </label>
                  <textarea
                    rows={3}
                    value={jFormMnemonic}
                    onChange={e => setJFormMnemonic(e.target.value)}
                    placeholder="語呂合わせ、活用のコツ、判別の補足メモなど"
                    className="w-full bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl p-3 text-xs leading-relaxed text-[#1F1B18]"
                  />
                </div>

                {jFormError && (
                  <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#B83B2A] text-xs font-semibold text-[#8C2A1C] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{jFormError}</span>
                  </div>
                )}

                <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="submit"
                    disabled={isSavingJodoshi}
                    className="flex-1 min-h-[48px] px-6 py-3 rounded-xl bg-[#1E3F5A] hover:bg-[#163046] disabled:opacity-60 text-[#FCF9F2] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {isSavingJodoshi
                        ? '助動詞を保存・同期中...'
                        : jodoshiGasActive
                        ? '保存して助動詞シートへ即時反映'
                        : '保存する'}
                    </span>
                  </button>
                </div>
              </form>

              {/* 例文の管理（[]でアンダーライン指定・『例文』タブと連動） */}
              {jEditingMode === 'edit' && (
                <div className="mt-6 pt-5 border-t-2 border-[#E5DEC9] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-mincho text-sm sm:text-base font-bold text-[#1E3F5A]">
                        「{jFormWord}」の例文管理（[]でアンダーライン指定）
                      </h3>
                      <p className="text-[11px] text-[#5C544B]">
                        アンダーラインを引く部分を <code className="px-1 py-0.5 rounded bg-[#EAE2D0]">[り]</code> のように角括弧で囲むと、問題や一覧で下線表示されます。
                      </p>
                    </div>
                  </div>

                  {/* Existing examples list */}
                  <div className="space-y-2">
                    {(activeEditingVerb?.examples || []).map((ex, ei) => (
                      <div
                        key={ex.id}
                        className="p-3 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] space-y-1.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] text-[#6B635B]">
                              例{ei + 1}
                              {ex.source ? `｜${ex.source}` : ''}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[#FDF2F0] border border-[#B83B2A]/30 text-[#8C2A1C] font-bold text-[10px]">
                              意味：{ex.contextMeaning}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[#F0F4F8] border border-[#1E3F5A]/25 text-[#1E3F5A] font-bold text-[10px]">
                              {ex.conjugationForm}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setExEditingId(ex.id);
                                setExBracketedSentence(
                                  formatBracketedExampleSentence(
                                    ex.sentence,
                                    ex.underlineText,
                                    ex.underlineIndex
                                  )
                                );
                                setExContextMeaning(ex.contextMeaning);
                                setExConjForm(ex.conjugationForm);
                                setExTranslation(ex.translation || '');
                                setExSource(ex.source || '');
                                setExGrammarNote(ex.grammarNote || '');
                                setExAliases((ex.meaningAliases || []).join('、'));
                                setExError(null);
                              }}
                              className="px-2 py-1 rounded-md border border-[#CFC5B0] bg-[#FCF9F2] hover:bg-[#EFE8D8] text-[11px] font-semibold cursor-pointer"
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteJodoshiExample(ex.id);
                                if (exEditingId === ex.id) resetExampleForm();
                                showToast('例文を削除しました。');
                              }}
                              className="px-2 py-1 rounded-md border border-[#B83B2A]/30 text-[#B83B2A] hover:bg-[#FDF2F0] text-[11px] cursor-pointer"
                            >
                              削除
                            </button>
                          </div>
                        </div>
                        <div className="font-mincho text-sm font-bold text-[#1F1B18]">
                          <UnderlinedSentence
                            sentence={ex.sentence}
                            underlineText={ex.underlineText}
                            underlineIndex={ex.underlineIndex}
                          />
                        </div>
                        {ex.translation && (
                          <div className="text-[11px] text-[#5C544B]">訳：{ex.translation}</div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Add / Edit Example Form */}
                  <div className="p-4 rounded-xl bg-[#FCF9F2] border border-[#CFC5B0] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1F1B18]">
                        {exEditingId ? '例文を編集' : '新しい例文を追加'}
                      </span>
                      {exEditingId && (
                        <button
                          type="button"
                          onClick={resetExampleForm}
                          className="text-[11px] text-[#5C544B] hover:underline cursor-pointer"
                        >
                          新規追加に戻す
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <label className="text-[11px] font-bold text-[#5C544B]">
                          例文（助動詞を [ ] で囲む）
                        </label>
                        <button
                          type="button"
                          onClick={handleWrapSelectionInBrackets}
                          className="px-2 py-0.5 rounded border border-[#1E3F5A]/35 bg-[#F0F4F8] text-[#1E3F5A] text-[10px] font-bold cursor-pointer"
                        >
                          選択した文字を [ ] で囲む
                        </button>
                      </div>
                      <input
                        ref={exInputRef}
                        type="text"
                        value={exBracketedSentence}
                        onChange={e => setExBracketedSentence(e.target.value)}
                        placeholder="例：昨日まで咲け[り]し花も散りにけり"
                        className="w-full h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 font-mincho text-sm text-[#1F1B18]"
                      />
                      {exPreviewParsed.sentence && (
                        <div className="px-3 py-1.5 rounded-lg bg-[#F5F0E6]/70 border border-[#E5DEC9] text-xs font-mincho">
                          <span className="text-[10px] text-[#6B635B] font-sans mr-2">下線プレビュー：</span>
                          <UnderlinedSentence
                            sentence={exPreviewParsed.sentence}
                            underlineText={exPreviewParsed.underlineText}
                            underlineIndex={exPreviewParsed.underlineIndex}
                          />
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#5C544B] block">
                          文中の意味（必須）
                        </label>
                        <input
                          type="text"
                          value={exContextMeaning}
                          onChange={e => setExContextMeaning(e.target.value)}
                          placeholder="例：完了 / 存続 / 推量"
                          className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs text-[#1F1B18]"
                        />
                        {jFormMeanings.some(m => m.label.trim()) && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {jFormMeanings
                              .filter(m => m.label.trim())
                              .map((m, mi) => (
                                <button
                                  key={mi}
                                  type="button"
                                  onClick={() => setExContextMeaning(m.label.trim())}
                                  className="px-1.5 py-0.5 rounded bg-[#EAE2D0] hover:bg-[#DDD3BD] text-[10px] font-semibold text-[#1F1B18] cursor-pointer"
                                >
                                  {m.label}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#5C544B] block">
                          文中の活用形
                        </label>
                        <select
                          value={exConjForm}
                          onChange={e =>
                            setExConjForm(e.target.value as JodoshiConjugationFormName)
                          }
                          className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs font-semibold text-[#1F1B18]"
                        >
                          {(['未然形', '連用形', '終止形', '連体形', '已然形', '命令形'] as const).map(
                            f => (
                              <option key={f} value={f}>
                                {f}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#5C544B] block">現代語訳</label>
                        <input
                          type="text"
                          value={exTranslation}
                          onChange={e => setExTranslation(e.target.value)}
                          placeholder="例：昨日まで咲いていた花も散ってしまったなあ。"
                          className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs text-[#1F1B18]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#5C544B] block">出典（任意）</label>
                        <input
                          type="text"
                          value={exSource}
                          onChange={e => setExSource(e.target.value)}
                          placeholder="例：古今和歌集 / 土佐日記"
                          className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs text-[#1F1B18]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#5C544B] block">
                          意味の別解（任意・読点区切り）
                        </label>
                        <input
                          type="text"
                          value={exAliases}
                          onChange={e => setExAliases(e.target.value)}
                          placeholder="例：継続、ている"
                          className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs text-[#1F1B18]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#5C544B] block">文法解説</label>
                        <input
                          type="text"
                          value={exGrammarNote}
                          onChange={e => setExGrammarNote(e.target.value)}
                          placeholder="接続や見分け方の解説"
                          className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs text-[#1F1B18]"
                        />
                      </div>
                    </div>

                    {exError && (
                      <div className="p-2.5 rounded-lg bg-[#FDF2F0] border border-[#B83B2A] text-[11px] font-semibold text-[#8C2A1C]">
                        {exError}
                      </div>
                    )}

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={isSavingExample}
                        onClick={handleSaveExampleClick}
                        className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#B83B2A] hover:bg-[#9E3021] disabled:opacity-60 text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>
                          {isSavingExample
                            ? '保存中...'
                            : jodoshiGasActive
                            ? '例文を保存して「例文」タブへ反映'
                            : '例文を保存する'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 3: HYAKUNIN ISSHU EDITOR */}
        {activeTab === 'hyakunin' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT PANEL: Poem List */}
            <section
              className={`lg:col-span-5 wa-card rounded-2xl p-4 space-y-3 ${
                hMobileShowForm ? 'hidden lg:block' : 'block'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mincho text-sm font-bold text-[#1F1B18]">
                  登録和歌一覧（{filteredHyakunin.length}首）
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSyncHyakunin()}
                    disabled={isSyncingHyakunin}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-semibold text-[#1F1B18] flex items-center gap-1 cursor-pointer"
                    title="スプレッドシートから再読込"
                  >
                    <RotateCw className={`w-3.5 h-3.5 ${isSyncingHyakunin ? 'animate-spin' : ''}`} />
                    <span>同期</span>
                  </button>
                  <button
                    type="button"
                    onClick={startNewHyakuninForm}
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-[#2F5D46] text-[#FCF9F2] text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>追加</span>
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#6B635B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={hSearchQuery}
                  onChange={e => setHSearchQuery(e.target.value)}
                  placeholder="歌番号・歌句・作者・決まり字で絞り込む..."
                  className="w-full h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg pl-9 pr-3 text-xs text-[#1F1B18] focus:outline-none focus:border-[#2F5D46]"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setHSelectedSeason('all')}
                  className={`px-2.5 py-1.5 rounded-md whitespace-nowrap cursor-pointer border ${
                    hSelectedSeason === 'all'
                      ? 'bg-[#2F5D46] text-[#FCF9F2] border-[#2F5D46] font-semibold'
                      : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B]'
                  }`}
                >
                  全歌
                </button>
                {HYAKUNIN_SEASONS.map(season => (
                  <button
                    key={season}
                    type="button"
                    onClick={() => setHSelectedSeason(season)}
                    className={`px-2.5 py-1.5 rounded-md whitespace-nowrap cursor-pointer border ${
                      hSelectedSeason === season
                        ? 'bg-[#2F5D46] text-[#FCF9F2] border-[#2F5D46] font-semibold'
                        : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B]'
                    }`}
                  >
                    {season}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 max-h-[58vh] lg:max-h-[64vh] overflow-y-auto pr-1">
                {filteredHyakunin.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#6B635B]">
                    該当する和歌が見つかりませんでした
                  </div>
                ) : (
                  filteredHyakunin.map(poem => {
                    const active = hEditingMode === 'edit' && hFormId === poem.id;
                    return (
                      <button
                        key={poem.id}
                        type="button"
                        onClick={() => loadHyakuninIntoForm(poem)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[#EDF7F1] border-[#2F5D46]'
                            : 'bg-[#F5F0E6] border-[#E5DEC9] hover:border-[#B8AFA0]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#2F5D46] shrink-0">
                              第{poem.id}番
                            </span>
                            <span className="font-mincho font-bold text-sm text-[#1F1B18] truncate">
                              {poem.kamiNoKu}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#5C544B] truncate mt-0.5">
                            {poem.shimoNoKu} ／ {poem.author}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-[#EAE2D0] text-[10px] font-semibold text-[#5C544B] shrink-0">
                          {poem.seasonTag}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="pt-2 border-t border-[#E5DEC9] flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownloadHyakuninCsv}
                  className="flex-1 min-h-[36px] px-3 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>百人一首CSV書出</span>
                </button>
                {hyakuninGasActive && (
                  <button
                    type="button"
                    onClick={handlePushAllHyakuninToGas}
                    disabled={isPushingAllHyakunin}
                    className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#2F5D46] hover:bg-[#234735] text-[#FCF9F2] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{isPushingAllHyakunin ? '同期中...' : '全首GAS同期'}</span>
                  </button>
                )}
              </div>
            </section>

            {/* RIGHT PANEL: Hyakunin Editor Form */}
            <section
              className={`lg:col-span-7 wa-card rounded-2xl p-4 sm:p-6 ${
                hMobileShowForm ? 'block' : 'hidden lg:block'
              }`}
            >
              <form onSubmit={handleSaveHyakuninForm} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5DEC9]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setHMobileShowForm(false)}
                      className="lg:hidden min-h-[38px] px-2.5 py-1 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>一覧へ</span>
                    </button>
                    <h2 className="font-mincho text-base font-bold text-[#1F1B18]">
                      {hEditingMode === 'new' ? '新しい和歌を登録' : `第${hFormId}番を編集`}
                    </h2>
                  </div>

                  {hEditingMode === 'edit' && (
                    <button
                      type="button"
                      onClick={handleDeleteCurrentHyakunin}
                      className="min-h-[36px] px-3 py-1 rounded-lg border border-[#B83B2A]/35 text-[#B83B2A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>削除</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">歌番号 (No.)</label>
                    <input
                      type="number"
                      min={1}
                      value={hFormId}
                      onChange={e => setHFormId(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      disabled={hEditingMode === 'edit'}
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] disabled:opacity-65 rounded-xl px-3 font-mono font-bold text-sm text-[#1F1B18]"
                    />
                  </div>
                  <div className="sm:col-span-5 space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">作者名</label>
                    <input
                      type="text"
                      value={hFormAuthor}
                      onChange={e => setHFormAuthor(e.target.value)}
                      placeholder="例: 天智天皇"
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 font-mincho font-bold text-sm text-[#1F1B18]"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">決まり字</label>
                    <input
                      type="text"
                      value={hFormKimariji}
                      onChange={e => setHFormKimariji(e.target.value)}
                      placeholder="例: あきの"
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-xs text-[#1F1B18]"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">主題</label>
                    <select
                      value={hFormSeason}
                      onChange={e => setHFormSeason(e.target.value as HyakuninSeasonTag)}
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-2.5 text-xs font-semibold text-[#1F1B18]"
                    >
                      {HYAKUNIN_SEASONS.map(s => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">上の句（必須）</label>
                    <input
                      type="text"
                      value={hFormKami}
                      onChange={e => setHFormKami(e.target.value)}
                      placeholder="例: 秋の田の かりほの庵の 苫をあらみ"
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 font-mincho font-bold text-sm text-[#1F1B18]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">下の句（必須）</label>
                    <input
                      type="text"
                      value={hFormShimo}
                      onChange={e => setHFormShimo(e.target.value)}
                      placeholder="例: わが衣手は 露にぬれつつ"
                      className="w-full h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 font-mincho font-bold text-sm text-[#1F1B18]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#5C544B] block">ひらがなの読み</label>
                  <input
                    type="text"
                    value={hFormReading}
                    onChange={e => setHFormReading(e.target.value)}
                    placeholder="例: あきのたの かりほのいほの とまをあらみ わがころもでは つゆにぬれつつ"
                    className="w-full h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-xs text-[#1F1B18]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#5C544B] block">現代語訳</label>
                  <textarea
                    rows={2}
                    value={hFormTrans}
                    onChange={e => setHFormTrans(e.target.value)}
                    placeholder="歌の現代語訳を入力"
                    className="w-full bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl p-3 text-xs leading-relaxed text-[#1F1B18]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#5C544B] block">鑑賞・解説</label>
                  <textarea
                    rows={2}
                    value={hFormComm}
                    onChange={e => setHFormComm(e.target.value)}
                    placeholder="歌の背景や鑑賞ポイント"
                    className="w-full bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl p-3 text-xs leading-relaxed text-[#1F1B18]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">
                      修辞技法（| 区切り）
                    </label>
                    <input
                      type="text"
                      value={hFormRhetText}
                      onChange={e => setHFormRhetText(e.target.value)}
                      placeholder="例: 枕詞 | 掛詞"
                      className="w-full h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-xs text-[#1F1B18]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#5C544B] block">
                      品詞分解（語|品詞|活用型|活用形|意味; ...）
                    </label>
                    <input
                      type="text"
                      value={hFormTokensText}
                      onChange={e => setHFormTokensText(e.target.value)}
                      placeholder="例: 秋|名|||あき; の|格助|||〜の"
                      className="w-full h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-xs font-mono text-[#1F1B18]"
                    />
                  </div>
                </div>

                {hFormError && (
                  <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#B83B2A] text-xs font-semibold text-[#8C2A1C] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{hFormError}</span>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSavingHyakunin}
                    className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#2F5D46] hover:bg-[#234735] disabled:opacity-60 text-[#FCF9F2] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {isSavingHyakunin
                        ? '百人一首を保存・同期中...'
                        : hyakuninGasActive
                        ? '保存して百人一首シートへ即時反映'
                        : '保存する'}
                    </span>
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {/* TAB 4: GAS REALTIME SYNC, PUBLISHED SHEET, LOGO, CSV */}
        {activeTab === 'gas_sync' && (
          <div className="space-y-6 max-w-4xl mx-auto">
            {/* Google Apps Script Real-time Card */}
            <section className="wa-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-mincho text-base font-bold text-[#1F1B18] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#B83B2A]" />
                    <span>Google Apps Script (GAS) リアルタイム双方向連携</span>
                  </h2>
                  <p className="text-xs text-[#5C544B] mt-1 leading-relaxed">
                    ウェブ公開スプレッドシートへ、このサイトでの追加・修正・削除をリアルタイムで自動書き込み＆読み込みします。
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                    gasActive
                      ? 'bg-[#ECFDF5] border border-[#2F5D46]/40 text-[#2F5D46]'
                      : 'bg-[#F5F0E6] border border-[#CFC5B0] text-[#6B635B]'
                  }`}
                >
                  {gasActive ? '接続設定済み' : '未設定'}
                </span>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-[#5C544B] block">
                  GAS ウェブアプリ URL（デプロイURL）
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={gasInput}
                    onChange={e => setGasInput(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="flex-1 h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-xs font-mono text-[#1F1B18]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveAndTestGas}
                    disabled={isTestingGas}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCw className={`w-3.5 h-3.5 ${isTestingGas ? 'animate-spin' : ''}`} />
                    <span>{isTestingGas ? '接続中...' : '保存して接続テスト'}</span>
                  </button>
                </div>

                {(gasActive || jodoshiGasActive) && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap gap-2">
                      {gasActive && (
                        <button
                          type="button"
                          onClick={handlePushAllToGas}
                          disabled={isPushingAllGas}
                          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#2F5D46] hover:bg-[#234735] text-[#FCF9F2] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          <span>
                            {isPushingAllGas
                              ? '全単語を送信中...'
                              : `現在の全 ${masterWords.length} 語をシートへ一括同期`}
                          </span>
                        </button>
                      )}
                      {jodoshiGasActive && (
                        <>
                          <button
                            type="button"
                            onClick={handlePushAllJodoshiToGas}
                            disabled={isPushingAllJodoshi}
                            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1E3F5A] hover:bg-[#163046] text-[#FCF9F2] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <TableProperties className="w-3.5 h-3.5" />
                            <span>
                              {isPushingAllJodoshi
                                ? '全助動詞を送信中...'
                                : `現在の全 ${masterJodoshi.length} 助動詞をシートへ一括同期`}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={handlePushAllExamplesToGas}
                            disabled={isPushingAllExamples}
                            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>
                              {isPushingAllExamples
                                ? '全例文を送信中...'
                                : `現在の全 ${allExampleRecords.length} 例文を「例文」タブへ一括同期`}
                            </span>
                          </button>
                        </>
                      )}
                      {hyakuninGasActive && (
                        <button
                          type="button"
                          onClick={handlePushAllHyakuninToGas}
                          disabled={isPushingAllHyakunin}
                          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#2F5D46] hover:bg-[#234735] text-[#FCF9F2] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Flower2 className="w-3.5 h-3.5" />
                          <span>
                            {isPushingAllHyakunin
                              ? '全和歌を送信中...'
                              : `現在の全 ${masterHyakunin.length} 首を「百人一首」タブへ一括同期`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {gasFeedback && (
                  <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#CFC5B0] text-xs font-medium text-[#1F1B18]">
                    {gasFeedback}
                  </div>
                )}
                {jGasFeedback && (
                  <div className="p-3 rounded-xl bg-[#EDF4FA] border border-[#1E3F5A]/30 text-xs font-medium text-[#1F1B18]">
                    {jGasFeedback}
                  </div>
                )}
                {hGasFeedback && (
                  <div className="p-3 rounded-xl bg-[#EDF7F1] border border-[#2F5D46]/30 text-xs font-medium text-[#1F1B18]">
                    {hGasFeedback}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[#E5DEC9]">
                <button
                  type="button"
                  onClick={() => setShowGasTemplate(s => !s)}
                  className="text-xs font-bold text-[#1E3F5A] hover:underline flex items-center gap-1.5 cursor-pointer"
                >
                  <Code2 className="w-4 h-4" />
                  {showGasTemplate ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {showGasTemplate
                      ? 'GAS設定手順とコードを閉じる'
                      : '初めての方：スプレッドシートへのGAS設定手順とコードを表示'}
                  </span>
                </button>

                {showGasTemplate && (
                  <div className="mt-3 p-4 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] space-y-3 text-xs text-[#2F2824]">
                    <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                      <li>対象のスプレッドシートを開き、上部メニューの <strong>「拡張機能」→「Apps Script」</strong> を開きます。</li>
                      <li>下の「コードをコピー」を押して、エディタ内の既存コードをすべて消して貼り付けます（保存 Ctrl+S）。</li>
                      <li>右上の <strong>「デプロイ」→「新しいデプロイ」</strong> から種類「ウェブアプリ」を選択します。</li>
                      <li>次のユーザーとして実行：<strong>「自分」</strong>、アクセスできるユーザー：<strong>「全員」</strong> にし、発行されたURLを上の欄に貼り付けて保存します。</li>
                    </ol>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleCopyScript}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#1F1B18] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedScript ? 'コピーしました' : 'GASコード (コード.gs) をコピー'}</span>
                      </button>
                    </div>
                    <pre className="p-3 rounded-lg bg-[#1A1614] text-[#E5DEC9] text-[10px] font-mono overflow-x-auto max-h-48">
                      {GOOGLE_APPS_SCRIPT_TEMPLATE}
                    </pre>
                  </div>
                )}
              </div>
            </section>

            {/* Unified Published Sheet URL (Words + Jodoshi + Examples + Hyakunin in ONE link) & OAuth Fallback */}
            <section className="wa-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-mincho text-base font-bold text-[#1F1B18]">
                  公開スプレッドシートURL（共通 pubhtml リンク）
                </h2>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#2F5D46]/30 text-[#2F5D46] font-semibold">
                    古文単語 ({masterWords.length}語)
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#EDF4FA] border border-[#1E3F5A]/30 text-[#1E3F5A] font-semibold">
                    助動詞 ({masterJodoshi.length}語)
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border font-semibold ${
                      discoveredTabs?.examplesUrl
                        ? 'bg-[#ECFDF5] border-[#2F5D46]/30 text-[#2F5D46]'
                        : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B]'
                    }`}
                  >
                    例文 ({allExampleRecords.length}件)
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border font-semibold ${
                      discoveredTabs?.hyakuninUrl || hyakuninSheetUrl || hyakuninGasActive
                        ? 'bg-[#ECFDF5] border-[#2F5D46]/30 text-[#2F5D46]'
                        : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B]'
                    }`}
                  >
                    百人一首 ({masterHyakunin.length}首)
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#5C544B] block">
                  スプレッドシート公開リンク（1つの pubhtml URL から古文単語帳・助動詞・例文・百人一首・漢文の各タブを自動判別します）
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={unifiedSheetInput}
                    onChange={e => setUnifiedSheetInput(e.target.value)}
                    placeholder={DEFAULT_UNIFIED_SHEET_URL}
                    className="flex-1 h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-3 text-xs font-mono text-[#1F1B18]"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await onSaveUnifiedSheetUrl(unifiedSheetInput);
                      await Promise.all([onSyncSheet(), onSyncJodoshi(), onSyncHyakunin()]);
                      showToast('共通公開シートURLを保存し、古文単語・助動詞・例文・百人一首を同期しました。');
                    }}
                    disabled={isSyncingSheet || isSyncingJodoshi || isSyncingHyakunin}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1E3F5A] hover:bg-[#163046] text-[#FCF9F2] text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {isSyncingSheet || isSyncingJodoshi || isSyncingHyakunin ? '同期中...' : 'URL保存 & 全タブ読込'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] text-[#6B635B]">
                  {lastSyncedTime && (
                    <span>単語帳 最終同期: {new Date(lastSyncedTime).toLocaleTimeString('ja-JP')}</span>
                  )}
                  {lastJodoshiSyncedTime && (
                    <span>助動詞・例文 最終同期: {new Date(lastJodoshiSyncedTime).toLocaleTimeString('ja-JP')}</span>
                  )}
                  {lastHyakuninSyncedTime && (
                    <span>百人一首 最終同期: {new Date(lastHyakuninSyncedTime).toLocaleTimeString('ja-JP')}</span>
                  )}
                </div>
              </div>

              <details className="pt-2 border-t border-[#E5DEC9]">
                <summary className="text-[11px] font-semibold text-[#5C544B] cursor-pointer hover:text-[#1F1B18]">
                  詳細設定：シートタブごとの個別URL／専用GAS URLを上書きする場合
                </summary>
                <div className="mt-3 space-y-3">
                  <div className="space-y-1">
                    <span className="text-[11px] text-[#5C544B] block">古文単語帳 個別CSV URL</span>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={sheetUrlInput}
                        onChange={e => setSheetUrlInput(e.target.value)}
                        className="flex-1 h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          onSaveSheetUrl(sheetUrlInput);
                          await onSyncSheet();
                          showToast('単語帳個別URLを保存・同期しました。');
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-semibold cursor-pointer"
                      >
                        読込
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[#5C544B] block">助動詞 個別CSV URL</span>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={jSheetUrlInput}
                        onChange={e => setJSheetUrlInput(e.target.value)}
                        className="flex-1 h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          onSaveJodoshiSheetUrl(jSheetUrlInput);
                          await onSyncJodoshi();
                          showToast('助動詞個別URLを保存・同期しました。');
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-semibold cursor-pointer"
                      >
                        読込
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[#5C544B] block">
                      助動詞 専用GASウェブアプリURL（別スプレッドシートの場合のみ）
                    </span>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={jGasInput}
                        onChange={e => setJGasInput(e.target.value)}
                        placeholder="https://script.google.com/macros/s/.../exec"
                        className="flex-1 h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          onSaveJodoshiGasUrl(jGasInput);
                          await onSyncJodoshi();
                          showToast('助動詞専用GAS URLを保存・同期しました。');
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-semibold cursor-pointer"
                      >
                        保存 & 同期
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[#5C544B] block">百人一首 個別CSV URL</span>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={hSheetUrlInput}
                        onChange={e => setHSheetUrlInput(e.target.value)}
                        placeholder="https://docs.google.com/spreadsheets/d/.../pub?gid=...&single=true&output=csv"
                        className="flex-1 h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          onSaveHyakuninSheetUrl(hSheetUrlInput);
                          await onSyncHyakunin();
                          showToast('百人一首個別URLを保存・同期しました。');
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-semibold cursor-pointer"
                      >
                        読込
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[#5C544B] block">
                      百人一首 専用GASウェブアプリURL（別スプレッドシートの場合のみ）
                    </span>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={hGasInput}
                        onChange={e => setHGasInput(e.target.value)}
                        placeholder="https://script.google.com/macros/s/.../exec"
                        className="flex-1 h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          onSaveHyakuninGasUrl(hGasInput);
                          await onSyncHyakunin();
                          showToast('百人一首専用GAS URLを保存・同期しました。');
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-semibold cursor-pointer"
                      >
                        保存 & 同期
                      </button>
                    </div>
                  </div>
                </div>
              </details>

              <div className="pt-3 border-t border-[#E5DEC9] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#5C544B]">
                    Google OAuth直接書込（/d/ID/edit 形式をお持ちの場合）
                  </span>
                  {isGoogleAuthenticated ? (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#2F5D46] font-semibold">
                        連携中{googleUserEmail ? ` (${googleUserEmail})` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={onSignOutGoogle}
                        className="px-2.5 py-1 rounded border border-[#CFC5B0] bg-[#F5F0E6] text-[#5C544B] hover:text-[#1F1B18] cursor-pointer"
                      >
                        解除
                      </button>
                    </div>
                  ) : (
                    <GoogleSignInButton
                      onClick={onSignInGoogle}
                      label="Googleでログイン"
                    />
                  )}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={editSheetUrlInput}
                    onChange={e => setEditSheetUrlInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/シートID/edit"
                    className="flex-1 h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onSaveEditSheetUrl(editSheetUrlInput);
                      showToast(
                        extractSpreadsheetId(editSheetUrlInput)
                          ? '編集用スプレッドシートURLを保存しました。'
                          : '編集用URLを保存しました（書込には/d/ID/edit形式が必要です）。'
                      );
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-semibold cursor-pointer"
                  >
                    保存
                  </button>
                </div>
              </div>
            </section>

            {/* Site Logo & CSV Export/Import */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="wa-card rounded-2xl p-5 space-y-3">
                <h3 className="font-mincho text-sm font-bold text-[#1F1B18] flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-[#B83B2A]" />
                  <span>サイトロゴ・ホームアイコン設定</span>
                </h3>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl bg-[#F5F0E6] border border-dashed border-[#D4CBB8] flex items-center justify-center p-1 shrink-0">
                    <img
                      src={logoSrc || DEFAULT_LOGO_PATH}
                      alt="サイトロゴ"
                      className="w-full h-full object-contain bg-transparent"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={logoFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoFileInputRef.current?.click()}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#1E3F5A] text-[#FCF9F2] text-xs font-semibold cursor-pointer"
                    >
                      画像を選択
                    </button>
                    {customLogoExists && (
                      <button
                        type="button"
                        onClick={() => {
                          saveCustomSiteLogo('');
                          setLogoSrc(DEFAULT_LOGO_PATH);
                          setCustomLogoExists(false);
                          showToast('既定のロゴに戻しました。');
                        }}
                        className="min-h-[40px] px-3 py-2 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-medium cursor-pointer"
                      >
                        初期ロゴへ戻す
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="wa-card rounded-2xl p-5 space-y-3">
                <h3 className="font-mincho text-sm font-bold text-[#1F1B18]">
                  CSVバックアップ・読込
                </h3>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={csvFileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleCsvUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => csvFileInputRef.current?.click()}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>CSV読込</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV書き出し</span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: SYSTEM & DEBUG */}
        {activeTab === 'system' && (
          <div className="space-y-6 max-w-5xl mx-auto">
            <section className="wa-card rounded-2xl p-5 sm:p-6 space-y-5">
              <h2 className="font-mincho text-base font-bold text-[#1F1B18]">
                タイマー・ホーム表示の管理者オプション
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="p-4 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9] flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-[#1F1B18]">タイマー秒数制限を解除</div>
                    <div className="text-[11px] text-[#5C544B] mt-0.5">0.5秒〜60秒の自由設定を許可</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={!!settings.unrestrictedTimeRange}
                    onChange={e =>
                      onUpdateSettings({ ...settings, unrestrictedTimeRange: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#B83B2A]"
                  />
                </label>

                <div className="p-4 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9] space-y-2">
                  <div className="text-xs font-bold text-[#1F1B18]">再生倍速</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 2, 3, 5, 10].map(sp => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, speedMultiplier: sp })}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-mono font-bold border cursor-pointer ${
                          (settings.speedMultiplier || 1) === sp
                            ? 'bg-[#B83B2A] text-[#FCF9F2] border-[#B83B2A]'
                            : 'bg-[#FCF9F2] border-[#CFC5B0] text-[#5C544B]'
                        }`}
                      >
                        {sp}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-[#5C544B] block">
                  ホーム画面のお知らせ帯（任意）
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noticeInput}
                    onChange={e => setNoticeInput(e.target.value)}
                    placeholder="例: 今週は第三章の小テストを実施します"
                    className="flex-1 h-10 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ ...settings, systemNotice: noticeInput.trim() });
                      showToast('お知らせを更新しました。');
                    }}
                    className="min-h-[40px] px-4 rounded-lg bg-[#1F1B18] text-[#FCF9F2] text-xs font-bold cursor-pointer"
                  >
                    反映
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5DEC9] flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    injectSampleLearningData();
                    showToast('テスト用学習履歴を注入しました。');
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-medium cursor-pointer"
                >
                  サンプル履歴注入
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addBonusStudyTime(1800);
                    showToast('学習時間 +30分を加算しました。');
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-medium cursor-pointer"
                >
                  学習時間 +30分
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearAllStoredSessions();
                    showToast('学習履歴を初期化しました。');
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#B83B2A]/40 text-[#B83B2A] bg-[#FDF2F0] text-xs font-medium cursor-pointer"
                >
                  履歴リセット
                </button>
              </div>
            </section>

            <section className="wa-card rounded-2xl p-5 sm:p-6">
              <AdminDebugPanel
                masterWords={masterWords}
                rawCsvText={rawCsvText}
                sheetUrl={gasActive ? gasUrl : sheetUrl}
                wordOverrides={wordOverrides}
                onSaveWordOverride={onSaveWordOverride}
                onRemoveWordOverride={() => {}}
                onClearAllWordOverrides={onClearAllWordOverrides}
                onForceSyncWithCsv={onForceSyncWithCsv}
                isSyncingSheet={isSyncingSheet}
                lastSyncedTime={lastSyncedTime}
              />
            </section>
          </div>
        )}
        </div>
      </main>
    </div>
  );
};
