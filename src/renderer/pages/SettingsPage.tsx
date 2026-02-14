import React, { useState, useEffect, useCallback } from 'react'
import type { AppSettings, ApiProvider, ProviderSettings } from '../../shared/types'
import { PROVIDERS, DEFAULT_SETTINGS } from '../../shared/providers'

export default function SettingsPage() {
    const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
    const [activeTab, setActiveTab] = useState<ApiProvider>('openai')
    const [saved, setSaved] = useState(false)
    const [loading, setLoading] = useState(true)

    // 加载设置
    useEffect(() => {
        window.api.getSettings().then((s) => {
            setSettings(s)
            setActiveTab(s.activeProvider)
            setLoading(false)
        })
    }, [])

    // 保存设置
    const handleSave = useCallback(async () => {
        await window.api.saveSettings(settings)
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
    }, [settings])

    // 更新 Provider 设置
    const updateProviderSetting = (
        provider: ApiProvider,
        key: keyof ProviderSettings,
        value: any
    ) => {
        setSettings((prev) => ({
            ...prev,
            providers: {
                ...prev.providers,
                [provider]: {
                    ...prev.providers[provider],
                    [key]: value
                }
            }
        }))
    }

    // 更新 Provider 参数
    const updateProviderParam = (
        provider: ApiProvider,
        paramKey: string,
        value: string | number | boolean
    ) => {
        setSettings((prev) => ({
            ...prev,
            providers: {
                ...prev.providers,
                [provider]: {
                    ...prev.providers[provider],
                    parameters: {
                        ...prev.providers[provider].parameters,
                        [paramKey]: value
                    }
                }
            }
        }))
    }

    // 设为当前使用的 Provider
    const setActiveProvider = (provider: ApiProvider) => {
        setSettings((prev) => ({ ...prev, activeProvider: provider }))
    }

    const currentProvider = PROVIDERS.find((p) => p.id === activeTab)
    const currentSettings = settings.providers[activeTab]

    if (loading) {
        return (
            <div className="content-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ color: 'var(--text-muted)' }}>加载中...</span>
            </div>
        )
    }

    return (
        <>
            <div className="content-header">
                <h2>模型设置</h2>
                <p>配置各语音识别服务的 API 密钥和参数</p>
            </div>

            <div className="content-body fade-in">
                <div className="settings-grid">
                    {/* Provider 选择标签 */}
                    <div className="provider-tabs">
                        {PROVIDERS.map((provider) => (
                            <button
                                key={provider.id}
                                className={`provider-tab ${activeTab === provider.id ? 'active' : ''}`}
                                onClick={() => setActiveTab(provider.id)}
                            >
                                {provider.name}
                                {settings.activeProvider === provider.id && ' ✓'}
                            </button>
                        ))}
                    </div>

                    {currentProvider && (
                        <>
                            {/* 基础配置 */}
                            <div className="setting-group">
                                <h3>
                                    🔑 {currentProvider.name}
                                    <span style={{
                                        fontSize: '12px',
                                        color: 'var(--text-muted)',
                                        fontWeight: 400
                                    }}>
                                        — {currentProvider.description}
                                    </span>
                                </h3>

                                {/* 设为当前 */}
                                <div className="setting-row">
                                    <div className="setting-label">启用此服务</div>
                                    <div className="setting-input">
                                        <button
                                            className={`btn btn-sm ${settings.activeProvider === activeTab ? 'btn-success' : ''}`}
                                            onClick={() => setActiveProvider(activeTab)}
                                        >
                                            {settings.activeProvider === activeTab ? '✓ 当前使用中' : '设为当前'}
                                        </button>
                                    </div>
                                </div>

                                {/* API Key */}
                                <div className="setting-row">
                                    <div className="setting-label">
                                        {activeTab === 'xfyun' ? 'APPID' : 'API Key'}
                                    </div>
                                    <div className="setting-input">
                                        <input
                                            type="password"
                                            value={currentSettings?.apiKey || ''}
                                            onChange={(e) => updateProviderSetting(activeTab, 'apiKey', e.target.value)}
                                            placeholder={activeTab === 'xfyun' ? '输入讯飞 APPID' : `输入 ${currentProvider.name} API Key`}
                                        />
                                    </div>
                                </div>

                                {/* API Secret (讯飞等需要双密钥的 Provider) */}
                                {activeTab === 'xfyun' && (
                                    <div className="setting-row">
                                        <div className="setting-label">
                                            API Secret
                                            <div className="label-desc">讯飞控制台获取 APISecret</div>
                                        </div>
                                        <div className="setting-input">
                                            <input
                                                type="password"
                                                value={currentSettings?.apiSecret || ''}
                                                onChange={(e) => updateProviderSetting(activeTab, 'apiSecret', e.target.value)}
                                                placeholder="输入讯飞 APISecret"
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* API Key (讯飞需要额外的 APIKey 用于鉴权) */}
                                {activeTab === 'xfyun' && (
                                    <div className="setting-row">
                                        <div className="setting-label">
                                            API Key
                                            <div className="label-desc">讯飞控制台获取 APIKey（非 APPID）</div>
                                        </div>
                                        <div className="setting-input">
                                            <input
                                                type="password"
                                                value={currentSettings?.apiEndpoint || ''}
                                                onChange={(e) => updateProviderSetting(activeTab, 'apiEndpoint', e.target.value)}
                                                placeholder="输入讯飞 APIKey"
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* 自定义 Endpoint (非讯飞) */}
                                {activeTab !== 'xfyun' && (
                                    <div className="setting-row">
                                        <div className="setting-label">
                                            API Endpoint
                                            <div className="label-desc">可选，自定义 API 地址</div>
                                        </div>
                                        <div className="setting-input">
                                            <input
                                                type="text"
                                                value={currentSettings?.apiEndpoint || ''}
                                                onChange={(e) => updateProviderSetting(activeTab, 'apiEndpoint', e.target.value)}
                                                placeholder="默认使用官方地址"
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* 模型选择 */}
                                <div className="setting-row">
                                    <div className="setting-label">模型</div>
                                    <div className="setting-input">
                                        <select
                                            value={currentSettings?.model || currentProvider.models[0]?.id}
                                            onChange={(e) => updateProviderSetting(activeTab, 'model', e.target.value)}
                                        >
                                            {currentProvider.models.map((model) => (
                                                <option key={model.id} value={model.id}>
                                                    {model.name} — {model.description}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* 参数配置 */}
                            {currentProvider.parameters.length > 0 && (
                                <div className="setting-group">
                                    <h3>⚙️ 模型参数</h3>
                                    {currentProvider.parameters.map((param) => (
                                        <div className="setting-row" key={param.key}>
                                            <div className="setting-label">
                                                {param.label}
                                                {param.description && (
                                                    <div className="label-desc">{param.description}</div>
                                                )}
                                            </div>
                                            <div className="setting-input">
                                                {param.type === 'select' && (
                                                    <select
                                                        value={String(currentSettings?.parameters?.[param.key] ?? param.default)}
                                                        onChange={(e) => updateProviderParam(activeTab, param.key, e.target.value)}
                                                    >
                                                        {param.options?.map((opt) => (
                                                            <option key={opt.value} value={opt.value}>
                                                                {opt.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                )}
                                                {param.type === 'text' && (
                                                    <input
                                                        type="text"
                                                        value={String(currentSettings?.parameters?.[param.key] ?? param.default)}
                                                        onChange={(e) => updateProviderParam(activeTab, param.key, e.target.value)}
                                                    />
                                                )}
                                                {param.type === 'number' && (
                                                    <input
                                                        type="number"
                                                        value={Number(currentSettings?.parameters?.[param.key] ?? param.default)}
                                                        onChange={(e) => updateProviderParam(activeTab, param.key, parseFloat(e.target.value))}
                                                        min={param.min}
                                                        max={param.max}
                                                        step={param.step}
                                                    />
                                                )}
                                                {param.type === 'boolean' && (
                                                    <label className="toggle-switch">
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(currentSettings?.parameters?.[param.key] ?? param.default)}
                                                            onChange={(e) => updateProviderParam(activeTab, param.key, e.target.checked)}
                                                        />
                                                        <span className="toggle-slider" />
                                                    </label>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </>
                    )}

                    {/* 全局快捷键设置 */}
                    <div className="setting-group">
                        <h3>⌨️ 全局快捷键录音</h3>

                        <div className="setting-row">
                            <div className="setting-label">
                                启用全局快捷键
                                <div className="label-desc">在后台也能触发录音</div>
                            </div>
                            <div className="setting-input">
                                <label className="toggle-switch">
                                    <input
                                        type="checkbox"
                                        checked={settings.globalHotkey.enabled}
                                        onChange={(e) => setSettings(prev => ({
                                            ...prev,
                                            globalHotkey: { ...prev.globalHotkey, enabled: e.target.checked }
                                        }))}
                                    />
                                    <span className="toggle-slider" />
                                </label>
                            </div>
                        </div>

                        <div className="setting-row">
                            <div className="setting-label">
                                快捷键
                                <div className="label-desc">
                                    按一次开始录音，再按一次停止并转写
                                </div>
                            </div>
                            <div className="setting-input">
                                <input
                                    type="text"
                                    value={settings.globalHotkey.shortcut}
                                    onChange={(e) => setSettings(prev => ({
                                        ...prev,
                                        globalHotkey: { ...prev.globalHotkey, shortcut: e.target.value }
                                    }))}
                                    placeholder="CommandOrControl+Shift+R"
                                    disabled={!settings.globalHotkey.enabled}
                                />
                                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px' }}>
                                    示例: CommandOrControl+Shift+R, Alt+Space
                                    <br />
                                    macOS 需要在「系统偏好设置 → 安全性与隐私 → 辅助功能」中授权
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 保存按钮 */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                        <button className="btn btn-primary" onClick={handleSave}>
                            {saved ? '✅ 已保存' : '💾 保存设置'}
                        </button>
                    </div>
                </div>
            </div>
        </>
    )
}
