import Store from 'electron-store'
import { AppSettings } from '../shared/types'
import { DEFAULT_SETTINGS } from '../shared/providers'

const store = new Store<{ settings: AppSettings }>({
    defaults: {
        settings: DEFAULT_SETTINGS
    }
})

export function getSettings(): AppSettings {
    const stored = store.get('settings')
    // 合并默认值，确保新增字段有默认值（向后兼容）
    return {
        ...DEFAULT_SETTINGS,
        ...stored,
        globalHotkey: {
            ...DEFAULT_SETTINGS.globalHotkey,
            ...(stored.globalHotkey || {})
        },
        providers: {
            ...DEFAULT_SETTINGS.providers,
            ...stored.providers
        }
    }
}

export function saveSettings(settings: AppSettings): void {
    store.set('settings', settings)
}
