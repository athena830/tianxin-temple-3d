import {
  CHARACTERS,
  LOTS,
  MAX_RECORDS,
  TempleStore,
  exportTempleBackupJson,
  formatCrossGuaShareText,
  formatRecordDate,
  formatRecordsAsText,
  type CharacterId,
  type LampId,
  type OfferingId,
  type WishCategory,
  type WishBlessing,
} from '../game/temple-data'
import { getLunarPhaseInfo, getRealWorldTimeOfDay, type TimeOfDay, type TimeSetting } from '../game/temple-time'
import type { ShrinePoint, ShrinePointId } from '../game/temple-world'
import type { MarketPoint, MarketVenueId } from '../game/market-world'
import type {
  ZiweiChart,
  ZiweiInput,
} from '../game/ziwei-engine'
import { getLocalTodayYmd, validateCalendarDate } from '../game/birth-date-validation'
import type { SavedZiweiChart } from '../game/ziwei-storage'
import type {
  HumanDesignChart,
  HumanDesignInput,
  ZonedCandidate,
} from '../game/human-design-engine'
import { listHumanDesignCharts, saveHumanDesignChart, clearHumanDesignCharts } from '../game/human-design-storage'
import type {
  KnowledgeCategory,
  KnowledgeItem,
} from '../data/human-design-knowledge'
import { TOPIC_LABELS, drawThreeCards, getDailyCard, type CardTopic, type ThreeCardSpread } from '../game/card-engine'
import { POS_META, type ChessPos } from '../divination'
import { calculateNumerology, NINE_GRID_META, type NumerologyResult } from '../game/numerology-engine'
import type { MusicTrack } from '../engine/audio'
import { APP_VERSION } from '../version'
import { AVATAR_FORM_OPTIONS, getSavedAvatarForm, type AvatarForm } from '../game/avatar-meta'
import {
  LINE_OFFICIAL_URL,
  renderDisclaimerStrip,
  renderLegalModal,
  renderQrLightbox,
  renderServiceModal,
  renderServiceSection,
} from './service-links'
export type PanelId = ShrinePointId | 'consult' | 'bobei'

const esc = (text: string) => text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const SAMPLE_WISHES = ['願家人身體健康，平安順遂。', '祈求考試順利，心定不慌。', '願世間少些病苦，多些溫柔。', '新的一年，工作踏實、心安自在。']

function getEffectiveTimeLabel(mode: TimeOfDay): string {
  if (mode === 'night') {
    const lunar = getLunarPhaseInfo()
    return `🌙 ${lunar.name}`
  }
  const labels: Record<TimeOfDay, string> = {
    day: '☀️ 晴空',
    dusk: '🌇 夕陽',
    night: '🌙 夜晚',
    dawn: '🌅 晨曦',
  }
  return labels[mode]
}

export type TempleUiActions = {
  begin(): void
  choose(id: CharacterId): void
  enter(): void
  resume(): void
  closePanel(): void
  openPanel(): void
  ritual(action: string): void
  travel(id: ShrinePointId): void
  enterMarket(): void
  setAvatarForm?(form: AvatarForm): AvatarForm
  explore(): void
  exitExplore(): void
  cancelGuide(): void
  goHome?(): void
  time(mode: TimeSetting): void
  toggleMusic(): { playing: boolean; track: MusicTrack; chantCount: number }
  isMusicPlaying(): boolean
  getCurrentMusicState?(): { playing: boolean; track: MusicTrack; chantCount: number }
  switchTrack?(track: MusicTrack): void
  toggleMeditationAmbient(): boolean
  stopMeditationAmbient(): void
}

export class TempleUi {
  screen = 'boot'
  private readonly root: HTMLElement
  private toastTimer = 0
  private currentTimeSetting: TimeSetting = 'auto'
  private currentEffectiveTime: TimeOfDay = 'day'
  private lastBobei: { title: string; desc: string; cup1: 'yang' | 'yin'; cup2: 'yang' | 'yin' } | null = null
  selectedWishCategory: WishCategory = 'peace'
  lastWishBlessing: WishBlessing | null = null
  customWishInput = ''
  private ziweiInput: ZiweiInput | null = null
  private ziweiChart: ZiweiChart | null = null
  private ziweiError = ''
  private ziweiSavedCount = 0
  private ziweiSavedRecords: SavedZiweiChart[] = []
  private ziweiSavedListOpen = false
  private ziweiConfirmDeleteId = ''
  private ziweiConfirmClearAll = false
  private ziweiViewMode: 'traditional' | 'cards' = 'traditional'
  private ziweiViewModeUserSet = false
  private ziweiIsDemo = false
  private ziweiGenderDraft: '' | 'female' | 'male' = ''
  private ziweiSelectedPalace = '命宮'
  private ziweiTransitDate = getLocalTodayYmd()
  private ziweiTransitError = ''
  private ziweiTransitScope: 'yearly' | 'monthly' | 'daily' = 'yearly'
  private cardSpread: ThreeCardSpread | null = null
  private cardSelectedTopic: CardTopic = 'work'
  private cardDrawingTopic: CardTopic | null = null
  private cardTopicChangedNotice = ''
  private cardMode: 'spread' | 'daily' = 'spread'
  private cardDrawing = false
  private cardDrawTimer = 0
  private cardRevealFresh = false
  private cardNoteCount = 0
  private meditationSeconds = 60
  private meditationRunning = false
  private meditationAmbient = false
  private meditationTimer = 0
  private currentMarketVenue: MarketVenueId | null = null
  private humanDesignInput: HumanDesignInput | null = null
  private humanDesignChart: HumanDesignChart | null = null
  private humanDesignDraft: {
    alias: string
    date: string
    time: string
    timeUnknown: boolean
    country: string
    city: string
    timeZone: string
    utcOffsetMinutes?: number
  } = {
    alias: '',
    date: '1995-06-15',
    time: '12:00',
    timeUnknown: false,
    country: '台灣',
    city: '台北市',
    timeZone: 'Asia/Taipei',
  }
  private humanDesignTzMode: 'auto' | 'manual' | 'unconfirmed' = 'auto'
  private humanDesignTzConflict = ''
  private humanDesignAmbiguousChoices: ZonedCandidate[] = []
  private humanDesignFieldErrors: Partial<Record<'alias' | 'date' | 'time' | 'city' | 'timeZone' | 'general', string>> = {}
  private humanDesignIsStale = false
  private humanDesignError = ''
  private humanDesignSavedCount = 0
  private humanDesignExportStatus = ''
  private humanDesignPreviewUrl = ''
  private humanDesignPreviewFilename = ''
  private humanDesignPreviewOpen = false
  private humanDesignBlueprintDataUrl = ''
  protected humanDesignTab: 'chart' | 'wiki' = 'chart'
  private humanDesignWikiQuery = ''
  private humanDesignWikiCategory: KnowledgeCategory = 'all'
  private humanDesignWikiOnlyPersonal = false
  private humanDesignWikiExpandedId: string | null = null
  private serviceDeskMemo = ''
  private numerologyDate = ''
  private numerologyResult: NumerologyResult | null = null
  private numerologyError = ''
  private mobileMenuExpanded = false
  private ziweiMod: typeof import('../game/ziwei-engine') | null = null
  private hdEngineMod: typeof import('../game/human-design-engine') | null = null
  private hdReadingMod: typeof import('./human-design-reading') | null = null
  private hdKnowledgeMod: typeof import('../data/human-design-knowledge') | null = null

  private async ensureZiweiModule(): Promise<typeof import('../game/ziwei-engine')> {
    if (!this.ziweiMod) this.ziweiMod = await import('../game/ziwei-engine')
    return this.ziweiMod
  }

  private async ensureHumanDesignModules(): Promise<void> {
    if (this.hdEngineMod && this.hdReadingMod && this.hdKnowledgeMod) return
    const [engine, reading, knowledge] = await Promise.all([
      import('../game/human-design-engine'),
      import('./human-design-reading'),
      import('../data/human-design-knowledge'),
    ])
    this.hdEngineMod = engine
    this.hdReadingMod = reading
    this.hdKnowledgeMod = knowledge
  }

  setMobileMenuExpanded(expanded: boolean): void {
    this.mobileMenuExpanded = expanded
    const hudTop = this.root.querySelector<HTMLElement>('.hud-top')
    const toggle = this.root.querySelector<HTMLElement>('.hud-menu-toggle')
    if (hudTop) {
      hudTop.classList.toggle('is-menu-expanded', expanded)
    }
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(expanded))
      const icon = toggle.querySelector<HTMLElement>('.hud-menu-icon')
      const text = toggle.querySelector<HTMLElement>('.hud-menu-text')
      if (icon) icon.textContent = expanded ? '✕' : '☰'
      if (text) text.textContent = expanded ? '收合' : '選單'
    }
  }

  collapseMobileMenu(): void {
    if (this.mobileMenuExpanded) {
      this.setMobileMenuExpanded(false)
    }
  }

  constructor(private readonly store: TempleStore, private readonly actions: TempleUiActions) {
    const initReal = getRealWorldTimeOfDay().mode
    this.currentTimeSetting = 'auto'
    this.currentEffectiveTime = initReal
    const initialTimeLabel = `⏰ 現實 (${getEffectiveTimeLabel(initReal)})`
    const initMusic = this.actions.getCurrentMusicState?.()
    const isPlaying = initMusic?.playing ?? false
    const initialMusicLabel = isPlaying ? `🎵 綠度母 (${initMusic?.chantCount || 1}/12)` : '🔇 音樂：暫停'

    this.root = document.getElementById('ui')!
    const initialAvatar = getSavedAvatarForm()
    const initialAvatarMeta = AVATAR_FORM_OPTIONS.find(o => o.id === initialAvatar) ?? AVATAR_FORM_OPTIONS[0]
    this.root.innerHTML = `
      <div class="app-version-badge" id="app-version">${APP_VERSION}</div>
      <section class="screen boot" data-screen="boot"><img class="boot-icon" src="./favicon.png" alt="" width="72" height="72" /><p>宮門將啟，正在備香⋯</p><div class="bar"><i></i></div></section>
      <section class="screen title" data-screen="title">
        <div class="title-card">
          <div class="seal">玉</div>
          <p class="eyebrow">線上 3D 宮廟</p>
          <h1>玉皇宮</h1>
          <p class="lead">心願有寄，平安相伴。穿過宮門，走進觀世音菩薩主殿，以自己的步伐參拜祈福。</p>
          <button class="btn primary" data-act="begin">入宮祈福</button>
          <p class="title-boot-status" data-title-boot-status hidden aria-live="polite"></p>
          <p class="title-service-entry">
            <button type="button" class="link-btn" data-act="open-services">LINE 預約解卦・隨喜支持</button>
            <span class="title-entry-sep" aria-hidden="true">｜</span>
            <button type="button" class="link-btn" data-act="open-legal">服務說明與隱私權</button>
          </p>
          <p class="note">祈願與卜卦紀錄僅保存於本機瀏覽器；卜卦內容屬民俗文化參考，不取代醫療、法律或財務專業判斷。</p>
        </div>
      </section>
      <section class="screen select" data-screen="select">
        <div class="select-card">
          <p class="eyebrow">選擇人物</p>
          <h2>今日以何種心境入宮？</h2>
          <div class="chars">${CHARACTERS.map(c => `<button class="char" data-char="${c.id}" style="--c:${c.color}"><i></i><b>${c.name}</b><span>${c.title}</span></button>`).join('')}</div>
          <button class="btn primary" data-act="enter">進入宮門</button>
        </div>
      </section>
      <section class="screen hud" data-screen="hud">
        <header class="hud-top">
          <div class="hud-header-bar">
            <button type="button" class="badge badge-btn" data-act="go-home" title="返回首頁" aria-label="返回玉皇宮首頁"><span class="seal small">玉</span><div><b data-scene-title>玉皇宮</b><small data-who></small></div></button>
            <button type="button" class="hud-menu-toggle" data-act="hud-menu-toggle" aria-expanded="false" aria-label="切換功能選單"><span class="hud-menu-icon">☰</span><span class="hud-menu-text">選單</span></button>
          </div>
          <div class="hud-buttons">
            <button class="chip" data-act="time">${initialTimeLabel}</button>
            <button class="chip music-toggle-btn${isPlaying ? '' : ' is-muted'}" data-act="music" aria-label="切換背景音樂">${initialMusicLabel}</button>
            <button class="chip market-entry" data-act="market-enter" title="進入天心靈光市集" hidden style="display:none">進入市集</button>
            <button class="chip unicorn-entry" data-act="unicorn-enter" title="前往月光森林・獨角獸心安宮聖域" hidden style="display:none">🦄 獨角獸聖域</button>
            <button class="chip" data-act="map">參拜指引</button>
            <button class="chip" data-open="records">祈福紀錄</button>
            <button class="chip" data-open="prayer-wall">祈願牆</button>
            <button class="chip temple-entry" data-act="return-temple" title="返回玉皇宮大殿" hidden>⛩️ 返回玉皇宮</button>
            <div class="hud-menu-version">${APP_VERSION}</div>
          </div>
        </header>
        <div class="dev-avatar-switcher" data-avatar-switcher hidden style="display:none">
          <button type="button" class="dev-avatar-toggle" data-act="avatar-switcher-toggle" aria-expanded="false" title="開發期造型即時選擇器">
            <span data-avatar-current>${initialAvatarMeta.icon} ${initialAvatarMeta.label}</span>
            <span class="dev-avatar-caret">▾</span>
          </button>
          <div class="dev-avatar-menu" hidden>
            ${AVATAR_FORM_OPTIONS.map(
              opt => `<button type="button" class="dev-avatar-opt${opt.id === initialAvatar ? ' is-active' : ''}" data-act="avatar-form-select" data-avatar-form="${opt.id}"><span>${opt.icon}</span><span>${opt.label}</span></button>`,
            ).join('')}
          </div>
        </div>
        <nav class="map" hidden>
          <p>選擇目的地，角色將自動前往</p>
          <button data-go="guanyin-dragon">參拜昇龍觀音</button><button data-go="gold-furnace">八角金亭（化金）</button><button data-go="chess">天心仙姑問事亭</button><button data-go="sky-lantern">天燈祈福</button>
          <button data-go="incense">上香祈福</button><button data-go="yuhuang">後殿凌霄寶殿</button><button data-go="prayer">大殿外廣場・寫下心願</button>
          <button data-go="offerings">虛擬供奉</button><button data-go="lamps">祈福燈區</button>
          <button data-go="bell">鳴鐘</button><button data-go="drum">鼓樓擊鼓</button>
          <button data-go="wishing-pool">蓮花許願池</button><button data-go="prayer-wall">大殿外廣場・祈願牆</button><button data-go="records">祈福紀錄</button>
          <button data-go="market-portal" hidden style="display:none">天心靈光市集（建構中）</button>
          <button data-go="unicorn-portal" hidden style="display:none">🦄 獨角獸聖域（建構中）</button>
        </nav>
        <div class="prompt" hidden><b data-prompt-title></b><span data-prompt-sub></span><kbd class="key">E</kbd><button class="btn small primary touch-only" data-act="interact" data-prompt-action>互動</button></div>
        <div class="guide" hidden><span>前往</span><b data-guide-name></b><small data-guide-dist></small><button class="guide-x" data-act="guide-cancel" aria-label="取消指引">×</button></div>
        <div class="mode-bar">
          <button class="btn primary" data-act="explore" data-when="browse">開始探索</button>
        </div>
        <p class="help" data-when="browse">滑鼠點擊／WASD 移動・右鍵拖曳 旋轉視角・滾輪 縮放・點擊／E 互動</p>
        <p class="help" data-when="explore">滑鼠點擊／WASD 移動・右鍵拖曳 旋轉視角・滾輪 縮放・點擊／E 互動</p>
        <div class="touch"><div class="touch-stick"><i></i></div></div>
      </section>
      <section class="screen pause" data-screen="pause"><div class="title-card"><h2>暫歇片刻</h2><p class="lead">點擊下方按鈕繼續參拜。</p><button class="btn primary" data-act="resume">繼續參拜</button></div></section>
      <div class="panel-wrap" hidden><article class="panel"><button class="close" data-act="close" aria-label="關閉">×</button><div class="panel-body"></div></article></div>
      ${renderServiceModal()}
      ${renderLegalModal()}
      ${renderQrLightbox()}
      <div class="wish-banner" hidden></div>
      <div class="npc-dialogue-bar" hidden><span class="npc-icon">💬</span><b class="npc-name"></b><span class="npc-text"></span></div>
      <div class="toast" hidden></div>
      <div class="market-ro-hud" hidden>
        <section class="ro-window ro-mini-nav" aria-label="市集快速導覽">
          <header class="ro-win-bar"><span>🏮 攤位導覽</span><small>點擊走動</small></header>
          <div class="ro-nav-grid">
            <button type="button" data-act="market-walk" data-market-target="human-design-hall">人類圖 Human Design</button>
            <button type="button" data-act="market-walk" data-market-target="birth-chart-hall">紫微斗數 Ziwei</button>
            <button type="button" data-act="market-walk" data-market-target="moon-meditation">靈氣療癒 Reiki</button>
            <button type="button" data-act="market-walk" data-market-target="card-house">塔羅占卜 Tarot</button>
            <button type="button" data-act="market-walk" data-market-target="chess-guide">問事／心靈諮詢</button>
            <button type="button" data-act="market-walk" data-market-target="life-numerology">生命靈數 Numerology</button>
            <button type="button" data-act="market-walk" data-market-target="service-desk">市集服務台</button>
            <button type="button" class="ro-return" data-act="market-walk" data-market-target="return-temple">返回天心宮</button>
          </div>
          <div class="ro-nav-grid" style="padding-top:0;grid-template-columns:1fr 1fr;">
            <button type="button" data-act="market-cam" data-market-cam="eye-level" style="border-color:#b84fba;background:linear-gradient(180deg,#fff2fd,#f6d4f3);color:#5d1c5b;font-weight:700;" title="切換為正面平視攤位視角">👁️ 平視攤位</button>
            <button type="button" data-act="market-cam" data-market-cam="overview" style="border-color:#597ea6;background:linear-gradient(180deg,#ffffff,#e3eef9);color:#203b58;font-weight:700;" title="切換為 2.5D 俯視全景">🦅 俯視全景</button>
          </div>
          <div class="ro-nav-grid" style="padding-top:0;grid-template-columns:1fr 1fr 1fr;">
            <button type="button" data-act="market-cam" data-market-cam="left" title="向左旋轉視角">↺ 左轉</button>
            <button type="button" data-act="market-cam" data-market-cam="reset" title="重設視角">◎ 重設</button>
            <button type="button" data-act="market-cam" data-market-cam="right" title="向右旋轉視角">↻ 右轉</button>
          </div>
        </section>
      </div>
      <div class="market-panel-wrap" hidden><section class="market-panel ro-dialog" role="dialog" aria-modal="true" aria-label="市集介紹"><header class="ro-dialog-bar"><span data-market-dialog-title>天心靈光市集・攤位資訊</span><button class="panel-x" data-act="market-panel-close" aria-label="關閉">×</button></header><div class="ro-dialog-body" data-market-panel-content></div></section></div>
      <div class="ziwei-panel-wrap" hidden><section class="ziwei-panel" role="dialog" aria-modal="true" aria-label="紫微斗數排盤"><button class="panel-x" data-act="ziwei-close" aria-label="關閉">×</button><div data-ziwei-panel-content></div></section></div>
      <div class="world-transition" hidden><div><i></i><b data-world-transition>穿越靈光之門⋯</b><small>正在切換獨立世界</small></div></div>`
    const hudToggle = this.root.querySelector<HTMLButtonElement>('.hud-menu-toggle')
    if (hudToggle) {
      hudToggle.addEventListener('click', () => {
        const expanded = hudToggle.getAttribute('aria-expanded') === 'true'
        hudToggle.setAttribute('aria-expanded', String(!expanded))
        hudToggle.textContent = expanded ? '展開功能 ▼' : '收合功能 ▲'
      })
    }
    this.root.addEventListener('click', e => this.onClick(e))
    this.root.addEventListener('change', e => {
      const target = e.target as HTMLElement
      if (target.matches('[data-act="ziwei-transit-date"]')) {
        const input = target as HTMLInputElement
        this.handleTransitDateChange(input.value)
      } else if (target.matches('.ziwei-form select[name="timeIndex"]')) {
        const select = target as HTMLSelectElement
        const timeInput = this.root.querySelector<HTMLInputElement>('.ziwei-form input[name="time"]')
        const idx = Number(select.value)
        const opt = this.ziweiMod?.ZIWEI_TIME_OPTIONS.find(o => o.index === idx)
        if (timeInput && opt) {
          timeInput.value = opt.defaultTime
        }
      } else if (target.matches('.ziwei-form input[name="time"]')) {
        const timeInput = target as HTMLInputElement
        const select = this.root.querySelector<HTMLSelectElement>('.ziwei-form select[name="timeIndex"]')
        if (select && timeInput.value && this.ziweiMod) {
          try {
            const idx = this.ziweiMod.timeIndexFromHourOrString(timeInput.value)
            select.value = String(idx)
          } catch { }
        }
      } else if (target.matches('.hd-form input, .hd-form select')) {
        this.handleHumanDesignFieldChange(target as HTMLInputElement)
      }
    })
    this.root.addEventListener('input', e => {
      const target = e.target as HTMLElement
      if (target.matches('[data-act="hd-wiki-search"]')) {
        const input = target as HTMLInputElement
        this.humanDesignWikiQuery = input.value
        this.updateHumanDesignWikiList()
      } else if (target.matches('.hd-form input[name="city"], .hd-form input[name="country"]')) {
        const form = target.closest('form') as HTMLFormElement | null
        if (form) {
          this.humanDesignDraft.city = (form.elements.namedItem('city') as HTMLInputElement | null)?.value ?? ''
          this.humanDesignDraft.country = (form.elements.namedItem('country') as HTMLInputElement | null)?.value ?? ''
        }
      }
    })
    window.setInterval(() => {
      if (this.currentTimeSetting === 'auto') {
        const cur = getRealWorldTimeOfDay().mode
        if (cur !== this.currentEffectiveTime) {
          this.currentEffectiveTime = cur
          const btn = this.root.querySelector<HTMLElement>('button[data-act="time"]')
          if (btn) btn.textContent = `⏰ 現實 (${getEffectiveTimeLabel(cur)})`
        }
      }
    }, 8000)
    this.root.addEventListener('submit', e => {
      e.preventDefault()
      const form = e.target as HTMLFormElement
      if (form.matches('.ziwei-form')) { void this.generateZiwei(form); return }
      if (form.matches('.hd-form')) { void this.generateHumanDesign(form); return }
      if (form.matches('.num-calc-form')) { this.handleNumerologySubmit(form); return }
      const text = (form.elements.namedItem('wish') as HTMLTextAreaElement).value
      const wish = this.store.submitWish(text)
      if (!wish) { this.toast('請先寫下你的心願'); return }
      this.actions.ritual('wish')
      this.open('prayer-wall', '你的心願已安放在祈願牆。')
    })
    window.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return
      const overlay = this.root.querySelector<HTMLElement>('[data-qr-lightbox]:not([hidden]), [data-legal-modal]:not([hidden]), [data-service-modal]:not([hidden])')
      if (overlay) { e.stopPropagation(); overlay.hidden = true; return }
      const marketPanel = this.root.querySelector<HTMLElement>('.market-panel-wrap')
      if (marketPanel && !marketPanel.hidden) {
        e.stopPropagation()
        this.closeMarketPanel()
        window.dispatchEvent(new CustomEvent('market:close-panel'))
        return
      }
      const ziweiPanel = this.root.querySelector<HTMLElement>('.ziwei-panel-wrap')
      if (ziweiPanel && !ziweiPanel.hidden) {
        e.stopPropagation()
        this.closeZiweiPanel()
        window.dispatchEvent(new CustomEvent('market:close-panel'))
        return
      }
      if (this.mobileMenuExpanded) {
        this.collapseMobileMenu()
        return
      }
      if (!this.panelHidden) { e.stopPropagation(); this.actions.closePanel() }
    })
    window.addEventListener('touch:joystick-active', () => this.collapseMobileMenu())
    const canvasEl = document.querySelector<HTMLCanvasElement>('#game')
    canvasEl?.addEventListener('pointerdown', () => this.collapseMobileMenu())
    window.addEventListener('market:weather', e => {
      const info = (e as CustomEvent<any>).detail
      if (!info) return
      const badge = this.root.querySelector<HTMLElement>('[data-market-weather]')
      if (badge) {
        const icon = info.condition === 'rainy' ? '🌧️' : info.condition === 'cloudy' ? '☁️' : info.isDay ? '☀️' : '🌙'
        badge.textContent = `${icon} 台中：${info.description} ${info.temperature}°C`
      }
      const charMode = this.root.querySelector<HTMLElement>('.ro-char-row span')
      if (charMode) {
        charMode.textContent = `${info.isDay ? '日間' : '夜間'}漫步・${info.description}`
      }
    })
    this.refreshCharacter()
  }

  private get panelHidden(): boolean { return this.root.querySelector<HTMLElement>('.panel-wrap')!.hidden }

  show(screen: string): void {
    this.screen = screen
    if (screen !== 'hud') this.collapseMobileMenu()
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-screen]')) el.classList.toggle('on', el.dataset.screen === screen)
  }

  /** Reflect browse/explore mode in the HUD (button, help line, body class for cursor styling). */
  setMode(mode: string): void {
    const hud = this.root.querySelector<HTMLElement>('.hud')!
    hud.dataset.mode = mode
    document.body.dataset.mode = mode
  }

  setWorld(world: 'temple' | 'market'): void {
    document.body.dataset.world = world
    const roHud = this.root.querySelector<HTMLElement>('.market-ro-hud')
    if (roHud) roHud.hidden = world !== 'market'

    const sceneTitle = this.root.querySelector<HTMLElement>('.hud-top [data-scene-title]')
    const sceneSeal = this.root.querySelector<HTMLElement>('.hud-top .seal')
    const templeEntryBtn = this.root.querySelector<HTMLElement>('.hud-top [data-act="return-temple"]')
    const marketEntryBtn = this.root.querySelector<HTMLElement>('.hud-top [data-act="market-enter"]')
    const unicornEntryBtn = this.root.querySelector<HTMLElement>('.hud-top [data-act="unicorn-enter"]')
    const mapBtn = this.root.querySelector<HTMLElement>('.hud-top [data-act="map"]')

    if (sceneTitle) sceneTitle.textContent = world === 'market' ? '靈光市集' : '玉皇宮'
    if (sceneSeal) sceneSeal.textContent = world === 'market' ? '市' : '玉'
    if (templeEntryBtn) templeEntryBtn.hidden = world !== 'market'
    if (marketEntryBtn) marketEntryBtn.hidden = true
    if (unicornEntryBtn) unicornEntryBtn.hidden = true
    if (mapBtn) mapBtn.hidden = world === 'market'

    this.collapseMobileMenu()
    const helpText = world === 'market'
      ? '左鍵點擊地面走動／WASD 移動・右鍵拖曳 360° 旋轉（上下微調平視/俯視）・滾輪縮放・點擊右上角「平視攤位」一鍵切換'
      : '滑鼠點擊／WASD 移動・右鍵拖曳 旋轉視角・滾輪 縮放・點擊／E 互動'
    for (const el of this.root.querySelectorAll<HTMLElement>('.help')) el.textContent = helpText
    if (world === 'market') {
      this.closePanel()
      this.guideTo(null, 0)
    } else {
      this.closeMarketPanel()
      this.closeZiweiPanel()
      window.clearInterval(this.meditationTimer)
      this.meditationRunning = false
      this.actions.stopMeditationAmbient()
      this.meditationAmbient = false
    }
  }

  setWorldTransition(active: boolean, message = ''): void {
    const overlay = this.root.querySelector<HTMLElement>('.world-transition')
    if (!overlay) return
    const text = overlay.querySelector<HTMLElement>('[data-world-transition]')
    if (text && message) text.textContent = message
    if (active) {
      overlay.hidden = false
      window.requestAnimationFrame(() => overlay.classList.add('is-active'))
      this.near(null)
      this.guideTo(null, 0)
    } else {
      overlay.classList.remove('is-active')
      window.setTimeout(() => {
        if (!overlay.classList.contains('is-active')) overlay.hidden = true
      }, 540)
    }
  }

  guideTo(point: ShrinePoint | null, distance: number): void {
    const el = this.root.querySelector<HTMLElement>('.guide')!
    el.hidden = !point
    if (!point) return
    el.querySelector('[data-guide-name]')!.textContent = point.title
    el.querySelector('[data-guide-dist]')!.textContent = `約 ${Math.max(1, Math.round(distance))} 公尺`
  }

  get panelOpen(): boolean { return !this.panelHidden }

  setBootProgress(v: number): void {
    const bar = this.root.querySelector<HTMLElement>('.boot .bar i')
    if (bar?.style) bar.style.width = `${Math.round(v * 100)}%`
  }

  setTitleBootState(state: 'loading' | 'ready' | 'error', detail?: string, waitingToEnter = false): void {
    const btn = this.root.querySelector<HTMLButtonElement>('.screen.title button[data-act="begin"]')
    const status = this.root.querySelector<HTMLElement>('[data-title-boot-status]')
    if (btn) {
      if (state === 'loading' && waitingToEnter) {
        btn.disabled = true
        btn.textContent = '正在準備 3D 殿堂…'
      } else if (state === 'error') {
        btn.disabled = false
        btn.textContent = '重試載入 3D 殿堂'
      } else {
        btn.disabled = false
        btn.textContent = '入宮祈福'
      }
    }
    if (status) {
      if (state === 'ready') {
        status.hidden = true
        status.textContent = ''
        status.classList.remove('is-error')
      } else if (state === 'error') {
        status.hidden = false
        status.textContent = `⚠️ ${detail || '3D 殿堂載入失敗'}，請點擊上方按鈕重試。`
        status.classList.add('is-error')
      } else {
        status.hidden = false
        status.textContent = detail || (waitingToEnter ? '正在準備 3D 殿堂與物理環境，完成後將自動進入…' : '正在背景準備 3D 殿堂…')
        status.classList.remove('is-error')
      }
    }
  }

  refreshCharacter(): void {
    const cur = this.store.data.character
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-char]')) b.classList.toggle('on', b.dataset.char === cur)
    const c = CHARACTERS.find(x => x.id === cur)!
    this.root.querySelector<HTMLElement>('[data-who]')!.textContent = `${c.title.split('・')[0]}・${c.name}`
    const meta = AVATAR_FORM_OPTIONS.find(o => o.id === c.avatarForm)
    const curEl = this.root.querySelector<HTMLElement>('[data-avatar-current]')
    if (curEl && meta) curEl.textContent = `${meta.icon} ${meta.label}`
    for (const optBtn of this.root.querySelectorAll<HTMLElement>('[data-act="avatar-form-select"]')) {
      optBtn.classList.toggle('is-active', optBtn.dataset.avatarForm === c.avatarForm)
    }
  }

  near(point: ShrinePoint | MarketPoint | null): void {
    const el = this.root.querySelector<HTMLElement>('.prompt')!
    const action = el.querySelector<HTMLButtonElement>('[data-prompt-action]')!
    el.hidden = !point
    if (!point) {
      action.classList.remove('portal-entry')
      action.textContent = '互動'
      return
    }
    el.querySelector('[data-prompt-title]')!.textContent = point.title
    el.querySelector('[data-prompt-sub]')!.textContent = point.subtitle
    // A guided destination should never end on a keyboard-only dead end.
    // Both the temple portal and the market return portal expose a clear CTA.
    const id = (point as { id: string }).id
    const isPortal = id === 'market-portal' || id === 'unicorn-portal' || id === 'return-temple'
    const isMarketVenue = ['birth-chart-hall', 'card-house', 'moon-meditation', 'chess-guide', 'service-desk', 'life-numerology'].includes(id)
    action.classList.toggle('portal-entry', isPortal || isMarketVenue)
    action.textContent = id === 'market-portal' ? '進入市集（建構中）' : id === 'unicorn-portal' ? '踏入聖域（建構中）' : id === 'return-temple' ? '返回天心宮' : isMarketVenue ? '進入攤位' : '互動'
  }

  private cleanupMeditationState(resetSeconds = true): void {
    window.clearInterval(this.meditationTimer)
    this.meditationTimer = 0
    this.meditationRunning = false
    if (this.meditationAmbient) {
      this.actions.stopMeditationAmbient()
      this.meditationAmbient = false
    }
    if (resetSeconds) {
      this.meditationSeconds = 60
    }
  }

  openMarketPanel(id: MarketVenueId): void {
    this.cleanupMeditationState(true)
    this.currentMarketVenue = id
    const wrap = this.root.querySelector<HTMLElement>('.market-panel-wrap')!
    const panel = wrap.querySelector<HTMLElement>('.market-panel')
    wrap.classList.toggle('is-service-desk-active', id === 'service-desk')
    wrap.classList.toggle('is-card-house-active', id === 'card-house')
    document.body.classList.toggle('is-card-house-open', id === 'card-house')
    panel?.classList.toggle('is-card-house-venue', id === 'card-house')
    const isChartVenue = id === 'birth-chart-hall' || id === 'human-design-hall'
    wrap.classList.toggle('is-birth-chart-active', isChartVenue)
    document.body.classList.toggle('is-birth-chart-open', isChartVenue)
    panel?.classList.toggle('is-birth-chart-venue', isChartVenue)
    panel?.classList.toggle('is-human-design-venue', id === 'human-design-hall')
    wrap.classList.toggle('is-moon-meditation-active', id === 'moon-meditation')
    document.body.classList.toggle('is-moon-meditation-open', id === 'moon-meditation')
    panel?.classList.toggle('is-moon-meditation-venue', id === 'moon-meditation')
    if (id === 'life-numerology') {
      wrap.classList.add('is-numerology-active')
      document.body.classList.add('is-numerology-open')
      panel?.classList.add('is-numerology-venue')
    } else {
      wrap.classList.remove('is-numerology-active')
      document.body.classList.remove('is-numerology-open')
      panel?.classList.remove('is-numerology-venue')
    }
    wrap.hidden = false
    switch (id) {
      case 'birth-chart-hall':
        void this.openBirthChartExperience()
        break
      case 'human-design-hall':
        void this.openHumanDesignExperience()
        break
      case 'card-house':
        void this.openCardExperience()
        break
      case 'moon-meditation':
        this.openMeditationExperience()
        break
      case 'chess-guide':
        this.openMarketChessExperience()
        break
      case 'service-desk':
        this.openServiceDeskExperience()
        break
      case 'life-numerology':
        this.openNumerologyExperience()
        break
    }
  }

  closeMarketPanel(): void {
    const wrap = this.root.querySelector<HTMLElement>('.market-panel-wrap')
    if (wrap) {
      wrap.hidden = true
      wrap.classList.remove('is-service-desk-active')
      wrap.classList.remove('is-card-house-active')
      wrap.classList.remove('is-birth-chart-active')
      wrap.classList.remove('is-moon-meditation-active')
      wrap.classList.remove('is-numerology-active')
      wrap.querySelector<HTMLElement>('.market-panel')?.classList.remove('is-numerology-venue')
      wrap.querySelector<HTMLElement>('.market-panel')?.classList.remove('is-card-house-venue')
      wrap.querySelector<HTMLElement>('.market-panel')?.classList.remove('is-birth-chart-venue')
      wrap.querySelector<HTMLElement>('.market-panel')?.classList.remove('is-human-design-venue')
      wrap.querySelector<HTMLElement>('.market-panel')?.classList.remove('is-moon-meditation-venue')
    }
    document.body.classList.remove('is-numerology-open')
    document.body.classList.remove('is-card-house-open')
    document.body.classList.remove('is-birth-chart-open')
    document.body.classList.remove('is-moon-meditation-open')
    this.cancelCardDrawAnimation()
    this.currentMarketVenue = null
    this.numerologyResult = null
    this.numerologyError = ''
    this.humanDesignPreviewOpen = false
    document.getElementById('hd-preview-portal')?.remove()
    this.cleanupMeditationState(true)
  }

  private setMarketDialogTitle(title: string): void {
    const titleEl = this.root.querySelector<HTMLElement>('[data-market-dialog-title]')
    if (titleEl) titleEl.textContent = title
  }

  async openBirthChartExperience(): Promise<void> {
    const [{ listZiweiCharts }] = await Promise.all([
      import('../game/ziwei-storage'),
      this.ensureZiweiModule(),
    ])
    this.ziweiSavedRecords = listZiweiCharts()
    this.ziweiSavedCount = this.ziweiSavedRecords.length
    if (!this.ziweiViewModeUserSet && typeof window !== 'undefined') {
      this.ziweiViewMode = window.innerWidth <= 767 ? 'cards' : 'traditional'
    }
    this.setMarketDialogTitle('天心靈光市集・紫微斗數館')
    this.renderBirthChartExperience()
  }

  private renderBirthChartExperience(): void {
    const content = this.root.querySelector<HTMLElement>('[data-market-panel-content]')!
    content.innerHTML = `
      <div class="ziwei-hall-stage">
        <div class="ziwei-hall-topbar">
          <button type="button" class="ziwei-hall-close-btn" data-act="market-panel-close" aria-label="關閉紫微斗數館並返回市集">返回市集 ×</button>
        </div>
        <header class="ziwei-hall-hero">
          <div class="ziwei-hall-emblem" aria-hidden="true">✦</div>
          <h2 class="ziwei-hall-title">紫微斗數館</h2>
          <p class="ziwei-hall-subtitle">✦ 探索天命・理解自己・療癒前行 ✦</p>
          <p class="ziwei-hall-lead">在靈光市集探索你的十二宮星曜軌跡與四化格局。出生資料僅於本機運算，不上傳、不公開。</p>
        </header>
        <div class="ziwei-hall-glass">
          ${this.renderZiweiInner()}
        </div>
        <div class="row ziwei-hall-footer">
          <button type="button" class="btn ziwei-hall-return-btn" data-act="market-panel-close">返回市集</button>
        </div>
      </div>
    `
  }

  async openHumanDesignExperience(): Promise<void> {
    this.setMarketDialogTitle('天心靈光市集・人類圖身心探索館')
    await this.ensureHumanDesignModules()
    this.humanDesignSavedCount = listHumanDesignCharts().length
    this.renderHumanDesignExperience()
  }

  private renderHumanDesignExperience(): void {
    const content = this.root.querySelector<HTMLElement>('[data-market-panel-content]')!
    content.innerHTML = `
      <div class="ziwei-hall-stage human-design-hall-stage">
        <div class="ziwei-hall-topbar">
          <button type="button" class="ziwei-hall-close-btn" data-act="market-panel-close" aria-label="關閉人類圖身心探索館並返回市集">返回市集 ×</button>
        </div>
        <header class="ziwei-hall-hero">
          <div class="ziwei-hall-emblem" aria-hidden="true">☾</div>
          <h2 class="ziwei-hall-title">人類圖身心探索館</h2>
          <p class="ziwei-hall-subtitle">☾ 九大能量中心・36天賦通道・64閘門・回到本質 ☾</p>
          <p class="ziwei-hall-lead">透過出生星曆即時解析你的能量藍圖，包含能量類型、人生策略、內在權威、已接通通道與能量中心覺察。資料僅於本機運算，不上傳、不公開。</p>
        </header>
        <div class="ziwei-hall-glass">
          ${this.renderHumanDesignInner()}
        </div>
        <div class="row ziwei-hall-footer">
          <button type="button" class="btn ziwei-hall-return-btn" data-act="market-panel-close">返回市集</button>
        </div>
      </div>
    `
    this.syncHdPreviewPortal()
  }

  private syncHdPreviewPortal(): void {
    let portal = document.getElementById('hd-preview-portal')
    if (this.humanDesignPreviewOpen && this.humanDesignPreviewUrl) {
      if (!portal) {
        portal = document.createElement('div')
        portal.id = 'hd-preview-portal'
        this.root.appendChild(portal)
      }
      portal.innerHTML = `
        <div class="hd-export-preview-backdrop" role="dialog" aria-modal="true" aria-label="人類圖 PNG 圖片預覽" data-act="hd-preview-backdrop">
          <div class="hd-export-preview-modal" onclick="event.stopPropagation()">
            <div class="hd-export-preview-header">
              <div class="hd-export-preview-title">
                <span style="font-size:16px;">🖼️</span>
                <b>${esc(this.humanDesignPreviewFilename || '人類圖設計藍圖.png')}</b>
              </div>
              <button type="button" class="btn small" data-act="hd-preview-close" aria-label="關閉預覽">✕ 關閉</button>
            </div>
            <div class="hd-export-preview-tip">
              <p>📱 <strong>手機儲存說明：</strong>若手機或 LINE 瀏覽器未自動下載，請<strong>長按下方圖片</strong>並選擇「儲存圖片」即可存入相簿。</p>
              <p class="desktop-hint">💻 <strong>電腦儲存說明：</strong>可直接點選下方按鈕重新下載，或於圖片按右鍵另存圖片。</p>
            </div>
            <div class="hd-export-preview-frame">
              <img class="hd-export-preview-img" src="${this.humanDesignPreviewUrl}" alt="人類圖設計藍圖高解析 PNG 預覽" />
            </div>
            <div class="hd-export-preview-actions">
              <a class="btn primary small" href="${this.humanDesignPreviewUrl}" download="${esc(this.humanDesignPreviewFilename || '人類圖設計藍圖.png')}">⬇ 重新下載 PNG</a>
              <button type="button" class="btn small" data-act="hd-preview-close">完成關閉</button>
            </div>
          </div>
        </div>
      `
    } else if (portal) {
      portal.remove()
    }
  }

  async openZiweiPanel(): Promise<void> {
    const [{ listZiweiCharts }] = await Promise.all([
      import('../game/ziwei-storage'),
      this.ensureZiweiModule(),
    ])
    this.ziweiSavedRecords = listZiweiCharts()
    this.ziweiSavedCount = this.ziweiSavedRecords.length
    this.ziweiError = ''
    this.renderZiweiPanel()
    this.root.querySelector<HTMLElement>('.ziwei-panel-wrap')!.hidden = false
  }

  closeZiweiPanel(): void {
    const wrap = this.root.querySelector<HTMLElement>('.ziwei-panel-wrap')
    if (wrap) wrap.hidden = true
  }

  private renderZiweiPanel(): void {
    const content = this.root.querySelector<HTMLElement>('[data-ziwei-panel-content]')!
    content.innerHTML = `
      <p class="eyebrow">命盤探索館・紫微斗數</p><h2>本機紫微斗數排盤</h2>
      ${this.renderZiweiInner()}`
  }

  private renderZiweiInner(): string {
    const chart = this.ziweiChart
    const cur = this.ziweiInput
    const aliasVal = cur?.alias ?? ''
    const dateVal = cur ? cur.date : ''
    const genderVal = cur ? this.ziweiGenderDraft || cur.gender : this.ziweiGenderDraft
    const timeVal = cur ? (cur.time ?? '') : ''
    const timeUnknownChecked = cur?.timeUnknown ?? false
    const countryVal = cur ? cur.country : ''
    const cityVal = cur ? cur.city : ''
    const error = this.ziweiError ? `<p class="ziwei-error" role="alert">⚠️ ${esc(this.ziweiError)}</p>` : ''
    const demoBanner = this.ziweiIsDemo ? `
      <div class="ziwei-demo-banner" role="status">
        <div class="ziwei-demo-banner-text">
          ⚠️ <b>目前為示範資料（非個人資料）</b>：此命盤包含示範預設值（國曆 2000-08-16 04:30），僅供體驗排盤介面，請勿當成個人命盤判讀。僅修改姓名或單一欄位不會自動解除示範狀態。
        </div>
        <div class="ziwei-demo-banner-actions">
          <button type="button" class="btn small ziwei-demo-clear-btn" data-act="ziwei-reset">✕ 清空示範並改填本人資料</button>
          <button type="button" class="btn small ziwei-demo-confirm-btn" data-act="ziwei-confirm-personal">✔ 我已改為本人出生資料（解除示範標示）</button>
        </div>
      </div>` : ''

    const renderPalaceArticle = (palace: ZiweiChart['palaces'][number], extraClass = '') => {
      const isLife = palace.name === '命宮'
      const isSelected = palace.name === this.ziweiSelectedPalace
      const mutagens = chart ? chart.transformations.filter(t => t.palace === palace.name) : []
      return `
        <article class="ziwei-palace ${isLife ? 'life' : ''} ${palace.isBodyPalace ? 'is-body' : ''} ${isSelected ? 'is-selected' : ''} ${extraClass}" data-act="ziwei-select-palace" data-palace="${esc(palace.name)}" data-branch="${esc(palace.earthlyBranch)}" role="button" tabindex="0" title="點擊檢視【${esc(palace.name)}】詳細解析">
          <div class="ziwei-palace-head">
            <b>
              ${esc(palace.name)}
              ${isLife ? '<span class="ziwei-life-tag">【命宮】</span>' : ''}
              ${palace.isBodyPalace ? '<span class="ziwei-body-tag">【身宮】</span>' : ''}
            </b>
            <small class="ziwei-stem-branch">${esc(palace.heavenlyStem || '')}${esc(palace.earthlyBranch)}位</small>
          </div>
          <span class="ziwei-major-stars">${esc(palace.majorStars.join('、') || '無十四主星')}</span>
          <em class="ziwei-minor-stars">${esc(palace.minorStars.join('、') || '—')}</em>
          ${mutagens.length ? `<div class="ziwei-palace-mutagens">${mutagens.map(m => `<span class="ziwei-mutagen-pill kind-${esc(m.kind)}">${esc(m.star)}化${esc(m.kind)}</span>`).join('')}</div>` : ''}
          <div class="ziwei-palace-tap-hint">點擊查看解析 ↗</div>
        </article>`
    }

    const branchOrder = ['巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑', '寅', '卯', '辰'] as const
    const palaceByBranch = new Map<string, ZiweiChart['palaces'][number]>()
    if (chart) {
      for (const p of chart.palaces) palaceByBranch.set(p.earthlyBranch, p)
    }

    const adoptedTimeText = cur?.timeUnknown
      ? '出生時間不確定（暫以早子時 00:00~01:00 技術參考）'
      : `${esc(cur?.time || '未填')}（${esc(chart?.timeLabel || '')} ${esc(chart?.timeRange || '')}）`
    const adoptedGenderText = cur?.gender === 'male' ? '男' : '女'
    const adoptedPlaceText = `${esc(cur?.country || '')}・${esc(cur?.city || '')}`

    const ringViewHtml = chart ? `
      <div class="ziwei-ring-hint" role="note">⇄ <b>點擊任一宮位即可於下方查看詳細主星與四化解析</b>；亦可左右滑動傳統十二宮，或點擊上方「卡片視圖」改為直式閱讀。</div>
      <div class="ziwei-ring-scroll" role="region" aria-label="傳統十二宮環繞中宮命盤">
        <div class="ziwei-ring-grid">
          ${branchOrder.map(branch => {
      const p = palaceByBranch.get(branch)
      return p ? renderPalaceArticle(p, `ring-cell branch-${branch}`) : ''
    }).join('')}
          <div class="ziwei-ring-center">
            <div class="ziwei-center-badge">中宮・本命排盤摘要 ${this.ziweiIsDemo ? '【示範資料】' : ''}</div>
            <h4>${esc(cur?.alias || '本命十二宮盤')}</h4>
            <ul class="ziwei-center-list">
              <li><span>國曆／性別：</span><b>${esc(chart.solarDate)}（${adoptedGenderText}）</b></li>
              <li><span>農曆日期：</span><b>${esc(chart.lunarDate)}</b></li>
              <li><span>採用時辰：</span><b>${adoptedTimeText}</b></li>
              <li><span>五行局：</span><b>${esc(chart.fiveElementsClass)}</b></li>
              <li><span>命主／身主：</span><b>${esc(chart.soul)} ／ ${esc(chart.body)}</b></li>
              <li><span>出生地紀錄：</span><b>${adoptedPlaceText}（未做時區／真太陽時校正）</b></li>
            </ul>
            <p class="ziwei-center-four"><b>生年四化：</b>${chart.transformations.length ? chart.transformations.map(item => `${esc(item.star)}化${esc(item.kind)}（${esc(item.palace)}）`).join('、') : '本盤未列出'}</p>
            <small class="ziwei-center-note">引擎：iztro ${esc(chart.engine.version)}（純本機精準排盤）</small>
          </div>
        </div>
      </div>` : ''

    const cardViewHtml = chart ? `
      <div class="ziwei-ring-hint" role="note">👆 <b>點擊任一宮位卡片即可查看該面向深度解析與生活覺察建議。</b></div>
      <div class="ziwei-grid" role="region" aria-label="紫微斗數十二宮卡片列表">
        ${chart.palaces.map(palace => renderPalaceArticle(palace)).join('')}
      </div>` : ''

    const selectedPalaceObj = chart ? (chart.palaces.find(p => p.name === this.ziweiSelectedPalace) || chart.palaces[0]) : null
    const palaceDetail = selectedPalaceObj && chart && this.ziweiMod ? this.ziweiMod.getPalaceDetailReading(selectedPalaceObj, chart) : null

    const result = chart ? `
      <section class="ziwei-result" aria-live="polite">
        <div class="ziwei-summary">
          <div>
            <b>十二宮本命盤（專業排盤）${this.ziweiIsDemo ? ' <span class="ziwei-demo-tag">【示範資料】</span>' : ''}</b>
            <small class="ziwei-summary-sub">國曆 ${esc(chart.solarDate)} ・ 農曆 ${esc(chart.lunarDate)} ・ 排盤性別：${adoptedGenderText}</small>
          </div>
          <span class="ziwei-engine-badge">iztro ${esc(chart.engine.version)}・本機精準運算</span>
        </div>
        <div class="ziwei-adopted-bar">
          <p><b>本次採用資料：</b>出生日期（國曆）${esc(cur?.date || chart.solarDate)} ｜ 時間：${adoptedTimeText} ｜ 性別：${adoptedGenderText} ｜ 出生地：${adoptedPlaceText}</p>
          ${chart.timeIndex === 12 ? `<p class="ziwei-late-zi-note">🌙 <b>晚子時排盤取用說明：</b>您輸入的出生日期為 ${esc(cur?.date || chart.solarDate)} 晚子時（23:00~23:59），系統依既定排盤規則取用對應日序排盤（主盤日期標示：${esc(chart.solarDate)} ／ 農曆 ${esc(chart.lunarDate)}）。</p>` : ''}
          <p class="ziwei-boundary-note">ℹ️ <b>計算說明：</b>本盤依您輸入的當地時間精準換算十二時辰與早晚子時排盤；出生地僅供紀錄保存，未做經度真太陽時校正。此盤面已整合本命十二宮與即時流運四化。</p>
        </div>
        ${chart.precisionNotice ? `<p class="ziwei-warning" role="status">⚠️ ${esc(chart.precisionNotice)}</p>` : ''}
        <div class="ziwei-meta-grid">
          <div class="ziwei-meta-item"><small>出生時辰</small><b>${esc(chart.timeLabel)}（${esc(chart.timeRange)}）</b></div>
          <div class="ziwei-meta-item"><small>五行局</small><b>${esc(chart.fiveElementsClass)}</b></div>
          <div class="ziwei-meta-item"><small>命主 ／ 身主</small><b>${esc(chart.soul)} ／ ${esc(chart.body)}</b></div>
        </div>
        <div class="ziwei-view-bar" role="group" aria-label="切換十二宮顯示方式">
          <span class="ziwei-view-label">十二宮顯示模式（兩模式資料完全相同）：</span>
          <div class="ziwei-view-switch">
            <button type="button" class="ziwei-view-btn ${this.ziweiViewMode === 'traditional' ? 'is-active' : ''}" data-act="ziwei-view-mode" data-view="traditional" aria-pressed="${this.ziweiViewMode === 'traditional' ? 'true' : 'false'}">命盤視圖（傳統環繞中宮）</button>
            <button type="button" class="ziwei-view-btn ${this.ziweiViewMode === 'cards' ? 'is-active' : ''}" data-act="ziwei-view-mode" data-view="cards" aria-pressed="${this.ziweiViewMode === 'cards' ? 'true' : 'false'}">卡片視圖（手機好讀清單）</button>
          </div>
        </div>
        ${this.ziweiViewMode === 'traditional' ? ringViewHtml : cardViewHtml}

        ${palaceDetail ? `
          <section class="ziwei-palace-detail-card" role="region" aria-label="選取宮位詳細解析">
            <header class="ziwei-detail-header">
              <div class="ziwei-detail-title-group">
                <span class="ziwei-detail-badge">宮位深度覺察</span>
                <h4 class="ziwei-detail-name">
                  ✦ 【${esc(palaceDetail.palaceName)}】
                  <span class="ziwei-detail-stembranch">（${esc(palaceDetail.stemBranch)}位）</span>
                  ${palaceDetail.isBodyPalace ? '<span class="ziwei-body-tag">【身宮同度】</span>' : ''}
                </h4>
              </div>
              <div class="ziwei-detail-star-summary">
                <span class="ziwei-detail-major">主星：<b>${esc(palaceDetail.majorStars.join('、') || '無十四主星（借對宮）')}</b></span>
                <span class="ziwei-detail-minor">主要輔曜：${esc(palaceDetail.minorStars.join('、') || '—')}</span>
              </div>
            </header>

            <div class="ziwei-detail-grid">
              <div class="ziwei-detail-col">
                <div class="ziwei-detail-box">
                  <span class="ziwei-detail-label">🌐 人生面向與特質定位</span>
                  <p>${esc(palaceDetail.domainIntro)}</p>
                </div>
                <div class="ziwei-detail-box">
                  <span class="ziwei-detail-label">✨ 進駐星曜心性特質</span>
                  <div class="ziwei-pre-text">${esc(palaceDetail.starAnalysis)}</div>
                </div>
              </div>
              <div class="ziwei-detail-col">
                <div class="ziwei-detail-box">
                  <span class="ziwei-detail-label">🔮 生年四化引動與助力</span>
                  <div class="ziwei-pre-text">${esc(palaceDetail.mutagenAnalysis)}</div>
                </div>
                <div class="ziwei-detail-box ziwei-detail-advice-box">
                  <span class="ziwei-detail-label">🌱 生活實踐指引</span>
                  <div class="ziwei-pre-text">${esc(palaceDetail.mindfulAdvice)}</div>
                </div>
              </div>
            </div>
          </section>
        ` : ''}

        <p class="ziwei-reflection">${esc(chart.reflection)}</p>
        <p class="ziwei-meta ziwei-transformations"><b>生年四化：</b>${chart.transformations.length ? chart.transformations.map(item => `${esc(item.star)}化${esc(item.kind)}（${esc(item.palace)}）`).join('、') : '本盤未列出'}</p>

        ${chart.transit ? `
          <section class="ziwei-transit-panel" role="region" aria-label="流年流月流日四化解析">
            <header class="ziwei-transit-header">
              <div class="ziwei-transit-title-wrap">
                <span class="ziwei-transit-kicker">✦ 歲運流轉・時空四化 ✦</span>
                <h3>流年・流月・流日宮位與四化解析</h3>
                <p class="ziwei-transit-subtitle">以出生本命盤為基底，精準計算指定時空的流年、流月、流日命宮落點與天干四化引動。</p>
              </div>
              <div class="ziwei-transit-controls">
                <label class="ziwei-transit-date-label">
                  <span>📅 運勢查詢日期：</span>
                  <input type="date" class="ziwei-transit-date-input" data-act="ziwei-transit-date" min="1900-01-01" max="2100-12-31" value="${esc(this.ziweiTransitDate)}" />
                </label>
                <button type="button" class="btn small ziwei-today-btn" data-act="ziwei-transit-today">📅 回到今天</button>
                <span class="ziwei-transit-lunar-badge">農曆：${esc(chart.transit.lunarDate)}</span>
              </div>
              ${this.ziweiTransitError ? `<p class="ziwei-error" role="alert">⚠️ ${esc(this.ziweiTransitError)}</p>` : ''}
            </header>

            <div class="ziwei-transit-tabs" role="tablist" aria-label="歲運層級切換">
              <button type="button" class="ziwei-transit-tab ${this.ziweiTransitScope === 'yearly' ? 'is-active' : ''}" data-act="ziwei-transit-scope" data-scope="yearly" role="tab" aria-selected="${this.ziweiTransitScope === 'yearly'}">
                🌟 流年運勢（${esc(chart.transit.yearly.stemBranch)}）
              </button>
              <button type="button" class="ziwei-transit-tab ${this.ziweiTransitScope === 'monthly' ? 'is-active' : ''}" data-act="ziwei-transit-scope" data-scope="monthly" role="tab" aria-selected="${this.ziweiTransitScope === 'monthly'}">
                🌙 流月節奏（${esc(chart.transit.monthly.stemBranch)}）
              </button>
              <button type="button" class="ziwei-transit-tab ${this.ziweiTransitScope === 'daily' ? 'is-active' : ''}" data-act="ziwei-transit-scope" data-scope="daily" role="tab" aria-selected="${this.ziweiTransitScope === 'daily'}">
                ☀️ 流日提醒（${esc(chart.transit.daily.stemBranch)}）
              </button>
            </div>

            ${(() => {
          const currentScope = this.ziweiTransitScope
          const scopeData = currentScope === 'yearly'
            ? chart.transit.yearly
            : currentScope === 'monthly'
              ? chart.transit.monthly
              : chart.transit.daily
          const formatP = (name?: string) => {
            if (!name || name === '未知') return name || ''
            return name.endsWith('宮') ? name : `${name}宮`
          }
          const normLifePalace = formatP(scopeData.lifePalaceName)
          return `
                <div class="ziwei-transit-content" role="tabpanel">
                  <div class="ziwei-transit-stage-banner">
                    <div class="ziwei-transit-stage-badge">${esc(scopeData.name)}時空定位</div>
                    <h4>${esc(scopeData.label)} ｜ ${esc(scopeData.name)}命宮落於本命【${esc(normLifePalace)}（${esc(scopeData.lifePalaceBranch)}位）】</h4>
                    <p>當前時空將本命「${esc(normLifePalace)}」推至前台焦點，為您這段時間的主要行事舞台與心理重心。</p>
                  </div>

                  <div class="ziwei-transit-mutagens-block">
                    <h5>✦ ${esc(scopeData.name)}天干四化配置（${esc(scopeData.stemBranch)}） ✦</h5>
                    <div class="ziwei-transit-mutagens-grid">
                      ${scopeData.mutagens.map(m => {
            const kindKey = m.kind === '祿' ? 'lu' : m.kind === '權' ? 'quan' : m.kind === '科' ? 'ke' : 'ji'
            const kindBadge = `kind-${kindKey} kind-${m.kind}`
            const kindTitle = m.kind === '祿' ? '化祿（機遇福氣）' : m.kind === '權' ? '化權（掌控開創）' : m.kind === '科' ? '化科（聲望貴人）' : '化忌（沉澱考驗）'
            return `
                          <div class="ziwei-transit-mutagen-card ${kindBadge}">
                            <div class="ziwei-transit-mutagen-head">
                              <span class="ziwei-mutagen-pill ${kindBadge}">${esc(m.star)}化${esc(m.kind)}</span>
                              <span class="ziwei-transit-mutagen-kind-text">${kindTitle}</span>
                            </div>
                            <ul class="ziwei-transit-mutagen-details">
                              <li><span>進駐本命：</span><b>${esc(formatP(m.palace))}</b></li>
                              <li><span>對應${esc(scopeData.name)}：</span><b>${esc(formatP(m.transitPalace))}</b></li>
                            </ul>
                          </div>
                        `
          }).join('')}
                    </div>
                  </div>

                  <div class="ziwei-transit-reading-card">
                    <h5>📖 ${esc(scopeData.name)}白話覺察指引</h5>
                    <div class="ziwei-transit-reading-sections">
                      <div class="ziwei-reading-item">
                        <span class="ziwei-reading-badge badge-tone">🌟 核心基調</span>
                        <p>${esc(scopeData.reading.tone)}</p>
                      </div>
                      <div class="ziwei-reading-item">
                        <span class="ziwei-reading-badge badge-advice">🚀 順勢建議</span>
                        <p>${esc(scopeData.reading.advice)}</p>
                      </div>
                      <div class="ziwei-reading-item">
                        <span class="ziwei-reading-badge badge-caution">🛡️ 留意提醒</span>
                        <p>${esc(scopeData.reading.caution)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              `
        })()}
          </section>
        ` : ''}

        <section class="ziwei-glossary" aria-label="命盤名詞入門說明">
          <h4>📖 命盤名詞入門說明（專業參考）</h4>
          <div class="ziwei-glossary-grid">
            <div><b>【命宮】</b><span>核心特質與自我觀察的起點，代表個人行事風格的基本底色。</span></div>
            <div><b>【身宮】</b><span>後天著力點與人生中後期重視的生活領域（與命、夫、財、遷、官、福六宮之一同宮）。</span></div>
            <div><b>【宮干地支】</b><span>每一宮位所配之天干地支（如戊寅、己卯），決定該宮自化與飛星四化格局。</span></div>
            <div><b>【生年四化】</b><span>依出生年天干引動的「化祿、化權、化科、化忌」四種天賦能量標記。</span></div>
            <div><b>【流年／流月／流日】</b><span>特定時空年、月、日天干所引動的動態四化與當期命宮落點。</span></div>
            <div><b>【主星／輔曜】</b><span>十四主星為該宮主要心性動能；六吉星、六煞星與雜曜為輔助能量。</span></div>
          </div>
        </section>
        <div class="row ziwei-result-actions">
          <button type="button" class="btn primary" data-act="ziwei-save">儲存到此裝置</button>
          <button type="button" class="btn ziwei-ghost-btn" data-act="ziwei-scroll-form">修改出生資料</button>
          <button type="button" class="btn ziwei-ghost-btn" data-act="contact">出生時間不確定？洽 LINE</button>
        </div>
      </section>` : ''

    const savedListHtml = this.ziweiSavedListOpen ? `
      <div class="ziwei-saved-list" role="region" aria-label="已儲存命盤列表">
        ${this.ziweiSavedRecords.length === 0 ? `<p class="ziwei-saved-empty">目前此瀏覽器尚無已儲存的紫微命盤紀錄。</p>` : `
          <ul class="ziwei-saved-items">
            ${this.ziweiSavedRecords.map(rec => {
      const timeStr = new Date(rec.createdAt).toLocaleString('zh-TW', { hour12: false })
      const recIsDemo = Boolean(rec.isDemo || rec.input?.isDemo)
      const summary = `國曆 ${rec.input.date} ｜ ${rec.input.timeUnknown ? '時間不確定' : (rec.input.time || '未填')} ｜ ${rec.input.gender === 'male' ? '男' : '女'} ｜ ${rec.input.country}・${rec.input.city}`
      const isConfirmingDelete = this.ziweiConfirmDeleteId === rec.id
      return `
                <li class="ziwei-saved-item" data-saved-id="${esc(rec.id)}" data-is-demo="${recIsDemo ? 'true' : 'false'}">
                  <div class="ziwei-saved-info">
                    <b>${esc(rec.label || '未命名命盤')} ${recIsDemo ? '<span class="ziwei-demo-tag">【示範資料】</span>' : ''}</b>
                    <small>儲存時間：${esc(timeStr)}</small>
                    <span>${esc(summary)}</span>
                  </div>
                  <div class="ziwei-saved-actions">
                    <button type="button" class="btn small primary" data-act="ziwei-load-saved" data-id="${esc(rec.id)}">查看此命盤</button>
                    ${isConfirmingDelete ? `
                      <button type="button" class="btn small ziwei-danger-btn" data-act="ziwei-delete-confirm" data-id="${esc(rec.id)}">確認刪除</button>
                      <button type="button" class="btn small ziwei-ghost-btn" data-act="ziwei-delete-cancel">取消</button>
                    ` : `
                      <button type="button" class="btn small ziwei-ghost-btn" data-act="ziwei-delete-ask" data-id="${esc(rec.id)}">刪除此筆</button>
                    `}
                  </div>
                </li>`
    }).join('')}
          </ul>`}
      </div>` : ''

    const curTimeIndex = cur?.timeIndex !== undefined
      ? cur.timeIndex
      : (cur?.time && this.ziweiMod ? this.ziweiMod.timeIndexFromHourOrString(cur.time) : 6)

    return `
      <div class="ziwei-panel-inner">
        <div class="ziwei-intro-bar">
          <div class="ziwei-intro-head">
            <h3>✦ 紫微斗數・本命十二宮與歲運流轉</h3>
            <button type="button" class="btn small ziwei-demo-btn" data-act="ziwei-fill-demo">帶入示範資料（非個人資料）</button>
          </div>
          <p class="ziwei-privacy">出生資料僅在這個瀏覽器本機運算，不上傳、不公開，亦不會寫入伺服器。支援本命十二宮（含身宮、宮干、十四主星、生年四化）與流年／流月／流日歲運解析。</p>
          <div class="ziwei-preset-container">
            <span class="ziwei-preset-title">⚡ 快速測試生辰案例（點擊直接套用排盤）：</span>
            <div class="ziwei-preset-btns">
              ${(this.ziweiMod?.ZIWEI_PRESETS ?? []).map(p => `
                <button type="button" class="btn small ziwei-preset-btn" data-act="ziwei-preset" data-preset="${esc(p.key)}">
                  ${esc(p.label)}
                </button>
              `).join('')}
            </div>
          </div>
        </div>
        ${demoBanner}
        <form class="ziwei-form" novalidate>
          <label>
            <span class="ziwei-field-label"><i aria-hidden="true">✦</i> 識別名稱（選填，最多 20 字）</span>
            <input name="alias" maxlength="20" autocomplete="off" value="${esc(aliasVal)}" placeholder="暱稱、代號或心靈名稱（勿填身分證／電話）" />
          </label>
          <div class="ziwei-form-grid">
            <label>
              <span class="ziwei-field-label"><i aria-hidden="true">📅</i> 出生日期（國曆・必填）</span>
              <input name="date" type="date" required min="1900-01-01" max="${esc(getLocalTodayYmd())}" value="${esc(dateVal)}" />
            </label>
            <label>
              <span class="ziwei-field-label"><i aria-hidden="true">☯</i> 排盤性別（必選・決定大限順逆排布）</span>
              <select name="gender" required>
                <option value="" ${genderVal === '' ? 'selected' : ''}>請選擇排盤性別</option>
                <option value="female" ${genderVal === 'female' ? 'selected' : ''}>女（陰女／陽女排盤）</option>
                <option value="male" ${genderVal === 'male' ? 'selected' : ''}>男（陰男／陽男排盤）</option>
              </select>
            </label>
          </div>
          <div class="ziwei-form-grid">
            <label>
              <span class="ziwei-field-label"><i aria-hidden="true">🕒</i> 出生時辰（十二時辰與早晚子時）</span>
              <select name="timeIndex" class="ziwei-time-select">
                ${(this.ziweiMod?.ZIWEI_TIME_OPTIONS ?? []).map(opt => `
                  <option value="${opt.index}" ${curTimeIndex === opt.index ? 'selected' : ''}>
                    ${esc(opt.label)}
                  </option>
                `).join('')}
              </select>
            </label>
            <label>
              <span class="ziwei-field-label"><i aria-hidden="true">⏱️</i> 精確出生時間（24 小時制）</span>
              <input name="time" type="time" value="${esc(timeVal || '12:00')}" />
            </label>
          </div>
          <label class="ziwei-check">
            <input name="timeUnknown" type="checkbox" ${timeUnknownChecked ? 'checked' : ''} />
            <span>出生時間不確定（將以早子時 00:00~01:00 作技術參考並標示低精準度警告）</span>
          </label>
          <div class="ziwei-form-grid">
            <label>
              <span class="ziwei-field-label"><i aria-hidden="true">📍</i> 出生地：國家／地區（必填・僅紀錄）</span>
              <input name="country" required maxlength="40" autocomplete="country-name" value="${esc(countryVal || '台灣')}" placeholder="請輸入國家或地區，例如：台灣" />
            </label>
            <label>
              <span class="ziwei-field-label"><i aria-hidden="true">🏙</i> 出生城市（必填・僅紀錄）</span>
              <input name="city" required maxlength="40" autocomplete="address-level2" value="${esc(cityVal || '台北市')}" placeholder="請輸入城市，例如：台北市" />
            </label>
          </div>
          <div class="ziwei-form-actions">
            <button class="btn primary big ziwei-submit-btn" type="submit">✦ 產生本命十二宮與流運四化 ✦</button>
            <button class="btn ziwei-reset-btn" type="button" data-act="ziwei-reset">清空／重置表單</button>
          </div>
        </form>
        ${error}${result}
        <section class="ziwei-storage-box" aria-label="本機命盤紀錄管理">
          <div class="ziwei-storage">
            <div>
              <span>此裝置已儲存 <b>${this.ziweiSavedCount}</b> 筆命盤。</span>
              <small class="ziwei-storage-note">紀錄僅保存在此瀏覽器／裝置，換裝置不會自動同步；清除瀏覽器資料可能使紀錄消失。</small>
            </div>
            <div class="ziwei-storage-btns">
              <button type="button" class="btn small ziwei-ghost-btn" data-act="ziwei-toggle-saved" aria-expanded="${this.ziweiSavedListOpen ? 'true' : 'false'}">
                ${this.ziweiSavedListOpen ? '收合已儲存命盤 ▲' : `查看已儲存命盤（${this.ziweiSavedCount}）▼`}
              </button>
              ${this.ziweiConfirmClearAll ? `
                <button type="button" class="btn small ziwei-danger-btn" data-act="ziwei-clear-confirm">確認清除全部 (${this.ziweiSavedCount})</button>
                <button type="button" class="btn small ziwei-ghost-btn" data-act="ziwei-clear-cancel">取消</button>
              ` : `
                <button type="button" class="btn small ziwei-clear-btn" data-act="ziwei-clear-ask" ${this.ziweiSavedCount ? '' : 'disabled'}>清除全部紀錄</button>
              `}
            </div>
          </div>
          ${savedListHtml}
        </section>
        <p class="ziwei-disclaimer">盤面資料與文字僅供自我理解與民俗文化參考，屬本機精準排盤，不構成醫療、法律、財務或保證性決策建議。</p>
      </div>`
  }

  private renderHumanDesignInner(): string {
    const chart = this.humanDesignChart
    const snap = this.humanDesignInput
    const d = this.humanDesignDraft
    const fe = this.humanDesignFieldErrors
    const error = this.humanDesignError ? `<p class="ziwei-error" role="alert">⚠️ ${esc(this.humanDesignError)}</p>` : ''
    let result = ''
    if (chart && this.hdReadingMod) {
      const coreRhythm = this.hdReadingMod.buildCoreRhythmGuide(chart)
      const centersReading = this.hdReadingMod.buildOriginalCentersReading(chart)
      const channelsReading = this.hdReadingMod.buildOriginalChannelReadings(chart)
      const crossReading = this.hdReadingMod.buildOriginalCrossReading(chart)
      const utcFormatted = `${chart.birthInstant.slice(0, 10)} ${chart.birthInstant.slice(11, 19)} UTC`
      const staleBanner = this.humanDesignIsStale && snap ? `
        <div class="hd-stale-banner" role="alert">
          <b>⚠️ 上次結果，非本次輸入</b>
          <p>本次輸入尚未通過驗證，以下保留的是前一次成功計算的報告（已暫停匯出，避免誤認成本次結果）。</p>
          <p class="hd-stale-echo">舊輸入：${esc(snap.date)} ${snap.timeUnknown ? '12:00（時間不確定）' : esc(snap.time || '')} ｜ ${esc(snap.country)}・${esc(snap.city)} ｜ 時區 ${esc(snap.timeZone)}（${esc(chart.utcOffsetLabel || '')}）</p>
        </div>` : ''

      result = `
      <section class="ro-hd-result">
        ${staleBanner}
        <div class="ziwei-summary">
          <b>身心能量天賦設計圖</b>
          <span>astronomy-engine ${esc(chart.engine.astronomyEngineVersion)}・本機推演</span>
        </div>

        <!-- 1. 採用的出生資料快照 -->
        <div class="hd-adopted-snapshot" role="region" aria-label="本次採用的出生資料快照">
          <div class="hd-adopted-head">
            <b>📋 本次採用的出生資料</b>
            <span>${snap?.timeUnknown ? '時間不確定（採暫定時刻 12:00・低精度提醒）' : '已依 IANA 時區精準換算'}</span>
          </div>
          <div class="hd-adopted-grid">
            <div><small>出生日期</small><b>${esc(chart.adoptedLocalDate || snap?.date || '')}</b></div>
            <div><small>當地時間</small><b>${esc(chart.adoptedLocalTime || (snap?.timeUnknown ? '12:00' : snap?.time) || '')}${snap?.timeUnknown ? '（暫定）' : ''}</b></div>
            <div><small>出生城市</small><b>${esc(snap?.country || '')}・${esc(snap?.city || '')}</b></div>
            <div><small>IANA 時區</small><b>${esc(chart.timeZone)}</b></div>
            <div><small>當時 UTC 偏移</small><b>${esc(chart.utcOffsetLabel || '')}</b></div>
            <div><small>換算 UTC 時間</small><b>${esc(utcFormatted)}</b></div>
          </div>
        </div>
        ${chart.precisionNotice ? `<p class="ziwei-warning">${esc(chart.precisionNotice)}</p>` : ''}

        <!-- 2. 核心四項（類型／策略／權威／人生角色） -->
        <div class="ro-hd-cards-grid" role="region" aria-label="核心四項">
          <div class="ro-hd-card">
            <span class="ro-hd-label">能量類型</span>
            <b class="ro-hd-val">${esc(chart.type)}</b>
          </div>
          <div class="ro-hd-card">
            <span class="ro-hd-label">人生策略</span>
            <b class="ro-hd-val">${esc(chart.strategy)}</b>
          </div>
          <div class="ro-hd-card">
            <span class="ro-hd-label">內在權威</span>
            <b class="ro-hd-val">${esc(chart.authority)}</b>
          </div>
          <div class="ro-hd-card">
            <span class="ro-hd-label">人生角色</span>
            <b class="ro-hd-val">${esc(chart.profile)}</b>
          </div>
        </div>

        <!-- 3. 完整人類圖設計藍圖 -->
        <div class="hd-blueprint-card">
          <div class="hd-blueprint-card-head">
            <div class="hd-blueprint-card-title">
              <span class="hd-blueprint-icon">📐</span>
              <div>
                <b>完整人類圖設計藍圖</b>
                <small>九大能量中心・36 天賦通道・行星意識與潛意識活化對照（1920 × 3080 高解析）</small>
              </div>
            </div>
            <div class="hd-blueprint-quick-actions">
              <button type="button" class="btn primary small" data-act="hd-save" ${this.humanDesignIsStale ? 'disabled title="本次輸入未通過驗證，暫停匯出舊報告"' : ''}>⬇ 儲存 PNG 藍圖</button>
            </div>
          </div>
          <div class="hd-blueprint-viewport">
            ${this.humanDesignBlueprintDataUrl ? `
              <img class="hd-blueprint-img" src="${this.humanDesignBlueprintDataUrl}" alt="完整人類圖設計藍圖高解析呈現" />
            ` : `
              <div class="hd-blueprint-loading">正在繪製高解析設計藍圖...</div>
            `}
          </div>
          <p class="hd-blueprint-hint">📱 手機端可<strong>長按上方藍圖圖片</strong>直接存入相簿，或點擊「⬇ 儲存 PNG 藍圖」匯出標準 PNG 圖檔。</p>
        </div>

        <!-- 4. 可展開的長文與計算明細 -->
        <details class="hd-details-accordion">
          <summary>展開完整四層深度解讀（節奏・能量中心・通道閘門・入世十字）</summary>
          <div class="hd-details-body">

        <!-- 第一層｜類型・策略・權威・人生角色（核心節奏卡） -->
        <div class="ro-hd-section ro-hd-layer-section">
          <div class="ro-hd-section-head">
            <div class="ro-hd-layer-badge-wrap">
              <span class="ro-hd-layer-pill">第一層</span>
              <h4>🧭 類型・策略・權威・人生角色（核心節奏卡）</h4>
            </div>
            <span class="ro-hd-section-sub">${esc(coreRhythm.type)} ｜ ${esc(coreRhythm.profileTitle)}</span>
          </div>

          <div class="ro-hd-rhythm-cards">
            <div class="ro-hd-rhythm-card">
              <div class="rhythm-card-head">
                <span class="rhythm-icon">⚡</span>
                <b>能量運作節奏</b>
              </div>
              <p>${esc(coreRhythm.energyRhythm)}</p>
            </div>

            <div class="ro-hd-rhythm-card">
              <div class="rhythm-card-head">
                <span class="rhythm-icon">⚖️</span>
                <b>決策與順流提醒</b>
              </div>
              <p>${esc(coreRhythm.decisionClarity)}</p>
            </div>

            <div class="ro-hd-rhythm-card">
              <div class="rhythm-card-head">
                <span class="rhythm-icon">🌱</span>
                <b>關係與協作觀察</b>
              </div>
              <p>${esc(coreRhythm.relationshipObservation)}</p>
            </div>
          </div>

          <div class="ro-hd-rhythm-summary">
            <b>✦ 靈光自我覺察 ✦</b>
            <p>${esc(coreRhythm.balanceReminder)}</p>
          </div>
        </div>

        <!-- 第二層｜九大能量中心（已定義 vs. 開放／未定義） -->
        <div class="ro-hd-section ro-hd-layer-section">
          <div class="ro-hd-section-head">
            <div class="ro-hd-layer-badge-wrap">
              <span class="ro-hd-layer-pill">第二層</span>
              <h4>💎 九大能量中心（已定義 vs. 開放／未定義）</h4>
            </div>
            <span class="ro-hd-section-sub">已定義 ${centersReading.definedCount} 個 ｜ 開放 ${centersReading.openCount} 個</span>
          </div>

          <div class="ro-centers-grid">
            ${chart.centers.map(c => `
              <div class="ro-center-pill ${c.defined ? 'is-defined' : 'is-open'}">
                <span class="center-dot"></span>
                <b>${esc(c.name)}</b>
                <small>${c.defined ? '已定義' : '開放/未定義'}</small>
              </div>
            `).join('')}
          </div>

          <div class="ro-hd-centers-columns">
            <div class="ro-hd-centers-col defined-col">
              <h5>🛡️ 已定義中心（穩定內在能量・自然發揮方向）</h5>
              <div class="ro-hd-centers-item-list">
                ${centersReading.definedCenters.map(d => {
                  const centerTitle = d.name ? (d.name.endsWith('中心') ? d.name : `${d.name}中心`) : ''
                  return `
                    <div class="ro-hd-center-item">
                      <div class="center-item-title">
                        <b class="center-pill-label is-defined">${esc(centerTitle)}</b>
                        <span class="center-main-desc">${esc(d.naturalStability)}</span>
                      </div>
                      <div class="center-sub-props">
                        <div class="center-prop-row gift-row">
                          <span class="center-prop-tag gift-tag">✦ 自然發揮</span>
                          <p>${esc(d.naturalGifts)}</p>
                        </div>
                        <div class="center-prop-row reminder-row">
                          <span class="center-prop-tag reminder-tag">🕊️ 覺察提醒</span>
                          <p>${esc(d.balanceNote)}</p>
                        </div>
                      </div>
                    </div>
                  `
                }).join('')}
              </div>
            </div>

            <div class="ro-hd-centers-col open-col">
              <h5>📡 開放／未定義中心（靈敏環境天線・外界氣氛感知）</h5>
              <div class="ro-hd-centers-item-list">
                ${centersReading.openCenters.map(o => {
                  const centerTitle = o.name ? (o.name.endsWith('中心') ? o.name : `${o.name}中心`) : ''
                  return `
                    <div class="ro-hd-center-item">
                      <div class="center-item-title">
                        <b class="center-pill-label is-open">${esc(centerTitle)}</b>
                        <span class="center-main-desc">${esc(o.openAntenna)}</span>
                      </div>
                      <div class="center-sub-props">
                        <div class="center-prop-row intake-row">
                          <span class="center-prop-tag intake-tag">⚠️ 外界接收觀察</span>
                          <p>${esc(o.intakeNoticing)}</p>
                        </div>
                        <div class="center-prop-row boundary-row">
                          <span class="center-prop-tag boundary-tag">🌿 留白減壓練習</span>
                          <p>${esc(o.boundaryPractice)}</p>
                        </div>
                      </div>
                    </div>
                  `
                }).join('')}
              </div>
            </div>
          </div>
        </div>

        <!-- 第三層｜已接通通道與掛門（天賦與共振點） -->
        <div class="ro-hd-section ro-hd-layer-section">
          <div class="ro-hd-section-head">
            <div class="ro-hd-layer-badge-wrap">
              <span class="ro-hd-layer-pill">第三層</span>
              <h4>⚡ 已接通通道與掛門（天賦與共振點）</h4>
            </div>
            <span class="ro-hd-section-sub">已接通 ${chart.channels.length} 條 ｜ 掛門 ${centersReading.hangingGatesCount} 個</span>
          </div>

          ${channelsReading.length > 0 ? `
            <div class="ro-hd-channel-cards">
              ${channelsReading.map(cr => `
                <article class="ro-hd-channel-card">
                  <header class="ro-hd-channel-card-head">
                    <span class="channel-badge">通道 ${cr.gates[0]} - ${cr.gates[1]}</span>
                    <b class="channel-name">${esc(cr.name)}</b>
                    <span class="channel-centers-pill">${esc(cr.centers[0])} ↔ ${esc(cr.centers[1])}</span>
                  </header>
                  <div class="ro-hd-channel-detail">
                    <div class="ro-hd-channel-prop">
                      <span class="prop-tag key">✦ 能量主題</span>
                      <p>${esc(cr.theme)}</p>
                    </div>
                    <div class="ro-hd-channel-prop">
                      <span class="prop-tag manifest">🌿 日常表現</span>
                      <p>${esc(cr.dailyFlow)}</p>
                    </div>
                    <div class="ro-hd-channel-prop">
                      <span class="prop-tag career">💼 合適發揮方向</span>
                      <p>${esc(cr.suitableDirections)}</p>
                    </div>
                    <div class="ro-hd-channel-prop">
                      <span class="prop-tag reminder">🕊️ 覺察提醒</span>
                      <p>${esc(cr.gentleReminder)}</p>
                    </div>
                  </div>
                </article>
              `).join('')}
            </div>
          ` : `
            <div class="ro-hd-empty-channels">
              <p class="empty-title">🌱 目前盤面以單端掛門為主（全盤靈活感知）</p>
              <p class="empty-desc">
                在你的天賦藍圖中，沒有固定的通道將兩端能量中心鎖定。這代表你的能量流動極具彈性與包容度，不易被單一刻板模式制約。在日常中，你會主要透過單端活化的掛門來感受世界，在與不同朋友相聚、團隊合作或星象推進時，靈活體驗各式各樣的通道共振與化學反應。
              </p>
            </div>
          `}

          <!-- 掛門原創解讀區塊 -->
          <div class="ro-hd-hanging-original-box">
            <div class="hanging-metaphor-banner">
              <span class="hanging-metaphor-icon">🌱</span>
              <div>
                <b>掛門覺察：單端啟動與人際共振之美</b>
                <p>${esc(centersReading.hangingMetaphor)}</p>
              </div>
            </div>

            ${centersReading.hangingGatesCount > 0 ? `
              <div class="hanging-gates-grid">
                ${centersReading.hangingGates.map(hg => `
                  <div class="hanging-gate-card">
                    <div class="hanging-gate-head">
                      <span class="hanging-gate-badge">掛門 ${hg.gate}</span>
                      <b class="hanging-gate-name">${esc(hg.name)}</b>
                      <span class="hanging-gate-center">${esc(hg.center ? (hg.center.endsWith('中心') ? hg.center : `${hg.center}中心`) : '')}</span>
                    </div>
                    <p class="hanging-gate-insight">${esc(hg.gentleInsight)}</p>
                    <p class="hanging-gate-vibe"><b>共振提醒：</b>${esc(hg.resonanceVibe)}</p>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            <div class="ro-gates-tags-wrap">
              <h5>盤面啟動閘門總覽（共 ${chart.gates.length} 個啟動閘門）</h5>
              <div class="ro-gates-tags">
                ${chart.gates.map(g => `<span class="ro-gate-tag">閘門 ${g}</span>`).join('')}
              </div>
            </div>
          </div>
        </div>

        <!-- 第四層｜入世十字與日常覺察延伸（可摺疊／展開） -->
        <div class="ro-hd-section ro-hd-layer-section ro-hd-cross-layer">
          <div class="ro-hd-section-head">
            <div class="ro-hd-layer-badge-wrap">
              <span class="ro-hd-layer-pill">第四層</span>
              <h4>🌌 入世十字與日常覺察延伸</h4>
            </div>
            <span class="ro-hd-section-sub">${esc(crossReading.crossTypeTitle)}</span>
          </div>

          <!-- 核心摘要直接可見 -->
          <div class="cross-summary-banner">
            <b class="cross-summary-title">${esc(crossReading.crossName)}</b>
            <p class="cross-summary-desc">${esc(crossReading.coreTheme)}</p>
            <p class="cross-summary-practice">💡 <b>生活微調建議：</b>${esc(crossReading.dailyPractice)}</p>
          </div>

          <!-- 支援點擊展開／收合延伸天體面向 -->
          <details class="cross-expandable-details" open>
            <summary>查看天體著力點與生活航道延伸（太陽・地球・月亮・南北交點）</summary>
            <div class="cross-planetary-grid">
              <div class="cross-planet-card sun">
                <span class="cross-planet-tag">🌞 意識太陽・核心天賦著力點</span>
                <b>${esc(crossReading.sunPoint.gateName)}（閘門 ${crossReading.sunPoint.gate}.${crossReading.sunPoint.line}）</b>
                <p>${esc(crossReading.sunPoint.lifePrompt)}</p>
              </div>

              <div class="cross-planet-card earth">
                <span class="cross-planet-tag">🌍 意識地球・生活現實扎根處</span>
                <b>${esc(crossReading.earthPoint.gateName)}（閘門 ${crossReading.earthPoint.gate}.${crossReading.earthPoint.line}）</b>
                <p>${esc(crossReading.earthPoint.lifePrompt)}</p>
              </div>

              <div class="cross-planet-card moon">
                <span class="cross-planet-tag">🌙 意識月亮・內在情緒安頓處</span>
                <b>${esc(crossReading.moonPoint.gateName)}（閘門 ${crossReading.moonPoint.gate}.${crossReading.moonPoint.line}）</b>
                <p>${esc(crossReading.moonPoint.lifePrompt)}</p>
              </div>

              <div class="cross-planet-card nodes">
                <span class="cross-planet-tag">🧭 南北交點・生活舞台與成長練習</span>
                <p><b>南交點（熟悉舒適圈）：</b>${esc(crossReading.southNodePoint.gateName)}（閘門 ${crossReading.southNodePoint.gate}）— ${esc(crossReading.southNodePoint.lifePrompt)}</p>
                <p><b>北交點（拓展新視野）：</b>${esc(crossReading.northNodePoint.gateName)}（閘門 ${crossReading.northNodePoint.gate}）— ${esc(crossReading.northNodePoint.lifePrompt)}</p>
              </div>
            </div>
          </details>
        </div>

        </div>
        </details>

        <!-- 星體活化完整對照表 -->
        <details class="ro-planets-details">
          <summary>查看行星活化與計算明細（個性／黑 vs 設計／紅）</summary>
          <div class="ro-planets-grid">
            <div class="ro-planet-col">
              <h5>個性 Personality（意識／黑）</h5>
              <ul>
                ${chart.personality.map(p => `<li><b>${esc(p.body)}</b><span>閘門 ${p.gate}.${p.line}</span></li>`).join('')}
              </ul>
            </div>
            <div class="ro-planet-col design-col">
              <h5>設計 Design（潛意識／紅）</h5>
              <ul>
                ${chart.design.map(d => `<li><b>${esc(d.body)}</b><span>閘門 ${d.gate}.${d.line}</span></li>`).join('')}
              </ul>
            </div>
          </div>
        </details>

        <p class="ziwei-reflection">💡 核心指引：遵循你的「${esc(chart.strategy)}」人生策略，並以「${esc(chart.authority)}」做重大決定，允許自己回歸自然的身體節奏，放下外在期待的制約。</p>
        <div class="row">
          <button type="button" class="btn primary" data-act="hd-save" ${this.humanDesignIsStale ? 'disabled title="本次輸入未通過驗證，暫停匯出舊報告"' : ''}>儲存人類圖到此裝置</button>
          ${this.humanDesignPreviewUrl && !this.humanDesignIsStale ? `<button type="button" class="btn" data-act="hd-preview-open">🖼️ 檢視／長按儲存 PNG</button>` : ''}
          <button type="button" class="btn" data-act="contact">預約深度人類圖諮詢</button>
        </div>
        ${this.humanDesignIsStale ? `<p class="hd-export-status" role="status">⚠️ 本次輸入未通過驗證，已暫停匯出，避免舊報告被誤認成本次結果。</p>` : (this.humanDesignExportStatus ? `<p class="hd-export-status" role="status" aria-live="polite">${esc(this.humanDesignExportStatus)}</p>` : '')}
      </section>
      `
    }

    const tzBadge = this.humanDesignTzMode === 'auto'
      ? '<span class="hd-tz-badge is-auto">自動偵測</span>'
      : this.humanDesignTzMode === 'manual'
        ? '<span class="hd-tz-badge is-manual">手動選擇</span>'
        : '<span class="hd-tz-badge is-unconfirmed">請確認時區</span>'

    return `
      <p class="ziwei-privacy">出生資料僅在此裝置由天文演算法即時推算，不上傳雲端，保護個人私隱。只有點選「儲存到此裝置」才會保留。</p>
      <form class="hd-form" novalidate>
        <label>識別名稱（選填，最多 20 字）<input name="alias" maxlength="20" autocomplete="off" value="${esc(d.alias)}" placeholder="代號、暱稱或心靈代稱" />${fe.alias ? `<small class="hd-field-error" role="alert">${esc(fe.alias)}</small>` : ''}</label>
        <div class="ziwei-form-grid">
          <label>出生日期<input name="date" type="date" required min="1800-01-01" max="${esc(getLocalTodayYmd())}" value="${esc(d.date)}" />${fe.date ? `<small class="hd-field-error" role="alert">${esc(fe.date)}</small>` : ''}</label>
          <label>出生時間（當地時間）<input name="time" type="time" value="${esc(d.time)}" ${d.timeUnknown ? 'disabled' : ''} />${fe.time ? `<small class="hd-field-error" role="alert">${esc(fe.time)}</small>` : ''}</label>
        </div>
        <label class="ziwei-check"><input name="timeUnknown" type="checkbox" ${d.timeUnknown ? 'checked' : ''} /> 出生時間不確定（將以中午 12:00 作技術參考並標示低精準度）</label>
        ${this.humanDesignAmbiguousChoices.length > 1 ? `
          <div class="hd-dst-ambiguous" role="radiogroup" aria-label="選擇夏令時間重複時刻的 UTC 偏移量">
            <b>⚠️ 夏令時間重複時刻：請選擇實際的 UTC 偏移量</b>
            <div class="hd-dst-options">
              ${this.humanDesignAmbiguousChoices.map((c, idx) => `
                <label class="hd-dst-opt">
                  <input type="radio" name="utcOffsetMinutes" value="${c.offsetMinutes}" ${d.utcOffsetMinutes === c.offsetMinutes ? 'checked' : ''} />
                  <span>${esc(c.offsetLabel)}（${idx === 0 ? '較早瞬間' : '較晚瞬間'}・${esc(c.utcIso.slice(11, 16))} UTC）</span>
                </label>
              `).join('')}
            </div>
          </div>
        ` : ''}
        <div class="ziwei-form-grid">
          <label>出生國家／地區<input name="country" required maxlength="40" autocomplete="country-name" value="${esc(d.country)}" /></label>
          <label>出生城市<input name="city" required maxlength="40" autocomplete="address-level2" value="${esc(d.city)}" />${fe.city ? `<small class="hd-field-error" role="alert">${esc(fe.city)}</small>` : ''}</label>
        </div>
        <label>
          <span class="hd-tz-label-row">IANA 時區 ${tzBadge}</span>
          <input name="timeZone" required maxlength="60" value="${esc(d.timeZone)}" placeholder="請確認時區（例如 Asia/Taipei、America/New_York、UTC）" />
          ${fe.timeZone ? `<small class="hd-field-error" role="alert">${esc(fe.timeZone)}</small>` : ''}
        </label>
        ${this.humanDesignTzConflict ? `
          <div class="hd-tz-conflict" role="alert">
            <p>⚠️ ${esc(this.humanDesignTzConflict)}</p>
            <div class="hd-tz-conflict-actions">
              <button type="button" class="btn small" data-act="hd-tz-use-auto">改用新城市偵測時區</button>
              <button type="button" class="btn small" data-act="hd-tz-keep-manual">確認維持手動選擇</button>
            </div>
          </div>
        ` : ''}
        <button class="btn primary big" type="submit">產生人類圖設計藍圖</button>
      </form>
      ${error}${result}
      <div class="ziwei-storage">
        <span>此裝置已儲存 ${this.humanDesignSavedCount} 筆人類圖。</span>
        <button class="btn small" data-act="hd-clear" ${this.humanDesignSavedCount ? '' : 'disabled'}>清除本機紀錄</button>
      </div>
      <p class="ziwei-disclaimer">人類圖是探索自我覺察、能量模式與決策風格的輔助工具，不取代醫療、心理諮商、法律或財務之專業判斷。</p>
    `
  }

  protected renderHumanDesignWikiInner(): string {
    const chart = this.humanDesignChart
    const items = this.hdKnowledgeMod ? this.hdKnowledgeMod.searchHumanDesignKnowledge({
      query: this.humanDesignWikiQuery,
      category: this.humanDesignWikiCategory,
      chart,
      onlyPersonal: this.humanDesignWikiOnlyPersonal,
    }) : []

    return `
      <div class="hd-wiki-wrap">
        ${chart ? `
          <div class="hd-wiki-personal-banner">
            <div class="hd-wiki-personal-info">
              <span class="hd-wiki-personal-tag">🌟 已連結個人藍圖</span>
              <b>${esc(chart.type)}（${esc(chart.profile)}） · ${esc(chart.authority)}</b>
              <small>已接通 ${chart.channels.length} 條通道 · 活化 ${chart.gates.length} 個閘門</small>
            </div>
            <button type="button" class="btn small hd-wiki-personal-toggle-btn ${this.humanDesignWikiOnlyPersonal ? 'is-active' : ''}" data-act="hd-wiki-only-personal">
              ${this.humanDesignWikiOnlyPersonal ? '✓ 顯示全量百科（點擊關閉篩選）' : '🔍 只看我的個人盤面'}
            </button>
          </div>
        ` : `
          <div class="hd-wiki-guest-banner">
            <p>💡 提示：您也可以隨時切換至「個人命盤測算」產生藍圖，百科將自動為您標記已接通通道、活化閘門與定義中心！</p>
          </div>
        `}

        <div class="hd-wiki-search-section">
          <div class="hd-wiki-search-box">
            <span class="hd-wiki-search-icon">🔍</span>
            <input
              type="search"
              class="hd-wiki-search-input"
              data-act="hd-wiki-search"
              placeholder="搜尋閘門（如 1、61）、通道（如 61-24、24-61）、能量中心、策略權威或關鍵字..."
              value="${esc(this.humanDesignWikiQuery)}"
              autocomplete="off"
            />
            ${this.humanDesignWikiQuery ? `
              <button type="button" class="hd-wiki-clear-btn" data-act="hd-wiki-clear-search" aria-label="清除搜尋">✕</button>
            ` : ''}
          </div>
          <div class="hd-wiki-hot-row">
            <span class="hd-wiki-hot-label">熱門關鍵字：</span>
            <div class="hd-wiki-hot-list">
              <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="61-24">61-24 思考</button>
              <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="12-22">12-22 魅力</button>
              <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="34-57">34-57 直覺力</button>
              <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="薦骨">薦骨中心</button>
              <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="情緒權威">情緒權威</button>
              <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="1">第 1 號閘門</button>
              <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="投射者">投射者</button>
            </div>
          </div>
        </div>

        <div class="hd-wiki-categories-bar">
          <button type="button" class="hd-wiki-cat-btn ${this.humanDesignWikiCategory === 'all' ? 'is-active' : ''}" data-act="hd-wiki-cat" data-cat="all">全部</button>
          <button type="button" class="hd-wiki-cat-btn ${this.humanDesignWikiCategory === 'channel' ? 'is-active' : ''}" data-act="hd-wiki-cat" data-cat="channel">⚡ 36 通道</button>
          <button type="button" class="hd-wiki-cat-btn ${this.humanDesignWikiCategory === 'gate' ? 'is-active' : ''}" data-act="hd-wiki-cat" data-cat="gate">🔑 64 閘門</button>
          <button type="button" class="hd-wiki-cat-btn ${this.humanDesignWikiCategory === 'center' ? 'is-active' : ''}" data-act="hd-wiki-cat" data-cat="center">💎 9 大能量中心</button>
          <button type="button" class="hd-wiki-cat-btn ${this.humanDesignWikiCategory === 'strategy_authority' ? 'is-active' : ''}" data-act="hd-wiki-cat" data-cat="strategy_authority">🧭 策略與權威</button>
        </div>

        <div class="hd-wiki-results-header">
          <span>共找到 <b>${items.length}</b> 筆人類圖百科條目</span>
          ${this.humanDesignWikiOnlyPersonal ? `<span class="hd-wiki-pill-badge is-filter">已過濾：僅個人盤面</span>` : ''}
          ${this.humanDesignWikiQuery ? `<span class="hd-wiki-pill-badge is-query">關鍵字：「${esc(this.humanDesignWikiQuery)}」</span>` : ''}
        </div>

        <div class="hd-wiki-results-container">
          ${this.renderHumanDesignWikiCards(items)}
        </div>
      </div>
    `
  }

  private updateHumanDesignWikiList(): void {
    const container = this.root.querySelector<HTMLElement>('.hd-wiki-results-container')
    const header = this.root.querySelector<HTMLElement>('.hd-wiki-results-header')
    if (!container) return
    const chart = this.humanDesignChart
    const items = this.hdKnowledgeMod ? this.hdKnowledgeMod.searchHumanDesignKnowledge({
      query: this.humanDesignWikiQuery,
      category: this.humanDesignWikiCategory,
      chart,
      onlyPersonal: this.humanDesignWikiOnlyPersonal,
    }) : []
    container.innerHTML = this.renderHumanDesignWikiCards(items)
    if (header) {
      header.innerHTML = `
        <span>共找到 <b>${items.length}</b> 筆人類圖百科條目</span>
        ${this.humanDesignWikiOnlyPersonal ? `<span class="hd-wiki-pill-badge is-filter">已過濾：僅個人盤面</span>` : ''}
        ${this.humanDesignWikiQuery ? `<span class="hd-wiki-pill-badge is-query">關鍵字：「${esc(this.humanDesignWikiQuery)}」</span>` : ''}
      `
    }
  }

  private renderHumanDesignWikiCards(items: KnowledgeItem[]): string {
    if (!items.length) {
      return `
        <div class="hd-wiki-empty-box">
          <div class="hd-wiki-empty-icon">🌱</div>
          <h4>查無符合「${esc(this.humanDesignWikiQuery)}」的人類圖知識條目</h4>
          <p>請嘗試縮短搜尋詞或檢查錯字，也可以點選下方熱門條目快速瀏覽：</p>
          <div class="hd-wiki-hot-list">
            <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="61-24">61-24 思考</button>
            <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="薦骨">薦骨中心</button>
            <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="情緒權威">情緒權威</button>
            <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="1">第 1 號閘門</button>
            <button type="button" class="hd-wiki-tag-btn" data-act="hd-wiki-search-tag" data-tag="投射者">投射者</button>
          </div>
        </div>
      `
    }

    return items.map((item, idx) => {
      const itemId = item.kind === 'channel' ? `channel-${item.id}` : item.kind === 'gate' ? `gate-${item.gate}` : item.kind === 'center' ? `center-${item.name}` : `sa-${item.id}`
      const isOpen = this.humanDesignWikiExpandedId === itemId || (items.length <= 4 && idx === 0) || (items.length === 1)

      if (item.kind === 'channel') {
        return `
          <details class="hd-wiki-card ${item.isUserConnected ? 'is-user-connected' : ''}" ${isOpen ? 'open' : ''}>
            <summary class="hd-wiki-card-head">
              <div class="hd-wiki-card-title-group">
                <span class="hd-wiki-type-pill channel">⚡ 通道 ${item.id}</span>
                <b class="hd-wiki-card-title">${esc(item.name)}</b>
                <span class="hd-wiki-sub-pill">${esc(item.centers[0])} ↔ ${esc(item.centers[1])}</span>
              </div>
              <div class="hd-wiki-card-badges">
                ${item.isUserConnected ? `<span class="hd-wiki-user-badge connected">✓ 我的盤面已接通</span>` : ''}
                <span class="hd-wiki-arrow">▼</span>
              </div>
            </summary>
            <div class="hd-wiki-card-body">
              <div class="hd-wiki-prop-row">
                <span class="hd-wiki-prop-tag energy">✦ 關鍵能量</span>
                <p>${esc(item.keyEnergy)}</p>
              </div>
              <div class="hd-wiki-prop-row">
                <span class="hd-wiki-prop-tag manifest">🌿 日常表現</span>
                <p>${esc(item.dailyManifestation)}</p>
              </div>
              <div class="hd-wiki-prop-row">
                <span class="hd-wiki-prop-tag reminder">🕊️ 覺察提醒</span>
                <p>${esc(item.awarenessReminder)}</p>
              </div>
            </div>
          </details>
        `
      }

      if (item.kind === 'gate') {
        return `
          <details class="hd-wiki-card ${item.isUserActive ? 'is-user-active' : ''}" ${isOpen ? 'open' : ''}>
            <summary class="hd-wiki-card-head">
              <div class="hd-wiki-card-title-group">
                <span class="hd-wiki-type-pill gate">🔑 閘門 ${item.gate}</span>
                <b class="hd-wiki-card-title">${esc(item.name)}（${esc(item.ichingName)}）</b>
                <span class="hd-wiki-sub-pill">${esc(item.center)}中心</span>
              </div>
              <div class="hd-wiki-card-badges">
                ${item.isUserActive ? (item.isUserHanging ? `<span class="hd-wiki-user-badge hanging">★ 我的單端掛門</span>` : `<span class="hd-wiki-user-badge active">✓ 我的盤面已活化</span>`) : ''}
                <span class="hd-wiki-arrow">▼</span>
              </div>
            </summary>
            <div class="hd-wiki-card-body">
              <div class="hd-wiki-meta-line">
                <span>所屬能量中心：<b>${esc(item.center)}中心</b></span>
                <span>所屬天賦通道：<b>${item.channels.join('、')}</b></span>
              </div>
              <div class="hd-wiki-prop-row">
                <span class="hd-wiki-prop-tag imagery">✦ 核心意象</span>
                <p>${esc(item.coreImagery)}</p>
              </div>
              <div class="hd-wiki-prop-row">
                <span class="hd-wiki-prop-tag advice">💡 覺察建議</span>
                <p>${esc(item.awarenessAdvice)}</p>
              </div>
              ${item.userActivations && item.userActivations.length > 0 ? `
                <div class="hd-wiki-user-activations">
                  <span class="hd-wiki-prop-tag user">✦ 個人盤面活化星體</span>
                  <div class="hd-wiki-activations-list">
                    ${item.userActivations.map(act => `
                      <span class="hd-act-pill ${act.type}">
                        ${esc(act.body)} 閘門 ${item.gate}.${act.line}（${act.type === 'personality' ? '意識黑' : '潛意識紅'}）
                      </span>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          </details>
        `
      }

      if (item.kind === 'center') {
        return `
          <details class="hd-wiki-card ${item.isUserDefined ? 'is-user-defined' : ''}" ${isOpen ? 'open' : ''}>
            <summary class="hd-wiki-card-head">
              <div class="hd-wiki-card-title-group">
                <span class="hd-wiki-type-pill center">💎 ${esc(item.name)}中心</span>
                <b class="hd-wiki-card-title">${esc(item.englishName)}</b>
                <span class="hd-wiki-sub-pill">${esc(item.shape)}</span>
              </div>
              <div class="hd-wiki-card-badges">
                ${this.humanDesignChart ? (item.isUserDefined ? `<span class="hd-wiki-user-badge defined">✓ 我的盤面已定義</span>` : `<span class="hd-wiki-user-badge open">開放／未定義</span>`) : ''}
                <span class="hd-wiki-arrow">▼</span>
              </div>
            </summary>
            <div class="hd-wiki-card-body">
              <div class="hd-wiki-prop-row">
                <span class="hd-wiki-prop-tag function">✦ 功能職責</span>
                <p>${esc(item.functionSummary)}</p>
              </div>
              <div class="hd-wiki-prop-row">
                <span class="hd-wiki-prop-tag defined">🛡️ 已定義特質（穩定輸出）</span>
                <p>${esc(item.definedTraits)}</p>
              </div>
              <div class="hd-wiki-prop-row">
                <span class="hd-wiki-prop-tag open">📡 開放／未定義覺察（環境敏銳天線）</span>
                <p>${esc(item.openTraits)}</p>
              </div>
              <div class="hd-wiki-center-gates">
                <span class="hd-wiki-prop-tag gates">關聯閘門（共 ${item.associatedGates.length} 個）：</span>
                <div class="hd-wiki-gates-pills">
                  ${item.associatedGates.map(g => {
          const isUser = this.humanDesignChart?.gates.includes(g)
          return `<button type="button" class="hd-gate-pill-btn ${isUser ? 'is-user-gate' : ''}" data-act="hd-wiki-search-tag" data-tag="${g}">閘門 ${g}${isUser ? ' ★' : ''}</button>`
        }).join('')}
                </div>
              </div>
            </div>
          </details>
        `
      }

      if (item.kind === 'strategy_authority') {
        return `
          <details class="hd-wiki-card ${item.isUserMatch ? 'is-user-match' : ''}" ${isOpen ? 'open' : ''}>
            <summary class="hd-wiki-card-head">
              <div class="hd-wiki-card-title-group">
                <span class="hd-wiki-type-pill sa">🧭 ${item.type === 'type_strategy' ? '能量類型與策略' : '內在權威'}</span>
                <b class="hd-wiki-card-title">${esc(item.title)}</b>
                <span class="hd-wiki-sub-pill">${esc(item.subtitle)}</span>
              </div>
              <div class="hd-wiki-card-badges">
                ${item.isUserMatch ? `<span class="hd-wiki-user-badge match">✓ 符合你的個人設計</span>` : ''}
                <span class="hd-wiki-arrow">▼</span>
              </div>
            </summary>
            <div class="hd-wiki-card-body">
              <div class="hd-wiki-prop-row">
                <span class="hd-wiki-prop-tag principle">✦ 核心原則</span>
                <p>${esc(item.corePrinciple)}</p>
              </div>
              <div class="hd-wiki-prop-row">
                <span class="hd-wiki-prop-tag pitfall">⚠️ 常見誤區與非自己制約</span>
                <p>${esc(item.commonPitfalls)}</p>
              </div>
              <div class="hd-wiki-prop-row">
                <span class="hd-wiki-prop-tag decision">🎯 決策指引與生活提醒</span>
                <p>${esc(item.decisionAdvice)}</p>
              </div>
            </div>
          </details>
        `
      }

      return ''
    }).join('')
  }

  private async generateZiwei(form: HTMLFormElement): Promise<void> {
    const value = new FormData(form)
    const rawGender = String(value.get('gender') ?? '')
    this.ziweiGenderDraft = rawGender === 'female' || rawGender === 'male' ? rawGender : ''
    const rawTimeIndex = value.get('timeIndex')
    const timeIndexVal = rawTimeIndex !== null && rawTimeIndex !== '' ? Number(rawTimeIndex) : undefined
    const input: ZiweiInput = {
      alias: String(value.get('alias') ?? '').trim() || undefined,
      date: String(value.get('date') ?? ''),
      time: String(value.get('time') ?? '') || undefined,
      timeIndex: Number.isInteger(timeIndexVal) ? timeIndexVal : undefined,
      timeUnknown: value.get('timeUnknown') === 'on',
      country: String(value.get('country') ?? '').trim(),
      city: String(value.get('city') ?? '').trim(),
      gender: rawGender === 'male' ? 'male' : 'female',
      isDemo: this.ziweiIsDemo,
    }
    let focusField = ''
    try {
      const dateCheck = validateCalendarDate(input.date, {
        minYear: 1900,
        maxYear: 2100,
        allowFuture: false,
      })
      if (!dateCheck.ok) {
        focusField = 'input[name="date"]'
        throw new Error(dateCheck.message)
      }
      input.date = dateCheck.date
      if (rawGender !== 'female' && rawGender !== 'male') {
        focusField = 'select[name="gender"]'
        throw new Error('請選擇排盤性別（女／男，用於決定命盤順逆排布）。')
      }
      if (!input.timeUnknown && !input.time && input.timeIndex === undefined) {
        focusField = 'select[name="timeIndex"]'
        throw new Error('請選擇出生時辰或輸入時間，或勾選「出生時間不確定」。')
      }
      if (!input.country) {
        focusField = 'input[name="country"]'
        throw new Error('請填寫出生地的國家／地區與城市。')
      }
      if (!input.city) {
        focusField = 'input[name="city"]'
        throw new Error('請填寫出生地的國家／地區與城市。')
      }
      const { createZiweiChart } = await this.ensureZiweiModule()
      this.ziweiInput = input
      this.ziweiChart = createZiweiChart(input, this.ziweiTransitDate)
      this.ziweiSelectedPalace = '命宮'
      this.ziweiError = ''
      this.ziweiTransitError = ''
    } catch (error) {
      this.ziweiInput = input
      this.ziweiChart = null
      const rawMsg = (error as Error)?.message || ''
      this.ziweiError = /mutagen|reading|undefined|null|invalid solar/i.test(rawMsg)
        ? '日期不存在或超出可排盤範圍'
        : (rawMsg || '排盤失敗，請確認輸入資料。')
      if (!focusField) focusField = 'input[name="alias"]'
    }
    if (this.currentMarketVenue === 'birth-chart-hall') {
      this.renderBirthChartExperience()
    } else {
      this.renderZiweiPanel()
    }
    if (this.ziweiError && focusField) {
      const targetEl = this.root.querySelector<HTMLElement>(`.ziwei-form ${focusField}`)
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      targetEl?.focus()
    } else if (this.ziweiChart) {
      this.toast('十二宮本命盤已產生，請向下檢視排盤結果。')
      this.root.querySelector<HTMLElement>('.ziwei-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  private async saveZiwei(): Promise<void> {
    if (!this.ziweiInput || !this.ziweiChart) return
    const { saveZiweiChart } = await import('../game/ziwei-storage')
    this.ziweiSavedRecords = saveZiweiChart(this.ziweiInput, this.ziweiChart)
    this.ziweiSavedCount = this.ziweiSavedRecords.length
    this.ziweiSavedListOpen = true
    if (this.currentMarketVenue === 'birth-chart-hall') {
      this.renderBirthChartExperience()
    } else {
      this.renderZiweiPanel()
    }
    this.toast('命盤已依你的指示儲存在此裝置。')
  }

  private handleTransitDateChange(newDate: string) {
    if (!this.ziweiMod) return
    try {
      const validTransit = this.ziweiMod.validateZiweiTransitDate(newDate)
      this.ziweiTransitDate = validTransit
      this.ziweiTransitError = ''
      if (this.ziweiInput) {
        this.ziweiChart = this.ziweiMod.createZiweiChart(this.ziweiInput, validTransit)
      }
    } catch (err) {
      this.ziweiTransitError = (err as Error)?.message || '日期不存在'
    }
    if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
    else this.renderZiweiPanel()
  }

  private handleZiweiPreset(presetKey: string) {
    if (!this.ziweiMod) return
    const preset = this.ziweiMod.ZIWEI_PRESETS.find(p => p.key === presetKey)
    if (!preset) return
    this.ziweiIsDemo = false
    this.ziweiInput = {
      alias: preset.data.alias,
      date: preset.data.date,
      time: preset.data.time,
      timeIndex: preset.data.timeIndex,
      timeUnknown: false,
      country: preset.data.country,
      city: preset.data.city,
      gender: preset.data.gender,
      isDemo: false,
    }
    this.ziweiGenderDraft = preset.data.gender
    this.ziweiChart = this.ziweiMod.createZiweiChart(this.ziweiInput, this.ziweiTransitDate)
    this.ziweiSelectedPalace = '命宮'
    this.ziweiError = ''
    if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
    else this.renderZiweiPanel()
    this.toast(`已套用「${preset.label}」並完成精準排盤。`)
  }

  private handleSelectPalace(palaceName: string) {
    this.ziweiSelectedPalace = palaceName
    if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
    else this.renderZiweiPanel()
  }

  private handleTransitScope(scope: 'yearly' | 'monthly' | 'daily') {
    this.ziweiTransitScope = scope
    if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
    else this.renderZiweiPanel()
  }

  private async clearZiwei(): Promise<void> {
    const { clearZiweiCharts } = await import('../game/ziwei-storage')
    clearZiweiCharts()
    this.ziweiSavedRecords = []
    this.ziweiSavedCount = 0
    this.ziweiConfirmClearAll = false
    this.ziweiConfirmDeleteId = ''
    if (this.currentMarketVenue === 'birth-chart-hall') {
      this.renderBirthChartExperience()
    } else {
      this.renderZiweiPanel()
    }
    this.toast('已清除這個瀏覽器中的紫微命盤紀錄。')
  }

  private handleHumanDesignFieldChange(target: HTMLInputElement): void {
    const form = target.closest('form') as HTMLFormElement | null
    if (!form) return
    const fd = new FormData(form)
    const timeUnknown = fd.get('timeUnknown') === 'on'
    const country = String(fd.get('country') ?? '').trim()
    const city = String(fd.get('city') ?? '').trim()
    const rawTimeZone = String(fd.get('timeZone') ?? '').trim()
    const rawOffset = fd.get('utcOffsetMinutes')
    const parsedOffset = rawOffset !== null && rawOffset !== '' ? Number(rawOffset) : undefined

    this.humanDesignDraft = {
      alias: String(fd.get('alias') ?? ''),
      date: String(fd.get('date') ?? ''),
      time: String(fd.get('time') ?? '') || this.humanDesignDraft.time || '12:00',
      timeUnknown,
      country,
      city,
      timeZone: rawTimeZone,
      utcOffsetMinutes: Number.isFinite(parsedOffset) ? parsedOffset : undefined,
    }

    if (target.name === 'city' || target.name === 'country') {
      const detected = this.hdEngineMod?.resolveCityTimeZone(country, city) ?? null
      if (this.humanDesignTzMode === 'manual') {
        if (detected !== this.humanDesignDraft.timeZone) {
          this.humanDesignTzConflict = detected
            ? `已將城市改為「${city || country}」（偵測時區 ${detected}），與您手動選擇的「${this.humanDesignDraft.timeZone || '未填'}」不同，請確認要改用新城市時區或維持手動選擇。`
            : `已將城市改為「${city || country}」（無法自動判定時區），請確認您的手動時區「${this.humanDesignDraft.timeZone || '未填'}」是否正確。`
        } else {
          this.humanDesignTzConflict = ''
        }
      } else {
        if (detected) {
          this.humanDesignDraft.timeZone = detected
          this.humanDesignTzMode = 'auto'
        } else {
          this.humanDesignDraft.timeZone = ''
          this.humanDesignTzMode = 'unconfirmed'
        }
        this.humanDesignTzConflict = ''
      }
      this.humanDesignDraft.utcOffsetMinutes = undefined
    } else if (target.name === 'timeZone') {
      this.humanDesignTzMode = rawTimeZone ? 'manual' : 'unconfirmed'
      this.humanDesignTzConflict = ''
      this.humanDesignDraft.utcOffsetMinutes = undefined
    } else if (target.name === 'date' || target.name === 'time' || target.name === 'timeUnknown') {
      this.humanDesignDraft.utcOffsetMinutes = undefined
    }

    this.refreshAmbiguousDstChoices()
    this.renderHumanDesignExperience()
  }

  private refreshAmbiguousDstChoices(): void {
    const d = this.humanDesignDraft
    const localTime = d.timeUnknown ? '12:00' : d.time
    if (d.date && localTime && this.hdEngineMod?.isValidIanaTimeZone(d.timeZone)) {
      try {
        const candidates = this.hdEngineMod.getZonedCandidates(d.date, localTime, d.timeZone)
        this.humanDesignAmbiguousChoices = candidates.length > 1 ? candidates : []
        return
      } catch {
        // Ignore parse errors while typing
      }
    }
    this.humanDesignAmbiguousChoices = []
  }

  private async generateHumanDesign(form: HTMLFormElement): Promise<void> {
    const value = new FormData(form)
    const timeUnknown = value.get('timeUnknown') === 'on'
    const country = String(value.get('country') ?? '').trim()
    const city = String(value.get('city') ?? '').trim()
    const timeZone = String(value.get('timeZone') ?? '').trim()
    const rawOffset = value.get('utcOffsetMinutes')
    const utcOffsetMinutes = rawOffset !== null && rawOffset !== '' ? Number(rawOffset) : this.humanDesignDraft.utcOffsetMinutes
    const timeVal = String(value.get('time') ?? '').trim()

    this.humanDesignDraft = {
      alias: String(value.get('alias') ?? ''),
      date: String(value.get('date') ?? '').trim(),
      time: timeVal || this.humanDesignDraft.time || '12:00',
      timeUnknown,
      country,
      city,
      timeZone,
      utcOffsetMinutes: Number.isFinite(utcOffsetMinutes) ? utcOffsetMinutes : undefined,
    }
    this.humanDesignFieldErrors = {}

    const input: HumanDesignInput = {
      alias: this.humanDesignDraft.alias.trim() || undefined,
      date: this.humanDesignDraft.date,
      time: timeUnknown ? undefined : timeVal || undefined,
      timeUnknown,
      country,
      city,
      timeZone,
      utcOffsetMinutes: this.humanDesignDraft.utcOffsetMinutes,
    }

    try {
      await this.ensureHumanDesignModules()
      const hdEngine = this.hdEngineMod!
      if (this.humanDesignTzConflict) {
        this.humanDesignFieldErrors.timeZone = '城市已變更且與手動時區不一致，請先點選確認。'
        throw new Error('城市已變更，請先確認是否維持手動時區或改用新城市偵測時區。')
      }
      if (!country || !city) {
        this.humanDesignFieldErrors.city = '請填寫出生國家／地區與城市。'
        throw new Error('請填寫出生國家／地區與城市。')
      }
      if (!timeZone || !hdEngine.isValidIanaTimeZone(timeZone)) {
        this.humanDesignTzMode = 'unconfirmed'
        this.humanDesignFieldErrors.timeZone = '請確認時區，並填入有效的 IANA 時區（例如 Asia/Taipei、America/New_York、UTC）。'
        throw new Error('無法判定此城市的時區，請確認並選擇有效的 IANA 時區。')
      }
      const dateCheck = validateCalendarDate(input.date, { minYear: 1800, maxYear: 2200, allowFuture: false })
      if (!dateCheck.ok) {
        this.humanDesignFieldErrors.date = dateCheck.message
        throw new Error(dateCheck.message)
      }
      if (!timeUnknown && !input.time) {
        this.humanDesignFieldErrors.time = '請填寫出生時間，或勾選出生時間不確定。'
        throw new Error('請填寫出生時間，或勾選出生時間不確定。')
      }

      const candidates = hdEngine.getZonedCandidates(input.date, timeUnknown ? '12:00' : input.time!, input.timeZone)
      if (!candidates.length) {
        this.humanDesignAmbiguousChoices = []
        this.humanDesignFieldErrors.time = '此當地時間因夏令時間調整而不存在（被跳過），請確認出生時間與時區。'
        throw new Error('此當地時間因夏令時間調整而不存在（被跳過），請確認出生時間與時區。')
      }
      if (candidates.length > 1) {
        this.humanDesignAmbiguousChoices = candidates
        const chosen = input.utcOffsetMinutes !== undefined
          ? candidates.find(c => c.offsetMinutes === input.utcOffsetMinutes)
          : undefined
        if (!chosen) {
          this.humanDesignFieldErrors.time = '夏令時間重複時刻，請先選擇其中一種 UTC 偏移量。'
          throw new Error('此當地時間落在夏令時間重複時段，請先選擇對應的 UTC 偏移量。')
        }
      } else {
        this.humanDesignAmbiguousChoices = []
      }

      const nextChart = hdEngine.createHumanDesignChart(input)
      this.humanDesignInput = { ...input }
      this.humanDesignChart = nextChart
      this.humanDesignIsStale = false
      this.humanDesignError = ''
      this.humanDesignFieldErrors = {}
      this.humanDesignExportStatus = ''
      this.humanDesignPreviewOpen = false
      const { renderHumanDesignBlueprintCanvas, buildHumanDesignFilename } = await import('../game/human-design-export')
      const canvas = renderHumanDesignBlueprintCanvas(input, this.humanDesignChart)
      this.humanDesignBlueprintDataUrl = canvas.toDataURL('image/png')
      this.humanDesignPreviewUrl = this.humanDesignBlueprintDataUrl
      this.humanDesignPreviewFilename = buildHumanDesignFilename()
    } catch (error) {
      this.humanDesignError = (error as Error).message || '計算失敗，請確認輸入資料。'
      if (this.humanDesignChart) {
        this.humanDesignIsStale = true
      }
    }
    this.renderHumanDesignExperience()
  }

  private async saveHumanDesign(): Promise<void> {
    if (!this.humanDesignInput || !this.humanDesignChart) return
    // 1. 保留本機 localStorage 測算紀錄
    this.humanDesignSavedCount = saveHumanDesignChart(this.humanDesignInput, this.humanDesignChart).length

    // 2. 產生 2x 高解析度 PNG 圖檔並觸發下載（手機／LINE 內建瀏覽器同步彈出長按預覽圖層）
    try {
      const { exportHumanDesignPng } = await import('../game/human-design-export')
      const exported = await exportHumanDesignPng(this.humanDesignInput, this.humanDesignChart)
      this.humanDesignBlueprintDataUrl = exported.dataUrl
      this.humanDesignPreviewUrl = exported.dataUrl
      this.humanDesignPreviewFilename = exported.filename
      if (exported.isMobileLike) {
        this.humanDesignPreviewOpen = true
        this.humanDesignExportStatus = `📱 已為您產生「${exported.filename}」高解析圖檔（${exported.width}×${exported.height}）。若未自動下載，請長按下方預覽圖片儲存至相簿（測算已保留於本機）。`
      } else {
        this.humanDesignExportStatus = `📄 已觸發「${exported.filename}」圖檔下載（可按 Ctrl+J 查看）。若未自動下載，可點擊「🖼️ 檢視／長按儲存 PNG」手動另存（測算已保留於本機）。`
      }
      this.renderHumanDesignExperience()
      this.toast(`已產生「${exported.filename}」高解析 PNG 圖檔！`)
    } catch (error) {
      const msg = (error as Error).message || '圖片匯出失敗'
      this.humanDesignExportStatus = `⚠️ 本機紀錄已儲存，但 PNG 圖檔匯出發生錯誤：${msg}`
      this.renderHumanDesignExperience()
      this.toast('本機紀錄已儲存，但圖片匯出失敗。')
    }
  }

  private async clearHumanDesign(): Promise<void> {
    clearHumanDesignCharts()
    this.humanDesignSavedCount = 0
    this.renderHumanDesignExperience()
    this.toast('已清除此裝置中的人類圖紀錄。')
  }

  async openCardExperience(): Promise<void> {
    const { listCardNotes } = await import('../game/card-storage')
    this.cardNoteCount = listCardNotes().length
    this.setMarketDialogTitle('天心靈光市集・牌卡靈感屋')
    this.renderCardExperience()
  }

  private cancelCardDrawAnimation(): void {
    if (this.cardDrawTimer) {
      window.clearTimeout(this.cardDrawTimer)
      this.cardDrawTimer = 0
    }
    this.cardDrawing = false
    this.cardRevealFresh = false
  }

  private renderCardExperience(): void {
    const content = this.root.querySelector<HTMLElement>('[data-market-panel-content]')!
    const daily = getDailyCard()
    const today = new Date().toLocaleDateString('sv-SE')
    const spread = this.cardSpread
    const selectedTopic = this.cardSelectedTopic
    const mode = this.cardMode
    const isDrawing = this.cardDrawing
    const isFreshReveal = this.cardRevealFresh
    const topicIcons: Record<CardTopic, string> = {
      work: '☀',
      relationship: '♥',
      'inner-state': '☾',
      'next-step': '✦',
    }
    const card = (item: typeof daily, position?: string, isHero = false, revealIndex?: number) => `
      <article class="reflection-card card-house-card${isHero ? ' is-daily-hero' : ''}${isFreshReveal && revealIndex !== undefined ? ' is-reveal-anim' : ''}" style="--card-color:${item.color}${revealIndex !== undefined ? `;--reveal-delay:${revealIndex * 220}ms` : ''}">
        <div class="card-house-card-head">
          <i aria-hidden="true">${item.symbol}</i>
          <small>${position || '今日訊息'}</small>
        </div>
        <b>${item.name}</b>
        <span class="card-house-keywords">${item.keywords.join('・')}</span>
        <p>${item.reflection}</p>
        <em>${item.question}</em>
      </article>`
    const spreadView = isDrawing
      ? `<section class="card-house-meaning-box is-drawing-status" aria-live="polite" aria-busy="true">
          <div class="card-house-box-head">
            <h3>✦ 正在抽取牌卡…</h3>
            <span class="card-house-box-tag">${TOPIC_LABELS[this.cardDrawingTopic ?? selectedTopic]}</span>
          </div>
          <div class="card-house-empty-body">
            <p class="card-house-drawing-msg">水晶球與牌卡正為「${TOPIC_LABELS[this.cardDrawingTopic ?? selectedTopic]}」凝聚指引，即將依序揭曉過去、現在與建議⋯</p>
            <div class="card-house-draw-progress" aria-hidden="true"><span></span></div>
            <span class="card-house-empty-glyph is-pulsing" aria-hidden="true">✦ ☾ ✦</span>
          </div>
        </section>`
      : spread
        ? `<section class="spread-result card-house-meaning-box" aria-live="polite">
          <div class="card-house-box-head">
            <h3>📖 ${TOPIC_LABELS[spread.topic]}・三張牌反思</h3>
            <span class="card-house-box-tag">過去 ／ 現在 ／ 建議</span>
          </div>
          <div class="spread-grid">${spread.cards.map((item, index) => card(item, ['過去', '現在', '建議'][index], false, index)).join('')}</div>
          <label class="card-note-label">可選本機筆記<textarea class="card-note" maxlength="500" rows="3" placeholder="寫下你想記住的感受或下一步；不會自動儲存。"></textarea></label>
          <div class="row card-house-note-actions"><button type="button" class="btn primary" data-act="card-save-note">儲存筆記到此裝置</button></div>
        </section>`
        : `<section class="card-house-meaning-box is-empty" aria-live="polite">
          <div class="card-house-box-head">
            <h3>📖 牌卡含義與三張牌反思</h3>
            <span class="card-house-box-tag">過去 ／ 現在 ／ 建議</span>
          </div>
          <div class="card-house-empty-body">
            <p>${this.cardTopicChangedNotice ? esc(this.cardTopicChangedNotice) : '選擇上方主題並點擊「抽取三張牌」，此處將顯示專屬的「過去／現在／建議」三張牌卡與反思提問。'}</p>
            <span class="card-house-empty-glyph" aria-hidden="true">✦ ☾ ✦</span>
          </div>
        </section>`
    const orbStateClass = isDrawing ? ' is-drawing' : (mode === 'spread' && spread ? ' is-revealed' : '')
    const cardFrameSvg = `
        <rect x="2.8" y="2.8" width="38.4" height="58.4" rx="4" fill="none" stroke="#f7d98c" stroke-width="0.95" stroke-opacity="0.82"/>
        <rect x="5.2" y="5.2" width="33.6" height="53.6" rx="2.6" fill="none" stroke="#fce6aa" stroke-width="0.55" stroke-opacity="0.52"/>
        <path d="M3.2 10.5 A7.3 7.3 0 0 0 10.5 3.2 M33.5 3.2 A7.3 7.3 0 0 0 40.8 10.5 M3.2 53.5 A7.3 7.3 0 0 1 10.5 60.8 M33.5 60.8 A7.3 7.3 0 0 1 40.8 53.5" stroke="#fde6a8" stroke-width="0.8" stroke-opacity="0.75" fill="none"/>
        <path d="M8 6.4 L8.6 7.8 L10 8.4 L8.6 9 L8 10.4 L7.4 9 L6 8.4 L7.4 7.8 Z M36 6.4 L36.6 7.8 L38 8.4 L36.6 9 L36 10.4 L35.4 9 L34 8.4 L35.4 7.8 Z M8 53.6 L8.6 55 L10 55.6 L8.6 56.2 L8 57.6 L7.4 56.2 L6 55.6 L7.4 55 Z M36 53.6 L36.6 55 L38 55.6 L36.6 56.2 L36 57.6 L35.4 56.2 L34 55.6 L35.4 55 Z" fill="#ffe8ab" fill-opacity="0.88"/>`
    const tarotOrbitCardsSvg = [
      // c1: 紫水晶靈簇 (Amethyst Crystal Cluster)
      `<svg class="tarot-card-svg" viewBox="0 0 44 64" aria-hidden="true">
        ${cardFrameSvg}
        <circle cx="22" cy="32" r="12" fill="rgba(168,94,255,0.16)" stroke="#e5c178" stroke-width="0.6" stroke-dasharray="1.5 1.5" stroke-opacity="0.65"/>
        <polygon points="22,16.5 25.8,24.5 24.4,42 19.6,42 18.2,24.5" fill="#b96eff" fill-opacity="0.82" stroke="#ffe5a3" stroke-width="0.9"/>
        <polyline points="22,16.5 22,42" stroke="#f7e2ff" stroke-width="0.7" stroke-opacity="0.75"/>
        <polygon points="14.2,24 18.5,28.5 19.4,42 15.2,42 13.4,30" fill="#8f46e8" fill-opacity="0.85" stroke="#f6d58b" stroke-width="0.8"/>
        <polygon points="29.8,23.5 30.8,29.8 28.8,42 24.6,42 25.5,28.2" fill="#9f55f2" fill-opacity="0.85" stroke="#f6d58b" stroke-width="0.8"/>
        <path d="M13 42.2 Q22 45.2 31 42.2" fill="none" stroke="#ffe7a6" stroke-width="1.2" stroke-linecap="round"/>
        <circle cx="15" cy="19.5" r="1" fill="#fff0bd"/><circle cx="29" cy="19" r="1" fill="#fff0bd"/><circle cx="22" cy="13.8" r="1.1" fill="#fff5d6"/>
      </svg>`,
      // c2: 新月星辰 (Golden Crescent Moon & Stars)
      `<svg class="tarot-card-svg" viewBox="0 0 44 64" aria-hidden="true">
        ${cardFrameSvg}
        <circle cx="22" cy="32" r="12" fill="rgba(246,204,116,0.1)" stroke="#f6d58e" stroke-width="0.65" stroke-opacity="0.55"/>
        <path d="M25.5 20.2 A10.5 10.5 0 1 0 25.5 43.8 A8.1 8.1 0 1 1 25.5 20.2 Z" fill="#f7d586" fill-opacity="0.36" stroke="#ffe6a3" stroke-width="1.2"/>
        <path d="M27.2 26.2 L28.5 29.7 L32 31 L28.5 32.3 L27.2 35.8 L25.9 32.3 L22.4 31 L25.9 29.7 Z" fill="#fff0be"/>
        <circle cx="15.5" cy="19.5" r="0.95" fill="#ffe7a8"/><circle cx="28.5" cy="44.2" r="0.95" fill="#ffe7a8"/><circle cx="31.5" cy="24" r="0.8" fill="#e6c8ff"/>
      </svg>`,
      // c3: 八芒星羅盤 (Eight-Point Compass Star)
      `<svg class="tarot-card-svg" viewBox="0 0 44 64" aria-hidden="true">
        ${cardFrameSvg}
        <circle cx="22" cy="32" r="10.2" fill="rgba(248,210,128,0.1)" stroke="#f6d68b" stroke-width="0.85" stroke-opacity="0.78"/>
        <path d="M14.2 24.2 L29.8 39.8 M29.8 24.2 L14.2 39.8" stroke="#f7d78e" stroke-width="1.05" stroke-linecap="round"/>
        <path d="M22 16.2 L24.5 29.5 L37.8 32 L24.5 34.5 L22 47.8 L19.5 34.5 L6.2 32 L19.5 29.5 Z" fill="#f8d88c" fill-opacity="0.3" stroke="#ffe8a8" stroke-width="1.1"/>
        <circle cx="22" cy="32" r="2.4" fill="#fff2c6"/>
      </svg>`,
      // c4: 命運星盤 (Celestial Astrolabe)
      `<svg class="tarot-card-svg" viewBox="0 0 44 64" aria-hidden="true">
        ${cardFrameSvg}
        <circle cx="22" cy="32" r="11.8" fill="none" stroke="#f7d890" stroke-width="1.05" stroke-opacity="0.86"/>
        <circle cx="22" cy="32" r="7.6" fill="rgba(182,130,255,0.18)" stroke="#f6d58b" stroke-width="0.85" stroke-dasharray="2 1.4"/>
        <ellipse cx="22" cy="32" rx="11.8" ry="4.6" transform="rotate(-28 22 32)" fill="none" stroke="#ffe6a6" stroke-width="0.9"/>
        <ellipse cx="22" cy="32" rx="11.8" ry="4.6" transform="rotate(28 22 32)" fill="none" stroke="#d9b4ff" stroke-width="0.7" stroke-opacity="0.7"/>
        <line x1="22" y1="17.5" x2="22" y2="46.5" stroke="#f6d58b" stroke-width="0.75" stroke-opacity="0.68"/>
        <line x1="7.5" y1="32" x2="36.5" y2="32" stroke="#f6d58b" stroke-width="0.75" stroke-opacity="0.68"/>
        <circle cx="22" cy="32" r="2.5" fill="#fff0be"/>
        <circle cx="22" cy="20.2" r="1.3" fill="#ffe49e"/><circle cx="31.8" cy="27.2" r="1.2" fill="#e5c4ff"/>
      </svg>`,
      // c5: 聖蓮日輪 (Sacred Lotus & Sun)
      `<svg class="tarot-card-svg" viewBox="0 0 44 64" aria-hidden="true">
        ${cardFrameSvg}
        <circle cx="22" cy="25.5" r="4.8" fill="#ffe59e" fill-opacity="0.34" stroke="#ffeab3" stroke-width="1.05"/>
        <circle cx="22" cy="25.5" r="2.1" fill="#fff4ce"/>
        <path d="M22 17.5 L22 19.5 M15.5 25.5 L13.5 25.5 M28.5 25.5 L30.5 25.5 M17.2 20.8 L15.8 19.4 M26.8 20.8 L28.2 19.4" stroke="#ffe8a8" stroke-width="0.9" stroke-linecap="round"/>
        <path d="M22 31 C19 34.5 18.5 39.5 22 43.5 C25.5 39.5 25 34.5 22 31 Z" fill="#c384ff" fill-opacity="0.45" stroke="#ffe4a0" stroke-width="0.95"/>
        <path d="M21.2 43.2 C15.8 41.2 13.5 36.8 15.2 32.8 C17.8 34.8 19.5 38.5 21.2 43.2 Z" fill="#a85ef4" fill-opacity="0.42" stroke="#f6d488" stroke-width="0.9"/>
        <path d="M22.8 43.2 C28.2 41.2 30.5 36.8 28.8 32.8 C26.2 34.8 24.5 38.5 22.8 43.2 Z" fill="#a85ef4" fill-opacity="0.42" stroke="#f6d488" stroke-width="0.9"/>
        <path d="M12.5 44.2 Q22 46.8 31.5 44.2" fill="none" stroke="#ffe5a3" stroke-width="1.05" stroke-linecap="round"/>
      </svg>`,
    ]
    const orbStarlightSvg = `
      <svg class="card-house-orb-stars" viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <radialGradient id="orbInnerAmethyst" cx="52%" cy="54%" r="50%">
            <stop offset="0%" stop-color="#fff4d2" stop-opacity="0.65"/>
            <stop offset="38%" stop-color="#c98bff" stop-opacity="0.38"/>
            <stop offset="72%" stop-color="#6a3ec8" stop-opacity="0.18"/>
            <stop offset="100%" stop-color="#190d3a" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="46" fill="url(#orbInnerAmethyst)"/>
        <path d="M 22 44 A 44 44 0 0 1 78 20" fill="none" stroke="rgba(255,250,236,0.52)" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M 30 96 A 44 44 0 0 0 94 76" fill="none" stroke="rgba(255,218,136,0.38)" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="60" cy="58" r="26" fill="none" stroke="rgba(255,232,172,0.26)" stroke-width="0.85" stroke-dasharray="2.2 3.2"/>
        <path class="orb-star-main" d="M60 34 L63.4 54.6 L84 58 L63.4 61.4 L60 82 L56.6 61.4 L36 58 L56.6 54.6 Z" fill="rgba(255,245,212,0.82)"/>
        <path class="orb-star-sub" d="M39 33 L40.4 39.2 L46.5 40.5 L40.4 41.8 L39 48 L37.6 41.8 L31.5 40.5 L37.6 39.2 Z" fill="rgba(255,250,235,0.72)"/>
        <path class="orb-star-sub" d="M79 71 L80.1 75.4 L84.5 76.5 L80.1 77.6 L79 82 L77.9 77.6 L73.5 76.5 L77.9 75.4 Z" fill="rgba(248,216,144,0.68)"/>
        <circle cx="47" cy="75" r="1.4" fill="rgba(255,243,204,0.78)"/>
        <circle cx="76" cy="41" r="1.5" fill="rgba(235,212,255,0.82)"/>
        <circle cx="33" cy="59" r="1.2" fill="rgba(255,236,184,0.68)"/>
        <circle cx="67" cy="33" r="1.1" fill="rgba(255,244,214,0.72)"/>
        <circle cx="52" cy="44" r="0.95" fill="rgba(224,192,255,0.75)"/>
        <circle cx="71" cy="65" r="1.15" fill="rgba(255,228,158,0.74)"/>
      </svg>`
    const orbShowcase = `
      <div class="card-house-orb-stage${orbStateClass}" aria-hidden="true">
        <div class="card-house-stage-lights">
          <span class="stage-charm left-charm"><i></i><b>★</b></span>
          <span class="stage-charm right-charm"><i></i><b>☾</b></span>
          <span class="stage-bokeh b1"></span>
          <span class="stage-bokeh b2"></span>
          <span class="stage-bokeh b3"></span>
          <span class="stage-bokeh b4"></span>
        </div>
        <div class="card-house-orb-aura"></div>
        <div class="card-house-orb-focus"></div>
        <span class="orb-sparkle s1">✦</span>
        <span class="orb-sparkle s2">✧</span>
        <span class="orb-sparkle s3">✦</span>
        <span class="orb-sparkle s4">✧</span>
        <span class="orb-sparkle s5">✦</span>
        <span class="orb-sparkle s6">✧</span>
        <div class="card-house-orbit">
          <span class="orbit-card c1" style="--i:0"><i>${tarotOrbitCardsSvg[0]}</i></span>
          <span class="orbit-card c2" style="--i:1"><i>${tarotOrbitCardsSvg[1]}</i></span>
          <span class="orbit-card c3" style="--i:2"><i>${tarotOrbitCardsSvg[2]}</i></span>
          <span class="orbit-card c4" style="--i:3"><i>${tarotOrbitCardsSvg[3]}</i></span>
          <span class="orbit-card c5" style="--i:4"><i>${tarotOrbitCardsSvg[4]}</i></span>
        </div>
        <div class="card-house-orb">
          <span class="card-house-orb-core">${orbStarlightSvg}</span>
          <span class="card-house-orb-glint"></span>
        </div>
        <div class="card-house-orb-ring"></div>
      </div>`
    const modeContent = mode === 'daily'
      ? `<section class="daily-card card-house-daily-panel" role="tabpanel" aria-label="每日一張">
          <div class="card-house-daily-header">
            <span class="card-house-daily-badge">☾ 每日指引・${today}</span>
            <h3>每日一張</h3>
            <p>同一個本地日期固定同一張牌，不提供同日重抽；隔日會自動更新。</p>
          </div>
          ${orbShowcase}
          <div class="card-house-daily-card-wrap">
            ${card(daily, '今日訊息', true)}
          </div>
          <div class="card-house-switch-hint">
            <button type="button" class="card-house-secondary-btn" data-act="card-mode" data-card-mode="spread">前往「三張牌問事」 →</button>
          </div>
        </section>`
      : `<section class="spread-picker card-house-picker" role="tabpanel" aria-label="三張牌問事">
          ${orbShowcase}
          <div class="card-house-section-head">
            <h3>✦ 選擇問事主題</h3>
            <p>三張牌問事・位置固定為「過去／現在／建議」</p>
          </div>
          <div class="topic-row card-house-topics" role="group" aria-label="選擇三張牌問事主題">
            ${(Object.keys(TOPIC_LABELS) as CardTopic[]).map(topic => `
              <button type="button" class="card-house-topic-btn${selectedTopic === topic ? ' is-selected' : ''}" data-act="card-select-topic" data-card-topic="${topic}" aria-pressed="${selectedTopic === topic ? 'true' : 'false'}" ${isDrawing ? 'disabled' : ''}>
                <span class="card-house-topic-icon" aria-hidden="true">${topicIcons[topic]}</span>
                <span>${TOPIC_LABELS[topic]}</span>
              </button>`).join('')}
          </div>
          <div class="card-house-draw-area">
            <button type="button" class="card-house-draw-btn${isDrawing ? ' is-drawing' : ''}" data-act="card-draw-spread" data-card-topic="${selectedTopic}" ${isDrawing ? 'disabled aria-busy="true"' : ''}>
              <span class="draw-btn-ornament" aria-hidden="true">✦</span>
              <span>${isDrawing ? '正在抽取牌卡…' : (spread ? '重新抽取三張牌' : '抽取三張牌')}</span>
              <span class="draw-btn-ornament" aria-hidden="true">✦</span>
            </button>
            <p class="card-house-draw-caption" aria-live="polite">${isDrawing ? '水晶球感應中，請稍候…' : `目前主題：${TOPIC_LABELS[selectedTopic]}`}</p>
          </div>
          ${spreadView}
        </section>`
    content.innerHTML = `
      <div class="card-house-stage${isDrawing ? ' is-ritual-running' : ''}">
        <div class="card-house-curtain-vignette" aria-hidden="true"></div>
        ${isDrawing ? `<div class="card-ritual-overlay" aria-live="polite" role="status"><div class="card-ritual-center"><div class="card-ritual-orbit" aria-hidden="true"><span class="card-ritual-card c1" style="--i:0">${tarotOrbitCardsSvg[0]}</span><span class="card-ritual-card c2" style="--i:1">${tarotOrbitCardsSvg[1]}</span><span class="card-ritual-card c3" style="--i:2">${tarotOrbitCardsSvg[2]}</span><span class="card-ritual-card c4" style="--i:3">${tarotOrbitCardsSvg[3]}</span><span class="card-ritual-card c5" style="--i:4">${tarotOrbitCardsSvg[4]}</span></div><div class="card-ritual-ball" aria-hidden="true"><span class="card-house-orb-core">${orbStarlightSvg}</span><span class="card-house-orb-glint"></span></div></div><strong>正在抽取牌卡…</strong><span>靜心片刻，迎接三張牌的訊息</span></div>` : ''}
        <div class="card-house-topbar">
          <button type="button" class="card-house-close-btn" data-act="market-panel-close" aria-label="關閉牌卡靈感屋並返回市集">返回市集 ×</button>
        </div>
        <header class="card-house-hero">
          <div class="card-house-star-emblem" aria-hidden="true">✦</div>
          <h2 class="card-house-title">牌卡靈感屋</h2>
          <p class="card-house-subtitle">✦ 靜心抽牌，遇見今日的啟發 ✦</p>
          <p class="card-house-disclaimer">牌卡是整理當下感受的提示，不預測未來，也不替你做醫療、法律、財務或重大人生決定。</p>
        </header>
        <div class="card-house-glass">
          <div class="card-house-tabs" role="tablist" aria-label="選擇牌卡模式">
            <button type="button" role="tab" class="card-house-tab${mode === 'spread' ? ' is-active' : ''}" data-act="card-mode" data-card-mode="spread" aria-selected="${mode === 'spread' ? 'true' : 'false'}">
              <span aria-hidden="true">✦</span> 三張牌問事
            </button>
            <button type="button" role="tab" class="card-house-tab${mode === 'daily' ? ' is-active' : ''}" data-act="card-mode" data-card-mode="daily" aria-selected="${mode === 'daily' ? 'true' : 'false'}">
              <span aria-hidden="true">☾</span> 每日一張
            </button>
          </div>
          ${modeContent}
        </div>
        <div class="reflection-storage card-house-storage">
          <span>此裝置已儲存 ${this.cardNoteCount} 則牌卡筆記。</span>
          <button type="button" class="btn small card-house-clear-btn" data-act="card-clear-notes" ${this.cardNoteCount ? '' : 'disabled'}>清除本機筆記</button>
        </div>
        <div class="row card-house-footer">
          <button type="button" class="btn card-house-return-btn" data-act="market-panel-close">返回市集</button>
        </div>
      </div>`
  }

  private drawCardSpread(topic: CardTopic): void {
    if (this.cardDrawing) return
    const lockedTopic = topic
    this.cardSelectedTopic = lockedTopic
    this.cardDrawingTopic = lockedTopic
    this.cardTopicChangedNotice = ''
    const pendingSpread = drawThreeCards(lockedTopic)
    this.cancelCardDrawAnimation()
    this.cardDrawing = true
    this.renderCardExperience()
    this.root.querySelector<HTMLElement>('.card-house-orb-stage')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    this.cardDrawTimer = window.setTimeout(() => {
      this.cardDrawTimer = 0
      this.cardDrawing = false
      this.cardDrawingTopic = null
      if (this.currentMarketVenue !== 'card-house' || this.cardMode !== 'spread') return
      this.cardSpread = pendingSpread
      this.cardRevealFresh = true
      this.renderCardExperience()
      this.cardRevealFresh = false
    }, 3200)
  }

  private async saveCardNote(): Promise<void> {
    if (!this.cardSpread) return
    const note = this.root.querySelector<HTMLTextAreaElement>('.card-note')?.value ?? ''
    const { saveCardNote } = await import('../game/card-storage')
    this.cardNoteCount = saveCardNote(this.cardSpread, note).length
    this.renderCardExperience()
    this.toast(note.trim() ? '牌卡筆記已儲存在此裝置。' : '請先寫下想保存的筆記。')
  }

  private async clearCardNotes(): Promise<void> {
    const { clearCardNotes } = await import('../game/card-storage')
    clearCardNotes()
    this.cardNoteCount = 0
    this.renderCardExperience()
    this.toast('已清除這個瀏覽器中的牌卡筆記。')
  }

  openMeditationExperience(): void {
    this.currentMarketVenue = 'moon-meditation'
    const wrap = this.root.querySelector<HTMLElement>('.market-panel-wrap')
    if (wrap) {
      wrap.hidden = false
      wrap.classList.add('is-moon-meditation-active')
      wrap.querySelector<HTMLElement>('.market-panel')?.classList.add('is-moon-meditation-venue')
    }
    document.body.classList.add('is-moon-meditation-open')
    this.setMarketDialogTitle('天心靈光市集・月光靜心所')
    this.renderMeditationExperience(true)
  }

  private getMeditationViewState() {
    const secs = this.meditationSeconds
    const running = this.meditationRunning
    const elapsed = 60 - secs
    const inCycle = elapsed % 12
    const phase = inCycle < 4 ? '吸氣 4 秒' : inCycle < 6 ? '停留 2 秒' : '吐氣 6 秒'
    const breathPhaseKey: 'ready' | 'inhale' | 'hold' | 'exhale' | 'paused' | 'done' = running
      ? (inCycle < 4 ? 'inhale' : inCycle < 6 ? 'hold' : 'exhale')
      : secs === 0
        ? 'done'
        : secs < 60
          ? 'paused'
          : 'ready'
    const phaseCallout = running
      ? phase
      : secs === 0
        ? '靜心完成 · 回到安寧'
        : secs < 60
          ? '已暫停 · 調勻呼吸'
          : '深呼吸 · 慢慢來'
    const detail = running
      ? `剩餘 ${secs} 秒・${phase}`
      : secs === 0
        ? '60 秒練習完成，感受此刻的呼吸與身體。'
        : secs < 60
          ? `已暫停（剩餘 ${secs} 秒），準備好後可重新開始 60 秒練習。`
          : '準備好後，開始 60 秒呼吸練習。'
    const mins = String(Math.floor(secs / 60)).padStart(2, '0')
    const remSecs = String(secs % 60).padStart(2, '0')
    const clockText = `${mins}:${remSecs}`
    const subText = `剩餘 ${secs} 秒（共 60 秒） · 深呼吸 · 放鬆 · 覺察`
    const stageTagText = running
      ? '✨ 靜心進行中・12 秒呼吸節律'
      : secs === 0
        ? '🪷 60 秒靜心圓滿・感受當下安寧'
        : secs < 60
          ? '⏸ 靜心已暫停・可隨時重新開始'
          : '🌙 60 秒呼吸靜心・準備開始'
    const startBtnText = secs === 60 ? '開始靜心（60 秒引導）' : '重新開始（60 秒）'
    return {
      secs,
      running,
      phase,
      breathPhaseKey,
      phaseCallout,
      detail,
      clockText,
      subText,
      stageTagText,
      startBtnText,
    }
  }

  private renderMeditationExperience(forceRebuild = false): void {
    if (this.currentMarketVenue !== 'moon-meditation') return
    const content = this.root.querySelector<HTMLElement>('[data-market-panel-content]')
    if (!content) return

    const state = this.getMeditationViewState()
    const existingStage = content.querySelector<HTMLElement>('.moon-meditation-stage')

    if (!forceRebuild && existingStage) {
      const tagEl = existingStage.querySelector<HTMLElement>('[data-meditation-stage-tag]')
      if (tagEl) tagEl.textContent = state.stageTagText

      const orbEl = existingStage.querySelector<HTMLElement>('.breathing-orb')
      if (orbEl) {
        orbEl.classList.toggle('active', state.running)
        orbEl.classList.toggle('is-complete', state.secs === 0 && !state.running)
        orbEl.dataset.breathPhase = state.breathPhaseKey
      }

      const secSpan = existingStage.querySelector<HTMLElement>('.breathing-orb [data-meditation-sec]')
      if (secSpan) secSpan.textContent = String(state.secs)

      for (const cue of existingStage.querySelectorAll<HTMLElement>('[data-breath-cue]')) {
        cue.classList.toggle('is-current', cue.dataset.breathCue === state.breathPhaseKey)
      }

      const calloutEl = existingStage.querySelector<HTMLElement>('[data-meditation-phase-callout]')
      if (calloutEl) calloutEl.textContent = state.phaseCallout

      const detailEl = existingStage.querySelector<HTMLElement>('[data-meditation-detail]')
      if (detailEl) detailEl.textContent = state.detail

      const clockEl = existingStage.querySelector<HTMLElement>('[data-meditation-clock]')
      if (clockEl) clockEl.textContent = state.clockText

      const subEl = existingStage.querySelector<HTMLElement>('[data-meditation-sub]')
      if (subEl) subEl.textContent = state.subText

      const completeBanner = existingStage.querySelector<HTMLElement>('[data-meditation-complete-banner]')
      if (completeBanner) completeBanner.hidden = !(state.secs === 0 && !state.running)

      const startBtn = existingStage.querySelector<HTMLButtonElement>('button[data-act="meditation-start"]')
      if (startBtn) {
        startBtn.disabled = state.running
        const labelSpan = startBtn.querySelector<HTMLElement>('[data-start-label]')
        if (labelSpan) labelSpan.textContent = state.startBtnText
        else startBtn.textContent = state.startBtnText
      }

      const stopBtn = existingStage.querySelector<HTMLButtonElement>('button[data-act="meditation-stop"]')
      if (stopBtn) {
        stopBtn.disabled = !state.running
      }

      const ambientBtn = existingStage.querySelector<HTMLButtonElement>('button[data-act="meditation-ambient"]')
      if (ambientBtn) {
        ambientBtn.classList.toggle('primary', !this.meditationAmbient)
        ambientBtn.classList.toggle('is-ambient-on', this.meditationAmbient)
        ambientBtn.textContent = this.meditationAmbient ? '停止環境音' : '播放環境音'
      }
      return
    }

    const lotusIconSvg = `<svg class="moon-lotus-svg" viewBox="0 0 64 44" aria-hidden="true" focusable="false"><path d="M32 4C27 13 24 22 32 34C40 22 37 13 32 4Z" fill="currentColor" opacity="0.92"/><path d="M32 34C21 31 15 21 17 11C24 16 28 24 32 34Z" fill="currentColor" opacity="0.78"/><path d="M32 34C43 31 49 21 47 11C40 16 36 24 32 34Z" fill="currentColor" opacity="0.78"/><path d="M32 35C16 35 7 27 5 18C15 20 23 26 32 35Z" fill="currentColor" opacity="0.58"/><path d="M32 35C48 35 57 27 59 18C49 20 41 26 32 35Z" fill="currentColor" opacity="0.58"/><ellipse cx="32" cy="38" rx="18" ry="2.2" fill="currentColor" opacity="0.38"/></svg>`

    content.innerHTML = `
      <div class="moon-meditation-stage">
        <div class="moon-meditation-topbar">
          <button type="button" class="moon-meditation-close-btn" data-act="market-panel-close" aria-label="返回市集">返回市集 ×</button>
        </div>

        <header class="moon-meditation-hero">
          <div class="moon-meditation-emblem" aria-hidden="true">
            <svg viewBox="0 0 36 36" width="32" height="32"><path d="M24.5 5.2A13.5 13.5 0 1 0 31.8 25a11.2 11.2 0 0 1-7.3-19.8Z" fill="currentColor"/></svg>
          </div>
          <p class="eyebrow moon-meditation-eyebrow">天心靈光市集・靈氣療癒</p>
          <h2 class="moon-meditation-title">月光靜心所</h2>
          <div class="moon-meditation-divider" aria-hidden="true"><span></span><i></i><span></span></div>
          <p class="moon-meditation-subtitle">讓呼吸慢下來，讓心回到自己</p>
          <p class="moon-meditation-lead">找一個舒適姿勢，不必追求完美；只要溫和地把注意力帶回呼吸。</p>
          <div class="moon-hero-lotus" aria-hidden="true">${lotusIconSvg}</div>
        </header>

        <div class="moon-meditation-main">
          <section class="breathing-card moon-breathing-panel" aria-label="60 秒呼吸靜心練習">
            <div class="moon-card-eyebrow">
              <span class="moon-stage-tag" data-meditation-stage-tag>${state.stageTagText}</span>
            </div>

            <div class="moon-breathing-ring-wrap">
              <div class="moon-water-ripple moon-water-ripple-1" aria-hidden="true"></div>
              <div class="moon-water-ripple moon-water-ripple-2" aria-hidden="true"></div>
              <div class="breathing-orb moon-breathing-orb ${state.running ? 'active' : ''} ${state.secs === 0 && !state.running ? 'is-complete' : ''}" data-breath-phase="${state.breathPhaseKey}">
                <i class="moon-ring-bead" aria-hidden="true"></i>
                <div class="moon-orb-lotus" aria-hidden="true">${lotusIconSvg}</div>
                <div class="moon-breath-cues" aria-label="呼吸節奏階段">
                  <span class="moon-cue-item ${state.breathPhaseKey === 'inhale' ? 'is-current' : ''}" data-breath-cue="inhale">吸氣</span>
                  <span class="moon-cue-sep" aria-hidden="true">·</span>
                  <span class="moon-cue-item ${state.breathPhaseKey === 'hold' ? 'is-current' : ''}" data-breath-cue="hold">停留</span>
                  <span class="moon-cue-sep" aria-hidden="true">·</span>
                  <span class="moon-cue-item ${state.breathPhaseKey === 'exhale' ? 'is-current' : ''}" data-breath-cue="exhale">吐氣</span>
                </div>
                <strong class="moon-phase-callout" data-meditation-phase-callout aria-live="polite">${state.phaseCallout}</strong>
                <div class="moon-orb-sec-badge"><span data-meditation-sec>${state.secs}</span><small>秒</small></div>
              </div>
            </div>

            <div class="moon-countdown-box" aria-label="靜心倒數計時">
              <div class="moon-countdown-label"><span aria-hidden="true">⏳</span><span>COUNTDOWN · 60 秒呼吸靜心</span></div>
              <div class="moon-countdown-clock" data-meditation-clock>${state.clockText}</div>
              <p class="moon-countdown-sub" data-meditation-sub>${state.subText}</p>
            </div>

            <b class="moon-detail-status" data-meditation-detail aria-live="polite">${state.detail}</b>
            <p class="moon-breath-tip">吸氣時感受空氣進入，吐氣時讓肩膀與下顎慢慢放鬆。</p>

            <div class="moon-complete-banner" data-meditation-complete-banner ${state.secs === 0 && !state.running ? '' : 'hidden'}>
              🪷 60 秒呼吸靜心已完成。感謝自己這片刻的停留，可帶著平靜返回市集，或隨時再練習一次。
            </div>

            <div class="row moon-action-row">
              <button type="button" class="btn primary moon-start-btn" data-act="meditation-start" ${state.running ? 'disabled' : ''}>
                <span class="moon-btn-lotus" aria-hidden="true">${lotusIconSvg}</span>
                <span data-start-label>${state.startBtnText}</span>
              </button>
              <button type="button" class="btn moon-stop-btn" data-act="meditation-stop" ${state.running ? '' : 'disabled'}>暫停</button>
            </div>
          </section>

          <div class="moon-secondary-grid">
            <section class="ambient-card moon-info-card">
              <h3>🌙 月夜環境音</h3>
              <p>環境音預設關閉，僅在你按下按鈕後播放柔和環境音。</p>
              <button type="button" class="btn ${this.meditationAmbient ? 'is-ambient-on' : 'primary'}" data-act="meditation-ambient">${this.meditationAmbient ? '停止環境音' : '播放環境音'}</button>
            </section>

            <section class="meditation-text moon-info-card">
              <h3>🪷 靜心文字</h3>
              <p>此刻不需要解決所有事情。請給自己一分鐘，讓念頭來去；若感到不適，隨時停止並回到熟悉、安全的環境。</p>
            </section>

            <section class="meditation-text moon-info-card">
              <h3>✨ 靈氣服務與預約</h3>
              <p>服務內容與安排將由宮方確認後公告；此頁不宣稱療效、診斷或可取代醫療與心理專業。</p>
              <button type="button" class="btn" data-act="contact">洽 LINE 詢問</button>
            </section>
          </div>

          <div class="row moon-footer-row">
            <button type="button" class="btn moon-return-btn" data-act="market-panel-close">繼續探索市集</button>
          </div>
        </div>
      </div>`
  }

  private startMeditation(): void {
    window.clearInterval(this.meditationTimer)
    this.meditationTimer = 0
    this.meditationSeconds = 60
    this.meditationRunning = true
    const orb = this.root.querySelector<HTMLElement>('.moon-meditation-stage .breathing-orb')
    if (orb) {
      orb.classList.remove('active')
      void orb.offsetWidth
    }
    this.renderMeditationExperience(false)
    this.meditationTimer = window.setInterval(() => {
      if (this.currentMarketVenue !== 'moon-meditation') {
        this.cleanupMeditationState(true)
        return
      }
      this.meditationSeconds = Math.max(0, this.meditationSeconds - 1)
      if (this.meditationSeconds === 0) {
        window.clearInterval(this.meditationTimer)
        this.meditationTimer = 0
        this.meditationRunning = false
        this.toast('60 秒呼吸練習完成。')
      }
      this.renderMeditationExperience(false)
    }, 1000)
  }

  private stopMeditation(): void {
    window.clearInterval(this.meditationTimer)
    this.meditationTimer = 0
    this.meditationRunning = false
    this.renderMeditationExperience(false)
  }

  openMarketChessExperience(): void {
    this.setMarketDialogTitle('天心靈光市集・東方問事指引亭')
    this.renderMarketChessExperience()
  }

  private renderMarketChessExperience(): void {
    const content = this.root.querySelector<HTMLElement>('[data-market-panel-content]')!
    const gua = this.store.currentCrossGua ?? this.store.startCrossGua()

    const renderSlot = (pos: ChessPos) => {
      const slot = gua.slots[pos]
      const meta = POS_META[pos]
      if (slot.revealed) {
        return `
          <div class="chess-slot-cell ${pos}">
            <span class="slot-pos-label">${meta.label}</span>
            <div class="piece revealed ${slot.piece.color}" title="${meta.label}：${slot.piece.name}">${slot.piece.name}</div>
            <span class="slot-aspect-tag">${meta.aspect}</span>
          </div>
        `
      }
      return `
        <div class="chess-slot-cell ${pos}">
          <span class="slot-pos-label">${meta.label}</span>
          <button type="button" class="piece unrevealed pulse" data-market-flip-pos="${pos}" title="點擊翻開 ${meta.label}">
            <span class="piece-back-inner">仙</span>
          </button>
          <span class="slot-aspect-tag flip-hint">點擊翻開</span>
        </div>
      `
    }

    const levelBadgeClass: Record<string, string> = {
      大吉: 'badge-grand-luck',
      吉: 'badge-luck',
      平: 'badge-fair',
      守中: 'badge-guard',
      需慎: 'badge-caution',
    }
    const badgeClass = levelBadgeClass[gua.level] || 'badge-luck'
    const posIndexNames = ['中宮・主位', '左方・客方', '右方・主方', '上方・天時', '下方・地利']

    const formationsHtml = gua.analysis.formations.length > 0
      ? gua.analysis.formations.map(f => `
          <div class="formation-item">
            <div class="formation-item-title">🔮 ${esc(f.name)}</div>
            <div class="formation-item-desc">${esc(f.description)}</div>
          </div>
        `).join('')
      : `
          <div class="formation-item">
            <div class="formation-item-desc">${esc(gua.summary)}</div>
          </div>
        `

    const recordsHtml = gua.analysis.records.length > 0
      ? `
        <details class="chess-records-details">
          <summary>查看十字吃子捕捉明細（共 ${gua.analysis.records.length} 筆）</summary>
          <div class="records-content">
            <ul class="records-list">
              ${gua.analysis.records.map(r => `
                <li class="${r.isGain ? 'record-gain' : 'record-loss'}">
                  <span class="record-badge">${r.isGain ? '收獲' : '付出'}</span>
                  <b>${posIndexNames[r.attackerPos]} [${esc(r.attacker.character)}]</b> 捕捉 <b>${posIndexNames[r.targetPos]} [${esc(r.target.character)}]</b>
                  <span class="record-score">${r.isGain ? '+' : '-'}${r.score}分</span>
                </li>
              `).join('')}
            </ul>
          </div>
        </details>
      `
      : ''

    const resultCard = gua.allRevealed ? `
      <div class="chess-result-box" style="margin-top: 14px;">
        <div class="result-head">
          <span class="result-level-badge ${badgeClass}">${gua.level}</span>
          <h3 class="result-pattern-name">${esc(gua.patternName)}</h3>
        </div>

        <div class="result-score-bar">
          <div class="score-item score-gain">
            <span class="score-label">收獲</span>
            <b class="score-val">${gua.analysis.gains}</b>
            <span class="score-unit">分</span>
          </div>
          <span class="score-sym">${gua.analysis.compareSymbol}</span>
          <div class="score-item score-loss">
            <span class="score-label">付出</span>
            <b class="score-val">${gua.analysis.losses}</b>
            <span class="score-unit">分</span>
          </div>
        </div>

        <div class="result-formations">${formationsHtml}</div>
        ${recordsHtml}

        <div class="result-summary-section" style="margin: 12px 0; padding: 10px 12px; background: rgba(243,197,122,.12); border-left: 3px solid #d99616; border-radius: 4px;">
          <div class="advice-line"><b>仙姑指點心法：</b>${esc(gua.advice)}</div>
        </div>

        <div class="result-pos-grid" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin: 12px 0;">
          <div class="pos-item center-item" style="grid-column: span 2; padding: 8px 10px; background: #fff; border: 1px solid #cbdbeb; border-radius: 6px;">
            <span class="pos-badge" style="font-weight: 700; color: #b87b14; font-size: 11px;">中宮・本質</span>
            <p style="margin: 3px 0 0; font-size: 12px; color: #243f5a;">${esc(gua.posInterpretations.center)}</p>
          </div>
          <div class="pos-item" style="padding: 8px 10px; background: #fff; border: 1px solid #cbdbeb; border-radius: 6px;">
            <span class="pos-badge" style="font-weight: 700; color: #2e5984; font-size: 11px;">上方・天時</span>
            <p style="margin: 3px 0 0; font-size: 12px; color: #243f5a;">${esc(gua.posInterpretations.top)}</p>
          </div>
          <div class="pos-item" style="padding: 8px 10px; background: #fff; border: 1px solid #cbdbeb; border-radius: 6px;">
            <span class="pos-badge" style="font-weight: 700; color: #2e5984; font-size: 11px;">下方・地利</span>
            <p style="margin: 3px 0 0; font-size: 12px; color: #243f5a;">${esc(gua.posInterpretations.bottom)}</p>
          </div>
          <div class="pos-item" style="padding: 8px 10px; background: #fff; border: 1px solid #cbdbeb; border-radius: 6px;">
            <span class="pos-badge" style="font-weight: 700; color: #2e5984; font-size: 11px;">左方・客方</span>
            <p style="margin: 3px 0 0; font-size: 12px; color: #243f5a;">${esc(gua.posInterpretations.left)}</p>
          </div>
          <div class="pos-item" style="padding: 8px 10px; background: #fff; border: 1px solid #cbdbeb; border-radius: 6px;">
            <span class="pos-badge" style="font-weight: 700; color: #2e5984; font-size: 11px;">右方・主方</span>
            <p style="margin: 3px 0 0; font-size: 12px; color: #243f5a;">${esc(gua.posInterpretations.right)}</p>
          </div>
        </div>

        <div class="row" style="margin-top: 12px; flex-wrap: wrap;">
          <button class="btn primary small" data-act="market-chess-copy">📋 複製分享籤文</button>
          <button class="btn small" data-act="market-chess-restart">🔄 重新排卦</button>
          <button class="btn small" data-travel="chess">⛩️ 傳送回本堂問事亭</button>
          <button class="btn small" data-act="contact">洽 LINE 人工解卦</button>
        </div>
      </div>
    ` : `
      <div class="chess-actions-bar" style="margin-top: 12px; display: flex; gap: 8px; flex-wrap: wrap;">
        <button class="btn primary small" data-act="market-chess-flip-all">⚡ 一鍵翻開全部五星</button>
        <button class="btn small" data-act="market-chess-restart">🔄 重新洗牌</button>
      </div>
    `

    content.innerHTML = `
      <p class="eyebrow">天心仙姑問事・市集駐點</p>
      <h2>東方問事指引亭・現場十字五星排卦</h2>
      <p class="venue-intro">在靈光市集現場即刻起卦！心中默念所求之事（事業、感情、抉擇或困惑），依序點擊翻開五方星位，觀測吉凶生剋與格局意象。</p>
      
      <div class="chess-cross-board">
        <div class="cross-row top-row">
          ${renderSlot('top')}
        </div>
        <div class="cross-row mid-row">
          ${renderSlot('left')}
          ${renderSlot('center')}
          ${renderSlot('right')}
        </div>
        <div class="cross-row bottom-row">
          ${renderSlot('bottom')}
        </div>
      </div>

      ${resultCard}

      <div class="row" style="margin-top: 18px;">
        <button class="btn" data-act="market-panel-close">繼續探索市集</button>
      </div>
    `
  }

  private loadServiceDeskMemo(): string {
    try {
      const raw = localStorage.getItem('tianxin.service-desk.memo.v1')
      return typeof raw === 'string' ? raw.slice(0, 600) : ''
    } catch { return '' }
  }

  private saveServiceDeskMemo(text: string): void {
    const safeMemo = typeof text === 'string' ? text.trim().slice(0, 600) : ''
    try {
      localStorage.setItem('tianxin.service-desk.memo.v1', safeMemo)
      this.serviceDeskMemo = safeMemo
      this.toast('旅人提問備忘已儲存在此裝置。')
    } catch { /* storage disabled */ }
  }

  private clearServiceDeskMemo(): void {
    try {
      localStorage.removeItem('tianxin.service-desk.memo.v1')
      this.serviceDeskMemo = ''
      this.toast('已清除此裝置的提問備忘。')
    } catch { /* storage disabled */ }
  }

  private async travelFromMarket(pointId: ShrinePointId): Promise<void> {
    this.closeMarketPanel()
    window.dispatchEvent(new CustomEvent('market:close-panel'))
    window.dispatchEvent(new CustomEvent('market:travel-temple', { detail: pointId }))
  }

  openServiceDeskExperience(): void {
    this.serviceDeskMemo = this.loadServiceDeskMemo()
    this.renderServiceDeskExperience()
  }

  private renderServiceDeskExperience(): void {
    this.setMarketDialogTitle('天心靈光市集・服務台（卡普拉接待所）')
    const content = this.root.querySelector<HTMLElement>('[data-market-panel-content]')!
    content.innerHTML = `
      <div class="service-desk-heading"><span>✦　探索・靜心・指引　✦</span><h2>天心靈光市集服務台</h2><p>歡迎來到靈光市集，選擇想探索的攤位。</p></div>
      <section class="market-service-actions" aria-label="立即使用市集工具">
        <h3>✧ 探索市集攤位 ✧</h3>
        <div>
          <button type="button" class="btn small" data-act="market-open-venue" data-market-target="human-design-hall"><span class="service-icon" aria-hidden="true"><svg viewBox="0 0 80 80"><polygon points="40,12 66,40 40,68 14,40"/><circle cx="40" cy="40" r="9"/><path d="M40 12v19M40 49v19M14 40h17M49 40h17"/></svg></span>人類圖館</button>
          <button type="button" class="btn small" data-act="market-open-venue" data-market-target="birth-chart-hall"><span class="service-icon" aria-hidden="true"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="30"/><circle cx="40" cy="40" r="24"/><path d="M40 12v56M12 40h56M20 20l40 40M60 20 20 60M40 25l4 11 11 4-11 4-4 11-4-11-11-4 11-4z"/></svg></span>紫微斗數館</button>
          <button type="button" class="btn small" data-act="market-open-venue" data-market-target="card-house"><span class="service-icon" aria-hidden="true"><svg viewBox="0 0 80 80"><rect x="14" y="15" width="34" height="49" rx="4" transform="rotate(-12 31 40)"/><rect x="34" y="14" width="34" height="49" rx="4" transform="rotate(10 51 38)"/><path d="M51 26l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/></svg></span>牌卡靈感屋</button>
          <button type="button" class="btn small" data-act="market-open-venue" data-market-target="moon-meditation"><span class="service-icon" aria-hidden="true"><svg viewBox="0 0 80 80"><path d="M49 13a28 28 0 1 0 18 43A26 26 0 0 1 49 13zM14 62c8-9 14-9 21 0 7-10 14-10 22 0 4-4 8-4 12 0M61 16v10m-5-5h10"/></svg></span>月光靜心所</button>
          <button type="button" class="btn small" data-act="market-open-venue" data-market-target="chess-guide"><span class="service-icon" aria-hidden="true"><svg viewBox="0 0 80 80"><circle cx="40" cy="15" r="10"/><circle cx="15" cy="40" r="10"/><circle cx="40" cy="40" r="10"/><circle cx="65" cy="40" r="10"/><circle cx="40" cy="65" r="10"/><path d="M36 15h8M11 40h8M36 40h8M61 40h8M36 65h8"/></svg></span>東方問事指引亭</button>
          <button type="button" class="btn small" data-act="market-open-venue" data-market-target="life-numerology"><span class="service-icon" aria-hidden="true"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="30"/><circle cx="40" cy="40" r="23"/><path d="M40 16v48M16 40h48M23 23l34 34M57 23 23 57"/><circle cx="40" cy="40" r="10" fill="#2a1948"/><text x="40" y="46" text-anchor="middle" font-size="19" fill="#f6ce77" stroke="none">9</text></svg></span>生命靈數館</button>
        </div>
        <p>工具均在此裝置瀏覽器中運算；需要人工服務時，請使用下方 LINE 入口洽詢。</p>
      </section>
      
      <section class="ro-service-grid">
        <article class="ro-service-card">
          <div class="ro-service-icon">🔮</div>
          <div class="ro-service-body">
            <b>天心象棋十字排卦</b>
            <p>融合三十二子象棋、五行生剋與十字吃子捕捉推演，專注於事業、感情、抉擇與當下瓶頸化解。</p>
            <div class="ro-service-tags"><span>五方星位</span><span>現場解局</span><span>籤詩指引</span></div>
          </div>
        </article>
        <article class="ro-service-card">
          <div class="ro-service-icon">📜</div>
          <div class="ro-service-body">
            <b>紫微斗數命盤解析</b>
            <p>十二宮本命格局、大限流年流月走勢與生年四化引動深入剖析，協助辨識先天優勢與生命課題。</p>
            <div class="ro-service-tags"><span>十二宮位</span><span>四化星情</span><span>本機運算</span></div>
          </div>
        </article>
        <article class="ro-service-card">
          <div class="ro-service-icon">🧭</div>
          <div class="ro-service-body">
            <b>人類圖身心探索</b>
            <p>解析能量類型、人生策略、內在權威、九大能量中心與通道閘門，找回不費力的本質運作軌跡。</p>
            <div class="ro-service-tags"><span>9大中心</span><span>策略權威</span><span>天賦通道</span></div>
          </div>
        </article>
        <article class="ro-service-card">
          <div class="ro-service-icon">🌿</div>
          <div class="ro-service-body">
            <b>臼井靈氣能量療癒</b>
            <p>溫和引導宇宙生命能量，促進深層身心放鬆、脈輪淨化平衡、減緩疲勞與焦慮感，安頓心神。</p>
            <div class="ro-service-tags"><span>深層放鬆</span><span>脈輪調和</span><span>遠距/現場</span></div>
          </div>
        </article>
        <article class="ro-service-card">
          <div class="ro-service-icon">🪔</div>
          <div class="ro-service-body">
            <b>天心宮祈福點燈代辦</b>
            <p>光明燈、太歲燈、文昌燈、財神燈線上登記與代拜疏文，為自己與家人祈求平安祥和、增福添慧。</p>
            <div class="ro-service-tags"><span>光明燈</span><span>太歲安奉</span><span>宮方代拜</span></div>
          </div>
        </article>
      </section>

      <section class="ro-line-cta">
        <div class="ro-line-badge">官方諮詢與預約通道</div>
        <p>如需預約一對一深度問事、解盤或報名點燈，歡迎加入天心仙姑官方 LINE：</p>
        <button class="btn primary big ro-line-btn" data-act="contact">💬 加入 LINE 官方好友預約洽詢</button>
      </section>

      <section class="ro-teleport-section">
        <h3>⛩️ 各殿堂快速傳送</h3>
        <p>點擊可直接返回天心宮並自動導引至指定殿堂：</p>
        <div class="ro-teleport-grid">
          <button class="btn small ro-teleport-btn" data-travel="chess">🔮 天心仙姑問事亭</button>
          <button class="btn small ro-teleport-btn" data-travel="cushion">👑 玉皇殿拜墊祈願</button>
          <button class="btn small ro-teleport-btn" data-travel="statue_yuelao">🌸 月下老人求姻緣</button>
          <button class="btn small ro-teleport-btn" data-travel="statue_caishen">💰 五路財神求財運</button>
          <button class="btn small ro-teleport-btn" data-travel="sky-lantern">🏮 祈福天燈祈願處</button>
          <button class="btn small ro-teleport-btn" data-travel="wishing-pool">🪷 蓮花祈願池投幣</button>
        </div>
      </section>

      <section class="ro-memo-section">
        <h3>📝 旅人私密提問備忘錄</h3>
        <p>在此記下你想向天心仙姑詢問的具體問題或探索心得；僅保存在你目前的裝置瀏覽器中：</p>
        <textarea class="ro-memo-input" rows="4" maxlength="600" placeholder="例如：1. 近期工作轉職是否合適？ 2. 感情對象的相處建議...">${esc(this.serviceDeskMemo)}</textarea>
        <div class="row">
          <button class="btn primary small" data-act="service-memo-save">儲存提問備忘</button>
          <button class="btn small" data-act="service-memo-clear" ${this.serviceDeskMemo ? '' : 'disabled'}>清除備忘</button>
        </div>
      </section>

      <div class="row" style="margin-top: 18px;">
        <button class="btn" data-act="market-panel-close">繼續探索市集</button>
      </div>
    `
  }

  openNumerologyExperience(): void {
    const wrap = this.root.querySelector<HTMLElement>('.market-panel-wrap')!
    wrap.classList.add('is-numerology-active')
    document.body.classList.add('is-numerology-open')
    const panel = wrap.querySelector<HTMLElement>('.market-panel')
    panel?.classList.add('is-numerology-venue')
    this.setMarketDialogTitle('天心靈光市集・生命靈數館')
    this.numerologyResult = null
    this.numerologyError = ''
    this.renderNumerologyExperience()
  }

  private renderNumerologyExperience(): void {
    this.setMarketDialogTitle('天心靈光市集・生命靈數館')
    const content = this.root.querySelector<HTMLElement>('[data-market-panel-content]')!
    const res = this.numerologyResult
    const dateVal = this.numerologyDate || ''

    // Classical Pythagoras 3x3 Grid Order:
    // Row 0: 1, 4, 7
    // Row 1: 2, 5, 8
    // Row 2: 3, 6, 9
    const gridOrder = [1, 4, 7, 2, 5, 8, 3, 6, 9]

    let matrixHtml = ''
    if (res) {
      matrixHtml = gridOrder.map(n => {
        const meta = NINE_GRID_META.find(m => m.num === n)
        const count = res.gridCounts[n] || 0
        const isLifePath = n === res.lifePathNumber
        const isTalent = res.talentNumbers.includes(n)
        const activeClass = count > 0 ? 'is-active' : 'is-empty'
        const lifeClass = isLifePath ? 'is-lifepath' : ''
        const talentClass = isTalent ? 'is-talent' : ''
        const countLabel = count > 0 ? `出現 ${count} 次` : '缺數'
        const tooltip = meta ? `數字 ${n} (${meta.label})：${countLabel}` : `數字 ${n}：${countLabel}`

        return `
          <div class="num-matrix-cell ${activeClass} ${lifeClass} ${talentClass}" role="gridcell" title="${tooltip}" aria-label="${tooltip}">
            <div class="cell-digit-wrap">
              ${count > 0 ? `<span class="cell-digit">${n}</span>` : `<span class="cell-empty-dash" aria-hidden="true"></span><span class="sr-only">缺數</span>`}
            </div>
            ${count > 1 ? `<div class="cell-dots" title="${countLabel}">${'●'.repeat(Math.min(count, 4))}${count > 4 ? '+' : ''}</div>` : ''}
            ${isLifePath ? '<span class="cell-badge-life" title="主命數">★</span>' : ''}
          </div>
        `
      }).join('')
    }

    const cosmicDialSvg = `
      <div class="num-cosmic-dial-wrap">
        <svg class="num-dial-svg" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <!-- Outer subtle aura ring -->
          <circle cx="100" cy="100" r="94" stroke="rgba(245, 215, 145, 0.15)" stroke-width="0.8"/>
          <!-- Outer dashed orbit with tick rhythm -->
          <circle cx="100" cy="100" r="88" stroke="rgba(245, 215, 145, 0.4)" stroke-width="1.2" stroke-dasharray="3 5"/>
          <!-- Middle solid orbit -->
          <circle cx="100" cy="100" r="80" stroke="rgba(245, 215, 145, 0.7)" stroke-width="1.2"/>
          <!-- Inner fine orbit -->
          <circle cx="100" cy="100" r="72" stroke="rgba(245, 215, 145, 0.3)" stroke-width="0.8" stroke-dasharray="2 3"/>
          
          <!-- Left Constellation (Ursa Major style) -->
          <line x1="22" y1="92" x2="38" y2="76" stroke="rgba(245, 215, 145, 0.5)" stroke-width="0.8"/>
          <line x1="38" y1="76" x2="52" y2="86" stroke="rgba(245, 215, 145, 0.5)" stroke-width="0.8"/>
          <line x1="52" y1="86" x2="62" y2="70" stroke="rgba(245, 215, 145, 0.5)" stroke-width="0.8"/>
          <circle cx="22" cy="92" r="2.2" fill="#fff9e6"/>
          <circle cx="38" cy="76" r="2.5" fill="#fff9e6"/>
          <circle cx="52" cy="86" r="2" fill="#fff9e6"/>
          <circle cx="62" cy="70" r="2.2" fill="#fff9e6"/>
          
          <!-- Right Constellation (Cassiopeia style) -->
          <line x1="178" y1="92" x2="162" y2="76" stroke="rgba(245, 215, 145, 0.5)" stroke-width="0.8"/>
          <line x1="162" y1="76" x2="148" y2="86" stroke="rgba(245, 215, 145, 0.5)" stroke-width="0.8"/>
          <line x1="148" y1="86" x2="138" y2="70" stroke="rgba(245, 215, 145, 0.5)" stroke-width="0.8"/>
          <circle cx="178" cy="92" r="2.2" fill="#fff9e6"/>
          <circle cx="162" cy="76" r="2.5" fill="#fff9e6"/>
          <circle cx="148" cy="86" r="2" fill="#fff9e6"/>
          <circle cx="138" cy="70" r="2.2" fill="#fff9e6"/>
          
          <!-- Top North Star (Radiant Starburst at 12 o'clock) -->
          <path d="M 100 8 L 102.8 17 L 112 20 L 102.8 23 L 100 32 L 97.2 23 L 88 20 L 97.2 17 Z" fill="#fffdf2"/>
          <circle cx="100" cy="20" r="2.2" fill="#ffeaa7"/>
          
          <!-- Stylized mystical clouds bottom-left -->
          <path d="M 16 174 C 14 160, 32 152, 44 158 C 52 149, 72 152, 76 164 C 84 162, 92 172, 86 180 C 78 188, 26 188, 16 174 Z" fill="rgba(42, 20, 68, 0.85)" stroke="rgba(240, 210, 140, 0.5)" stroke-width="0.8"/>
          <!-- Stylized mystical clouds bottom-right -->
          <path d="M 184 174 C 186 160, 168 152, 156 158 C 148 149, 128 152, 124 164 C 116 162, 108 172, 114 180 C 122 188, 174 188, 184 174 Z" fill="rgba(42, 20, 68, 0.85)" stroke="rgba(240, 210, 140, 0.5)" stroke-width="0.8"/>
        </svg>
        <div class="num-dial-core">
          <span class="num-dial-number">${res ? res.lifePathNumber : '✧'}</span>
        </div>
      </div>
    `

    content.innerHTML = `
      <div class="num-mystic-container">
        <!-- Top Title Cartouche -->
        <div class="num-header-cartouche">
          <span class="num-header-star" aria-hidden="true">✦</span>
          <span class="num-header-pill">· 生命靈數館 ·</span>
          <span class="num-header-star" aria-hidden="true">✦</span>
        </div>

        <!-- Center Cosmic Dial -->
        ${cosmicDialSvg}

        ${res ? `
          <!-- Core Trait Pill -->
          <div class="num-traits-pill">
            · ${res.profile.keywords.slice(0, 3).join(' · ')} ·
          </div>

          <!-- Explanation Lead -->
          <p class="num-cosmic-lead">
            你的生命靈數是 <strong>${res.lifePathNumber}</strong>，天生具有${esc(res.profile.keywords[0])}的好奇心，喜歡深入思考、追求理解與成長。你直覺敏銳，常能看見事情的本質，適合在獨處與沉澱中，發現屬於自己的答案。
          </p>

          <!-- 3x3 Nine-Grid Matrix -->
          <div class="num-matrix-section">
            <div class="num-matrix-flanked">
              <div class="num-flank-deco left" aria-hidden="true">
                <span class="deco-line"></span>
                <span class="deco-star">✦</span>
              </div>
              <div class="num-matrix-grid" role="grid" aria-label="生命靈數九宮格能量排列">
                ${matrixHtml}
              </div>
              <div class="num-flank-deco right" aria-hidden="true">
                <span class="deco-star">✦</span>
                <span class="deco-line"></span>
              </div>
            </div>
            <div class="num-formula-sub">算式：${esc(res.formula)}</div>
          </div>

          <!-- Action Buttons -->
          <div class="num-cosmic-actions">
            <button type="button" class="btn num-btn-recalc" data-act="num-recalc">
              <span class="btn-icon">↻</span> 重新計算
            </button>
            <button type="button" class="btn num-btn-return" data-act="market-panel-close">
              <span class="btn-icon">🏪</span> 返回市集
            </button>
          </div>

          <!-- Preserved Detailed Analysis -->
          <div class="num-details-section">
            <article class="num-detail-card">
              <h4 class="num-card-title">🌟 天賦特質與優勢</h4>
              <div class="num-talent-row">
                <span class="num-talent-label">天賦數：</span>
                <div class="num-talent-badges">
                  ${res.talentNumbers.map(tn => `<span class="talent-pill">${tn} 數</span>`).join('')}
                </div>
              </div>
              <ul class="num-strengths-list">
                ${res.profile.strengths.map(s => `<li>✦ ${esc(s)}</li>`).join('')}
              </ul>
              <div class="num-career-callout">
                <b>🌱 適合方向與潛能展現：</b>${esc(res.profile.careerGifts)}
              </div>
            </article>

            <article class="num-detail-card healing">
              <h4 class="num-card-title">💖 天心仙姑療癒私語</h4>
              <p class="num-healing-text">${esc(res.profile.healingMessage)}</p>
            </article>

            <div class="num-consult-wrap">
              <button type="button" class="btn num-btn-consult" data-act="num-consult">
                🔮 預約仙姑深度解讀
              </button>
            </div>
          </div>
        ` : `
          <!-- Input Mode -->
          <div class="num-input-view">
            <div class="num-traits-pill">
              · 探索宇宙生命密碼 ·
            </div>
            <p class="num-cosmic-lead">
              請輸入您的西元出生年月日，探索專屬於您的生命主命數、天賦潛能與九宮格能量星盤。<br>
              <small style="color: rgba(225, 205, 245, 0.7); font-size: 12px; margin-top: 6px; display: inline-block;">所有出生資料僅於本機運算，不公開、不上傳。</small>
            </p>

            <form class="num-calc-form num-mystic-form" novalidate>
              <div class="num-form-group">
                <label class="num-form-label" for="num-birthdate-input">
                  西元出生年月日 (YYYY-MM-DD)
                </label>
                <input type="date" id="num-birthdate-input" class="num-date-input" name="birthdate" min="1800-01-01" max="${esc(getLocalTodayYmd())}" value="${esc(dateVal)}" required />
              </div>
              ${this.numerologyError ? `<div class="num-error" role="alert">⚠️ ${esc(this.numerologyError)}</div>` : ''}
              <div class="num-cosmic-actions">
                <button type="submit" class="btn num-btn-recalc">
                  <span class="btn-icon">✦</span> 計算生命靈數
                </button>
                <button type="button" class="btn num-btn-secondary" data-act="num-prefill" data-date="1996-08-22">
                  帶入範例 (1996-08-22)
                </button>
              </div>
            </form>

            <div class="num-bottom-return">
              <button type="button" class="btn num-btn-return" data-act="market-panel-close">
                <span class="btn-icon">🏪</span> 返回市集
              </button>
            </div>
          </div>
        `}
      </div>
    `
  }

  private handleNumerologySubmit(form: HTMLFormElement): void {
    const input = form.elements.namedItem('birthdate') as HTMLInputElement | null
    const val = input ? input.value.trim() : ''
    if (!val) {
      this.numerologyError = '請輸入出生年月日'
      this.renderNumerologyExperience()
      return
    }
    try {
      const result = calculateNumerology(val)
      this.numerologyDate = result.birthDate
      this.numerologyResult = result
      this.numerologyError = ''
      this.toast(`已完成 ${result.birthDate} 生命靈數排盤！`)
    } catch (err: any) {
      this.numerologyError = err?.message || '計算失敗，請確認日期格式'
    }
    this.renderNumerologyExperience()
  }

  private npcDialogueTimer = 0

  showNpcDialogue(speaker: string, text: string, ms = 4800): void {
    const bar = this.root.querySelector<HTMLElement>('.npc-dialogue-bar')
    if (!bar) return
    // 手機觸控或窄螢幕版：徹底關閉 2D 螢幕遮擋條，僅保留世界空間 3D 頭頂對話泡泡
    if (window.innerWidth <= 640 || document.body.classList.contains('has-touch')) {
      bar.hidden = true
      return
    }
    const nameEl = bar.querySelector<HTMLElement>('.npc-name')
    const textEl = bar.querySelector<HTMLElement>('.npc-text')
    if (nameEl) nameEl.textContent = `【${speaker}】`
    if (textEl) textEl.textContent = `「${text}」`
    bar.hidden = false
    clearTimeout(this.npcDialogueTimer)
    this.npcDialogueTimer = window.setTimeout(() => { bar.hidden = true }, ms)
  }

  toast(text: string, ms = 2600): void {
    const el = this.root.querySelector<HTMLElement>('.toast')!
    el.textContent = text
    el.hidden = false
    clearTimeout(this.toastTimer)
    this.toastTimer = window.setTimeout(() => { el.hidden = true }, ms)
  }

  closePanel(): void {
    const wrap = this.root.querySelector<HTMLElement>('.panel-wrap')
    if (wrap) wrap.hidden = true
  }

  showWishBanner(blessing: WishBlessing, count: number): void {
    const banner = this.root.querySelector<HTMLElement>('.wish-banner')
    if (!banner) return
    banner.innerHTML = `
      <div class="wish-banner-card">
        <button class="wish-banner-close" data-act="wish-close" aria-label="關閉">×</button>
        <div class="wish-banner-head">
          <span class="blessing-badge">【${blessing.categoryName}】祈福圓滿</span>
          <span class="stat-pill">池底願力：<b>${count}</b> 枚</span>
        </div>
        <h3 class="wish-banner-title">${esc(blessing.title)}</h3>
        <p class="wish-banner-prophecy">「${esc(blessing.prophecy)}」</p>
        <div class="wish-banner-actions">
          <button class="btn primary small" data-act="wish-again">🪙 再投一枚</button>
          <button class="btn small" data-act="wish-close">漫步賞蓮</button>
        </div>
      </div>
    `
    banner.hidden = false
  }

  hideWishBanner(): void {
    const banner = this.root.querySelector<HTMLElement>('.wish-banner')
    if (banner) banner.hidden = true
  }

  open(id: PanelId, message = ''): void {
    this.hideWishBanner()
    const wrap = this.root.querySelector<HTMLElement>('.panel-wrap')!
    const body = wrap.querySelector<HTMLElement>('.panel-body')!
    body.innerHTML = this.render(id, message)
    wrap.hidden = false
    this.actions.openPanel()
    body.querySelector<HTMLElement>('textarea, button.primary')?.focus()
  }

  /** 顯示符合玉皇宮視覺風格的「建構中」提示視窗 */
  showUnderConstruction(areaName = '這個區域'): void {
    this.hideWishBanner()
    const wrap = this.root.querySelector<HTMLElement>('.panel-wrap')!
    const body = wrap.querySelector<HTMLElement>('.panel-body')!
    body.innerHTML = `
      <p class="eyebrow">${esc(areaName)}</p>
      <h2>建構中</h2>
      <p class="lead" style="margin:14px 0 16px; font-size:15px; line-height:1.7; color:#503e30;">
        這個區域正在用心整理，暫時不開放參觀。<br>
        歡迎先在玉皇宮走走，敬請期待。
      </p>
      <div class="row" style="margin-top:20px; justify-content:center;">
        <button class="btn primary" data-act="close" style="min-width:120px;">關閉</button>
      </div>
    `
    wrap.hidden = false
    this.actions.openPanel()
    body.querySelector<HTMLElement>('button[data-act="close"]')?.focus()
  }

  /**
   * 市集預覽旗標（已全開放）。
   */
  isOwnerPreviewActive(_hostnameOverride?: string): boolean {
    return true
  }

  private render(id: PanelId, message: string): string {
    const d = this.store.data
    const note = message ? `<p class="result">${esc(message)}</p>` : ''
    switch (id) {
      case 'incense':
        return `<p class="eyebrow">觀世音菩薩主殿</p><h2>上香祈福</h2><p>雙手合十，靜心三息。點燃清香，向觀世音菩薩說出心中的祝願。</p>${note}
          <div class="row"><button class="btn primary" data-ritual="incense">敬上三炷清香</button><button class="btn" data-open="prayer">寫下心願</button></div>`
      case 'prayer':
        return `<p class="eyebrow">大殿外前庭廣場・祈願牆</p><h2>寫下心願</h2><p>心願將懸掛於大殿外前庭廣場祈願牆，也會記入你的祈福紀錄。</p>${note}
          <form class="wish-form"><textarea name="wish" maxlength="120" rows="4" placeholder="例如：願家人平安健康，萬事順心。"></textarea><button class="btn primary" type="submit">送出祈願</button></form>`
      case 'market-portal':
        return `<p class="eyebrow">天心靈光市集</p>
          <h2>踏入靈光時空門</h2>
          <p class="lead" style="margin:14px 0 16px; font-size:15px; line-height:1.7; color:#503e30;">
            穿越東方靈光時空隧道，前往熱鬧祥和的天心靈光市集。<br>
            市集內設有牌卡靈感屋、紫微殿、月光冥想、生命靈數與服務台等精彩攤位。
          </p>
          <div class="row" style="margin-top:20px; justify-content:center; gap:12px;">
            <button class="btn primary" data-act="market-enter" style="min-width:140px;">踏入市集</button>
            <button class="btn" data-act="close" style="min-width:100px;">留在玉皇宮</button>
          </div>`
      case 'unicorn-portal':
        return `<p class="eyebrow">月光森林・獨角獸心安宮</p>
          <h2>🦄 獨角獸聖域時空門</h2>
          <p class="venue-intro" style="margin:14px 0 16px; font-size:15px; line-height:1.7; color:#503e30;">穿越東方靈光星河，前往守護獨角獸心安宮聖域。漫步月光森林、向許願星泉傾訴心事、感受聖壇共鳴，並探索火、水、風三大自然元素領域。</p>
          ${note}
          <div class="row" style="margin-top:20px; justify-content:center; gap:12px; flex-wrap:wrap;">
            <a href="https://luvia0902.github.io/unicorn-sanctuary/" target="_blank" rel="noopener noreferrer" class="btn primary" style="background:linear-gradient(135deg,#8e44ad,#2980b9); border-color:#c39bd3; text-decoration:none; display:inline-flex; align-items:center; gap:6px; font-weight:700; padding:10px 18px; border-radius:8px; color:#fff;">
              <span>✨ 踏入傳送門（前往獨角獸聖域）</span>
            </a>
            <button class="btn" data-act="close" style="min-width:100px;">留在玉皇宮</button>
          </div>`
      case 'offerings':
        return `<p class="eyebrow">虛擬供奉</p><h2>供花・供果・供茶</h2><p>選擇一份心意，供品會出現在主殿供桌上。</p>${note}
          <div class="tiles">${([['flower', '供花', '清香鮮花，敬表虔心'], ['fruit', '供果', '四時鮮果，感恩豐足'], ['tea', '供茶', '一盞清茶，敬奉清心']] as [OfferingId, string, string][])
            .map(([k, n, s]) => `<button class="tile" data-ritual="offer-${k}"><b>${n}</b><span>${s}</span><small>已供 ${d.offerings[k]} 次</small></button>`).join('')}</div>`
      case 'lamps':
        return `<p class="eyebrow">點燈祈福</p><h2>祈福燈區</h2><p>點亮一盞燈，為自己或家人照亮前路。燈火會在宮中持續亮著。</p>${note}
          <div class="tiles">${([['peace', '平安燈', '闔家平安，出入順遂'], ['wealth', '財神燈', '事業穩健，財源有道'], ['study', '文昌燈', '學業精進，考運亨通']] as [LampId, string, string][])
            .map(([k, n, s]) => `<button class="tile ${d.lamps[k] ? 'lit' : ''}" data-ritual="lamp-${k}" ${d.lamps[k] ? 'disabled' : ''}><b>${n}</b><span>${s}</span><small>${d.lamps[k] ? '燈火已明' : '點此點燈'}</small></button>`).join('')}</div>`
      case 'daily-lot': {
        const today = d.dailyLot
        const lot = today && today.day === new Date().toLocaleDateString('sv-SE') ? today : null
        return `<p class="eyebrow">每日一籤</p><h2>每日抽籤</h2><p>每天可抽一支籤，籤詩僅作心靈參考。共 ${LOTS.length} 支籤。</p>${note}
          ${lot ? this.lotCard(lot) : '<div class="row"><button class="btn primary" data-ritual="lottery">搖籤筒・求今日籤</button><button class="btn" data-open="bobei">先擲筊請示</button></div>'}`
      }
      case 'drum':
        return `<p class="eyebrow">鼓樓・暮鼓閣</p><h2>擊鼓鳴志</h2><p>暮鼓晨鐘，收攝心念。大法鼓沉雄悠遠，擊鼓一聲，心定意寧，宏願堅定，聲震十方。</p>${note}
          <div class="row"><button class="btn primary big" data-ritual="drum">咚・鳴鼓振志</button></div>`
      case 'yuhuang':
        return `<p class="eyebrow">後殿・凌霄寶殿</p><h2>朝拜玉皇上帝</h2><p>玄穹高上玉皇大天尊，統御諸天萬界。走到御前合掌俯首朝拜，心誠則靈，祈求闔家安泰、福澤延綿。</p>${note}
          <div class="row"><button class="btn primary" data-ritual="yuhuang">至誠朝拜禮敬</button><button class="btn" data-open="bobei">擲筊請示</button></div>`
      case 'gold-furnace':
        return `<p class="eyebrow">前庭西側・八角金亭</p><h2>化金祈福・添香油</h2><p>八角金亭香火鼎盛，焚化祈福金銀紙入爐，通達上天。信眾參拜圓滿後，可虔心化金或隨喜添香油。</p>${note}
          <div class="tiles">
            <button class="tile" data-gold="祈福壽金"><b>祈福壽金</b><span>祈求闔家安泰，消災除障增福壽</span><small>點此焚化入金亭</small></button>
            <button class="tile" data-gold="五路發財金"><b>五路發財金</b><span>正財偏財廣進，事業百業繁榮</span><small>點此焚化入金亭</small></button>
            <button class="tile" data-gold="祈安補運金"><b>祈安補運金</b><span>補運解厄，逢凶化吉，行事順利</span><small>點此焚化入金亭</small></button>
            <button class="tile" data-gold="添隨喜香油"><b>隨喜添香油</b><span>廣種福田，護持宮廟，同霑法喜</span><small>點此虔誠添奉</small></button>
          </div>`
      case 'bobei': {
        const b = this.lastBobei
        return `<p class="eyebrow">傳統民俗・跋桮</p><h2>擲筊請示神意</h2>
          <p>在心中默念姓名、生辰、住址與所求之事，再行擲筊。筊杯一平一凸為「聖筊」、兩平為「笑筊」、兩凸為「陰筊」。</p>${note}
          <div class="bobei-box">
            <div class="bobei-cups">
              <div class="bobei-cup ${b ? b.cup1 : 'yang'}">${b ? (b.cup1 === 'yang' ? '平 (陽)' : '凸 (陰)') : '平'}</div>
              <div class="bobei-cup ${b ? b.cup2 : 'yin'}">${b ? (b.cup2 === 'yang' ? '平 (陽)' : '凸 (陰)') : '凸'}</div>
            </div>
            <div class="bobei-title">${b ? esc(b.title) : '雙手合捧筊杯'}</div>
            <p class="bobei-desc">${b ? esc(b.desc) : '靜心冥想請示之事後，點擊下方按鈕擲筊。'}</p>
          </div>
          <div class="row"><button class="btn primary big" data-act="toss-bobei">🤲 虔心擲筊</button><button class="btn" data-open="daily-lot">抽今日籤詩</button></div>`
      }
      case 'tiangong':
        return `<p class="eyebrow">前庭天公爐</p><h2>參拜玉皇上帝</h2><p>立於天公爐前，雙手合十，向玉皇上帝敬拜。人物會面向天公爐合掌鞠躬，完成後即可繼續走動。</p>${note}
          <div class="row"><button class="btn primary" data-ritual="tiangong">合掌敬拜</button></div>`
      case 'guanyin-dragon':
        return `<p class="eyebrow">昇龍聖境大平台・Q 版萌系潮玩手辦風金身</p><h2>參拜昇龍觀音</h2>
          <p>五層樓高 Q 版白衣昇龍觀音菩薩，金角白身祥龍盤繞護持、佛光普照，端坐粉紅蓮花寶台之上，神態慈和萌善。面向法相至誠合掌禮敬，祈求風調雨順、消災降福、吉慶安泰。</p>${note}
          <div class="row"><button class="btn primary big" data-ritual="guanyin-dragon">🙏 至誠朝拜昇龍觀音</button><button class="btn" data-open="bobei">擲筊請示</button></div>`
      case 'consult':
        return `<p class="eyebrow">天心仙姑問事亭</p><h2>問事服務介紹</h2>
          <p>天心仙姑問事亭位於前庭左側，是天心仙姑專屬的象棋卜卦與問事服務空間。</p>
          <ul class="info"><li>象棋卜卦：點擊亭內桌上的棋盤即可開始。</li><li>正式問事：採預約方式進行。</li><li>隱私：個人問事內容與卜卦紀錄僅保存在你自己的瀏覽器，不會顯示在公開場景。</li></ul>
          <div class="row"><button class="btn primary" data-open="chess">返回象棋卜卦</button><button class="btn" data-act="contact">正式問事聯絡入口</button></div>
          ${renderServiceSection()}`
      case 'chess': {
        const gua = this.store.currentCrossGua ?? this.store.startCrossGua()
        const renderSlot = (pos: ChessPos) => {
          const slot = gua.slots[pos]
          const meta = POS_META[pos]
          if (slot.revealed) {
            return `
              <div class="chess-slot-cell ${pos}">
                <span class="slot-pos-label">${meta.label}</span>
                <div class="piece revealed ${slot.piece.color}" title="${meta.label}：${slot.piece.name}">${slot.piece.name}</div>
                <span class="slot-aspect-tag">${meta.aspect}</span>
              </div>
            `
          }
          return `
            <div class="chess-slot-cell ${pos}">
              <span class="slot-pos-label">${meta.label}</span>
              <button type="button" class="piece unrevealed pulse" data-flip-pos="${pos}" title="點擊翻開 ${meta.label}">
                <span class="piece-back-inner">仙</span>
              </button>
              <span class="slot-aspect-tag flip-hint">點擊翻開</span>
            </div>
          `
        }

        const levelBadgeClass: Record<string, string> = {
          大吉: 'badge-grand-luck',
          吉: 'badge-luck',
          平: 'badge-fair',
          守中: 'badge-guard',
          需慎: 'badge-caution',
        }
        const badgeClass = levelBadgeClass[gua.level] || 'badge-luck'

        const posIndexNames = ['中宮・主位', '左方・客方', '右方・主方', '上方・天時', '下方・地利']

        const formationNames = gua.analysis.formations.map(f => f.name)
        const formationsHtml = `
          <div class="formation-item formation-lock-card">
            ${formationNames.length > 0
              ? `<div class="formation-tags-row">${formationNames.map(n => `<span class="formation-name-chip">🔮 ${esc(n)}</span>`).join('')}</div>`
              : `<div class="formation-tags-row"><span class="formation-name-chip">🔮 ${esc(gua.patternName)}</span></div>`
            }
            <p class="formation-lock-desc">
              ${formationNames.length > 0
                ? `此卦顯現【${esc(formationNames.join('・'))}】之象，格局背後的深層因果、流時轉折與化解做法，需結合您的實際處境細緻拆解。`
                : `此卦呈【${esc(gua.patternName)}】之勢，深層脈絡與可行方向需結合您的實際處境細緻拆解。`
              }
            </p>
            <div class="formation-lock-actions">
              <button type="button" class="btn small primary" data-act="open-services">✨ 預約天心仙姑 LINE 一對一詳解</button>
            </div>
          </div>
        `

        const recordsHtml = gua.analysis.records.length > 0
          ? `
            <details class="chess-records-details">
              <summary>查看十字吃子捕捉明細（共 ${gua.analysis.records.length} 筆）</summary>
              <div class="records-content">
                <ul class="records-list">
                  ${gua.analysis.records.map(r => `
                    <li class="${r.isGain ? 'record-gain' : 'record-loss'}">
                      <span class="record-badge">${r.isGain ? '收獲' : '付出'}</span>
                      <b>${posIndexNames[r.attackerPos]} [${esc(r.attacker.character)}]</b> 捕捉 <b>${posIndexNames[r.targetPos]} [${esc(r.target.character)}]</b>
                      <span class="record-score">${r.isGain ? '+' : '-'}${r.score}分</span>
                    </li>
                  `).join('')}
                </ul>
              </div>
            </details>
          `
          : ''

        const resultCard = gua.allRevealed ? `
          <div class="chess-result-box">
            <div class="result-head">
              <span class="result-level-badge ${badgeClass}">${gua.level}</span>
              <h3 class="result-pattern-name">${esc(gua.patternName)}</h3>
            </div>

            <div class="result-score-bar">
              <div class="score-item score-gain">
                <span class="score-label">收獲</span>
                <b class="score-val">${gua.analysis.gains}</b>
                <span class="score-unit">分</span>
              </div>
              <span class="score-sym">${gua.analysis.compareSymbol}</span>
              <div class="score-item score-loss">
                <span class="score-label">付出</span>
                <b class="score-val">${gua.analysis.losses}</b>
                <span class="score-unit">分</span>
              </div>
              <div class="score-badges">
                ${gua.analysis.hasGoodFriends ? '<span class="score-tag badge-friend">好朋友格・逐筆減半</span>' : ''}
                ${gua.analysis.protectedColor !== null ? `<span class="score-tag badge-protect">護身免吃・${gua.analysis.protectedColor ? '紅方' : '黑方'}受庇佑</span>` : ''}
              </div>
            </div>

            <div class="result-formations-section">
              <h4 class="section-title">仙姑格局感應</h4>
              ${formationsHtml}
            </div>

            <div class="result-summary-section">
              <div class="advice-line"><b>仙姑指點心法：</b>${esc(gua.advice)}</div>
            </div>

            ${recordsHtml}

            <div class="result-pos-grid">
              <div class="pos-item center-item">
                <span class="pos-badge">中宮・本質</span>
                <p>${esc(gua.posInterpretations.center)}</p>
              </div>
              <div class="pos-item">
                <span class="pos-badge">上方・天時</span>
                <p>${esc(gua.posInterpretations.top)}</p>
              </div>
              <div class="pos-item">
                <span class="pos-badge">下方・地利</span>
                <p>${esc(gua.posInterpretations.bottom)}</p>
              </div>
              <div class="pos-item">
                <span class="pos-badge">左方・客方</span>
                <p>${esc(gua.posInterpretations.left)}</p>
              </div>
              <div class="pos-item">
                <span class="pos-badge">右方・主方</span>
                <p>${esc(gua.posInterpretations.right)}</p>
              </div>
            </div>
            <div class="result-copy-row">
              <button type="button" class="btn-copy-gua" data-act="copy-gua">📋 一鍵複製卦象摘要（貼給 LINE 解卦）</button>
            </div>
            <div class="result-save-hint">✨ 卦象摘要（格局、收獲／付出、五枚棋子與仙姑指點心法）已存入本機「祈福紀錄」（最多保留 ${MAX_RECORDS} 筆，完整格局詳解請複製或匯出備份）</div>
          </div>
        ` : `
          <div class="chess-prompt-box">
            <p class="chess-prompt-text">
              心中默想所求之事（工作、感情、健康、轉職或當前抉擇），<br>請以誠敬之心，依序親手<b>點擊翻開</b>上方十字星位中的五枚棋子。
            </p>
            <div class="chess-flip-counter">
              當前進度：已翻開 <b>${gua.revealedCount}</b> / 5 顆
            </div>
          </div>
        `

        return `
          <p class="eyebrow">天心仙姑問事亭・象棋神卦</p>
          <h2>十字五星排卦</h2>
          ${note}
          <div class="chess-cross-board">
            <div class="cross-row top-row">
              ${renderSlot('top')}
            </div>
            <div class="cross-row mid-row">
              ${renderSlot('left')}
              ${renderSlot('center')}
              ${renderSlot('right')}
            </div>
            <div class="cross-row bottom-row">
              ${renderSlot('bottom')}
            </div>
          </div>
          ${resultCard}
          <div class="row">
            <button type="button" class="btn" data-chess-act="restart">重新洗牌排卦</button>
            <button type="button" class="btn" data-open="consult">問事服務介紹</button>
            <button type="button" class="btn" data-act="contact">正式問事聯絡入口</button>
          </div>
          ${renderServiceSection()}
          ${renderDisclaimerStrip()}
        `
      }
      case 'bell':
        return `<p class="eyebrow">祈福鐘</p><h2>鳴鐘</h2><p>鐘聲悠遠，願祝福隨聲遠播。</p>${note}<button class="btn primary big" data-ritual="bell">鳴鐘祈願</button>`
      case 'wishing-pool': {
        const catList: { id: WishCategory; name: string; icon: string; desc: string }[] = [
          { id: 'peace', name: '平安健康', icon: '🌸', desc: '身心康泰・無病無災' },
          { id: 'career', name: '事業亨通', icon: '💼', desc: '宏圖大展・步步高升' },
          { id: 'love', name: '廣結良緣', icon: '💖', desc: '良緣天成・貴人相隨' },
          { id: 'wealth', name: '財運興旺', icon: '💰', desc: '五路納吉・財源廣進' },
          { id: 'study', name: '金榜題名', icon: '🎓', desc: '魁星高照・才思敏捷' },
        ]
        const catButtons = catList.map(c => `
          <button type="button" class="wish-cat-btn ${this.selectedWishCategory === c.id ? 'active' : ''}" data-wish-cat="${c.id}">
            <span class="cat-icon">${c.icon}</span>
            <b class="cat-name">${c.name}</b>
            <span class="cat-desc">${c.desc}</span>
          </button>
        `).join('')

        const blessingCard = this.lastWishBlessing ? `
          <div class="wish-blessing-card">
            <span class="blessing-badge">【${this.lastWishBlessing.categoryName}】祈福圓滿</span>
            <h3 class="blessing-title">${esc(this.lastWishBlessing.title)}</h3>
            <p class="blessing-prophecy">「${esc(this.lastWishBlessing.prophecy)}」</p>
            <div class="blessing-foot">✨ 銅錢入水，漣漪四溢・神明垂慈，心誠則靈</div>
          </div>
        ` : ''

        return `
          <p class="eyebrow">前庭東側・蓮花許願池</p>
          <h2>投一枚祈福銅錢</h2>
          <p>默念心中所求，選擇祈福主題或輸入心願，將祈福銅錢擲向池心聚寶金蓮台。</p>
          ${note}
          ${blessingCard}
          <div class="wish-section-title">選擇祈願主題：</div>
          <div class="wish-cat-grid">${catButtons}</div>
          <div class="wish-custom-row">
            <input type="text" class="wish-custom-input" placeholder="可填寫具體祈願（選填，例如：家人平安順遂）" maxlength="36" value="${esc(this.customWishInput)}" />
          </div>
          <div class="wish-action-bar">
            <div class="stat">池中已集 <b>${d.coins}</b> 枚願力銅錢</div>
            <button class="btn primary big wish-toss-btn" data-ritual="coin">🪙 誠心投幣許願</button>
          </div>
        `
      }
      case 'prayer-wall': {
        const mine = d.wishes.map(w => `<li class="mine"><p>${esc(w.text)}</p><small>${formatRecordDate(w.at)}・我的祈願</small></li>`).join('')
        const sample = SAMPLE_WISHES.map(w => `<li><p>${w}</p><small>示例祈願</small></li>`).join('')
        return `<p class="eyebrow">大殿外前庭廣場・祈願牆</p><h2>一念善願</h2><p>此牆坐落於大殿外前庭廣場東側，展示善信在此留駐的真誠祝願。</p>${note}
          <ul class="wall">${mine}${sample}</ul><button class="btn primary" data-open="prayer">寫下新的心願</button>`
      }
      case 'cushion':
        return `<p class="eyebrow">觀世音菩薩主殿</p><h2>觀音拜墊・跪拜祈福</h2><p>於觀世音菩薩前虔誠跪拜，靜心默念心願，願菩薩慈悲護佑，平安吉祥，福慧圓滿。</p>${note}
          <div class="row"><button class="btn primary" data-act="cushion-pray">立即跪拜祈福</button></div>`
      case 'sky-lantern':
        return `<p class="eyebrow">天心仙姑問事亭旁・祈福天燈坪</p><h2>天燈祈福・祈願升空</h2><p>相傳孔明燈乘風而上，上達天聽。於天心仙姑旁點燃祈福天燈，讓微光照亮心願，隨風冉冉升入星空，祈願天心指引迷津，平安順遂、萬事如意。</p>${note}
          <div class="row"><button class="btn primary" data-act="sky-lantern-pray">立即點燃天燈</button></div>`
      case 'records': {
        const rows = d.records.map(r => `<li><b>${esc(r.action)}</b><span>${esc(r.detail)}</span><small>${formatRecordDate(r.at)}</small></li>`).join('')
        const hasRecords = d.records.length > 0
        return `<p class="eyebrow">祈福紀錄</p><h2>參拜足跡</h2>
          <p>共 ${d.records.length} / ${MAX_RECORDS} 筆紀錄，保存在此瀏覽器中。</p>
          <div class="records-storage-notice">⚠️ 清除瀏覽器資料、使用無痕模式或更換裝置將無法保留紀錄，最多保留 ${MAX_RECORDS} 筆（超過將自動移除最舊紀錄）。重要卦象建議隨時複製或匯出備份。</div>
          <div class="records-export-bar">
            <button type="button" class="btn small" data-act="records-copy" ${hasRecords ? '' : 'disabled'}>📋 複製全部紀錄</button>
            <button type="button" class="btn small" data-act="records-export-txt" ${hasRecords ? '' : 'disabled'}>📄 匯出文字 (.txt)</button>
            <button type="button" class="btn small" data-act="records-export-json">💾 備份 JSON (.json)</button>
          </div>
          ${note}
          <ul class="records">${rows || '<li class="empty">尚無紀錄。走到香爐前上香，開始今日的參拜吧。</li>'}</ul>`
      }
    }
  }

  lotCard(lot: { number: number; title: string; text: string; advice: string }): string {
    return `<div class="lot"><span class="lot-no">第 ${lot.number} 籤</span><h3>${esc(lot.title)}</h3><p>${esc(lot.text)}</p><p class="advice">${esc(lot.advice)}</p><small>今日已求籤，明日可再抽。</small></div>`
  }


  private setOverlay(selector: string, open: boolean): void {
    const el = this.root.querySelector<HTMLElement>(selector)
    if (el) el.hidden = !open
  }

  private copyText(text: string, okMsg: string): void {
    const fallback = () => {
      try {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.setAttribute('readonly', '')
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(ta)
        this.toast(ok ? okMsg : '瀏覽器不支援自動複製，請改用匯出功能')
      } catch {
        this.toast('瀏覽器不支援自動複製，請改用匯出功能')
      }
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => this.toast(okMsg), fallback)
    } else {
      fallback()
    }
  }

  private downloadTextFile(filename: string, content: string, mime: string): void {
    try {
      const blob = new Blob([content], { type: mime })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      this.toast('檔案匯出失敗，請改用「複製全部紀錄」')
    }
  }

  private onClick(e: MouseEvent): void {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (!t) {
      const target = e.target as HTMLElement
      if (target.matches('[data-qr-lightbox], [data-legal-modal], [data-service-modal]')) {
        e.stopPropagation()
        target.hidden = true
        return
      }
      if (target.classList.contains('panel-wrap')) {
        e.preventDefault()
        e.stopPropagation()
        this.closePanel()
        this.actions.closePanel()
        return
      }
      if (target.classList.contains('market-panel-wrap')) {
        e.preventDefault()
        e.stopPropagation()
        this.closeMarketPanel()
        window.dispatchEvent(new CustomEvent('market:close-panel'))
        return
      }
      return
    }
    e.stopPropagation()
    const act = t.dataset.act
    if (act === 'hud-menu-toggle') {
      this.setMobileMenuExpanded(!this.mobileMenuExpanded)
      return
    }
    if (t.closest('.hud-buttons')) {
      this.collapseMobileMenu()
    }
    if (act === 'begin') this.actions.begin()
    else if (act === 'enter') this.actions.enter()
    else if (act === 'resume') this.actions.resume()
    else if (act === 'close') { e.preventDefault(); this.closePanel(); this.actions.closePanel() }
    else if (act === 'explore') this.actions.explore()
    else if (act === 'exit') this.actions.exitExplore()
    else if (act === 'guide-cancel') this.actions.cancelGuide()
    else if (act === 'wish-again') { e.preventDefault(); this.hideWishBanner(); this.actions.ritual('coin') }
    else if (act === 'wish-close') { e.preventDefault(); this.hideWishBanner() }
    else if (act === 'interact') window.dispatchEvent(new CustomEvent('temple:interact-touch'))
    else if (act === 'return-temple') {
      this.collapseMobileMenu()
      this.closePanel()
      window.dispatchEvent(new CustomEvent('market:interact', { detail: 'return-temple' }))
    }
    else if (act === 'market-enter') {
      this.collapseMobileMenu()
      this.closePanel()
      this.toast('天心靈光市集目前暫不對外開放。')
    }
    else if (act === 'avatar-switcher-toggle') {
      const switcher = this.root.querySelector<HTMLElement>('[data-avatar-switcher]')
      const menu = switcher?.querySelector<HTMLElement>('.dev-avatar-menu')
      const btn = switcher?.querySelector<HTMLElement>('.dev-avatar-toggle')
      if (menu && btn) {
        const nextHidden = !menu.hidden
        menu.hidden = nextHidden
        btn.setAttribute('aria-expanded', String(!nextHidden))
      }
    }
    else if (act === 'avatar-form-select') {
      const form = t.dataset.avatarForm as AvatarForm | undefined
      if (form) {
        this.actions.setAvatarForm?.(form)
        const meta = AVATAR_FORM_OPTIONS.find(o => o.id === form)
        const curEl = this.root.querySelector<HTMLElement>('[data-avatar-current]')
        if (curEl && meta) curEl.textContent = `${meta.icon} ${meta.label}`
        for (const optBtn of this.root.querySelectorAll<HTMLElement>('[data-act="avatar-form-select"]')) {
          optBtn.classList.toggle('is-active', optBtn.dataset.avatarForm === form)
        }
        const menu = this.root.querySelector<HTMLElement>('[data-avatar-switcher] .dev-avatar-menu')
        const btn = this.root.querySelector<HTMLElement>('[data-act="avatar-switcher-toggle"]')
        if (menu) menu.hidden = true
        if (btn) btn.setAttribute('aria-expanded', 'false')
      }
    }
    else if (act === 'unicorn-enter') {
      this.collapseMobileMenu()
      this.toast('獨角獸聖域目前暫不對外開放。')
    }
    else if (act === 'open-pavilion-webgpu') {
      this.openWebGPUPavilionOverlay()
    }
    else if (act === 'market-walk') {
      const targetId = t.dataset.marketTarget
      if (targetId) window.dispatchEvent(new CustomEvent('market:walk-to', { detail: targetId }))
    }
    else if (act === 'market-cam') {
      const dir = t.dataset.marketCam
      if (dir) window.dispatchEvent(new CustomEvent('market:camera', { detail: dir }))
    }
    else if (act === 'market-panel-close') {
      this.closeMarketPanel()
      window.dispatchEvent(new CustomEvent('market:close-panel'))
    }
    else if (act === 'market-open-venue') {
      const id = t.dataset.marketTarget as MarketVenueId | undefined
      const marketVenues: MarketVenueId[] = ['human-design-hall', 'birth-chart-hall', 'card-house', 'moon-meditation', 'chess-guide', 'life-numerology']
      if (id && marketVenues.includes(id)) {
        this.openMarketPanel(id)
        this.toast(`已開啟「${this.currentMarketVenue === id ? '市集工具' : id}」`)
      }
    }
    else if (act === 'market-ziwei') {
      this.openMarketPanel('birth-chart-hall')
    }
    else if (act === 'market-human-design') {
      this.openMarketPanel('human-design-hall')
    }
    else if (act === 'market-cards') void this.openCardExperience()
    else if (act === 'market-meditation') this.openMeditationExperience()
    else if (act === 'market-birth-tab') {
      const tab = t.dataset.tab as 'ziwei' | 'human-design'
      if (tab === 'human-design') this.openMarketPanel('human-design-hall')
      else if (tab === 'ziwei') this.openMarketPanel('birth-chart-hall')
    }
    else if (act === 'hd-save') void this.saveHumanDesign()
    else if (act === 'hd-clear') void this.clearHumanDesign()
    else if (act === 'hd-preview-open') {
      if (this.humanDesignPreviewUrl) {
        this.humanDesignPreviewOpen = true
        this.syncHdPreviewPortal()
      }
    }
    else if (act === 'hd-preview-close' || act === 'hd-preview-backdrop') {
      this.humanDesignPreviewOpen = false
      this.syncHdPreviewPortal()
    }
    else if (act === 'market-chess-flip-all') {
      const positions: ChessPos[] = ['center', 'left', 'right', 'top', 'bottom']
      positions.forEach(p => this.store.revealCrossPiece(p))
      this.renderMarketChessExperience()
      this.toast('已一鍵翻開五方星位！')
    }
    else if (act === 'market-chess-restart') {
      this.store.startCrossGua()
      this.renderMarketChessExperience()
      this.toast('已重新排卦，請翻開棋子。')
    }
    else if (act === 'market-chess-copy') {
      const gua = this.store.currentCrossGua
      if (!gua || !gua.allRevealed) { this.toast('請先翻開全部 5 顆棋子'); return }
      this.copyText(formatCrossGuaShareText(gua), '已複製卦象摘要，可直接貼給天心仙姑 LINE 解卦')
    }
    else if (act === 'service-memo-save') {
      const input = this.root.querySelector<HTMLTextAreaElement>('.ro-memo-input')
      this.saveServiceDeskMemo(input?.value ?? '')
      this.renderServiceDeskExperience()
    }
    else if (act === 'service-memo-clear') {
      this.clearServiceDeskMemo()
      this.renderServiceDeskExperience()
    }
    else if (act === 'num-recalc') {
      this.numerologyResult = null
      this.numerologyError = ''
      this.renderNumerologyExperience()
    }
    else if (act === 'num-prefill') {
      const d = t.dataset.date || '1996-08-22'
      this.numerologyDate = d
      this.numerologyResult = null
      this.numerologyError = ''
      this.toast(`已填入範例生日 ${d}，請點擊「計算生命靈數」`)
      this.renderNumerologyExperience()
    }
    else if (act === 'num-consult') {
      this.toast('已為您記錄預約諮詢意向！可至「市集服務台」或天心宮官方 LINE 洽詢仙姑深度解讀。')
    }
    else if (act === 'card-mode') {
      const nextMode = t.dataset.cardMode === 'daily' ? 'daily' : 'spread'
      if (nextMode !== this.cardMode) this.cancelCardDrawAnimation()
      this.cardMode = nextMode
      this.renderCardExperience()
    }
    else if (act === 'card-select-topic') {
      if (this.cardDrawing) return
      const nextTopic = (t.dataset.cardTopic as CardTopic) || 'work'
      if (nextTopic !== this.cardSelectedTopic) {
        if (this.cardSpread) {
          this.cardSpread = null
          this.cardTopicChangedNotice = `已切換主題為「${TOPIC_LABELS[nextTopic]}」，已清空上一輪牌組，請點擊「抽取三張牌」為新主題抽牌。`
        } else {
          this.cardTopicChangedNotice = ''
        }
        this.cardSelectedTopic = nextTopic
      }
      this.renderCardExperience()
    }
    else if (act === 'hd-tz-use-auto') {
      const detected = this.hdEngineMod?.resolveCityTimeZone(this.humanDesignDraft.country, this.humanDesignDraft.city) ?? null
      if (detected) {
        this.humanDesignDraft.timeZone = detected
        this.humanDesignTzMode = 'auto'
      } else {
        this.humanDesignDraft.timeZone = ''
        this.humanDesignTzMode = 'unconfirmed'
      }
      this.humanDesignTzConflict = ''
      this.humanDesignDraft.utcOffsetMinutes = undefined
      this.refreshAmbiguousDstChoices()
      this.renderHumanDesignExperience()
    }
    else if (act === 'hd-tz-keep-manual') {
      this.humanDesignTzMode = this.humanDesignDraft.timeZone ? 'manual' : 'unconfirmed'
      this.humanDesignTzConflict = ''
      this.refreshAmbiguousDstChoices()
      this.renderHumanDesignExperience()
    }
    else if (act === 'card-draw-spread') this.drawCardSpread((t.dataset.cardTopic as CardTopic) || this.cardSelectedTopic || 'inner-state')
    else if (act === 'card-save-note') void this.saveCardNote()
    else if (act === 'card-clear-notes') void this.clearCardNotes()
    else if (act === 'meditation-start') this.startMeditation()
    else if (act === 'meditation-stop') this.stopMeditation()
    else if (act === 'meditation-ambient') {
      this.meditationAmbient = this.actions.toggleMeditationAmbient()
      this.renderMeditationExperience()
    }
    else if (act === 'ziwei-close') {
      this.closeZiweiPanel()
      window.dispatchEvent(new CustomEvent('market:close-panel'))
    }
    else if (act === 'ziwei-save') void this.saveZiwei()
    else if (act === 'ziwei-clear' || act === 'ziwei-clear-confirm') void this.clearZiwei()
    else if (act === 'ziwei-clear-ask') {
      this.ziweiConfirmClearAll = true
      if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
      else this.renderZiweiPanel()
    }
    else if (act === 'ziwei-clear-cancel') {
      this.ziweiConfirmClearAll = false
      if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
      else this.renderZiweiPanel()
    }
    else if (act === 'ziwei-toggle-saved') {
      this.ziweiSavedListOpen = !this.ziweiSavedListOpen
      this.ziweiConfirmDeleteId = ''
      if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
      else this.renderZiweiPanel()
    }
    else if (act === 'ziwei-load-saved') {
      const id = t.dataset.id || ''
      const rec = this.ziweiSavedRecords.find(r => r.id === id)
      if (rec) {
        const recIsDemo = Boolean(rec.isDemo || rec.input?.isDemo)
        this.ziweiIsDemo = recIsDemo
        this.ziweiInput = { ...rec.input, isDemo: recIsDemo }
        this.ziweiGenderDraft = rec.input.gender
        this.ziweiChart = rec.chart
        this.ziweiError = ''
        if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
        else this.renderZiweiPanel()
        this.toast(`已載入命盤「${rec.label || '未命名命盤'}」${recIsDemo ? '（示範資料）' : ''}。`)
        this.root.querySelector<HTMLElement>('.ziwei-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }
    else if (act === 'ziwei-confirm-personal') {
      const form = this.root.querySelector<HTMLFormElement>('.ziwei-form')
      if (form) {
        const fd = new FormData(form)
        const d = String(fd.get('date') ?? '')
        const tm = String(fd.get('time') ?? '')
        const tu = fd.get('timeUnknown') === 'on'
        if (d === '2000-08-16' && !tu && tm === '04:30') {
          this.ziweiError = '出生日期與時間仍為示範預設值（2000-08-16 04:30），請先修改為您本人的出生日期與時間，或點擊「清空示範並改填本人資料」。'
          if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
          else this.renderZiweiPanel()
          const dateEl = this.root.querySelector<HTMLElement>('.ziwei-form input[name="date"]')
          dateEl?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          dateEl?.focus()
          return
        }
      }
      this.ziweiIsDemo = false
      if (this.ziweiInput) this.ziweiInput = { ...this.ziweiInput, isDemo: false }
      this.ziweiError = ''
      if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
      else this.renderZiweiPanel()
      this.toast('已確認為本人出生資料，解除示範標示。')
    }
    else if (act === 'ziwei-delete-ask') {
      this.ziweiConfirmDeleteId = t.dataset.id || ''
      if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
      else this.renderZiweiPanel()
    }
    else if (act === 'ziwei-delete-cancel') {
      this.ziweiConfirmDeleteId = ''
      if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
      else this.renderZiweiPanel()
    }
    else if (act === 'ziwei-delete-confirm') {
      const id = t.dataset.id || ''
      if (id) {
        void import('../game/ziwei-storage').then(({ deleteZiweiChart }) => {
          this.ziweiSavedRecords = deleteZiweiChart(id)
          this.ziweiSavedCount = this.ziweiSavedRecords.length
          this.ziweiConfirmDeleteId = ''
          if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
          else this.renderZiweiPanel()
          this.toast('已刪除該筆命盤紀錄。')
        })
      }
    }
    else if (act === 'ziwei-view-mode') {
      this.ziweiViewModeUserSet = true
      this.ziweiViewMode = t.dataset.view === 'cards' ? 'cards' : 'traditional'
      if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
      else this.renderZiweiPanel()
    }
    else if (act === 'ziwei-fill-demo') {
      this.ziweiIsDemo = true
      this.ziweiGenderDraft = 'female'
      this.ziweiInput = {
        alias: '範例示範（非本人）',
        date: '2000-08-16',
        time: '04:30',
        timeUnknown: false,
        country: '台灣',
        city: '台北市',
        gender: 'female',
        isDemo: true,
      }
      this.ziweiChart = null
      this.ziweiError = ''
      if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
      else this.renderZiweiPanel()
      this.toast('已帶入示範資料（非個人資料），請確認或修改後再排盤。')
    }
    else if (act === 'ziwei-reset') {
      this.ziweiInput = null
      this.ziweiGenderDraft = ''
      this.ziweiChart = null
      this.ziweiError = ''
      this.ziweiIsDemo = false
      if (this.currentMarketVenue === 'birth-chart-hall') this.renderBirthChartExperience()
      else this.renderZiweiPanel()
    }
    else if (act === 'ziwei-scroll-form') {
      this.root.querySelector<HTMLElement>('.ziwei-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    else if (act === 'ziwei-preset') {
      const presetKey = t.dataset.preset || ''
      this.handleZiweiPreset(presetKey)
    }
    else if (act === 'ziwei-select-palace') {
      const palaceName = t.dataset.palace || ''
      if (palaceName) this.handleSelectPalace(palaceName)
    }
    else if (act === 'ziwei-transit-today') {
      const today = getLocalTodayYmd()
      this.handleTransitDateChange(today)
    }
    else if (act === 'ziwei-transit-scope') {
      const scope = t.dataset.scope as 'yearly' | 'monthly' | 'daily'
      if (scope) this.handleTransitScope(scope)
    }
    else if (act === 'market-chess') {
      this.openMarketChessExperience()
    }
    else if (act === 'cushion-pray') { e.preventDefault(); this.closePanel(); this.actions.closePanel(); window.dispatchEvent(new CustomEvent('temple:interact', { detail: 'cushion' })) }
    else if (act === 'sky-lantern-pray') { e.preventDefault(); this.closePanel(); this.actions.closePanel(); window.dispatchEvent(new CustomEvent('temple:interact', { detail: 'sky-lantern' })) }
    else if (act === 'contact') window.open(LINE_OFFICIAL_URL, '_blank', 'noopener,noreferrer')
    else if (act === 'go-home') {
      this.closePanel()
      const m = this.root.querySelector<HTMLElement>('.map')
      if (m) m.hidden = true
      this.actions.goHome?.()
      this.show('title')
    }
    else if (act === 'open-services') this.setOverlay('[data-service-modal]', true)
    else if (act === 'services-close') this.setOverlay('[data-service-modal]', false)
    else if (act === 'open-legal') this.setOverlay('[data-legal-modal]', true)
    else if (act === 'legal-close') this.setOverlay('[data-legal-modal]', false)
    else if (act === 'qr-zoom') this.setOverlay('[data-qr-lightbox]', true)
    else if (act === 'qr-close') this.setOverlay('[data-qr-lightbox]', false)
    else if (act === 'copy-gua') {
      const gua = this.store.currentCrossGua
      if (!gua || !gua.allRevealed) { this.toast('請先翻開全部 5 顆棋子'); return }
      this.copyText(formatCrossGuaShareText(gua), '已複製卦象摘要，可直接貼給天心仙姑 LINE 解卦')
    }
    else if (act === 'records-copy') {
      this.copyText(formatRecordsAsText(this.store.data.records), '已複製全部祈福與卜卦紀錄')
    }
    else if (act === 'records-export-txt') {
      const day = new Date().toISOString().slice(0, 10)
      this.downloadTextFile(`天心仙姑-祈福與卜卦紀錄-${day}.txt`, formatRecordsAsText(this.store.data.records), 'text/plain;charset=utf-8')
      this.toast('已下載文字紀錄檔 (.txt)')
    }
    else if (act === 'records-export-json') {
      const day = new Date().toISOString().slice(0, 10)
      this.downloadTextFile(`天心仙姑-完整備份-${day}.json`, exportTempleBackupJson(this.store.data), 'application/json;charset=utf-8')
      this.toast('已下載完整 JSON 備份檔 (.json)')
    }
    else if (act === 'map') { const m = this.root.querySelector<HTMLElement>('.map')!; m.hidden = !m.hidden }
    else if (act === 'music') {
      const state = this.actions.toggleMusic()
      this.setMusicState(state.playing, state.chantCount)
      if (!state.playing) {
        this.toast('已將背景音樂靜音。')
      } else {
        this.toast(`已開啟綠度母梵唱（第 ${state.chantCount || 1}/12 遍），梵音悠揚，心靈安寧。`)
      }
    }
    else if (act === 'time') {
      const cycle: TimeSetting[] = ['auto', 'day', 'dusk', 'night', 'dawn']
      const next = cycle[(cycle.indexOf(this.currentTimeSetting) + 1) % cycle.length]
      this.currentTimeSetting = next
      const lunar = getLunarPhaseInfo()
      if (next === 'auto') {
        this.currentEffectiveTime = getRealWorldTimeOfDay().mode
        t.textContent = `⏰ 現實 (${getEffectiveTimeLabel(this.currentEffectiveTime)})`
        this.actions.time('auto')
        const nightExtra = this.currentEffectiveTime === 'night' ? `（現為深山星空・${lunar.name}）` : ''
        this.toast(`已切換為「現實時間同步」${nightExtra}：場景天象自動隨現實清晨、白天、黃昏與夜晚即時變換。`)
      } else {
        this.currentEffectiveTime = next
        t.textContent = getEffectiveTimeLabel(next)
        this.actions.time(next)
        const toasts: Record<TimeOfDay, string> = {
          day: '已切換為「白天（晴空）」時段，旭日當空，光耀萬山。',
          dusk: '已切換為「黃昏（夕陽）」時段，落日熔金，晚霞漫天。',
          night: `已切換為「夜晚（夜間）」時段：深山夜空寧靜澄澈、星月相映，今夜天象為「${lunar.name}」(${lunar.description})，宮燈齊明。`,
          dawn: '已切換為「清晨（晨曦）」時段，紫氣東來，初陽晨曦與曉星相映。',
        }
        this.toast(toasts[next])
      }
    }
    else if (act === 'toss-bobei') {
      const r = Math.random()
      if (r < 0.5) {
        this.lastBobei = {
          title: '【聖 筊】（允筊）',
          desc: '神明贊同欣允，所求大吉可行。心念端正，宏願必成。',
          cup1: 'yang',
          cup2: 'yin',
        }
      } else if (r < 0.75) {
        this.lastBobei = {
          title: '【笑 筊】',
          desc: '神明微笑不語。機緣未定、或是信眾心中早已明白答案，無須猶豫。',
          cup1: 'yang',
          cup2: 'yang',
        }
      } else {
        this.lastBobei = {
          title: '【陰 筊】（怒筊）',
          desc: '神明暫未贊同。時機未臻成熟，不可躁進，宜靜候佳期、多積福德。',
          cup1: 'yin',
          cup2: 'yin',
        }
      }
      this.store.divineBobei(this.lastBobei.title, this.lastBobei.desc)
      this.actions.ritual('bobei')
      this.open('bobei', `${this.lastBobei.title}：${this.lastBobei.desc}`)
    }
    if (t.dataset.wishCat) {
      this.selectedWishCategory = t.dataset.wishCat as WishCategory
      for (const btn of this.root.querySelectorAll<HTMLElement>('[data-wish-cat]')) {
        btn.classList.toggle('active', btn.dataset.wishCat === this.selectedWishCategory)
      }
    }
    if (t.dataset.gold) {
      const gold = t.dataset.gold
      this.store.burnGold(gold)
      this.actions.ritual('gold-furnace')
      this.open('gold-furnace', `「${gold}」已虔化入八角金亭，化吉納祥，福澤深遠！`)
    }
    if (t.dataset.char) { this.actions.choose(t.dataset.char as CharacterId); this.refreshCharacter() }
    if (t.dataset.open) this.open(t.dataset.open as PanelId)
    if (t.dataset.go) { this.root.querySelector<HTMLElement>('.map')!.hidden = true; this.actions.travel(t.dataset.go as ShrinePointId) }
    if (t.dataset.ritual) {
      e.preventDefault()
      if (t.dataset.ritual === 'coin') {
        const input = this.root.querySelector<HTMLInputElement>('.wish-custom-input')
        if (input) this.customWishInput = input.value.trim()
        this.closePanel()
        this.actions.closePanel()
      }
      this.actions.ritual(t.dataset.ritual)
    }
    if (t.dataset.flipPos) {
      e.preventDefault()
      const pos = t.dataset.flipPos as ChessPos
      const updated = this.store.revealCrossPiece(pos)
      this.actions.ritual('chess')
      if (updated.allRevealed) {
        this.open('chess', `✨ 五方星位已顯！卦象【${updated.patternName}】圓滿生成。`)
      } else {
        this.open('chess')
      }
    }
    if (t.dataset.marketFlipPos) {
      e.preventDefault()
      const pos = t.dataset.marketFlipPos as ChessPos
      this.store.revealCrossPiece(pos)
      this.renderMarketChessExperience()
    }
    if (t.dataset.travel) {
      e.preventDefault()
      const targetPoint = t.dataset.travel as ShrinePointId
      void this.travelFromMarket(targetPoint)
    }
    if (t.dataset.chessAct === 'restart') {
      e.preventDefault()
      this.store.startCrossGua()
      this.actions.ritual('chess')
      this.open('chess', '已重新洗牌排卦，請在心中默念所求後親自翻牌。')
    }
  }

  updateTimeSettingLabel(setting: TimeSetting, effectiveMode: TimeOfDay): void {
    this.currentTimeSetting = setting
    this.currentEffectiveTime = effectiveMode
    const btn = this.root.querySelector<HTMLElement>('[data-act="time"]')
    if (!btn) return
    if (setting === 'auto') {
      btn.textContent = `⏰ 現實 (${getEffectiveTimeLabel(effectiveMode)})`
    } else {
      btn.textContent = getEffectiveTimeLabel(setting)
    }
  }

  updateMusicProgress(track: MusicTrack, current: number, total: number): void {
    const btn = this.root.querySelector<HTMLElement>('[data-act="music"]')
    if (!btn || !this.actions.isMusicPlaying()) return
    if (track === 'green_tara') {
      btn.textContent = `🎵 綠度母 (${current}/${total})`
    } else {
      btn.textContent = '🎵 般若心經'
    }
  }

  onMusicTrackTransition(_track: MusicTrack, title: string, reason?: 'auto_complete' | 'manual' | 'init'): void {
    const btn = this.root.querySelector<HTMLElement>('[data-act="music"]')
    if (btn && this.actions.isMusicPlaying()) {
      btn.textContent = '🎵 綠度母 (1/12)'
    }
    if (reason === 'manual' || reason === 'init') {
      this.toast(`🌸 正在播放《${title}》，梵音悠揚，心靈安寧。`, 3800)
    }
  }

  private openWebGPUPavilionOverlay(): void {
    const existing = document.getElementById('webgpu-pavilion-modal')
    if (existing) return

    const modal = document.createElement('div')
    modal.id = 'webgpu-pavilion-modal'
    modal.className = 'webgpu-pavilion-modal'
    modal.innerHTML = `
      <iframe
        class="webgpu-pavilion-frame"
        src="./pavilion-webgpu/index.html"
        title="天心仙姑問事亭 · WebGPU 3D 實景"
        allowfullscreen
      ></iframe>
      <button type="button" class="webgpu-pavilion-close" aria-label="返回玉皇宮">← 返回玉皇宮</button>
    `

    const closeModal = () => {
      window.removeEventListener('keydown', onKey)
      modal.remove()
    }
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') closeModal()
    }
    modal.querySelector('.webgpu-pavilion-close')?.addEventListener('click', closeModal)
    window.addEventListener('keydown', onKey)
    document.body.appendChild(modal)
  }

  setMusicState(playing: boolean, chantCount?: number): void {
    const btn = this.root.querySelector<HTMLElement>('[data-act="music"]')
    if (!btn) return
    if (!playing) {
      btn.textContent = '🔇 音樂：暫停'
      btn.classList.add('is-muted')
      btn.setAttribute('aria-label', '背景音樂已暫停，點擊播放')
    } else {
      const count = chantCount || this.actions.getCurrentMusicState?.().chantCount || 1
      btn.textContent = `🎵 綠度母 (${count}/12)`
      btn.classList.remove('is-muted')
      btn.setAttribute('aria-label', `正在播放綠度母梵唱第 ${count}/12 遍，點擊靜音`)
    }
  }
}
