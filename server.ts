import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_CSV_PATH = path.join(DATA_DIR, 'kobun_words.csv');
const KOBUN_CSV_TS_PATH = path.join(process.cwd(), 'src', 'data', 'kobunCsv.ts');

app.use(express.json({ limit: '2mb' }));

// Remove stale dummy CSV file if it contains the old placeholder dataset
try {
  if (fs.existsSync(DATA_CSV_PATH)) {
    const existing = fs.readFileSync(DATA_CSV_PATH, 'utf-8');
    if (existing.includes('reading,conjugation,meaning') || existing.includes('あはれなり,あわれなり')) {
      fs.unlinkSync(DATA_CSV_PATH);
    }
  }
} catch {
  // ignore cleanup errors
}

function formatKobunCsvTs(csvText: string): string {
  const escaped = csvText
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\$\{/g, '\\${');

  return `// サイト上の単語キャッシュ（仮データは含みません）
export const KOBUN_CSV = \`${escaped}\`;
`;
}

/**
 * Googleスプレッドシート公開CSVのリアルタイムプロキシ（CORS回避・キャッシュ無効化）
 */
app.get('/api/sheet', async (req, res) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  if (!rawUrl || !rawUrl.startsWith('https://docs.google.com/spreadsheets/')) {
    res.status(400).json({ error: '有効なGoogleスプレッドシートURLを指定してください。' });
    return;
  }

  try {
    const response = await fetch(rawUrl, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Accept: rawUrl.includes('/pubhtml')
          ? 'text/html, text/plain, */*'
          : 'text/csv, text/plain, text/html, */*',
        'Cache-Control': 'no-cache',
      },
    });

    if (!response.ok) {
      res.status(response.status).send(`Upstream error: ${response.statusText}`);
      return;
    }

    const bodyText = await response.text();
    const upstreamType = response.headers.get('content-type') || '';
    const isHtml = rawUrl.includes('/pubhtml') || upstreamType.includes('text/html');
    res.setHeader(
      'Content-Type',
      isHtml ? 'text/html; charset=utf-8' : 'text/csv; charset=utf-8'
    );
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.send(bodyText);
  } catch (err) {
    console.error('Failed to proxy Google Sheet:', err);
    res.status(502).json({ error: 'スプレッドシートの取得に失敗しました。' });
  }
});

const GAS_CONFIG_PATH = path.join(DATA_DIR, 'gas_config.json');
const LEGACY_DEFAULT_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbyp5wIpqC5YEfiXlfVGI4jECYfAGf1HtLa5cA-ExXu4jYs_l2bQvkeucOwFyGfqJj1A/exec';
const DEFAULT_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycby-J9R3252Ia2G8LkiXhIy20gmQqsSWt2RVazNRM8eHUSrlrPaEjBsLqYDQLJmVj6ZkIw/exec';

function isValidGasUrl(url: string): boolean {
  const t = (url || '').trim();
  return (
    t.startsWith('https://script.google.com/macros/') ||
    t.startsWith('https://script.googleusercontent.com/')
  );
}

function readStoredGasUrl(): string {
  try {
    if (fs.existsSync(GAS_CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(GAS_CONFIG_PATH, 'utf-8')) as { gasUrl?: string };
      const stored = (parsed.gasUrl || '').trim();
      if (stored && stored !== LEGACY_DEFAULT_GAS_WEBAPP_URL && isValidGasUrl(stored)) {
        return stored;
      }
    }
  } catch {
    // ignore
  }
  const envUrl = (process.env.GAS_WEBAPP_URL || '').trim();
  if (envUrl && envUrl !== LEGACY_DEFAULT_GAS_WEBAPP_URL && isValidGasUrl(envUrl)) {
    return envUrl;
  }
  return DEFAULT_GAS_WEBAPP_URL;
}

app.get('/api/gas/config', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ gasUrl: readStoredGasUrl() });
});

app.post('/api/gas/config', (req, res) => {
  const { gasUrl, adminPass } = req.body as { gasUrl?: unknown; adminPass?: unknown };
  const expectedPass = process.env.ADMIN_PASSWORD || 'admin10406';
  if (typeof adminPass !== 'string' || adminPass !== expectedPass) {
    res.status(401).json({ error: '管理者認証が必要です。' });
    return;
  }
  if (typeof gasUrl !== 'string') {
    res.status(400).json({ error: 'URLの形式が不正です。' });
    return;
  }

  const trimmed = gasUrl.trim();
  if (trimmed && !isValidGasUrl(trimmed)) {
    res.status(400).json({ error: '有効なGoogle Apps Script URL (https://script.google.com/macros/...) を指定してください。' });
    return;
  }

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(GAS_CONFIG_PATH, JSON.stringify({ gasUrl: trimmed, updatedAt: Date.now() }, null, 2), 'utf-8');
    res.json({ ok: true, gasUrl: trimmed });
  } catch (err) {
    console.error('Failed to save GAS config:', err);
    res.status(500).json({ error: 'GAS設定の保存に失敗しました。' });
  }
});

/**
 * Google Apps Script Web App リアルタイムプロキシ（GET: 読込 / POST: 書込）
 */
app.get('/api/gas', async (req, res) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : readStoredGasUrl();
  if (!isValidGasUrl(rawUrl)) {
    res.status(400).json({ error: '有効なGoogle Apps Script URLを指定してください。' });
    return;
  }

  try {
    const separator = rawUrl.includes('?') ? '&' : '?';
    const response = await fetch(`${rawUrl}${separator}_ts=${Date.now()}`, {
      method: 'GET',
      redirect: 'follow',
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
      headers: {
        Accept: 'application/json, text/plain, */*',
      },
    });

    const text = await response.text();
    if (!response.ok) {
      res.status(response.status).json({ error: `GAS取得エラー (${response.status}): ${text.slice(0, 200)}` });
      return;
    }

    try {
      const parsed = JSON.parse(text);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json(parsed);
    } catch {
      res.status(502).json({
        error: 'GASからJSONが返却されませんでした。「アクセスできるユーザー: 全員」でウェブアプリをデプロイしているか確認してください。',
      });
    }
  } catch (err) {
    console.error('Failed to call GAS GET:', err);
    res.status(502).json({ error: 'GASへの接続に失敗しました。' });
  }
});

app.post('/api/gas', async (req, res) => {
  const { url, payload } = req.body as { url?: unknown; payload?: unknown };
  const targetUrl = typeof url === 'string' && url.trim() ? url.trim() : readStoredGasUrl();

  if (!isValidGasUrl(targetUrl)) {
    res.status(400).json({ error: '有効なGoogle Apps Script URLを指定してください。' });
    return;
  }

  const bodyString = JSON.stringify(payload ?? {});

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(targetUrl, {
        method: 'POST',
        redirect: 'follow',
        cache: 'no-store',
        signal: AbortSignal.timeout(20000),
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
          Accept: 'application/json, text/plain, */*',
        },
        body: bodyString,
      });

      const text = await response.text();
      if (!response.ok) {
        if (attempt === 0 && response.status >= 500) continue;
        res.status(response.status).json({ error: `GAS書込エラー (${response.status}): ${text.slice(0, 200)}` });
        return;
      }

      try {
        const parsed = JSON.parse(text);
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.json(parsed);
        return;
      } catch {
        res.status(502).json({
          error: 'GASからの応答を解析できませんでした。ウェブアプリのデプロイ設定（全員アクセス可）とdoPost実装を確認してください。',
        });
        return;
      }
    } catch (err) {
      if (attempt === 0) continue;
      console.error('Failed to call GAS POST:', err);
      res.status(502).json({ error: 'GASへの書き込みリクエストに失敗しました。' });
    }
  }
});

app.get('/api/words', (_req, res) => {
  try {
    if (fs.existsSync(DATA_CSV_PATH)) {
      const saved = fs.readFileSync(DATA_CSV_PATH, 'utf-8');
      res.json({ csvText: saved, updatedAt: Date.now() });
      return;
    }
  } catch (err) {
    console.warn('Failed to read data/kobun_words.csv:', err);
  }
  res.json({ csvText: '', updatedAt: Date.now() });
});

app.post('/api/words', (req, res) => {
  const { csvText } = req.body as { csvText?: unknown };
  if (typeof csvText !== 'string') {
    res.status(400).json({ error: '有効なCSVテキストが必要です。' });
    return;
  }

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_CSV_PATH, csvText.trim(), 'utf-8');
    if (fs.existsSync(path.dirname(KOBUN_CSV_TS_PATH))) {
      fs.writeFileSync(KOBUN_CSV_TS_PATH, formatKobunCsvTs(csvText.trim()), 'utf-8');
    }
    res.json({ ok: true, updatedAt: Date.now() });
  } catch (err) {
    console.error('Failed to persist words:', err);
    res.status(500).json({ error: '単語データの保存に失敗しました。' });
  }
});

app.post('/api/words/reset', (_req, res) => {
  try {
    if (fs.existsSync(DATA_CSV_PATH)) {
      fs.unlinkSync(DATA_CSV_PATH);
    }
    if (fs.existsSync(path.dirname(KOBUN_CSV_TS_PATH))) {
      fs.writeFileSync(KOBUN_CSV_TS_PATH, formatKobunCsvTs(''), 'utf-8');
    }
    res.json({ ok: true, csvText: '', updatedAt: Date.now() });
  } catch (err) {
    console.error('Failed to reset words:', err);
    res.status(500).json({ error: '単語データの初期化に失敗しました。' });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
