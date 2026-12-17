import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { TimerSettings, WordItem, ScreenDisplayMode } from './types';
import {
  getKobunWords,
  parseCsv,
  getLatestRawCsvText,
  generateCsvString,
  setCachedKobunWords,
  setLatestRawCsvText,
} from './utils/csv';
import {
  getInitialSheetWords,
  getLastSyncTimestamp,
  fetchRealtimeGoogleSheetWords,
  fetchAuthorizedGoogleSheetWords,
  writeWordToGoogleSheet,
  extractSpreadsheetId,
  extractSheetGid,
  getEditSpreadsheetUrl,
  saveEditSpreadsheetUrl,
  getStoredRawCsvText,
  getConfiguredSheetUrl,
  saveConfiguredSheetUrl,
  clearSheetCache,
  DEFAULT_GOOGLE_SHEET_URL,
  DEFAULT_UNIFIED_SHEET_URL,
  getUnifiedSheetUrl,
  saveUnifiedSheetUrl,
  discoverPublishedSheetTabs,
} from './utils/googleSheets';
import {
  initGoogleAuth,
  googleSignIn,
  googleSignOut,
  getGoogleAccessToken,
  getCurrentGoogleUser,
} from './utils/googleAuth';
import {
  isValidGasWebAppUrl,
  getGasWebAppUrl,
  saveGasWebAppUrl,
  fetchServerGasUrl,
  fetchWordsFromGas,
  upsertWordViaGas,
  deleteWordViaGas,
} from './utils/gas';
import { formatMeaningsPlain, parseMeaningEntries, hasBoldMeaning } from './utils/meaning';
import { getForgettingCurveSummary } from './utils/forgettingCurve';
import { getWordBookmarks, getMasteredWords } from './utils/wordbook';
import { getGamificationStats } from './utils/gamification';
import { HomeScreen } from './components/HomeScreen';
import { StudyConsolePage } from './components/StudyConsolePage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { TimerScreen } from './components/TimerScreen';
import { SettingsModal, SettingsTabId } from './components/SettingsModal';
import { HistoryModal } from './components/HistoryModal';
import { NicknameModal } from './components/NicknameModal';
import { AdminModal } from './components/AdminModal';
import { EditorPage } from './components/EditorPage';
import { PracticeDojoScreen, DojoMode } from './components/PracticeDojoScreen';
import { SeriousTestScreen } from './components/SeriousTestScreen';
import { WordOverridePatch } from './components/AdminDebugPanel';
import { WordbookScreen } from './components/WordbookScreen';
import { JodoshiScreen } from './components/JodoshiScreen';
import { JodoshiEntry } from './data/jodoshiData';
import {
  DEFAULT_JODOSHI_SHEET_URL,
  JodoshiOverrideMap,
  JodoshiExampleRecord,
  getConfiguredJodoshiSheetUrl,
  saveConfiguredJodoshiSheetUrl,
  getJodoshiGasUrl,
  saveJodoshiGasUrl,
  getInitialJodoshiEntries,
  getLastJodoshiSyncTimestamp,
  cacheJodoshiEntries,
  fetchRealtimeJodoshiSheet,
  fetchRealtimeJodoshiExamplesSheet,
  fetchJodoshiFromGas,
  fetchJodoshiExamplesFromGas,
  upsertJodoshiViaGas,
  deleteJodoshiViaGas,
  upsertJodoshiExampleViaGas,
  deleteJodoshiExampleViaGas,
  getJodoshiOverrides,
  saveJodoshiOverride,
  removeJodoshiOverride,
  getAddedJodoshi,
  saveAddedJodoshi,
  removeAddedJodoshi,
  applyJodoshiOverrides,
  getCachedJodoshiExamples,
  cacheJodoshiExamples,
  getCustomJodoshiExamples,
  saveCustomJodoshiExample,
  removeCustomJodoshiExample,
  getDeletedJodoshiExampleIds,
  markJodoshiExampleDeleted,
  mergeExamplesIntoJodoshiEntries,
} from './utils/jodoshiSheets';
import { SheetWriteConfirmModal } from './components/SheetWriteConfirmModal';
import { HyakuninIsshuScreen } from './components/HyakuninIsshuScreen';
import { KanbunScreen } from './components/KanbunScreen';
import { MobileBottomNav } from './components/MobileBottomNav';
import { KanbunPatternEntry, OkijiEntry } from './data/kanbunData';
import { HyakuninPoem } from './data/hyakuninIsshuTypes';
import {
  fetchKanbunPatternsFromSheet,
  fetchOkijiFromSheet,
  getInitialKanbunPatterns,
  getInitialOkijiEntries,
} from './utils/kanbunSheets';
import {
  HyakuninOverrideMap,
  applyHyakuninOverrides,
  cacheHyakuninPoems,
  deleteHyakuninViaGas,
  fetchHyakuninFromGas,
  fetchHyakuninPoemsFromSheet,
  getAddedHyakunin,
  getDeletedHyakuninIds,
  getHyakuninGasUrl,
  getHyakuninLastSyncTimestamp,
  getHyakuninOverrides,
  getInitialHyakuninPoems,
  getSavedHyakuninSheetUrl,
  markHyakuninDeleted,
  removeAddedHyakunin,
  removeHyakuninOverride,
  saveAddedHyakunin,
  saveHyakuninGasUrl,
  saveHyakuninOverride,
  saveHyakuninSheetUrl,
  syncAllHyakuninViaGas,
  unmarkHyakuninDeleted,
  upsertHyakuninViaGas,
} from './utils/hyakuninSheets';
import { WaAmbientBackdrop } from './components/JapaneseDecorations';
import { WaCutinOverlay } from './components/WaCutinOverlay';
import { AmbientBgmPlayer } from './components/AmbientBgmPlayer';
import { triggerWaCutin } from './utils/cutin';
import { getTodayWordsCount, getTodayKey } from './utils/history';
import { SavedWordSet, resolveWordSetWords } from './utils/wordSets';
import {
  isAdminAuthenticated,
  getWordOverrides,
  saveWordOverride,
  removeWordOverride,
  clearAllWordOverrides,
  applyWordOverrides,
  getAddedWords,
  saveAddedWord,
  removeAddedWord,
  purgeLegacyPlaceholderData,
  WordOverrideMap,
} from './utils/admin';

const STORAGE_KEY = 'kobuntimer_settings_v2';
const POLL_INTERVAL_MS = 12000;

const DEFAULT_SETTINGS: TimerSettings = {
  intervalSeconds: 10,
  cooldownSeconds: 1.0,
  rangeStart: 1,
  rangeEnd: 46,
  displayMode: 'word_and_timer',
  soundEnabled: true,
  soundType: 'chime',
  soundVolume: 0.8,
  showKanji: true,
  showConjugation: true,
  showMeaning: true,
  showNotes: true,
  meaningTimingMode: 'immediate',
  meaningDelaySeconds: 2.0,
  shuffle: false,
  loop: false,
  dailyWordGoal: 20,
  timeMoodMode: 'auto',
  reminderNotificationEnabled: false,
};

export default function App() {
  useEffect(() => {
    purgeLegacyPlaceholderData();
    try {
      localStorage.removeItem('kobuntimer_settings_v1');
    } catch {
      // ignore
    }
  }, []);

  const [settings, setSettings] = useState<TimerSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const minLimit = parsed.unrestrictedTimeRange ? 0.5 : 5;
        const maxLimit = parsed.unrestrictedTimeRange ? 60 : 20;
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          intervalSeconds: Math.max(minLimit, Math.min(maxLimit, parsed.intervalSeconds || 10)),
          cooldownSeconds: parsed.cooldownSeconds ?? 1.0,
          displayMode: parsed.displayMode || 'word_and_timer',
        };
      }
    } catch (e) {
      console.warn('Failed to parse saved settings:', e);
    }
    return DEFAULT_SETTINGS;
  });

  type AppView =
    | 'home'
    | 'console'
    | 'timer'
    | 'wordbook'
    | 'dojo'
    | 'test'
    | 'analytics'
    | 'jodoshi'
    | 'hyakunin'
    | 'kanbun'
    | 'editor';
  const [viewState, setViewState] = useState<{ view: AppView; dir: 'forward' | 'back' }>({
    view: 'home',
    dir: 'forward',
  });
  const view = viewState.view;
  const viewSlideDir = viewState.dir;
  const setView = useCallback((next: AppView | ((prev: AppView) => AppView)) => {
    setViewState(prev => {
      const target = typeof next === 'function' ? next(prev.view) : next;
      if (target === prev.view) return prev;
      const dir: 'forward' | 'back' = target === 'home' ? 'back' : 'forward';
      return { view: target, dir };
    });
  }, []);
  const [seriousTestInitialSubject, setSeriousTestInitialSubject] = useState<'words' | 'jodoshi'>('words');
  const [dojoMode, setDojoMode] = useState<DojoMode>('select');
  const [customSessionWordIds, setCustomSessionWordIds] = useState<number[] | null>(null);
  const [activeWordSetId, setActiveWordSetId] = useState<string | null>(null);
  const [timerBoldOnly, setTimerBoldOnly] = useState(false);
  const [timerJodoshiEntries, setTimerJodoshiEntries] = useState<JodoshiEntry[] | null>(null);
  const [timerJodoshiLabel, setTimerJodoshiLabel] = useState<string>('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('display');
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isNicknameOpen, setIsNicknameOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  const [wordOverrides, setWordOverrides] = useState<WordOverrideMap>(() => getWordOverrides());
  const [addedWords, setAddedWords] = useState<WordItem[]>(() => getAddedWords());
  const [gasUrl, setGasUrl] = useState<string>(() => getGasWebAppUrl());
  const [sheetUrl, setSheetUrl] = useState<string>(() => getConfiguredSheetUrl());
  const [editSheetUrl, setEditSheetUrl] = useState<string>(() => getEditSpreadsheetUrl());
  const [rawCsvText, setRawCsvText] = useState<string>(
    () => getStoredRawCsvText() || getLatestRawCsvText()
  );

  const [sheetWords, setSheetWords] = useState<WordItem[]>(() => getInitialSheetWords());
  const [isSyncingSheet, setIsSyncingSheet] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<number | null>(() => getLastSyncTimestamp());
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const [unifiedSheetUrl, setUnifiedSheetUrl] = useState<string>(() => getUnifiedSheetUrl());
  const [discoveredTabs, setDiscoveredTabs] = useState<{
    wordsUrl: string;
    jodoshiUrl: string;
    examplesUrl: string | null;
    kanbunUrl: string | null;
    okijiUrl: string | null;
    hyakuninUrl: string | null;
  } | null>(null);

  // Kanbun Patterns & Okiji Sheet Sync State
  const [kanbunPatterns, setKanbunPatterns] = useState<KanbunPatternEntry[]>(() =>
    getInitialKanbunPatterns()
  );
  const [okijiList, setOkijiList] = useState<OkijiEntry[]>(() => getInitialOkijiEntries());
  const [isSyncingKanbun, setIsSyncingKanbun] = useState(false);

  // Hyakunin Isshu Sheet & GAS Sync State
  const [hyakuninOverrides, setHyakuninOverrides] = useState<HyakuninOverrideMap>(() =>
    getHyakuninOverrides()
  );
  const [addedHyakunin, setAddedHyakunin] = useState<HyakuninPoem[]>(() => getAddedHyakunin());
  const [deletedHyakuninIds, setDeletedHyakuninIds] = useState<number[]>(() =>
    getDeletedHyakuninIds()
  );
  const [hyakuninGasUrl, setHyakuninGasUrl] = useState<string>(() => getHyakuninGasUrl());
  const [hyakuninSheetUrl, setHyakuninSheetUrl] = useState<string>(() =>
    getSavedHyakuninSheetUrl()
  );
  const [sheetHyakunin, setSheetHyakunin] = useState<HyakuninPoem[]>(() =>
    getInitialHyakuninPoems()
  );
  const [isSyncingHyakunin, setIsSyncingHyakunin] = useState(false);
  const [lastHyakuninSyncedTime, setLastHyakuninSyncedTime] = useState<number | null>(() =>
    getHyakuninLastSyncTimestamp()
  );

  // Jodoshi Sheet & GAS Sync State
  const [jodoshiOverrides, setJodoshiOverrides] = useState<JodoshiOverrideMap>(() =>
    getJodoshiOverrides()
  );
  const [addedJodoshi, setAddedJodoshi] = useState<JodoshiEntry[]>(() => getAddedJodoshi());
  const [jodoshiGasUrl, setJodoshiGasUrl] = useState<string>(() => getJodoshiGasUrl());
  const [jodoshiSheetUrl, setJodoshiSheetUrl] = useState<string>(() =>
    getConfiguredJodoshiSheetUrl()
  );
  const [sheetJodoshi, setSheetJodoshi] = useState<JodoshiEntry[]>(() =>
    getInitialJodoshiEntries()
  );
  const [sheetExamples, setSheetExamples] = useState<JodoshiExampleRecord[]>(() =>
    getCachedJodoshiExamples()
  );
  const [customExamples, setCustomExamples] = useState<JodoshiExampleRecord[]>(() =>
    getCustomJodoshiExamples()
  );
  const [deletedExampleIds, setDeletedExampleIds] = useState<string[]>(() =>
    getDeletedJodoshiExampleIds()
  );
  const [isSyncingJodoshi, setIsSyncingJodoshi] = useState(false);
  const [lastJodoshiSyncedTime, setLastJodoshiSyncedTime] = useState<number | null>(() =>
    getLastJodoshiSyncTimestamp()
  );

  // Google Auth & Sheets Write-back fallback states
  const [isGoogleAuthenticated, setIsGoogleAuthenticated] = useState<boolean>(() =>
    Boolean(getGoogleAccessToken())
  );
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(
    () => getCurrentGoogleUser()?.email ?? null
  );
  const [pendingSheetWrite, setPendingSheetWrite] = useState<{
    word: WordItem;
    action: 'add' | 'edit';
  } | null>(null);
  const [isWritingSheet, setIsWritingSheet] = useState(false);
  const [sheetWriteError, setSheetWriteError] = useState<string | null>(null);

  const lastSyncedCsvRef = useRef<string>(rawCsvText);
  const lastSyncedCountRef = useRef<number>(sheetWords.length);
  const lastSyncAttemptRef = useRef<number>(0);

  // Load server-persisted GAS URL on mount if present
  useEffect(() => {
    void fetchServerGasUrl().then(serverUrl => {
      if (serverUrl && isValidGasWebAppUrl(serverUrl)) {
        setGasUrl(serverUrl);
      }
    });
  }, []);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      user => {
        setIsGoogleAuthenticated(true);
        setGoogleUserEmail(user.email || null);
      },
      () => {
        setIsGoogleAuthenticated(Boolean(getGoogleAccessToken()));
        if (!getCurrentGoogleUser()) {
          setGoogleUserEmail(null);
        }
      }
    );
    return () => unsubscribe();
  }, []);

  const handleSignInGoogle = useCallback(async () => {
    const res = await googleSignIn();
    if (res) {
      setIsGoogleAuthenticated(true);
      setGoogleUserEmail(res.user.email || null);
      setSheetWriteError(null);
    }
  }, []);

  const handleSignOutGoogle = useCallback(async () => {
    await googleSignOut();
    setIsGoogleAuthenticated(false);
    setGoogleUserEmail(null);
  }, []);

  const handleSaveEditSheetUrl = useCallback((url: string) => {
    saveEditSpreadsheetUrl(url);
    setEditSheetUrl(url);
    setSheetWriteError(null);
  }, []);

  const handleSaveGasUrl = useCallback((url: string) => {
    saveGasWebAppUrl(url);
    setGasUrl(url.trim());
  }, []);

  const handleSaveJodoshiGasUrl = useCallback((url: string) => {
    saveJodoshiGasUrl(url);
    setJodoshiGasUrl(url.trim());
  }, []);

  const handleSaveJodoshiSheetUrl = useCallback((url: string) => {
    const trimmed = url.trim() || DEFAULT_JODOSHI_SHEET_URL;
    saveConfiguredJodoshiSheetUrl(trimmed);
    setJodoshiSheetUrl(trimmed);
  }, []);

  const handleSaveHyakuninGasUrl = useCallback((url: string) => {
    saveHyakuninGasUrl(url);
    setHyakuninGasUrl(url.trim());
  }, []);

  const handleSaveHyakuninSheetUrl = useCallback((url: string) => {
    const trimmed = url.trim();
    saveHyakuninSheetUrl(trimmed);
    setHyakuninSheetUrl(trimmed);
  }, []);

  const syncWordsToServer = useCallback(async (csvText: string) => {
    try {
      await fetch('/api/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvText }),
      });
    } catch (err) {
      console.warn('Server word sync skipped:', err);
    }
  }, []);

  const handleSyncSheet = useCallback(
    async (isManual = true, overrideUrl?: string) => {
      const activeGas = gasUrl.trim();
      const activeUrl = (overrideUrl ?? sheetUrl ?? DEFAULT_GOOGLE_SHEET_URL).trim();
      lastSyncAttemptRef.current = Date.now();

      // Priority 1: Real-time Google Apps Script (zero CDN delay)
      if (!overrideUrl && isValidGasWebAppUrl(activeGas)) {
        if (isManual) setIsSyncingSheet(true);
        try {
          const gasResult = await fetchWordsFromGas(activeGas);
          const changed = gasResult.csvText !== lastSyncedCsvRef.current;
          if (changed || lastSyncedCountRef.current !== gasResult.words.length) {
            lastSyncedCsvRef.current = gasResult.csvText;
            lastSyncedCountRef.current = gasResult.words.length;
            setSheetWords(gasResult.words);
            setRawCsvText(gasResult.csvText);
          }
          setLastSyncedTime(gasResult.timestamp);

          if (isManual) {
            setSyncFeedback(`GAS連携から最新 ${gasResult.words.length} 語を取得しました。`);
            setTimeout(() => setSyncFeedback(null), 3500);
          }
          if (isManual) setIsSyncingSheet(false);
          return;
        } catch (gasErr) {
          console.warn('GAS read failed, falling back to Sheets CSV:', gasErr);
          if (isManual) setIsSyncingSheet(false);
        }
      }

      // Priority 2: Authenticated OAuth Sheets API
      const accessToken = getGoogleAccessToken();
      const editId = extractSpreadsheetId(editSheetUrl);

      if (accessToken && editId) {
        if (isManual) setIsSyncingSheet(true);
        try {
          const authResult = await fetchAuthorizedGoogleSheetWords({
            spreadsheetId: editId,
            accessToken,
            gid: extractSheetGid(editSheetUrl),
          });
          const csvGenerated = generateCsvString(authResult.words);
          lastSyncedCsvRef.current = csvGenerated;
          lastSyncedCountRef.current = authResult.words.length;
          setSheetWords(authResult.words);
          setRawCsvText(csvGenerated);
          setLatestRawCsvText(csvGenerated);
          setLastSyncedTime(authResult.timestamp);

          if (isManual) {
            setSyncFeedback(`スプレッドシートから最新 ${authResult.words.length} 語を取得しました。`);
            setTimeout(() => setSyncFeedback(null), 3500);
          }
          if (isManual) setIsSyncingSheet(false);
          return;
        } catch (authErr) {
          console.warn('Authorized Sheets API read failed, falling back to published CSV:', authErr);
          if (isManual) setIsSyncingSheet(false);
        }
      }

      // Priority 3: Published Sheet CSV (via Unified pubhtml tab discovery when configured)
      let csvSourceUrl = activeUrl;
      if (!overrideUrl && unifiedSheetUrl.trim()) {
        try {
          const tabs = await discoverPublishedSheetTabs(unifiedSheetUrl);
          setDiscoveredTabs({
            wordsUrl: tabs.wordsUrl,
            jodoshiUrl: tabs.jodoshiUrl,
            examplesUrl: tabs.examplesUrl,
            kanbunUrl: tabs.kanbunUrl,
            okijiUrl: tabs.okijiUrl,
            hyakuninUrl: tabs.hyakuninUrl,
          });
          if (tabs.wordsUrl) csvSourceUrl = tabs.wordsUrl;
        } catch {
          // keep fallback activeUrl
        }
      }

      if (!csvSourceUrl) {
        const bundled = getKobunWords();
        setSheetWords(bundled);
        setRawCsvText(getLatestRawCsvText());
        return;
      }

      if (isManual) {
        setIsSyncingSheet(true);
      }

      try {
        const result = await fetchRealtimeGoogleSheetWords(csvSourceUrl);
        const changed = result.csvText !== lastSyncedCsvRef.current;

        if (changed || lastSyncedCountRef.current !== result.words.length) {
          lastSyncedCsvRef.current = result.csvText;
          lastSyncedCountRef.current = result.words.length;
          setSheetWords(result.words);
          setRawCsvText(result.csvText);
        }
        setLastSyncedTime(result.timestamp);

        if (isManual) {
          setSyncFeedback(`スプレッドシートから最新 ${result.words.length} 単語を取得しました。`);
          setTimeout(() => setSyncFeedback(null), 3500);
        }
      } catch (err) {
        console.warn('Spreadsheet fetch error:', err);
        if (isManual) {
          setSyncFeedback('スプレッドシートの取得に失敗しました。現在のデータを使用します。');
          setTimeout(() => setSyncFeedback(null), 4000);
        }
      } finally {
        if (isManual) {
          setIsSyncingSheet(false);
        }
      }
    },
    [gasUrl, sheetUrl, editSheetUrl, unifiedSheetUrl]
  );

  // Initial sync on mount & whenever sheetUrl/gasUrl changes
  useEffect(() => {
    void handleSyncSheet(false);
  }, [gasUrl, sheetUrl, handleSyncSheet]);

  // Real-time automatic background polling & window focus re-sync
  useEffect(() => {
    if (!sheetUrl.trim() && !isValidGasWebAppUrl(gasUrl)) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void handleSyncSheet(false);
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastSyncAttemptRef.current < 3000) return;
      void handleSyncSheet(false);
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [gasUrl, sheetUrl, handleSyncSheet]);

  const handleSyncJodoshi = useCallback(
    async (isManual = true, overrideUrl?: string) => {
      const effectiveGas = (jodoshiGasUrl || gasUrl || '').trim();
      const activeUrl = (
        overrideUrl ??
        jodoshiSheetUrl ??
        DEFAULT_JODOSHI_SHEET_URL
      ).trim();

      if (!overrideUrl && isValidGasWebAppUrl(effectiveGas)) {
        if (isManual) setIsSyncingJodoshi(true);
        try {
          const [gasRes, exGasRes] = await Promise.all([
            fetchJodoshiFromGas(effectiveGas),
            fetchJodoshiExamplesFromGas(effectiveGas).catch(() => ({
              examples: [] as JodoshiExampleRecord[],
              timestamp: Date.now(),
              supported: false,
            })),
          ]);
          if (exGasRes.supported && exGasRes.examples.length > 0) {
            setSheetExamples(exGasRes.examples);
          }
          if (gasRes.supported && gasRes.entries.length > 0) {
            setSheetJodoshi(gasRes.entries);
            setLastJodoshiSyncedTime(gasRes.timestamp);
            if (!exGasRes.supported && unifiedSheetUrl.trim()) {
              try {
                const tabs = await discoverPublishedSheetTabs(unifiedSheetUrl);
                setDiscoveredTabs({
                  wordsUrl: tabs.wordsUrl,
                  jodoshiUrl: tabs.jodoshiUrl,
                  examplesUrl: tabs.examplesUrl,
                  kanbunUrl: tabs.kanbunUrl,
                  okijiUrl: tabs.okijiUrl,
                  hyakuninUrl: tabs.hyakuninUrl,
                });
                if (tabs.examplesUrl) {
                  const exCsv = await fetchRealtimeJodoshiExamplesSheet(tabs.examplesUrl);
                  if (exCsv.examples.length > 0) setSheetExamples(exCsv.examples);
                }
              } catch {
                // optional examples tab
              }
            }
            if (isManual) {
              setSyncFeedback(
                `GAS連携から助動詞 ${gasRes.entries.length} 件を同期しました。`
              );
              setTimeout(() => setSyncFeedback(null), 3500);
            }
            if (isManual) setIsSyncingJodoshi(false);
            return;
          }
        } catch (err) {
          console.warn('Jodoshi GAS read skipped, falling back to published CSV:', err);
        }
      }

      let targetJodoshiCsv = activeUrl;
      let targetExamplesCsv: string | null = null;
      if (!overrideUrl && unifiedSheetUrl.trim()) {
        try {
          const tabs = await discoverPublishedSheetTabs(unifiedSheetUrl);
          setDiscoveredTabs({
            wordsUrl: tabs.wordsUrl,
            jodoshiUrl: tabs.jodoshiUrl,
            examplesUrl: tabs.examplesUrl,
            kanbunUrl: tabs.kanbunUrl,
            okijiUrl: tabs.okijiUrl,
            hyakuninUrl: tabs.hyakuninUrl,
          });
          if (tabs.jodoshiUrl) targetJodoshiCsv = tabs.jodoshiUrl;
          targetExamplesCsv = tabs.examplesUrl;
        } catch {
          // keep fallback activeUrl
        }
      }

      if (!targetJodoshiCsv) {
        if (isManual) setIsSyncingJodoshi(false);
        return;
      }

      if (isManual) setIsSyncingJodoshi(true);
      try {
        const [res, exRes] = await Promise.all([
          fetchRealtimeJodoshiSheet(targetJodoshiCsv),
          targetExamplesCsv
            ? fetchRealtimeJodoshiExamplesSheet(targetExamplesCsv).catch(() => null)
            : Promise.resolve(null),
        ]);
        setSheetJodoshi(res.entries);
        setLastJodoshiSyncedTime(res.timestamp);
        if (exRes && exRes.examples.length > 0) {
          setSheetExamples(exRes.examples);
        }
        if (isManual) {
          setSyncFeedback(
            `助動詞スプレッドシートから最新 ${res.entries.length} 件を取得しました。`
          );
          setTimeout(() => setSyncFeedback(null), 3500);
        }
      } catch (err) {
        console.warn('Jodoshi spreadsheet fetch error:', err);
        if (isManual) {
          setSyncFeedback('助動詞スプレッドシートの取得に失敗しました。現在のデータを使用します。');
          setTimeout(() => setSyncFeedback(null), 4000);
        }
      } finally {
        if (isManual) setIsSyncingJodoshi(false);
      }
    },
    [jodoshiGasUrl, gasUrl, jodoshiSheetUrl, unifiedSheetUrl]
  );

  useEffect(() => {
    void handleSyncJodoshi(false);
  }, [handleSyncJodoshi]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void handleSyncJodoshi(false);
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'visible') return;
      void handleSyncJodoshi(false);
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [handleSyncJodoshi]);

  const handleSaveSheetUrl = useCallback((url: string) => {
    const trimmed = url.trim() || DEFAULT_GOOGLE_SHEET_URL;
    saveConfiguredSheetUrl(trimmed);
    setSheetUrl(trimmed);
    if (extractSpreadsheetId(trimmed)) {
      setEditSheetUrl(getEditSpreadsheetUrl());
    }
    clearSheetCache();
  }, []);

  const handleSaveUnifiedSheetUrl = useCallback(async (url: string) => {
    const trimmed = url.trim() || DEFAULT_UNIFIED_SHEET_URL;
    saveUnifiedSheetUrl(trimmed);
    setUnifiedSheetUrl(trimmed);
    clearSheetCache();
    try {
      const tabs = await discoverPublishedSheetTabs(trimmed);
      setDiscoveredTabs({
        wordsUrl: tabs.wordsUrl,
        jodoshiUrl: tabs.jodoshiUrl,
        examplesUrl: tabs.examplesUrl,
        kanbunUrl: tabs.kanbunUrl,
        okijiUrl: tabs.okijiUrl,
        hyakuninUrl: tabs.hyakuninUrl,
      });
      if (tabs.wordsUrl) {
        saveConfiguredSheetUrl(tabs.wordsUrl);
        setSheetUrl(tabs.wordsUrl);
      }
      if (tabs.jodoshiUrl) {
        saveConfiguredJodoshiSheetUrl(tabs.jodoshiUrl);
        setJodoshiSheetUrl(tabs.jodoshiUrl);
      }
      if (tabs.hyakuninUrl) {
        saveHyakuninSheetUrl(tabs.hyakuninUrl);
        setHyakuninSheetUrl(tabs.hyakuninUrl);
      }
    } catch {
      // ignore discovery error
    }
  }, []);

  const handleSyncKanbun = useCallback(
    async (isManual = true) => {
      let targetPatternsUrl = discoveredTabs?.kanbunUrl || '';
      let targetOkijiUrl = discoveredTabs?.okijiUrl || '';
      const activeUnifiedUrl = (unifiedSheetUrl || DEFAULT_UNIFIED_SHEET_URL).trim();

      if ((!targetPatternsUrl || !targetOkijiUrl) && activeUnifiedUrl) {
        try {
          const tabs = await discoverPublishedSheetTabs(activeUnifiedUrl);
          setDiscoveredTabs({
            wordsUrl: tabs.wordsUrl,
            jodoshiUrl: tabs.jodoshiUrl,
            examplesUrl: tabs.examplesUrl,
            kanbunUrl: tabs.kanbunUrl,
            okijiUrl: tabs.okijiUrl,
            hyakuninUrl: tabs.hyakuninUrl,
          });
          if (!targetPatternsUrl && tabs.kanbunUrl) targetPatternsUrl = tabs.kanbunUrl;
          if (!targetOkijiUrl && tabs.okijiUrl) targetOkijiUrl = tabs.okijiUrl;
        } catch {
          // ignore tab discovery failure
        }
      }

      if (!targetPatternsUrl && !targetOkijiUrl) {
        if (isManual) {
          setSyncFeedback('漢文・置き字タブがまだ見つかりませんでした。現在のデータを使用します。');
          setTimeout(() => setSyncFeedback(null), 3500);
        }
        return;
      }

      if (isManual) setIsSyncingKanbun(true);
      try {
        const updates: string[] = [];
        if (targetPatternsUrl) {
          const fetchedPatterns = await fetchKanbunPatternsFromSheet(targetPatternsUrl);
          setKanbunPatterns(fetchedPatterns);
          updates.push(`句法 ${fetchedPatterns.length}件`);
        }
        if (targetOkijiUrl) {
          const fetchedOkiji = await fetchOkijiFromSheet(targetOkijiUrl);
          setOkijiList(fetchedOkiji);
          updates.push(`置き字 ${fetchedOkiji.length}件`);
        }
        if (isManual && updates.length > 0) {
          setSyncFeedback(`スプレッドシートから${updates.join('・')}を同期しました。`);
          setTimeout(() => setSyncFeedback(null), 3500);
        }
      } catch (err) {
        console.warn('Kanbun spreadsheet fetch error:', err);
        if (isManual) {
          setSyncFeedback('漢文シートの取得に失敗しました。現在のデータを使用します。');
          setTimeout(() => setSyncFeedback(null), 4000);
        }
      } finally {
        if (isManual) setIsSyncingKanbun(false);
      }
    },
    [discoveredTabs, unifiedSheetUrl]
  );

  useEffect(() => {
    void handleSyncKanbun(false);
  }, [handleSyncKanbun]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void handleSyncKanbun(false);
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'visible') return;
      void handleSyncKanbun(false);
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [handleSyncKanbun]);

  const handleSyncHyakunin = useCallback(
    async (isManual = true, overrideUrl?: string) => {
      const effectiveGas = (hyakuninGasUrl || gasUrl || '').trim();
      const activeSheetUrl = (
        overrideUrl ??
        hyakuninSheetUrl ??
        discoveredTabs?.hyakuninUrl ??
        ''
      ).trim();

      // Priority 1: GAS Web App (real-time)
      if (!overrideUrl && isValidGasWebAppUrl(effectiveGas)) {
        if (isManual) setIsSyncingHyakunin(true);
        try {
          const gasRes = await fetchHyakuninFromGas(effectiveGas);
          if (gasRes.supported && gasRes.poems.length > 0) {
            setSheetHyakunin(gasRes.poems);
            setLastHyakuninSyncedTime(gasRes.timestamp);
            if (isManual) {
              setSyncFeedback(`GAS連携から百人一首 ${gasRes.poems.length} 首を同期しました。`);
              setTimeout(() => setSyncFeedback(null), 3500);
            }
            if (isManual) setIsSyncingHyakunin(false);
            return;
          }
        } catch (err) {
          console.warn('Hyakunin GAS read skipped, falling back to published CSV:', err);
        }
      }

      // Priority 2: Published Sheet CSV (direct URL or auto-discovered from Unified pubhtml)
      let targetCsv = activeSheetUrl;
      if (!targetCsv && unifiedSheetUrl.trim()) {
        try {
          const tabs = await discoverPublishedSheetTabs(unifiedSheetUrl);
          setDiscoveredTabs({
            wordsUrl: tabs.wordsUrl,
            jodoshiUrl: tabs.jodoshiUrl,
            examplesUrl: tabs.examplesUrl,
            kanbunUrl: tabs.kanbunUrl,
            okijiUrl: tabs.okijiUrl,
            hyakuninUrl: tabs.hyakuninUrl,
          });
          if (tabs.hyakuninUrl) targetCsv = tabs.hyakuninUrl;
        } catch {
          // ignore
        }
      }

      if (!targetCsv) {
        if (isManual) {
          setIsSyncingHyakunin(false);
          setSyncFeedback('百人一首シートまたはGAS連携がまだ設定されていません。編集画面のGAS連携・百人一首タブから同期できます。');
          setTimeout(() => setSyncFeedback(null), 4000);
        }
        return;
      }

      if (isManual) setIsSyncingHyakunin(true);
      try {
        const res = await fetchHyakuninPoemsFromSheet(targetCsv);
        setSheetHyakunin(res.poems);
        setLastHyakuninSyncedTime(res.timestamp);
        if (isManual) {
          setSyncFeedback(`スプレッドシートから百人一首 ${res.poems.length} 首を取得しました。`);
          setTimeout(() => setSyncFeedback(null), 3500);
        }
      } catch (err) {
        console.warn('Hyakunin spreadsheet fetch error:', err);
        if (isManual) {
          setSyncFeedback('百人一首スプレッドシートの取得に失敗しました。現在のデータを使用します。');
          setTimeout(() => setSyncFeedback(null), 4000);
        }
      } finally {
        if (isManual) setIsSyncingHyakunin(false);
      }
    },
    [hyakuninGasUrl, gasUrl, hyakuninSheetUrl, discoveredTabs, unifiedSheetUrl]
  );

  useEffect(() => {
    void handleSyncHyakunin(false);
  }, [handleSyncHyakunin]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void handleSyncHyakunin(false);
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'visible') return;
      void handleSyncHyakunin(false);
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [handleSyncHyakunin]);

  const handleOpenSettings = useCallback((tab: SettingsTabId = 'display') => {
    setSettingsTab(tab);
    setIsSettingsOpen(true);
  }, []);

  const handleOpenHistory = useCallback(() => setIsHistoryOpen(true), []);
  const handleOpenNickname = useCallback(() => setIsNicknameOpen(true), []);
  const handleOpenWordbook = useCallback(() => setView('wordbook'), []);

  const handleOpenAdmin = useCallback(() => {
    if (isAdminAuthenticated()) {
      setView('editor');
    } else {
      setIsAdminOpen(true);
    }
  }, []);

  const handleStartDojo = useCallback((mode: DojoMode) => {
    if (!activeWordSetId) {
      setCustomSessionWordIds(null);
    }
    setTimerBoldOnly(false);
    setDojoMode(mode);
    setView('dojo');
  }, [activeWordSetId]);

  const handleStartWithRange = useCallback((start: number, end: number) => {
    setActiveWordSetId(null);
    setCustomSessionWordIds(null);
    setTimerBoldOnly(false);
    setTimerJodoshiEntries(null);
    setTimerJodoshiLabel('');
    setSettings(prev => ({
      ...prev,
      rangeStart: start,
      rangeEnd: end,
    }));
    setView('timer');
  }, []);

  const handleStartSelectedWords = useCallback((wordIds: number[]) => {
    if (wordIds.length === 0) return;
    setActiveWordSetId(null);
    setTimerBoldOnly(false);
    setTimerJodoshiEntries(null);
    setTimerJodoshiLabel('');
    setCustomSessionWordIds(wordIds);
    setView('timer');
  }, []);

  const handleStartDojoWithWords = useCallback((wordIds: number[], mode: DojoMode) => {
    if (wordIds.length === 0) return;
    setActiveWordSetId(null);
    setTimerBoldOnly(false);
    setTimerJodoshiEntries(null);
    setTimerJodoshiLabel('');
    setCustomSessionWordIds(wordIds);
    setDojoMode(mode);
    setView('dojo');
  }, []);

  const handleUpdateDailyGoal = useCallback((goal: number) => {
    setSettings(prev => ({ ...prev, dailyWordGoal: goal }));
  }, []);

  const handleToggleReminderNotification = useCallback(async () => {
    if (settings.reminderNotificationEnabled) {
      setSettings(prev => ({ ...prev, reminderNotificationEnabled: false }));
      setSyncFeedback('復習リマインド通知をオフにしました。');
      setTimeout(() => setSyncFeedback(null), 2600);
      return;
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setSyncFeedback('このブラウザではデスクトップ通知が利用できません。');
      setTimeout(() => setSyncFeedback(null), 3200);
      return;
    }

    let perm = Notification.permission;
    if (perm === 'default') {
      try {
        perm = await Notification.requestPermission();
      } catch {
        perm = 'denied';
      }
    }

    if (perm === 'granted') {
      setSettings(prev => ({ ...prev, reminderNotificationEnabled: true }));
      setSyncFeedback('復習リマインド通知を有効にしました。');
      setTimeout(() => setSyncFeedback(null), 2800);
    } else {
      setSettings(prev => ({ ...prev, reminderNotificationEnabled: false }));
      setSyncFeedback('ブラウザ設定で通知が拒否されているため、通知を有効にできませんでした。');
      setTimeout(() => setSyncFeedback(null), 3600);
    }
  }, [settings.reminderNotificationEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (e) {
      console.warn('Failed to save settings:', e);
    }
  }, [settings]);

  // Daily goal achievement celebration cut-in + once-per-day review reminder notification
  useEffect(() => {
    const goal = settings.dailyWordGoal || 20;
    const handleSessionRecorded = () => {
      const count = getTodayWordsCount();
      if (count >= goal) {
        const today = getTodayKey();
        try {
          const lastCelebrated = localStorage.getItem('kobuntimer_last_goal_cutin_date');
          if (lastCelebrated !== today) {
            localStorage.setItem('kobuntimer_last_goal_cutin_date', today);
            triggerWaCutin({
              sealText: '目標達成',
              title: `本日の目標 ${goal}語 達成！`,
              subtitle: '日々の精進が確かな力へ',
              tone: 'gold',
            });
          }
        } catch {
          // ignore storage errors
        }
      }
    };
    window.addEventListener('kobuntimer:session-recorded', handleSessionRecorded);
    return () => window.removeEventListener('kobuntimer:session-recorded', handleSessionRecorded);
  }, [settings.dailyWordGoal]);

  useEffect(() => {
    if (!settings.reminderNotificationEnabled) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const today = getTodayKey();
    try {
      const lastNotified = localStorage.getItem('kobuntimer_last_reminder_notif_date');
      if (lastNotified === today) return;
      const count = getTodayWordsCount();
      const goal = settings.dailyWordGoal || 20;
      if (count >= goal) return;

      const summary = getForgettingCurveSummary({
        words: sheetWords,
        bookmarks: getWordBookmarks(),
        mastered: getMasteredWords(),
        missCounts: getGamificationStats().wordMissCounts,
      });
      if (summary.dueWords.length > 0) {
        localStorage.setItem('kobuntimer_last_reminder_notif_date', today);
        new Notification('ことのは時計｜本日の復習リマインド', {
          body: `要復習の古文単語が ${summary.dueWords.length}語 あります（今日の目標まであと ${Math.max(1, goal - count)}語）。`,
        });
      }
    } catch {
      // ignore notification or storage restrictions
    }
  }, [settings.reminderNotificationEnabled, settings.dailyWordGoal, sheetWords]);

  const masterWords: WordItem[] = useMemo(() => {
    let base: WordItem[];
    if (settings.customCsvText && settings.customCsvText.trim()) {
      const parsed = parseCsv(settings.customCsvText);
      base = parsed.length > 0 ? parsed : sheetWords;
    } else {
      base = sheetWords;
    }
    return applyWordOverrides(base, wordOverrides, addedWords);
  }, [settings.customCsvText, sheetWords, wordOverrides, addedWords]);

  const masterJodoshi: JodoshiEntry[] = useMemo(() => {
    const base = applyJodoshiOverrides(sheetJodoshi, jodoshiOverrides, addedJodoshi);
    return mergeExamplesIntoJodoshiEntries(
      base,
      sheetExamples,
      customExamples,
      deletedExampleIds
    );
  }, [sheetJodoshi, jodoshiOverrides, addedJodoshi, sheetExamples, customExamples, deletedExampleIds]);

  const masterHyakunin: HyakuninPoem[] = useMemo(
    () =>
      applyHyakuninOverrides(
        sheetHyakunin,
        hyakuninOverrides,
        addedHyakunin,
        deletedHyakuninIds
      ),
    [sheetHyakunin, hyakuninOverrides, addedHyakunin, deletedHyakuninIds]
  );

  const getCurrentBaseWords = useCallback((): WordItem[] => {
    if (settings.customCsvText && settings.customCsvText.trim()) {
      const parsed = parseCsv(settings.customCsvText);
      if (parsed.length > 0) return parsed;
    }
    return sheetWords;
  }, [settings.customCsvText, sheetWords]);

  const propagateWordChanges = useCallback(
    (nextOverrides: WordOverrideMap, nextAdded: WordItem[], expandedId?: number) => {
      const base = getCurrentBaseWords();
      const nextMaster = applyWordOverrides(base, nextOverrides, nextAdded);
      const nextCsv = generateCsvString(nextMaster);

      setRawCsvText(nextCsv);
      setLatestRawCsvText(nextCsv);
      setCachedKobunWords(nextMaster);

      setSettings(prev => {
        const shouldUpdateCsv = Boolean(prev.customCsvText && prev.customCsvText.trim());
        const nextRangeEnd =
          expandedId !== undefined && expandedId > prev.rangeEnd ? expandedId : prev.rangeEnd;
        if (!shouldUpdateCsv && nextRangeEnd === prev.rangeEnd) {
          return prev;
        }
        return {
          ...prev,
          ...(shouldUpdateCsv ? { customCsvText: nextCsv } : {}),
          rangeEnd: nextRangeEnd,
        };
      });

      void syncWordsToServer(nextCsv);
    },
    [getCurrentBaseWords, syncWordsToServer]
  );

  const pushWordToSheet = useCallback(
    async (word: WordItem, action: 'add' | 'edit'): Promise<{ gasSynced: boolean; error?: string }> => {
      // Priority 1: Direct real-time Google Apps Script write
      if (isValidGasWebAppUrl(gasUrl)) {
        try {
          await upsertWordViaGas(gasUrl, word);
        } catch (err) {
          console.warn('GAS upsert error:', err);
          const msg = err instanceof Error ? err.message : '通信エラー';
          setSyncFeedback(`GAS書込に失敗したため端末内に一時保存しました（${msg}）`);
          setTimeout(() => setSyncFeedback(null), 5000);
          return { gasSynced: false, error: msg };
        }

        // Write succeeded! Optimistically update sheetWords & clear local override immediately
        const cleanEntries =
          word.meanings && word.meanings.length > 0
            ? word.meanings
            : parseMeaningEntries(word.meaning || '');
        const cleanWord: WordItem = {
          ...word,
          meaning: formatMeaningsPlain(cleanEntries) || word.meaning,
          meanings: cleanEntries,
          isCustomAdded: false,
          isCustomEdited: false,
        };
        setSheetWords(prev => {
          const exists = prev.some(w => w.id === cleanWord.id);
          const updated = exists
            ? prev.map(w => (w.id === cleanWord.id ? cleanWord : w))
            : [...prev, cleanWord].sort((a, b) => a.id - b.id);
          const nextCsv = generateCsvString(updated);
          lastSyncedCsvRef.current = nextCsv;
          lastSyncedCountRef.current = updated.length;
          setRawCsvText(nextCsv);
          setLatestRawCsvText(nextCsv);
          setCachedKobunWords(updated);
          return updated;
        });
        const nextOv = removeWordOverride(word.id);
        const nextAdd = removeAddedWord(word.id);
        setWordOverrides({ ...nextOv });
        setAddedWords([...nextAdd]);
        setLastSyncedTime(Date.now());

        // Best-effort background refresh (do not treat a transient refresh error as write failure)
        try {
          const fresh = await fetchWordsFromGas(gasUrl);
          lastSyncedCsvRef.current = fresh.csvText;
          lastSyncedCountRef.current = fresh.words.length;
          setSheetWords(fresh.words);
          setRawCsvText(fresh.csvText);
          setLastSyncedTime(fresh.timestamp);
        } catch (refreshErr) {
          console.warn('Background GAS refresh skipped after successful write:', refreshErr);
        }

        return { gasSynced: true };
      }

      // Priority 2: OAuth SheetWriteConfirmModal fallback (if edit sheet URL or signed in)
      if (isGoogleAuthenticated || extractSpreadsheetId(editSheetUrl)) {
        setSheetWriteError(null);
        setPendingSheetWrite({ word, action });
      }
      return { gasSynced: false };
    },
    [gasUrl, isGoogleAuthenticated, editSheetUrl]
  );

  const handleAddWord = useCallback(
    async (
      newWord: Omit<WordItem, 'isCustomAdded'>
    ): Promise<{ ok: boolean; gasSynced: boolean; error?: string }> => {
      const updated = saveAddedWord(newWord);
      setAddedWords([...updated]);
      propagateWordChanges(wordOverrides, updated, newWord.id);

      const savedItem = updated.find(w => w.id === newWord.id) || {
        ...newWord,
        isCustomAdded: true,
      };
      const res = await pushWordToSheet(savedItem, 'add');
      return { ok: true, gasSynced: res.gasSynced, error: res.error };
    },
    [wordOverrides, propagateWordChanges, pushWordToSheet]
  );

  const handleSaveWordOverride = useCallback(
    async (
      id: number,
      patch: WordOverridePatch
    ): Promise<{ ok: boolean; gasSynced: boolean; error?: string }> => {
      const updated = saveWordOverride(id, patch);
      setWordOverrides({ ...updated });
      propagateWordChanges(updated, addedWords);

      const base = getCurrentBaseWords();
      const merged = applyWordOverrides(base, updated, addedWords).find(w => w.id === id);
      if (merged) {
        const res = await pushWordToSheet(merged, 'edit');
        return { ok: true, gasSynced: res.gasSynced, error: res.error };
      } else {
        const meanings =
          patch.meanings && patch.meanings.length > 0
            ? patch.meanings
            : parseMeaningEntries(patch.meaning || '');
        const res = await pushWordToSheet(
          {
            id,
            word: patch.word || '',
            kanji: patch.kanji || '',
            partOfSpeech: patch.partOfSpeech || '',
            conjugation: patch.conjugation || '',
            meaning: formatMeaningsPlain(meanings) || patch.meaning || '',
            meanings,
            notes: patch.notes || '',
            relatedForms: patch.relatedForms || [],
          },
          'edit'
        );
        return { ok: true, gasSynced: res.gasSynced, error: res.error };
      }
    },
    [addedWords, propagateWordChanges, getCurrentBaseWords, pushWordToSheet]
  );

  const handleDeleteWord = useCallback(
    async (id: number) => {
      const nextOv = removeWordOverride(id);
      const nextAdded = removeAddedWord(id);
      setWordOverrides({ ...nextOv });
      setAddedWords([...nextAdded]);

      if (isValidGasWebAppUrl(gasUrl)) {
        try {
          await deleteWordViaGas(gasUrl, id);
          const fresh = await fetchWordsFromGas(gasUrl);
          lastSyncedCsvRef.current = fresh.csvText;
          lastSyncedCountRef.current = fresh.words.length;
          setSheetWords(fresh.words);
          setRawCsvText(fresh.csvText);
          setLastSyncedTime(fresh.timestamp);
          return;
        } catch (err) {
          console.warn('GAS delete failed:', err);
        }
      }

      setSheetWords(prev => prev.filter(w => w.id !== id));
      propagateWordChanges(nextOv, nextAdded);
    },
    [gasUrl, propagateWordChanges]
  );

  const handleConfirmSheetWrite = useCallback(
    async (targetSheetUrl: string) => {
      if (!pendingSheetWrite) return;
      const spreadsheetId = extractSpreadsheetId(targetSheetUrl);
      const token = getGoogleAccessToken();
      if (!spreadsheetId || !token) {
        setSheetWriteError('Googleアカウントの認証、または編集用スプレッドシートURLを確認してください。');
        return;
      }

      setIsWritingSheet(true);
      setSheetWriteError(null);
      try {
        const gid = extractSheetGid(targetSheetUrl);
        const result = await writeWordToGoogleSheet({
          spreadsheetId,
          accessToken: token,
          word: pendingSheetWrite.word,
          gid,
        });

        const writtenId = pendingSheetWrite.word.id;
        const nextOv = removeWordOverride(writtenId);
        const nextAdded = removeAddedWord(writtenId);
        setWordOverrides({ ...nextOv });
        setAddedWords([...nextAdded]);

        try {
          const fresh = await fetchAuthorizedGoogleSheetWords({
            spreadsheetId,
            accessToken: token,
            gid,
          });
          const csvGenerated = generateCsvString(fresh.words);
          lastSyncedCsvRef.current = csvGenerated;
          lastSyncedCountRef.current = fresh.words.length;
          setSheetWords(fresh.words);
          setRawCsvText(csvGenerated);
          setLatestRawCsvText(csvGenerated);
          setLastSyncedTime(fresh.timestamp);
        } catch {
          // ignore
        }

        setPendingSheetWrite(null);
        setSyncFeedback(
          `No.${writtenId}「${pendingSheetWrite.word.word}」をスプレッドシートへ${
            result.action === 'updated' ? `更新（${result.rowNumber}行目）` : '追記'
          }しました。`
        );
        setTimeout(() => setSyncFeedback(null), 4000);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'スプレッドシート書き込み中にエラーが発生しました。';
        setSheetWriteError(msg);
      } finally {
        setIsWritingSheet(false);
      }
    },
    [pendingSheetWrite]
  );

  const handleClearAllWordOverrides = useCallback(() => {
    clearAllWordOverrides();
    setWordOverrides({});
    setAddedWords([]);
    fetch('/api/words/reset', { method: 'POST' }).catch(() => {});
  }, []);

  const pushJodoshiToGas = useCallback(
    async (entry: JodoshiEntry): Promise<{ gasSynced: boolean; error?: string }> => {
      const targetGas = (jodoshiGasUrl || gasUrl || '').trim();
      if (!isValidGasWebAppUrl(targetGas)) {
        return { gasSynced: false };
      }
      try {
        await upsertJodoshiViaGas(targetGas, entry);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '通信エラー';
        setSyncFeedback(`助動詞GAS書込に失敗したため端末内に一時保存しました（${msg}）`);
        setTimeout(() => setSyncFeedback(null), 5000);
        return { gasSynced: false, error: msg };
      }

      const cleanEntry: JodoshiEntry = {
        ...entry,
        isCustomAdded: false,
        isCustomEdited: false,
      };
      setSheetJodoshi(prev => {
        const exists = prev.some(e => e.id === cleanEntry.id);
        const updated = exists
          ? prev.map(e => (e.id === cleanEntry.id ? cleanEntry : e))
          : [...prev, cleanEntry].sort((a, b) => a.id - b.id);
        cacheJodoshiEntries(updated);
        return updated;
      });
      const nextOv = removeJodoshiOverride(entry.id);
      const nextAdd = removeAddedJodoshi(entry.id);
      setJodoshiOverrides({ ...nextOv });
      setAddedJodoshi([...nextAdd]);
      setLastJodoshiSyncedTime(Date.now());

      try {
        const fresh = await fetchJodoshiFromGas(targetGas);
        if (fresh.supported && fresh.entries.length > 0) {
          setSheetJodoshi(fresh.entries);
          setLastJodoshiSyncedTime(fresh.timestamp);
        }
      } catch {
        // ignore transient refresh failure after successful write
      }
      return { gasSynced: true };
    },
    [jodoshiGasUrl, gasUrl]
  );

  const handleAddJodoshi = useCallback(
    async (
      entry: JodoshiEntry
    ): Promise<{ ok: boolean; gasSynced: boolean; error?: string }> => {
      const updated = saveAddedJodoshi(entry);
      setAddedJodoshi([...updated]);
      const res = await pushJodoshiToGas(entry);
      return { ok: true, gasSynced: res.gasSynced, error: res.error };
    },
    [pushJodoshiToGas]
  );

  const handleSaveJodoshiOverride = useCallback(
    async (
      id: number,
      entry: JodoshiEntry
    ): Promise<{ ok: boolean; gasSynced: boolean; error?: string }> => {
      const updated = saveJodoshiOverride(id, entry);
      setJodoshiOverrides({ ...updated });
      const res = await pushJodoshiToGas({ ...entry, id });
      return { ok: true, gasSynced: res.gasSynced, error: res.error };
    },
    [pushJodoshiToGas]
  );

  const handleDeleteJodoshi = useCallback(
    async (id: number) => {
      const nextOv = removeJodoshiOverride(id);
      const nextAdd = removeAddedJodoshi(id);
      setJodoshiOverrides({ ...nextOv });
      setAddedJodoshi([...nextAdd]);

      const targetGas = (jodoshiGasUrl || gasUrl || '').trim();
      if (isValidGasWebAppUrl(targetGas)) {
        try {
          await deleteJodoshiViaGas(targetGas, id);
          const fresh = await fetchJodoshiFromGas(targetGas);
          if (fresh.supported) {
            setSheetJodoshi(fresh.entries);
            setLastJodoshiSyncedTime(fresh.timestamp);
            return;
          }
        } catch (err) {
          console.warn('Jodoshi GAS delete failed:', err);
        }
      }

      setSheetJodoshi(prev => {
        const filtered = prev.filter(e => e.id !== id);
        cacheJodoshiEntries(filtered);
        return filtered;
      });
    },
    [jodoshiGasUrl, gasUrl]
  );

  const handleSaveJodoshiExample = useCallback(
    async (
      record: JodoshiExampleRecord
    ): Promise<{ ok: boolean; gasSynced: boolean; error?: string }> => {
      const nextCustom = saveCustomJodoshiExample(record);
      setCustomExamples([...nextCustom]);
      setDeletedExampleIds(getDeletedJodoshiExampleIds());

      const targetGas = (jodoshiGasUrl || gasUrl || '').trim();
      if (!isValidGasWebAppUrl(targetGas)) {
        return { ok: true, gasSynced: false };
      }

      try {
        await upsertJodoshiExampleViaGas(targetGas, record);
        setSheetExamples(prev => {
          const exists = prev.some(x => x.id === record.id);
          const next = exists
            ? prev.map(x => (x.id === record.id ? record : x))
            : [...prev, record];
          cacheJodoshiExamples(next);
          return next;
        });
        return { ok: true, gasSynced: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : '例文のGAS同期に失敗しました。';
        setSyncFeedback(`例文を端末に保存しました（GAS同期未完了：${msg}）`);
        setTimeout(() => setSyncFeedback(null), 4500);
        return { ok: true, gasSynced: false, error: msg };
      }
    },
    [jodoshiGasUrl, gasUrl]
  );

  const handleDeleteJodoshiExample = useCallback(
    async (exampleId: string): Promise<{ ok: boolean; gasSynced: boolean }> => {
      const nextCustom = removeCustomJodoshiExample(exampleId);
      const nextDeleted = markJodoshiExampleDeleted(exampleId);
      setCustomExamples([...nextCustom]);
      setDeletedExampleIds([...nextDeleted]);
      setSheetExamples(prev => {
        const filtered = prev.filter(x => x.id !== exampleId);
        cacheJodoshiExamples(filtered);
        return filtered;
      });

      const targetGas = (jodoshiGasUrl || gasUrl || '').trim();
      if (!isValidGasWebAppUrl(targetGas)) {
        return { ok: true, gasSynced: false };
      }
      try {
        await deleteJodoshiExampleViaGas(targetGas, exampleId);
        return { ok: true, gasSynced: true };
      } catch {
        return { ok: true, gasSynced: false };
      }
    },
    [jodoshiGasUrl, gasUrl]
  );

  const pushHyakuninToGas = useCallback(
    async (poem: HyakuninPoem): Promise<{ gasSynced: boolean; error?: string }> => {
      const targetGas = (hyakuninGasUrl || gasUrl || '').trim();
      if (!isValidGasWebAppUrl(targetGas)) {
        return { gasSynced: false };
      }
      try {
        await upsertHyakuninViaGas(targetGas, poem);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '通信エラー';
        setSyncFeedback(`百人一首GAS書込に失敗したため端末内に一時保存しました（${msg}）`);
        setTimeout(() => setSyncFeedback(null), 5000);
        return { gasSynced: false, error: msg };
      }

      setSheetHyakunin(prev => {
        const exists = prev.some(p => p.id === poem.id);
        const updated = exists
          ? prev.map(p => (p.id === poem.id ? poem : p))
          : [...prev, poem].sort((a, b) => a.id - b.id);
        cacheHyakuninPoems(updated);
        return updated;
      });
      const nextOv = removeHyakuninOverride(poem.id);
      const nextAdd = removeAddedHyakunin(poem.id);
      setHyakuninOverrides({ ...nextOv });
      setAddedHyakunin([...nextAdd]);
      setDeletedHyakuninIds(unmarkHyakuninDeleted(poem.id));
      setLastHyakuninSyncedTime(Date.now());

      try {
        const fresh = await fetchHyakuninFromGas(targetGas);
        if (fresh.supported && fresh.poems.length > 0) {
          setSheetHyakunin(fresh.poems);
          setLastHyakuninSyncedTime(fresh.timestamp);
        }
      } catch {
        // ignore transient refresh failure after write
      }
      return { gasSynced: true };
    },
    [hyakuninGasUrl, gasUrl]
  );

  const handleAddHyakunin = useCallback(
    async (poem: HyakuninPoem): Promise<{ ok: boolean; gasSynced: boolean; error?: string }> => {
      setDeletedHyakuninIds(unmarkHyakuninDeleted(poem.id));
      const updated = saveAddedHyakunin(poem);
      setAddedHyakunin([...updated]);
      const res = await pushHyakuninToGas(poem);
      return { ok: true, gasSynced: res.gasSynced, error: res.error };
    },
    [pushHyakuninToGas]
  );

  const handleSaveHyakuninOverride = useCallback(
    async (
      id: number,
      poem: HyakuninPoem
    ): Promise<{ ok: boolean; gasSynced: boolean; error?: string }> => {
      setDeletedHyakuninIds(unmarkHyakuninDeleted(id));
      const updated = saveHyakuninOverride(id, poem);
      setHyakuninOverrides({ ...updated });
      const res = await pushHyakuninToGas({ ...poem, id });
      return { ok: true, gasSynced: res.gasSynced, error: res.error };
    },
    [pushHyakuninToGas]
  );

  const handleDeleteHyakunin = useCallback(
    async (id: number) => {
      const nextOv = removeHyakuninOverride(id);
      const nextAdd = removeAddedHyakunin(id);
      const nextDel = markHyakuninDeleted(id);
      setHyakuninOverrides({ ...nextOv });
      setAddedHyakunin([...nextAdd]);
      setDeletedHyakuninIds([...nextDel]);

      const targetGas = (hyakuninGasUrl || gasUrl || '').trim();
      if (isValidGasWebAppUrl(targetGas)) {
        try {
          await deleteHyakuninViaGas(targetGas, id);
          const fresh = await fetchHyakuninFromGas(targetGas);
          if (fresh.supported) {
            setSheetHyakunin(fresh.poems);
            setLastHyakuninSyncedTime(fresh.timestamp);
            return;
          }
        } catch (err) {
          console.warn('Hyakunin GAS delete failed:', err);
        }
      }

      setSheetHyakunin(prev => {
        const filtered = prev.filter(p => p.id !== id);
        cacheHyakuninPoems(filtered);
        return filtered;
      });
    },
    [hyakuninGasUrl, gasUrl]
  );

  const handleSyncAllHyakuninToGas = useCallback(async () => {
    const targetGas = (hyakuninGasUrl || gasUrl || '').trim();
    if (!isValidGasWebAppUrl(targetGas)) {
      throw new Error('有効なGAS WebアプリURLが設定されていません。');
    }
    const res = await syncAllHyakuninViaGas(targetGas, masterHyakunin);
    setLastHyakuninSyncedTime(Date.now());
    setSyncFeedback(
      `百人一首 ${masterHyakunin.length}首をスプレッドシートへ一括同期しました（更新${res.updatedCount}件・追加${res.appendedCount}件）。`
    );
    setTimeout(() => setSyncFeedback(null), 4000);
    return res;
  }, [hyakuninGasUrl, gasUrl, masterHyakunin]);

  const maxWordId = useMemo(
    () => (masterWords.length > 0 ? Math.max(...masterWords.map(w => w.id)) : 0),
    [masterWords]
  );

  const maxAllowedRangeId = Math.max(380, maxWordId);

  useEffect(() => {
    setSettings(prev => {
      const clampedStart = Math.max(1, Math.min(prev.rangeStart, maxAllowedRangeId));
      const clampedEnd = Math.max(clampedStart, Math.min(prev.rangeEnd, maxAllowedRangeId));
      if (clampedStart === prev.rangeStart && clampedEnd === prev.rangeEnd) {
        return prev;
      }
      return {
        ...prev,
        rangeStart: clampedStart,
        rangeEnd: clampedEnd,
      };
    });
  }, [maxAllowedRangeId]);

  const sessionWords: WordItem[] = useMemo(() => {
    if (masterWords.length === 0) return [];
    let slice: WordItem[];

    if (customSessionWordIds && customSessionWordIds.length > 0) {
      const idSet = new Set(customSessionWordIds);
      const selected = masterWords.filter(w => idSet.has(w.id));
      slice = selected.length > 0 ? selected : masterWords;
    } else {
      slice = masterWords.filter(w => w.id >= settings.rangeStart && w.id <= settings.rangeEnd);
    }

    if (settings.shuffle && slice.length > 1) {
      const shuffled = [...slice];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled;
    }

    return slice;
  }, [masterWords, customSessionWordIds, settings.rangeStart, settings.rangeEnd, settings.shuffle]);

  const dojoWords: WordItem[] = useMemo(() => {
    if (customSessionWordIds && customSessionWordIds.length > 0) {
      const idSet = new Set(customSessionWordIds);
      const focused = masterWords.filter(w => idSet.has(w.id));
      if (focused.length > 0) return focused;
    }
    const ranged = masterWords.filter(
      w => w.id >= settings.rangeStart && w.id <= settings.rangeEnd
    );
    return ranged.length >= 4 ? ranged : masterWords;
  }, [masterWords, customSessionWordIds, settings.rangeStart, settings.rangeEnd]);

  const handleApplyWordSet = useCallback(
    (set: SavedWordSet, target: 'apply_only' | 'timer' | 'test' | 'dojo' = 'apply_only') => {
      const matched = resolveWordSetWords(set, masterWords);
      setActiveWordSetId(set.id);
      setTimerBoldOnly(false);

      if (matched.length === 0) {
        setSyncFeedback(`「${set.name}」に一致する単語がありません。`);
        setTimeout(() => setSyncFeedback(null), 3000);
        return;
      }

      if (set.kind === 'ids' && set.wordIds && set.wordIds.length > 0) {
        const matchedIds = matched.map(w => w.id);
        setCustomSessionWordIds(matchedIds);
        const minId = Math.min(...matchedIds);
        const maxId = Math.max(...matchedIds);
        setSettings(prev => ({
          ...prev,
          rangeStart: minId,
          rangeEnd: maxId,
        }));
      } else {
        setCustomSessionWordIds(null);
        const safeStart = Math.max(1, Math.min(set.rangeStart, maxAllowedRangeId));
        const safeEnd = Math.max(safeStart, Math.min(set.rangeEnd, maxAllowedRangeId));
        setSettings(prev => ({
          ...prev,
          rangeStart: safeStart,
          rangeEnd: safeEnd,
        }));
      }

      if (target === 'timer') {
        setTimerJodoshiEntries(null);
        setTimerJodoshiLabel('');
        setView('timer');
      } else if (target === 'test') {
        setSeriousTestInitialSubject('words');
        setView('test');
      } else if (target === 'dojo') {
        setDojoMode('select');
        setView('dojo');
      } else {
        setSyncFeedback(`「${set.name}」（${matched.length}語）を設定しました。`);
        setTimeout(() => setSyncFeedback(null), 2800);
      }
    },
    [masterWords, maxAllowedRangeId]
  );

  const handleStart = useCallback(() => {
    setTimerJodoshiEntries(null);
    setTimerJodoshiLabel('');
    if (customSessionWordIds && customSessionWordIds.length > 0) {
      setTimerBoldOnly(false);
      setView('timer');
      return;
    }
    const matched = masterWords.filter(
      w => w.id >= settings.rangeStart && w.id <= settings.rangeEnd
    );
    if (matched.length === 0) return;
    setCustomSessionWordIds(null);
    setTimerBoldOnly(false);
    setView('timer');
  }, [customSessionWordIds, masterWords, settings.rangeStart, settings.rangeEnd]);

  const handleStartJodoshiTimer = useCallback(
    (entries: JodoshiEntry[], label: string) => {
      if (entries.length === 0) return;
      const list =
        settings.shuffle && entries.length > 1
          ? [...entries].sort(() => Math.random() - 0.5)
          : entries;
      setActiveWordSetId(null);
      setCustomSessionWordIds(null);
      setTimerBoldOnly(false);
      setTimerJodoshiEntries(list);
      setTimerJodoshiLabel(label);
      setView('timer');
    },
    [settings.shuffle]
  );

  const handleStartExamTimer = useCallback(() => {
    setActiveWordSetId(null);
    setTimerJodoshiEntries(null);
    setTimerJodoshiLabel('');
    const customSet =
      customSessionWordIds && customSessionWordIds.length > 0
        ? new Set(customSessionWordIds)
        : null;
    const rangedBold = masterWords.filter(
      w =>
        (customSet ? customSet.has(w.id) : w.id >= settings.rangeStart && w.id <= settings.rangeEnd) &&
        hasBoldMeaning(w)
    );
    const boldPool =
      rangedBold.length > 0 ? rangedBold : masterWords.filter(w => hasBoldMeaning(w));
    if (boldPool.length === 0) {
      setSyncFeedback('太字（**）に設定された意味を持つ単語がまだありません。');
      setTimeout(() => setSyncFeedback(null), 3500);
      return;
    }
    setCustomSessionWordIds(boldPool.map(w => w.id));
    setTimerBoldOnly(true);
    setView('timer');
  }, [customSessionWordIds, masterWords, settings.rangeStart, settings.rangeEnd]);

  const handleStartTodayReview10 = useCallback(
    (target: 'timer' | DojoMode = 'timer') => {
      if (masterWords.length === 0) return;
      setActiveWordSetId(null);
      const summary = getForgettingCurveSummary({
        words: masterWords,
        bookmarks: getWordBookmarks(),
        mastered: getMasteredWords(),
        missCounts: getGamificationStats().wordMissCounts,
      });
      const picks = summary.todayReview10;
      if (picks.length === 0) return;
      setCustomSessionWordIds(picks.map(w => w.id));
      setTimerBoldOnly(false);
      if (target === 'timer') {
        setTimerJodoshiEntries(null);
        setTimerJodoshiLabel('');
        setView('timer');
      } else {
        setDojoMode(target);
        setView('dojo');
      }
    },
    [masterWords]
  );

  const handleExit = useCallback(() => {
    if (!activeWordSetId) {
      setCustomSessionWordIds(null);
    }
    setTimerBoldOnly(false);
    setTimerJodoshiEntries(null);
    setTimerJodoshiLabel('');
    setView('home');
  }, [activeWordSetId]);

  const handleQuickIntervalChange = useCallback((sec: number) => {
    setSettings(prev => ({
      ...prev,
      intervalSeconds: Math.max(
        prev.unrestrictedTimeRange ? 0.5 : 5,
        Math.min(prev.unrestrictedTimeRange ? 60 : 20, sec)
      ),
    }));
  }, []);

  const handleQuickRangeChange = useCallback(
    (start: number, end: number) => {
      setActiveWordSetId(null);
      setCustomSessionWordIds(null);
      const safeStart = Math.max(1, Math.min(start, maxAllowedRangeId));
      const safeEnd = Math.max(safeStart, Math.min(maxAllowedRangeId, end));
      setSettings(prev => ({
        ...prev,
        rangeStart: safeStart,
        rangeEnd: safeEnd,
      }));
    },
    [maxAllowedRangeId]
  );

  const handleDisplayModeChange = useCallback((mode: ScreenDisplayMode) => {
    setSettings(prev => ({
      ...prev,
      displayMode: mode,
    }));
  }, []);

  useEffect(() => {
    const isAnyModalOpen =
      isSettingsOpen || isHistoryOpen || isNicknameOpen || isAdminOpen || Boolean(pendingSheetWrite);
    if ((view !== 'home' && view !== 'console') || isAnyModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleStart();
      } else if (e.code === 'KeyS') {
        e.preventDefault();
        handleOpenSettings('display');
      } else if (e.code === 'KeyW') {
        e.preventDefault();
        handleOpenWordbook();
      } else if (e.code === 'KeyH') {
        e.preventDefault();
        handleOpenHistory();
      } else if (e.code === 'KeyN') {
        e.preventDefault();
        handleOpenNickname();
      } else if (e.code === 'KeyA') {
        e.preventDefault();
        handleOpenAdmin();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    view,
    isSettingsOpen,
    isHistoryOpen,
    isNicknameOpen,
    isAdminOpen,
    pendingSheetWrite,
    handleStart,
    handleOpenSettings,
    handleOpenWordbook,
    handleOpenHistory,
    handleOpenNickname,
    handleOpenAdmin,
  ]);

  const showMobileNav =
    view === 'home' ||
    view === 'console' ||
    view === 'wordbook' ||
    view === 'analytics' ||
    view === 'jodoshi' ||
    view === 'hyakunin' ||
    view === 'kanbun';

  return (
    <div className="min-h-screen washi-canvas text-[#1F1B18] selection:bg-[#B83B2A] selection:text-[#FCF9F2] antialiased relative">
      {/* Subtle Traditional Japanese Ambient & Cut-in Animations */}
      <WaAmbientBackdrop />
      <WaCutinOverlay soundEnabled={settings.soundEnabled} soundVolume={settings.soundVolume} />
      <AmbientBgmPlayer
        compactBottomOffset={view === 'timer' || (view === 'dojo' && dojoMode === 'sushida')}
        hasBottomNav={showMobileNav}
      />

      <div
        key={view}
        className={viewSlideDir === 'back' ? 'animate-page-slide-back' : 'animate-page-slide-forward'}
      >
        {view === 'home' && (
          <HomeScreen
            settings={settings}
            words={masterWords}
            jodoshiEntries={masterJodoshi}
            activeWordSetId={activeWordSetId}
            onApplyWordSet={handleApplyWordSet}
            onOpenConsole={() => setView('console')}
            onOpenTest={() => {
              setSeriousTestInitialSubject('words');
              setView('test');
            }}
            onOpenAnalytics={() => setView('analytics')}
            onStartDojo={handleStartDojo}
            onStartExamTimer={handleStartExamTimer}
            onStartTodayReview10={handleStartTodayReview10}
            onStartFocusWords={handleStartSelectedWords}
            onStartDojoWithWords={handleStartDojoWithWords}
            onUpdateDailyGoal={handleUpdateDailyGoal}
            onToggleReminderNotification={handleToggleReminderNotification}
            onOpenSettings={handleOpenSettings}
            onOpenHistory={handleOpenHistory}
            onOpenNickname={handleOpenNickname}
            onOpenWordbook={handleOpenWordbook}
            onOpenJodoshi={() => setView('jodoshi')}
            onOpenHyakunin={() => setView('hyakunin')}
            onOpenKanbun={() => setView('kanbun')}
            onStartJodoshiTimer={handleStartJodoshiTimer}
            onOpenAdmin={handleOpenAdmin}
            isSyncingSheet={isSyncingSheet}
            hasCustomSheetUrl={Boolean(sheetUrl || isValidGasWebAppUrl(gasUrl))}
            onSyncSheet={() => handleSyncSheet(true)}
          />
        )}

        {view === 'console' && (
          <StudyConsolePage
            settings={settings}
            words={masterWords}
            jodoshiEntries={masterJodoshi}
            activeWordSetId={activeWordSetId}
            customSessionWordIds={customSessionWordIds}
            onClearCustomSelection={() => {
              setActiveWordSetId(null);
              setCustomSessionWordIds(null);
            }}
            onApplyWordSet={handleApplyWordSet}
            onBackToHome={() => setView('home')}
            onStart={handleStart}
            onOpenTest={() => {
              setSeriousTestInitialSubject('words');
              setView('test');
            }}
            onOpenJodoshiTest={() => {
              setSeriousTestInitialSubject('jodoshi');
              setView('test');
            }}
            onStartExamTimer={handleStartExamTimer}
            onStartTodayReview10={handleStartTodayReview10}
            onStartDojo={handleStartDojo}
            onOpenSettings={handleOpenSettings}
            onOpenWordbook={handleOpenWordbook}
            onOpenJodoshi={() => setView('jodoshi')}
            onStartJodoshiTimer={handleStartJodoshiTimer}
            onQuickIntervalChange={handleQuickIntervalChange}
            onQuickRangeChange={handleQuickRangeChange}
            onDisplayModeChange={handleDisplayModeChange}
            isSyncingSheet={isSyncingSheet}
            hasCustomSheetUrl={Boolean(sheetUrl || isValidGasWebAppUrl(gasUrl))}
            onSyncSheet={() => handleSyncSheet(true)}
          />
        )}

        {view === 'test' && (
          <SeriousTestScreen
            words={masterWords}
            settings={settings}
            jodoshiEntries={masterJodoshi}
            initialSubject={seriousTestInitialSubject}
            customSessionWordIds={customSessionWordIds}
            activeWordSetId={activeWordSetId}
            onApplyWordSet={handleApplyWordSet}
            onExit={handleExit}
          />
        )}

        {view === 'analytics' && (
          <AnalyticsPage
            words={masterWords}
            onBackToHome={() => setView('home')}
            onStartFocusWords={handleStartSelectedWords}
            onStartTodayReview10={handleStartTodayReview10}
            onStartDojo={handleStartDojo}
            onOpenConsole={() => setView('console')}
            onOpenHistory={handleOpenHistory}
            onOpenWordbook={handleOpenWordbook}
          />
        )}

        {view === 'timer' && (
          <TimerScreen
            words={sessionWords}
            totalMasterWords={masterWords.length}
            settings={settings}
            isCustomSelection={Boolean(customSessionWordIds && customSessionWordIds.length > 0)}
            boldOnly={timerBoldOnly}
            jodoshiEntries={timerJodoshiEntries}
            jodoshiRangeLabel={timerJodoshiLabel}
            onExit={handleExit}
            onOpenHistory={handleOpenHistory}
          />
        )}

        {view === 'wordbook' && (
          <WordbookScreen
            words={masterWords}
            settings={settings}
            activeWordSetId={activeWordSetId}
            onApplyWordSet={handleApplyWordSet}
            onBackToHome={() => setView('home')}
            onStartWithRange={handleStartWithRange}
            onStartSelectedWords={handleStartSelectedWords}
            onStartDojoWithWords={handleStartDojoWithWords}
            onStartTodayReview10={() => handleStartTodayReview10('timer')}
            onOpenJodoshi={() => setView('jodoshi')}
            isSyncingSheet={isSyncingSheet}
            hasCustomSheetUrl={Boolean(sheetUrl || isValidGasWebAppUrl(gasUrl))}
            onSyncSheet={() => handleSyncSheet(true)}
          />
        )}

        {view === 'jodoshi' && (
          <JodoshiScreen
            entries={masterJodoshi}
            settings={settings}
            onBackToHome={() => setView('home')}
            onOpenWordbook={handleOpenWordbook}
            onStartJodoshiTimer={handleStartJodoshiTimer}
            onOpenSeriousTest={() => {
              setSeriousTestInitialSubject('jodoshi');
              setView('test');
            }}
            isSyncingJodoshi={isSyncingJodoshi}
            onSyncJodoshi={() => handleSyncJodoshi(true)}
          />
        )}

        {view === 'hyakunin' && (
          <HyakuninIsshuScreen
            poems={masterHyakunin}
            isSyncingHyakunin={isSyncingHyakunin}
            onSyncHyakunin={() => handleSyncHyakunin(true)}
            onBackToHome={() => setView('home')}
            onOpenWordbook={handleOpenWordbook}
            onOpenKanbun={() => setView('kanbun')}
            soundEnabled={settings.soundEnabled}
            soundVolume={settings.soundVolume}
          />
        )}

        {view === 'kanbun' && (
          <KanbunScreen
            patterns={kanbunPatterns}
            okijiList={okijiList}
            onSyncKanbun={() => handleSyncKanbun(true)}
            isSyncingKanbun={isSyncingKanbun}
            onBackToHome={() => setView('home')}
            onOpenWordbook={handleOpenWordbook}
            onOpenHyakunin={() => setView('hyakunin')}
          />
        )}

        {view === 'dojo' && (
          <PracticeDojoScreen
            words={dojoWords}
            allWords={masterWords}
            settings={settings}
            initialMode={dojoMode}
            isCustomFocus={Boolean(customSessionWordIds && customSessionWordIds.length > 0)}
            onExit={handleExit}
          />
        )}

        {view === 'editor' && (
          <EditorPage
            masterWords={masterWords}
            settings={settings}
            onUpdateSettings={s => setSettings(s)}
            onBackToHome={() => setView('home')}
            onLoggedOut={() => setView('home')}
            gasUrl={gasUrl}
            onSaveGasUrl={handleSaveGasUrl}
            sheetUrl={sheetUrl}
            onSaveSheetUrl={handleSaveSheetUrl}
            onSyncSheet={() => handleSyncSheet(true)}
            isSyncingSheet={isSyncingSheet}
            lastSyncedTime={lastSyncedTime}
            rawCsvText={rawCsvText}
            wordOverrides={wordOverrides}
            onAddWord={handleAddWord}
            onSaveWordOverride={handleSaveWordOverride}
            onDeleteWord={handleDeleteWord}
            onClearAllWordOverrides={handleClearAllWordOverrides}
            onForceSyncWithCsv={async () => {
              await handleSyncSheet(true);
              setRawCsvText(getStoredRawCsvText() || getLatestRawCsvText());
            }}
            isGoogleAuthenticated={isGoogleAuthenticated}
            googleUserEmail={googleUserEmail}
            editSheetUrl={editSheetUrl}
            onSignInGoogle={handleSignInGoogle}
            onSignOutGoogle={handleSignOutGoogle}
            onSaveEditSheetUrl={handleSaveEditSheetUrl}
            masterJodoshi={masterJodoshi}
            jodoshiGasUrl={jodoshiGasUrl}
            onSaveJodoshiGasUrl={handleSaveJodoshiGasUrl}
            jodoshiSheetUrl={jodoshiSheetUrl}
            onSaveJodoshiSheetUrl={handleSaveJodoshiSheetUrl}
            onSyncJodoshi={() => handleSyncJodoshi(true)}
            isSyncingJodoshi={isSyncingJodoshi}
            lastJodoshiSyncedTime={lastJodoshiSyncedTime}
            onAddJodoshi={handleAddJodoshi}
            onSaveJodoshiOverride={handleSaveJodoshiOverride}
            onDeleteJodoshi={handleDeleteJodoshi}
            onSaveJodoshiExample={handleSaveJodoshiExample}
            onDeleteJodoshiExample={handleDeleteJodoshiExample}
            masterHyakunin={masterHyakunin}
            hyakuninGasUrl={hyakuninGasUrl}
            onSaveHyakuninGasUrl={handleSaveHyakuninGasUrl}
            hyakuninSheetUrl={hyakuninSheetUrl}
            onSaveHyakuninSheetUrl={handleSaveHyakuninSheetUrl}
            onSyncHyakunin={() => handleSyncHyakunin(true)}
            isSyncingHyakunin={isSyncingHyakunin}
            lastHyakuninSyncedTime={lastHyakuninSyncedTime}
            onAddHyakunin={handleAddHyakunin}
            onSaveHyakuninOverride={handleSaveHyakuninOverride}
            onDeleteHyakunin={handleDeleteHyakunin}
            onSyncAllHyakunin={handleSyncAllHyakuninToGas}
            unifiedSheetUrl={unifiedSheetUrl}
            onSaveUnifiedSheetUrl={handleSaveUnifiedSheetUrl}
            discoveredTabs={discoveredTabs}
          />
        )}
      </div>

      {syncFeedback && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[80] bg-[#1F1B18] text-[#FCF9F2] text-xs px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 max-w-[92vw]">
          <span className="font-medium">{syncFeedback}</span>
        </div>
      )}

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSave={newSettings => {
          setActiveWordSetId(null);
          setCustomSessionWordIds(null);
          setSettings(newSettings);
        }}
        totalAvailableWords={masterWords.length}
        maxWordId={maxWordId}
        initialTab={settingsTab}
        allWords={masterWords}
        activeWordSetId={activeWordSetId}
        onApplyWordSet={set => {
          handleApplyWordSet(set, 'apply_only');
          setIsSettingsOpen(false);
        }}
      />

      <HistoryModal isOpen={isHistoryOpen} onClose={() => setIsHistoryOpen(false)} />

      <NicknameModal
        isOpen={isNicknameOpen}
        onClose={() => setIsNicknameOpen(false)}
        onSaved={() => {}}
      />

      <AdminModal
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        onAuthenticated={() => {
          setIsAdminOpen(false);
          setView('editor');
        }}
      />

      <SheetWriteConfirmModal
        isOpen={Boolean(pendingSheetWrite)}
        word={pendingSheetWrite?.word ?? null}
        actionLabel={pendingSheetWrite?.action === 'add' ? '追加' : '更新'}
        isGoogleAuthenticated={isGoogleAuthenticated}
        googleUserEmail={googleUserEmail}
        editSheetUrl={editSheetUrl}
        isWriting={isWritingSheet}
        writeError={sheetWriteError}
        onSignInGoogle={handleSignInGoogle}
        onSaveEditSheetUrl={handleSaveEditSheetUrl}
        onConfirmWrite={handleConfirmSheetWrite}
        onCancel={() => {
          setPendingSheetWrite(null);
          setSheetWriteError(null);
        }}
      />

      {showMobileNav && (
        <MobileBottomNav
          activeView={view}
          onNavigate={target => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            setView(target);
          }}
        />
      )}
    </div>
  );
}
