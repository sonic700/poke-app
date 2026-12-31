export interface NativeAppInfo {
  isNative: boolean;
  versionCode: number;
  versionName: string;
  source: string;
  defaultSource: string;
  hasToken: boolean;
}

export interface RemoteUpdateInfo {
  versionCode: number;
  versionName: string;
  sizeBytes: number;
  sizeText: string;
  updatedAt: string;
  changelog: string;
}

export interface UpdateCheckResult {
  success: boolean;
  hasUpdate: boolean;
  currentVersionCode: number;
  currentVersionName: string;
  sourceLabel: string;
  errorMessage: string;
  info?: RemoteUpdateInfo;
}

export interface UpdateEventPayload {
  type:
    | 'check_result'
    | 'download_progress'
    | 'download_complete'
    | 'download_error'
    | 'permission_needed';
  payload: unknown;
}

interface NativeUpdaterBridge {
  getAppInfo(): string;
  saveConfig(source: string, token: string): void;
  checkUpdate(): void;
  downloadAndInstall(): void;
}

declare global {
  interface Window {
    PokeNativeUpdater?: NativeUpdaterBridge;
    __pokeUpdateEvent?: (evt: UpdateEventPayload) => void;
  }
}

export const WEB_VERSION_CODE = 18;
export const WEB_VERSION_NAME = '3.5.0';
export const DEFAULT_UPDATE_REPO = 'sonic700/poke-app';

const WEB_SOURCE_KEY = 'poke_catch_update_source_v1';

export function getAppInfo(): NativeAppInfo {
  if (window.PokeNativeUpdater) {
    try {
      return JSON.parse(window.PokeNativeUpdater.getAppInfo()) as NativeAppInfo;
    } catch {
      // fallback
    }
  }
  const savedSource = localStorage.getItem(WEB_SOURCE_KEY) ?? '';
  return {
    isNative: false,
    versionCode: WEB_VERSION_CODE,
    versionName: WEB_VERSION_NAME,
    source: savedSource,
    defaultSource: DEFAULT_UPDATE_REPO,
    hasToken: false,
  };
}

export function saveUpdateConfig(source: string, token: string): void {
  if (window.PokeNativeUpdater) {
    window.PokeNativeUpdater.saveConfig(source.trim(), token.trim());
  } else {
    localStorage.setItem(WEB_SOURCE_KEY, source.trim());
  }
}

export function subscribeUpdateEvents(listener: (evt: UpdateEventPayload) => void): () => void {
  window.__pokeUpdateEvent = listener;
  return () => {
    if (window.__pokeUpdateEvent === listener) {
      window.__pokeUpdateEvent = undefined;
    }
  };
}

function buildWebVersionUrls(source: string): string[] {
  const s = (source || DEFAULT_UPDATE_REPO).trim();
  if (s.startsWith('http://') || s.startsWith('https://')) {
    return [s.endsWith('.json') ? s : `${s.replace(/\/+$/, '')}/app/version.json`];
  }
  const clean = s.replace(/^\/+|\/+$/g, '');
  const parts = clean.split('/');
  const owner = parts[0] || 'sonic700';
  const repo = parts[1] || 'poke-app';
  return [
    `https://raw.githubusercontent.com/${owner}/${repo}/main/app/version.json`,
    `https://cdn.jsdelivr.net/gh/${owner}/${repo}@main/app/version.json`,
  ];
}

export async function triggerCheckUpdate(): Promise<void> {
  if (window.PokeNativeUpdater) {
    window.PokeNativeUpdater.checkUpdate();
    return;
  }

  // Web/PWA fallback check
  const info = getAppInfo();
  const urls = buildWebVersionUrls(info.source);
  const errs: string[] = [];

  for (const url of urls) {
    const label = url.includes('jsdelivr')
      ? 'jsDelivr CDN'
      : url.includes('raw.githubusercontent')
        ? 'GitHub Raw'
        : '自定义源';
    try {
      const resp = await fetch(url, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as {
        versionCode: number;
        versionName: string;
        sizeBytes?: number;
        updatedAt?: string;
        changelog?: string;
      };
      const hasUpdate = (data.versionCode ?? 0) > info.versionCode;
      const sizeBytes = data.sizeBytes ?? 0;
      const sizeText = sizeBytes > 0 ? `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB` : '';
      window.__pokeUpdateEvent?.({
        type: 'check_result',
        payload: {
          success: true,
          hasUpdate,
          currentVersionCode: info.versionCode,
          currentVersionName: info.versionName,
          sourceLabel: label,
          errorMessage: '',
          info: {
            versionCode: data.versionCode,
            versionName: data.versionName,
            sizeBytes,
            sizeText,
            updatedAt: data.updatedAt ?? '',
            changelog: data.changelog ?? '',
          },
        } satisfies UpdateCheckResult,
      });
      return;
    } catch (e) {
      errs.push(`• ${label}：${e instanceof Error ? e.message : String(e)}`);
    }
  }

  window.__pokeUpdateEvent?.({
    type: 'check_result',
    payload: {
      success: false,
      hasUpdate: false,
      currentVersionCode: info.versionCode,
      currentVersionName: info.versionName,
      sourceLabel: '',
      errorMessage: `无法连接更新源：\n${errs.join('\n')}`,
    } satisfies UpdateCheckResult,
  });
}

export function triggerDownloadAndInstall(): void {
  if (window.PokeNativeUpdater) {
    window.PokeNativeUpdater.downloadAndInstall();
    return;
  }
  const info = getAppInfo();
  const s = (info.source || DEFAULT_UPDATE_REPO).trim();
  const apkUrl = s.startsWith('http')
    ? `${s.replace(/\/+$/, '')}/app/PokeCatchIdle-latest.apk`
    : `https://raw.githubusercontent.com/${s}/main/app/PokeCatchIdle-latest.apk`;
  window.open(apkUrl, '_blank');
}
