export const NS = 'connector.owl'
export const en = {
  title: 'Guance Owl connector', cliLoading: 'Checking…', cliUnknown: 'Status unknown', cliReadyVersion: 'owl CLI ready ({version})', cliReady: 'owl CLI ready', cliMissing: 'owl CLI not detected',
  vaultChecking: 'Checking', vaultConnected: 'Vault connected', vaultMissing: 'Vault not configured', credReady: 'Ready', credConnector: 'Ready (direct credential)', credProfile: 'Ready (local Owl profile / DPoP)', credVault: 'Ready (Vault KV v2)', credMissing: 'Not ready',
  vaultStatus: 'Vault status', credentials: 'Owl credentials', vaultPath: 'Vault KV v2 path', cachedTools: 'Cached tools', endpoint: 'Guance endpoint', lastSync: 'Last sync', neverSynced: 'Never synced',
  cliPath: 'owl CLI path', cliPlaceholder: 'owl or ~/.local/bin/owl', vaultAddress: 'Vault address (optional override)', owlEndpoint: 'Guance Owl endpoint', directToken: 'OWL_TOKEN (encrypted, leave blank to keep unchanged)', tokenSaved: 'Saved; leave blank to keep unchanged', tokenUnset: 'Not set', tokenPlaceholder: 'Enter long-lived OWL_TOKEN', clearCredential: 'Clear credential', reportsDir: 'Report output directory', timeout: 'Execution timeout (ms)',
  howToToken: 'How to get OWL_TOKEN: ', tokenHelp: 'Guance Studio → Integrations / AI / Owl CLI. Get ', tokenHelpAnd: ' and one-time ', tokenHelpRun: ' (valid for 30 minutes), then run ', tokenHelpOr: ' (or ', tokenHelpEnd: ') to obtain a long-lived token.', vaultHelp: 'Write to shared Vault: ', directHelp: ', or save it to encrypted DSH credentials above.',
  save: 'Save settings', saving: 'Saving…', collapse: 'Collapse', configure: 'Configure', collapseConfig: 'Collapse configuration', refresh: 'Refresh', refreshing: 'Refreshing…', sync: 'Sync Owl catalog', syncing: 'Syncing…',
  saved: 'Owl settings saved (token is stored only in encrypted DSH credentials)', cleared: 'Direct OWL_TOKEN credential cleared', synced: 'Sync complete: {count} read-only tools cached', syncFailed: 'Sync failed: {error}', requestFailed: 'Request failed: {error}',
} as const
export const zh: Record<keyof typeof en, string> = {
  title: '观测云 Owl 连接器', cliLoading: '检测中…', cliUnknown: '状态未知', cliReadyVersion: 'owl CLI 已就绪 ({version})', cliReady: 'owl CLI 已就绪', cliMissing: '未检测到 owl CLI',
  vaultChecking: '待检查', vaultConnected: 'Vault 已连接', vaultMissing: 'Vault 未配置', credReady: '已就绪', credConnector: '已就绪 (直连凭据)', credProfile: '已就绪 (本机 Owl Profile / DPoP)', credVault: '已就绪 (Vault KV v2)', credMissing: '未就绪',
  vaultStatus: 'Vault 状态', credentials: 'Owl 凭据', vaultPath: 'Vault KV v2 路径', cachedTools: '已缓存工具', endpoint: '观测云 Endpoint', lastSync: '上次同步', neverSynced: '尚未同步',
  cliPath: 'owl CLI 路径', cliPlaceholder: 'owl 或 ~/.local/bin/owl', vaultAddress: 'Vault 地址（可选覆写）', owlEndpoint: '观测云 Owl Endpoint', directToken: 'OWL_TOKEN（直连加密保存，留空不修改）', tokenSaved: '已保存，留空不修改', tokenUnset: '未设置', tokenPlaceholder: '输入长期 OWL_TOKEN', clearCredential: '清除凭据', reportsDir: '报告输出目录', timeout: '执行超时 (ms)',
  howToToken: '如何获取 OWL_TOKEN：', tokenHelp: '观测云 Studio → 集成 / AI / Owl CLI 获取 ', tokenHelpAnd: ' 与一次性 ', tokenHelpRun: '（30 分钟有效），在本机执行 ', tokenHelpOr: '（或 ', tokenHelpEnd: '）换取长期 Token。', vaultHelp: '写入共享 Vault：', directHelp: '，或直接填入上方表单保存至 DSH 加密凭据。',
  save: '保存配置', saving: '保存中…', collapse: '收起', configure: '配置', collapseConfig: '收起配置', refresh: '刷新', refreshing: '刷新中…', sync: '同步 Owl 目录', syncing: '同步中…',
  saved: 'Owl 配置已保存（Token 仅写入 DSH 加密凭据存储，不落明文文件）', cleared: '已清除直连 OWL_TOKEN 凭据', synced: '同步完成：已缓存 {count} 个只读工具', syncFailed: '同步失败：{error}', requestFailed: '请求失败：{error}',
}
export type OwlLocaleKey = keyof typeof en
