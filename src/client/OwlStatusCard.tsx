import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react'
import type { OwlConfigView, OwlStatusResponse, OwlSyncResponse } from '../types.js'
import { en, zh, type OwlLocaleKey } from './locales.js'

const STATUS_ENDPOINT = '/plugins/connector-owl/status'
const SYNC_ENDPOINT = '/plugins/connector-owl/sync'
const CONFIG_ENDPOINT = '/plugins/connector-owl/config'

export interface OwlStatusCardProps {
  readonly initialStatus?: OwlStatusResponse | null
  readonly defaultConfigOpen?: boolean
  readonly fetchFn?: typeof fetch
  readonly t?: (key: OwlLocaleKey, values?: Record<string, string | number>) => string
}

const defaultT = (key: OwlLocaleKey, values?: Record<string, string | number>) => {
  let value: string = zh[key] ?? en[key]
  for (const [name, replacement] of Object.entries(values ?? {})) value = value.replaceAll(`{${name}}`, String(replacement))
  return value
}

interface OwlConfigDraft {
  readonly owlBinary: string
  readonly vaultPath: string
  readonly vaultBaseUrl: string
  readonly owlEndpoint: string
  readonly owlToken: string
  readonly reportsDir: string
  readonly timeoutMs: string
}

function scrubClientErrorText(raw: string): string {
  return raw
    .replace(
      /\b(OWL_TOKEN|OWL_TEMP_CODE|X-Vault-Token|VAULT_TOKEN|DATAWAY_TOKEN|OTEL_TOKEN)\s*([=:])\s*([^\s"',;]+)/gi,
      '$1$2***',
    )
    .replace(/\bhvs\.[A-Za-z0-9._-]{4,}\b/g, '***')
    .replace(/\btkn_[A-Za-z0-9]{8,}\b/g, '***')
}

async function requestJson<T>(
  url: string,
  init?: RequestInit,
  fetchFn: typeof fetch = globalThis.fetch,
): Promise<T> {
  if (typeof fetchFn !== 'function') {
    throw new Error('fetch is unavailable in this environment')
  }
  const response = await fetchFn(url, {
    credentials: 'same-origin',
    ...init,
    headers: {
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  })

  let payload: (T & { readonly error?: string }) | undefined
  try {
    payload = (await response.json()) as T & { readonly error?: string }
  } catch {
    payload = undefined
  }

  if (!response.ok) {
    const message = payload?.error || `请求失败 (${response.status})`
    throw new Error(scrubClientErrorText(message))
  }
  if (!payload) {
    throw new Error('响应数据为空')
  }
  return payload
}

function formatSyncTimestamp(iso: string | undefined): string {
  if (!iso) return defaultT('neverSynced')
  try {
    const parsed = new Date(iso)
    if (Number.isNaN(parsed.getTime())) return iso
    return parsed.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch {
    return iso
  }
}

function draftFromStatus(status: OwlStatusResponse | null, config?: OwlConfigView): OwlConfigDraft {
  return {
    owlBinary: config?.owlBinary ?? status?.owlBinary ?? 'owl',
    vaultPath: config?.vaultPath ?? status?.vaultPath ?? 'kv/observability/datakit/hk-commercial',
    vaultBaseUrl: config?.vaultBaseUrl ?? status?.vaultBaseUrl ?? '',
    owlEndpoint: config?.owlEndpoint ?? status?.owlEndpoint ?? '',
    owlToken: '',
    reportsDir: config?.reportsDir ?? status?.reportsDir ?? './owl-reports',
    timeoutMs: String(config?.timeoutMs ?? status?.timeoutMs ?? 30_000),
  }
}

export function OwlStatusCard({
  initialStatus,
  defaultConfigOpen = false,
  fetchFn,
  t = defaultT,
}: OwlStatusCardProps): ReactElement {
  const [status, setStatus] = useState<OwlStatusResponse | null>(initialStatus ?? null)
  const [loading, setLoading] = useState<boolean>(initialStatus === undefined)
  const [syncing, setSyncing] = useState<boolean>(false)
  const [savingConfig, setSavingConfig] = useState<boolean>(false)
  const [configOpen, setConfigOpen] = useState<boolean>(defaultConfigOpen)
  const [draft, setDraft] = useState<OwlConfigDraft>(() => draftFromStatus(initialStatus ?? null))
  const [syncNotice, setSyncNotice] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const tRef = useRef(t)
  tRef.current = t

  const loadStatus = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)
    try {
      const next = await requestJson<OwlStatusResponse>(STATUS_ENDPOINT, { method: 'GET' }, fetchFn)
      setStatus(next)
      setDraft((prev) => ({
        ...draftFromStatus(next),
        owlToken: prev.owlToken,
      }))
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      setErrorMessage(tRef.current('requestFailed', { error: scrubClientErrorText(msg) }))
    } finally {
      setLoading(false)
    }
  }, [fetchFn])

  const openConfigPanel = useCallback(async () => {
    if (configOpen) {
      setConfigOpen(false)
      return
    }
    setConfigOpen(true)
    setErrorMessage(null)
    try {
      const payload = await requestJson<{
        readonly config: OwlConfigView
        readonly status: OwlStatusResponse
      }>(CONFIG_ENDPOINT, { method: 'GET' }, fetchFn)
      setStatus(payload.status)
      setDraft(draftFromStatus(payload.status, payload.config))
    } catch {
      setDraft((prev) => ({
        ...draftFromStatus(status),
        owlToken: prev.owlToken,
      }))
    }
  }, [configOpen, fetchFn, status])

  const handleSaveConfig = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      setSavingConfig(true)
      setErrorMessage(null)
      setSyncNotice(null)
      try {
        const timeoutParsed = Number(draft.timeoutMs.trim())
        const payload = await requestJson<{
          readonly ok: true
          readonly config: OwlConfigView
          readonly status: OwlStatusResponse
        }>(
          CONFIG_ENDPOINT,
          {
            method: 'POST',
            body: JSON.stringify({
              owlBinary: draft.owlBinary.trim() || 'owl',
              vaultPath: draft.vaultPath.trim(),
              vaultBaseUrl: draft.vaultBaseUrl.trim(),
              owlEndpoint: draft.owlEndpoint.trim(),
              ...(draft.owlToken.trim() ? { owlToken: draft.owlToken.trim() } : {}),
              reportsDir: draft.reportsDir.trim() || './owl-reports',
              ...(Number.isFinite(timeoutParsed) ? { timeoutMs: timeoutParsed } : {}),
            }),
          },
          fetchFn,
        )
        setStatus(payload.status)
        setDraft(draftFromStatus(payload.status, payload.config))
        setSyncNotice(t('saved'))
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        setErrorMessage(t('requestFailed', { error: scrubClientErrorText(msg) }))
      } finally {
        setSavingConfig(false)
      }
    },
    [draft, fetchFn, t],
  )

  const handleClearDirectToken = useCallback(async () => {
    setSavingConfig(true)
    setErrorMessage(null)
    setSyncNotice(null)
    try {
      const payload = await requestJson<{
        readonly ok: true
        readonly config: OwlConfigView
        readonly status: OwlStatusResponse
      }>(
        CONFIG_ENDPOINT,
        {
          method: 'POST',
          body: JSON.stringify({
            owlBinary: draft.owlBinary.trim() || 'owl',
            vaultPath: draft.vaultPath.trim(),
            vaultBaseUrl: draft.vaultBaseUrl.trim(),
            owlEndpoint: draft.owlEndpoint.trim(),
            clearDirectToken: true,
            reportsDir: draft.reportsDir.trim() || './owl-reports',
          }),
        },
        fetchFn,
      )
      setStatus(payload.status)
      setDraft(draftFromStatus(payload.status, payload.config))
      setSyncNotice(t('cleared'))
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      setErrorMessage(t('requestFailed', { error: scrubClientErrorText(msg) }))
    } finally {
      setSavingConfig(false)
    }
  }, [draft, fetchFn, t])

  const handleSync = useCallback(async () => {
    setSyncing(true)
    setErrorMessage(null)
    setSyncNotice(null)
    try {
      const result = await requestJson<OwlSyncResponse>(
        SYNC_ENDPOINT,
        { method: 'POST', body: '{}' },
        fetchFn,
      )
      if (typeof result.syncedCount === 'number' || result.tools.length > 0) {
        setStatus((prev) => ({
          owlCliDetected: prev?.owlCliDetected ?? true,
          owlVersion: prev?.owlVersion,
          owlBinary: prev?.owlBinary,
          vaultConfigured: prev?.vaultConfigured ?? true,
          vaultPath: result.vaultPath || prev?.vaultPath || '',
          vaultBaseUrl: prev?.vaultBaseUrl,
          credentialsReady: prev?.credentialsReady ?? false,
          credentialSource: prev?.credentialSource ?? 'none',
          directTokenConfigured: prev?.directTokenConfigured,
          credentialWarning: prev?.credentialWarning,
          endpointHost: result.endpointHost ?? prev?.endpointHost,
          owlEndpoint: prev?.owlEndpoint,
          cachedToolsCount: result.syncedCount ?? result.tools.length,
          lastSyncedAt: result.syncedAt,
        }))
      }
      setSyncNotice(t('synced', { count: result.syncedCount }))
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      setErrorMessage(t('syncFailed', { error: scrubClientErrorText(msg) }))
      try {
        const refreshed = await requestJson<OwlStatusResponse>(
          STATUS_ENDPOINT,
          { method: 'GET' },
          fetchFn,
        )
        setStatus(refreshed)
      } catch {
        // Keep primary sync error visible
      }
    } finally {
      setSyncing(false)
    }
  }, [fetchFn, t])

  useEffect(() => {
    if (initialStatus !== undefined) {
      return
    }
    void loadStatus()
  }, [initialStatus, loadStatus])

  const cliTone =
    status === null ? 'muted' : status.owlCliDetected ? 'success' : 'warning'
  const cliLabel =
    status === null
      ? loading
        ? t('cliLoading')
        : t('cliUnknown')
      : status.owlCliDetected
        ? status.owlVersion
          ? t('cliReadyVersion', { version: status.owlVersion })
          : t('cliReady')
        : t('cliMissing')

  const vaultTone =
    status === null ? 'muted' : status.vaultConfigured ? 'success' : 'warning'
  const vaultBadgeLabel =
    status === null
      ? t('vaultChecking')
      : status.vaultConfigured
        ? t('vaultConnected')
        : t('vaultMissing')

  const credsReady = status?.credentialsReady === true
  const credsTone = status === null ? 'muted' : credsReady ? 'success' : 'warning'
  const credsLabel =
    status === null
      ? t('vaultChecking')
      : credsReady
        ? status.credentialSource === 'connector'
          ? t('credConnector')
          : status.credentialSource === 'cli-profile'
            ? t('credProfile')
            : t('credVault')
        : t('credMissing')

  return (
    <article
      className="owl-status-card"
      data-plugin="@ai-workspace-lab/dsh-connector-owl"
      data-owl-status-card="true"
    >
      <header className="owl-card-header">
        <div className="owl-card-title-group">
          <h3 className="owl-card-title">{t('title')}</h3>
          <span className="owl-card-pkg">@ai-workspace-lab/dsh-connector-owl</span>
        </div>
        <span className="owl-pill" data-tone={cliTone} data-owl-cli-pill="true">
          <span className="owl-pill-dot" aria-hidden="true" />
          <span>{cliLabel}</span>
        </span>
      </header>

      <div className="owl-meta-list">
        <div className="owl-meta-row">
          <span className="owl-meta-label">{t('vaultStatus')}</span>
          <span className="owl-pill" data-tone={vaultTone} data-owl-vault-badge="true">
            <span className="owl-pill-dot" aria-hidden="true" />
            <span>{vaultBadgeLabel}</span>
          </span>
        </div>

        <div className="owl-meta-row">
          <span className="owl-meta-label">{t('credentials')}</span>
          <span className="owl-pill" data-tone={credsTone} data-owl-creds-badge="true">
            <span className="owl-pill-dot" aria-hidden="true" />
            <span>{credsLabel}</span>
          </span>
        </div>

        <div className="owl-meta-row">
          <span className="owl-meta-label">{t('vaultPath')}</span>
          <code className="owl-code" data-owl-vault-path="true">
            {status?.vaultPath || '—'}
          </code>
        </div>

        <div className="owl-meta-row">
          <span className="owl-meta-label">{t('cachedTools')}</span>
          <span className="owl-meta-value" data-owl-cached-count="true">
            {status?.cachedToolsCount ?? 0}
          </span>
        </div>

        {status?.endpointHost && (
          <div className="owl-meta-row">
            <span className="owl-meta-label">{t('endpoint')}</span>
            <span className="owl-meta-value">{status.endpointHost}</span>
          </div>
        )}

        {status?.lastSyncedAt && (
          <div className="owl-meta-row">
            <span className="owl-meta-label">{t('lastSync')}</span>
            <span className="owl-meta-value">{formatSyncTimestamp(status.lastSyncedAt)}</span>
          </div>
        )}
      </div>

      {configOpen && (
        <form className="owl-config-panel" data-owl-config-form="true" onSubmit={(e) => void handleSaveConfig(e)}>
          <div className="owl-config-grid">
            <label className="owl-field">
              <span className="owl-field-label">{t('cliPath')}</span>
              <input
                type="text"
                className="owl-input"
                data-owl-input="owl-binary"
                placeholder={t('cliPlaceholder')}
                value={draft.owlBinary}
                onChange={(e) => setDraft((prev) => ({ ...prev, owlBinary: e.target.value }))}
              />
            </label>

            <label className="owl-field">
              <span className="owl-field-label">{t('vaultPath')}</span>
              <input
                type="text"
                className="owl-input"
                data-owl-input="vault-path"
                placeholder="kv/observability/datakit/hk-commercial"
                value={draft.vaultPath}
                onChange={(e) => setDraft((prev) => ({ ...prev, vaultPath: e.target.value }))}
              />
            </label>

            <label className="owl-field">
              <span className="owl-field-label">{t('vaultAddress')}</span>
              <input
                type="url"
                className="owl-input"
                data-owl-input="vault-base-url"
                placeholder="https://vault.svc.plus"
                value={draft.vaultBaseUrl}
                onChange={(e) => setDraft((prev) => ({ ...prev, vaultBaseUrl: e.target.value }))}
              />
            </label>

            <label className="owl-field">
              <span className="owl-field-label">{t('owlEndpoint')}</span>
              <input
                type="url"
                className="owl-input"
                data-owl-input="owl-endpoint"
                placeholder="https://cn6-owl-api.guance.one"
                value={draft.owlEndpoint}
                onChange={(e) => setDraft((prev) => ({ ...prev, owlEndpoint: e.target.value }))}
              />
            </label>

            <label className="owl-field owl-field-full">
              <span className="owl-field-label">
                {t('directToken')} · {status?.directTokenConfigured ? t('tokenSaved') : t('tokenUnset')}
              </span>
              <div className="owl-token-row">
                <input
                  type="password"
                  className="owl-input"
                  data-owl-input="owl-token"
                  placeholder={status?.directTokenConfigured ? '••••••••' : t('tokenPlaceholder')}
                  value={draft.owlToken}
                  onChange={(e) => setDraft((prev) => ({ ...prev, owlToken: e.target.value }))}
                />
                {status?.directTokenConfigured && (
                  <button
                    type="button"
                    className="owl-btn"
                    data-owl-action="clear-token"
                    disabled={savingConfig}
                    onClick={() => void handleClearDirectToken()}
                  >
                    {t('clearCredential')}
                  </button>
                )}
              </div>
            </label>

            <label className="owl-field">
              <span className="owl-field-label">{t('reportsDir')}</span>
              <input
                type="text"
                className="owl-input"
                data-owl-input="reports-dir"
                placeholder="./owl-reports"
                value={draft.reportsDir}
                onChange={(e) => setDraft((prev) => ({ ...prev, reportsDir: e.target.value }))}
              />
            </label>

            <label className="owl-field">
              <span className="owl-field-label">{t('timeout')}</span>
              <input
                type="number"
                className="owl-input"
                data-owl-input="timeout-ms"
                min={1000}
                max={300000}
                value={draft.timeoutMs}
                onChange={(e) => setDraft((prev) => ({ ...prev, timeoutMs: e.target.value }))}
              />
            </label>
          </div>

          <div className="owl-help-box">
            <p>
              <strong>{t('howToToken')}</strong>
              {t('tokenHelp')}
              <code>OWL_REGISTRY_ENDPOINT</code>
              {t('tokenHelpAnd')}
              <code>OWL_TEMP_CODE</code>
              {t('tokenHelpRun')}
              <code>owl login --dpop</code>
              {t('tokenHelpOr')}
              <code>owl profile add</code>
              {t('tokenHelpEnd')}
            </p>
            <p>
              {t('vaultHelp')}
              <code>
                vault kv patch -mount="kv" "observability/datakit/hk-commercial" OWL_REGISTRY_ENDPOINT="..." OWL_TOKEN="..."
              </code>
              {t('directHelp')}
            </p>
          </div>

          <div className="owl-actions">
            <button
              type="button"
              className="owl-btn"
              disabled={savingConfig}
              onClick={() => setConfigOpen(false)}
            >
              {t('collapse')}
            </button>
            <button
              type="submit"
              className="owl-btn owl-btn-primary"
              data-owl-action="save-config"
              disabled={savingConfig}
            >
              {t(savingConfig ? 'saving' : 'save')}
            </button>
          </div>
        </form>
      )}

      {syncNotice && (
        <div className="owl-notice" data-kind="success" role="status">
          {syncNotice}
        </div>
      )}

      {errorMessage ? (
        <div className="owl-notice" data-kind="error" role="alert">
          {errorMessage}
        </div>
      ) : status?.credentialWarning ? (
        <div className="owl-notice" data-kind="warning" role="status">
          {status.credentialWarning}
        </div>
      ) : null}

      <footer className="owl-actions">
        <button
          type="button"
          className="owl-btn"
          data-owl-action="refresh"
          disabled={loading || syncing || savingConfig}
          onClick={() => void loadStatus()}
        >
          {t(loading ? 'refreshing' : 'refresh')}
        </button>
        <button
          type="button"
          className="owl-btn"
          data-owl-action="toggle-config"
          disabled={loading || syncing || savingConfig}
          onClick={() => void openConfigPanel()}
        >
          {t(configOpen ? 'collapseConfig' : 'configure')}
        </button>
        <button
          type="button"
          className="owl-btn owl-btn-primary"
          data-owl-action="sync"
          disabled={loading || syncing || savingConfig}
          onClick={() => void handleSync()}
        >
          {t(syncing ? 'syncing' : 'sync')}
        </button>
      </footer>
    </article>
  )
}
