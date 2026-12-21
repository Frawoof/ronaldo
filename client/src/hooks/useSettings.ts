import { useCallback, useEffect, useState } from 'react'
import * as settingsApi from '../api/settingsApi'
import type { UserSettings } from '../types/settings'
import { getDeviceTimeZone } from '../utils/platform'


/**
 * Cài đặt tóm tắt buổi sáng. Múi giờ tự lấy theo máy đang dùng,
 * để tóm tắt luôn tới đúng giờ sáng nơi bạn đang ở.
 */
export function useSettings() {
  const [settings, setSettings] = useState<UserSettings | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)


  const loadSettings = useCallback(async () => {
    try {
      let loaded = await settingsApi.getSettings()
      const deviceTimeZone = getDeviceTimeZone()

      if (deviceTimeZone && loaded.timeZoneId !== deviceTimeZone) {
        loaded = await settingsApi.saveSettings({ ...loaded, timeZoneId: deviceTimeZone })
      }

      setSettings(loaded)
    } catch (error) {
      setErrorMessage((error as Error).message)
    }
  }, [])


  useEffect(() => {
    void loadSettings()
  }, [loadSettings])


  const updateSettings = async (changes: Partial<UserSettings>) => {
    if (!settings) return

    const previous = settings
    const next = { ...settings, ...changes }

    // Cập nhật giao diện ngay, lỗi thì quay lại giá trị cũ
    setSettings(next)
    setErrorMessage(null)

    try {
      setSettings(await settingsApi.saveSettings(next))
    } catch (error) {
      setSettings(previous)
      setErrorMessage((error as Error).message)
    }
  }


  return { settings, errorMessage, updateSettings }
}
