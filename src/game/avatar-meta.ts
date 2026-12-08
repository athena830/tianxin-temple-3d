export type ChibiPalette = { robe: string; sash: string; hair: string }
export type AvatarForm =
  | 'moon_fairy_celadon'
  | 'pink_prayer_maiden'
  | 'male_prayer_devotee'
  | 'fortune_spirit_dog'

export const AVATAR_FORM_OPTIONS: { id: AvatarForm; label: string; icon: string }[] = [
  { id: 'moon_fairy_celadon', label: '月華仙子（青瓷款）', icon: '🌙' },
  { id: 'pink_prayer_maiden', label: '粉嫩祈願款', icon: '🌸' },
  { id: 'male_prayer_devotee', label: '清雅男信眾', icon: '🙏' },
]

const AVATAR_FORM_STORAGE_KEY = 'tianxin_avatar_form'

export function getSavedAvatarForm(): AvatarForm {
  try {
    const raw = window.localStorage.getItem(AVATAR_FORM_STORAGE_KEY)
    if (
      raw === 'moon_fairy_celadon' ||
      raw === 'pink_prayer_maiden' ||
      raw === 'male_prayer_devotee'
    ) {
      return raw
    }
    if (raw === 'star-cloak') return 'pink_prayer_maiden'
  } catch {
    // ignore storage errors in restricted contexts
  }
  return 'moon_fairy_celadon'
}

export function setSavedAvatarForm(form: AvatarForm): void {
  try {
    window.localStorage.setItem(AVATAR_FORM_STORAGE_KEY, form)
  } catch {
    // ignore storage errors
  }
}
