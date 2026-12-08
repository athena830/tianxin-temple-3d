/**
 * 共用公曆日期驗證工具（生命靈數、紫微斗數與命盤表單共用）
 * - 使用使用者本地日期比較（YYYY-MM-DD），避免轉成 UTC 造成跨日偏移。
 * - 統一錯誤訊息：「請輸入出生年月日」「日期不存在」「出生日期不能晚於今天」「日期超出可排盤範圍」
 */

export type DateValidationOptions = {
  minYear?: number
  maxYear?: number
  allowFuture?: boolean
  emptyMessage?: string
  futureMessage?: string
  outOfRangeMessage?: string
}

export type DateValidationResult =
  | { ok: true; date: string; year: number; month: number; day: number }
  | { ok: false; message: string }

/** 取得使用者本地今日日期字串（YYYY-MM-DD），不經由 UTC 轉換。 */
export function getLocalTodayYmd(now: Date = new Date()): string {
  const y = String(now.getFullYear()).padStart(4, '0')
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** 驗證公曆日期（支援 YYYY-MM-DD 或 8 碼 YYYYMMDD），並檢查真實曆法日期、未來日期與支援年份範圍。 */
export function validateCalendarDate(
  raw: string,
  options: DateValidationOptions = {},
): DateValidationResult {
  const trimmed = typeof raw === 'string' ? raw.trim() : ''
  if (!trimmed) {
    return { ok: false, message: options.emptyMessage ?? '請輸入出生年月日' }
  }

  let normalized = trimmed
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(trimmed)
  if (compact) {
    normalized = `${compact[1]}-${compact[2]}-${compact[3]}`
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized)
  if (!match) {
    return { ok: false, message: '日期不存在' }
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return { ok: false, message: '日期不存在' }
  }

  // 先檢查支援範圍還是先檢查曆法真實性？如 1900-02-29 屬於「日期不存在」
  const probe = new Date(Date.UTC(year, month - 1, day))
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return { ok: false, message: '日期不存在' }
  }

  if (!options.allowFuture) {
    const today = getLocalTodayYmd()
    if (normalized > today) {
      return { ok: false, message: options.futureMessage ?? '出生日期不能晚於今天' }
    }
  }

  const minYear = options.minYear ?? 1900
  const maxYear = options.maxYear ?? 2100
  if (year < minYear || year > maxYear) {
    return { ok: false, message: options.outOfRangeMessage ?? '日期超出可排盤範圍' }
  }

  return { ok: true, date: normalized, year, month, day }
}
