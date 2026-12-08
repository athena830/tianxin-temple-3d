import './styles/main.css'
import { Audio, getUserMuted } from './engine/audio'
import type { Assets } from './engine/assets'
import { Input } from './engine/input'
import { GameLoop } from './engine/loop'
import { SAVE_KEY, SaveStore } from './engine/save'
import { AVATAR_FORM_OPTIONS, setSavedAvatarForm, type AvatarForm } from './game/avatar-meta'
import { CHARACTERS, TempleStore, type LampId, type OfferingId } from './game/temple-data'
import type { TempleGame } from './game/temple-game'
import type { MarketGame } from './game/market-game'
import type { MarketVenueId } from './game/market-world'
import type { SceneManager, WorldId } from './game/scene-manager'
import { getRealWorldTimeOfDay } from './game/temple-time'
import type { ShrinePointId } from './game/temple-world'
import { TempleUi } from './ui/temple-ui'
import { TouchControls } from './ui/touch'

document.documentElement.lang = 'zh-TW'
;(window as any).__TEMPLE_LOADED__ = true

let hasBooted = false
const nextFrame = (): Promise<void> => new Promise(resolve => requestAnimationFrame(() => resolve()))

async function boot(): Promise<void> {
  if (hasBooted || (window as any).__TEMPLE_BOOTING__) {
    console.warn('[Temple] boot() already initiated, ignoring duplicate call.')
    return
  }
  hasBooted = true
  ;(window as any).__TEMPLE_BOOTING__ = true
  const bootStart = performance.now()
  const timings: Record<string, number> = {}
  ;(window as any).__TEMPLE_BOOT_TIMINGS__ = timings

  const canvas = document.querySelector<HTMLCanvasElement>('#game')!
  const firstRun = safeGet(SAVE_KEY) === null
  const save = new SaveStore()
  const store = new TempleStore()
  const input = new Input(canvas)
  const audio = new Audio()
  const initialUserMuted = getUserMuted()
  audio.setVolumes(save.data.musicVolume * 0.6, save.data.sfxVolume, initialUserMuted || save.data.muted)
  let game: TempleGame | undefined
  let activeMarketGame: MarketGame | undefined
  let sceneManager: SceneManager | undefined
  let touch: TouchControls | undefined
  let loop: GameLoop | undefined
  let bootState: 'idle' | 'loading' | 'ready' | 'error' = 'idle'
  let corePromise: Promise<boolean> | null = null
  let pendingBegin = false
  let dragonGuanyinPos: { x: number; z: number } = { x: -68.0, z: 31.0 }
  let lotusPondPos: { x: number; z: number } = { x: 24.0, z: 36.0 }

  const currentGame = (): TempleGame | MarketGame | undefined => sceneManager?.current ?? game
  const syncMode = () => { const current = currentGame(); if (current) ui.setMode(current.mode === 'panel' ? 'panel' : current.mode) }
  const startExplore = () => { const current = currentGame(); if (!current) return; audio.unlock(); current.startExplore(); syncMode(); loop?.resetAccumulator() }
  const exitExplore = () => { const current = currentGame(); if (!current) return; current.stopExplore(); touch?.releaseStick(); syncMode() }

  let interactBlockedUntil = 0
  const reopen = (id: ShrinePointId, msg: string) => ui.open(id, msg)
  const tryEnterMarket = () => {
    ui.toast('天心靈光市集目前暫不對外開放。', 2600)
  }
  const enterSelectIfReady = () => {
    if (!game) return
    pendingBegin = false
    game.showSelect()
    ui.show('select')
  }
  const ui = new TempleUi(store, {
    begin: () => {
      audio.unlock()
      if (!getUserMuted()) audio.startMusic()
      audio.play('ui')
      if (bootState === 'ready' && game) {
        enterSelectIfReady()
        return
      }
      if (pendingBegin && bootState === 'loading') return
      pendingBegin = true
      ui.setTitleBootState('loading', '正在準備 3D 殿堂與物理環境，完成後將自動進入…', true)
      if (bootState === 'error' || bootState === 'idle') {
        void prepareCoreGame()
      }
    },
    choose: id => {
      store.setCharacter(id)
      const picked = CHARACTERS.find(c => c.id === id)
      if (picked) {
        setSavedAvatarForm(picked.avatarForm)
        game?.world.chibi?.setAvatarForm(picked.avatarForm, true)
        activeMarketGame?.world.chibi?.setAvatarForm(picked.avatarForm, true)
      }
      game?.world.setCharacter(id)
      activeMarketGame?.setCharacter(id)
      audio.play('ui')
    },
    enter: () => {
      audio.unlock()
      if (!getUserMuted()) audio.startMusic()
      game?.enter(); ui.show('hud'); loop?.resetAccumulator()
      // Directly start exploring for all devices: seamless entry without an extra "開始探索" prompt
      startExplore()
      if (input.method === 'touch' || document.body.classList.contains('has-touch')) {
        ui.toast('左下搖桿移動，右側拖曳轉視角')
      } else {
        ui.toast('已穿過宮門。滑鼠點擊地面或 WASD 走動，右鍵拖曳轉視角')
      }
    },
    resume: () => { if (!game) return; ui.show('hud'); syncMode() },
    openPanel: () => { game?.openPanel(); touch?.releaseStick(); syncMode() },
    closePanel: () => {
      interactBlockedUntil = Math.max(interactBlockedUntil, Date.now() + 500)
      ui.closePanel()
      game?.closePanel()
      loop?.resetAccumulator()
      syncMode()
    },
    travel: id => {
      if (!game) return
      if (game.mode === 'panel') {
        ui.closePanel()
        game.closePanel()
        syncMode()
      }
      if (game.mode !== 'explore') startExplore()
      game.setGuide(id)
      audio.play('ui')
      ui.toast('正在自動前往目的地（按方向鍵或點 × 可取消）')
    },
    enterMarket: tryEnterMarket,
    setAvatarForm: (form: AvatarForm) => {
      if (game?.world.chibi) game.world.chibi.setAvatarForm(form, true)
      if (activeMarketGame?.world.chibi) activeMarketGame.world.chibi.setAvatarForm(form, true)
      audio.play('chime')
      const meta = AVATAR_FORM_OPTIONS.find(o => o.id === form)
      ui.toast(
        form === 'fortune_spirit_dog'
          ? `金色星塵閃耀！已切換為「${meta?.label ?? '招福靈犬'}」・點擊角色或按 E 可雙爪合十拜拜`
          : `金色星塵閃耀！已切換為「${meta?.label ?? form}」・點擊角色或按 E 可互動敬拜`,
        3200,
      )
      return form
    },
    explore: startExplore,
    exitExplore,
    cancelGuide: () => game?.setGuide(null),
    goHome: () => { exitExplore(); audio.play('ui') },
    time: mode => {
      game?.world.setTimeSetting(mode)
      const effective = mode === 'auto' ? getRealWorldTimeOfDay().mode : mode
      activeMarketGame?.world.setTimeAtmosphere(effective)
    },
    toggleMusic: () => audio.toggleMusic(),
    isMusicPlaying: () => audio.isMusicPlaying(),
    getCurrentMusicState: () => audio.getCurrentMusicState(),
    switchTrack: track => audio.switchToTrack(track),
    toggleMeditationAmbient: () => audio.toggleMeditationAmbient(),
    stopMeditationAmbient: () => audio.stopMeditationAmbient(),
    ritual: action => {
      if (!game) return
      const w = game.world
      if (action === 'incense') {
        store.offerIncense(); w.perform('incense'); audio.play('chime')
        window.setTimeout(() => audio.play('bell'), 220)
        reopen('incense', '清香裊裊，光明燈逐排點亮，願觀世音菩薩慈悲護佑，平安吉祥。')
      }
      else if (action === 'wish') { w.perform('wish'); audio.play('chime') }
      else if (action === 'drum') { store.strikeDrum(); w.perform('drum'); audio.play('drum'); ui.toast('「咚——」鼓聲震天，暮鼓收心，萬緣放下。') }
      else if (action === 'bobei') { audio.play('woodfish'); audio.play('coin') }
      else if (action === 'gold-furnace') { w.perform('gold-furnace'); audio.play('chime') }
      else if (action === 'yuhuang') {
        if (game.worshipping) return
        interactBlockedUntil = Date.now() + 3600
        ui.closePanel(); game.closePanel(); syncMode()
        w.perform('yuhuang'); audio.play('chime')
        game.worship({ x: 0, z: -30.2 }, 3.0, () => {
          store.worshipYuhuang(); audio.play('bell')
          ui.toast('朝拜玉皇上帝：願蒙浩恩庇佑，吉星高照，百福駢臻。', 4800)
        })
      }
      else if (action === 'guanyin-dragon') {
        if (game.worshipping) return
        interactBlockedUntil = Date.now() + 5200
        ui.closePanel(); game.closePanel(); syncMode()
        w.perform('guanyin-dragon'); audio.play('chime')
        game.worship(dragonGuanyinPos, 4.6, () => {
          store.worshipDragonGuanyin(); audio.play('bell')
          ui.toast('參拜昇龍觀音：仰望五層樓高觀音菩薩乘龍騰雲，祈願吉祥如意、百福駢臻。', 4800)
        })
      }
      else if (action.startsWith('offer-')) {
        const id = action.slice(6) as OfferingId
        store.offer(id); w.perform(action, store.data.offerings); audio.play('pickup')
        reopen('offerings', `${({ flower: '鮮花', fruit: '鮮果', tea: '清茶' } as const)[id]}已供於主殿供桌，心意圓滿。`)
      } else if (action.startsWith('lamp-')) {
        const id = action.slice(5) as LampId
        if (store.lightLamp(id)) { w.perform(action); audio.play('chime') }
        reopen('lamps', `${({ peace: '平安燈', wealth: '財神燈', study: '文昌燈' } as const)[id]}已點亮，燈火長明。`)
      } else if (action === 'lottery') {
        const { lot, fresh } = store.drawDailyLot()
        w.perform('lottery'); audio.play(fresh ? 'chime' : 'ui')
        reopen('daily-lot', fresh ? `求得第 ${lot.number} 籤。` : '今日已求過籤。')
      } else if (action === 'chess') { w.perform('chess'); audio.play('chime') }
      else if (action === 'bell') { store.ringBell(); w.perform('bell'); audio.play('bell'); ui.toast('鐘聲悠遠，祝福遠播') }
      else if (action === 'coin') {
        if (game.worshipping) return
        interactBlockedUntil = Date.now() + 3600
        const cat = ui.selectedWishCategory
        const wishText = ui.customWishInput
        const { count, blessing } = store.tossCoin(cat, wishText)
        ui.lastWishBlessing = blessing
        ui.customWishInput = ''
        ui.hideWishBanner()

        // 1. Close panel immediately so the 3D world is 100% unobstructed!
        ui.closePanel()
        game.closePanel()
        syncMode()

        // 2. Position visitor and frame camera towards the Lotus Wishing Pool
        game.frameWishingPool()

        // 3. Play coin toss audio immediately as the coin is launched
        audio.play('coin-toss')

        // 4. Perform 3D parabolic animation; on splash, play water plop & celestial chime
        w.perform('coin', undefined, {
          playerPos: game.feet,
          onSplash: () => {
            audio.play('water-splash')
            audio.play('wish-chime')
          },
        })

        // 5. Visitor plays prayer/worship pose facing the east lotus wishing pond for 2.4s
        const targetPool = lotusPondPos

        game.worship({ x: targetPool.x, z: targetPool.z }, 2.4, () => {
          // 6. After coin has landed and sparkles rise, show the floating wish blessing card at the bottom!
          ui.showWishBanner(blessing, count)
        })
      }
    },
  })
  // Phase 2: 優先顯示首頁並等待實際繪製，再於背景非同步準備 Rapier / Renderer / 3D 場景與模型
  audio.onChantProgress = (cur, total) => ui.updateMusicProgress('green_tara', cur, total)
  audio.onTrackChange = (track, title, reason) => ui.onMusicTrackTransition(track, title, reason)
  audio.onMusicStateChange = (playing, count) => ui.setMusicState(playing, count)
  ;(window as any).__templeAudio__ = audio
  ;(window as any).__templeUi = ui
  ui.show('title')
  ui.setTitleBootState('loading', '正在背景準備 3D 殿堂…', false)
  await nextFrame()
  await nextFrame()
  timings.titlePaintMs = Math.round(performance.now() - bootStart)

  const configureTemple = (temple: TempleGame): void => {
    temple.reducedMotion = save.data.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches
    temple.world.reducedSmoke = temple.reducedMotion
    temple.world.setCharacter(store.data.character)
    const initialChar = CHARACTERS.find(c => c.id === store.data.character)
    if (initialChar) {
      setSavedAvatarForm(initialChar.avatarForm)
      temple.world.chibi?.setAvatarForm(initialChar.avatarForm, false)
    }
    for (const id of Object.keys(store.data.lamps) as LampId[]) if (store.data.lamps[id]) temple.world.perform(`lamp-${id}`)
    for (const id of Object.keys(store.data.offerings) as OfferingId[]) {
      for (let i = 1; i <= Math.min(2, store.data.offerings[id]); i += 1) temple.world.perform(`offer-${id}`, { [id]: i })
    }
    temple.onNear = point => ui.near(point)
    temple.onGuide = (point, distance) => ui.guideTo(point, distance)
    temple.world.onNpcDialogue = (speaker, text) => ui.showNpcDialogue(speaker, text)
    temple.world.onTimeOfDayChange = mode => ui.updateTimeSettingLabel(temple.world.getTimeSetting(), mode)
    temple.onClickResult = result => {
      if (!result) return
      if (Date.now() < interactBlockedUntil || temple.worshipping) return
      if (result.kind === 'open') {
        if (result.id === 'market-portal') {
          tryEnterMarket()
        } else if (result.id === 'unicorn-portal') {
          ui.toast('獨角獸聖域目前暫不對外開放。', 2600)
        } else {
          ui.open(result.id)
        }
      } else { ui.toast(`前往「${result.point.title}」...`); temple.setGuide(result.point.id) }
    }
  }
  // Click anywhere on canvas immediately ensures explore mode is active
  const triggerCushionPrayer = () => {
    const temple = game
    if (!temple || temple.worshipping || Date.now() < interactBlockedUntil) return
    const emptyCushion = temple.world.getNearestEmptyCushion(temple.feet, 2.5)
    if (!emptyCushion) {
      ui.toast('請靠近觀音菩薩前的紅色拜墊，按 E 跪下拜拜。')
      return
    }
    interactBlockedUntil = Date.now() + 5200
    ui.closePanel()
    temple.closePanel()
    syncMode()

    // 鎖定該拜墊為玩家正在參拜，避免 NPC 重疊
    temple.world.setPlayerOnCushion(emptyCushion.index, true)

    // 角色精準對齊至拜墊位置
    temple.teleportTo(emptyCushion.worldX, emptyCushion.worldZ)

    // 播放引罄清脆聲響與香爐裊裊香煙
    audio.play('chime')
    temple.world.perform('incense')
    ui.toast('於觀世音菩薩前跪下虔誠祈福...', 2200)

    // 面向大殿正中央觀音聖像方向虔誠合十跪拜 4.2 秒
    temple.worship(temple.world.getGuanyinStatueWorldPos(), 4.2, () => {
      store.offerIncense()
      audio.play('bell')
      ui.toast('跪拜祈福圓滿：心香一瓣，願觀音菩薩慈悲庇佑，福慧增長、平安吉祥。', 4500)
      temple.world.setPlayerOnCushion(emptyCushion.index, false)
    })
  }

  const triggerSkyLantern = () => {
    const temple = game
    if (!temple || temple.worshipping || Date.now() < interactBlockedUntil) return
    const standPos = temple.world.getPlayerLanternStand()
    if (!standPos) return
    const dist = Math.hypot(temple.feet.x - standPos.x, temple.feet.z - standPos.z)
    if (dist > 3.0) {
      ui.toast('請靠近天心仙姑旁的祈福天燈台，按 E 點燃天燈。')
      return
    }
    const launched = temple.world.triggerPlayerSkyLantern()
    if (!launched) {
      ui.toast('祈福天燈正在冉冉升空中，稍候片刻再放一盞祈願天燈。')
      return
    }

    interactBlockedUntil = Date.now() + 5200
    ui.closePanel()
    temple.closePanel()
    syncMode()

    // 角色對齊至天燈台前方
    temple.teleportTo(standPos.x, standPos.z + 1.1)

    // 播放引罄清脆聲響
    audio.play('chime')
    ui.toast('點燃祈福天燈：心願隨燈火冉冉升空...', 2500)

    // 面向天燈台方向虔誠合十祈福 4.2 秒
    temple.worship({ x: standPos.x, z: standPos.z }, 4.2, () => {
      store.addRecord('天燈祈福', '於天心仙姑問事亭前點燃祈福天燈，祈願天心指路、福慧圓滿')
      audio.play('bell')
      ui.toast('天燈祈福圓滿：燈耀天心、心願通達，願天心仙姑指點迷津，所求如願、福壽安康！', 4500)
    })
  }

  canvas.addEventListener('pointerdown', () => {
    if (game && game.mode === 'browse' && !game.worshipping && Date.now() >= interactBlockedUntil) startExplore()
  })
  window.addEventListener('temple:interact', e => {
    const temple = game
    if (!temple || Date.now() < interactBlockedUntil || temple.worshipping) return
    const id = (e as CustomEvent<ShrinePointId>).detail
    if (id === 'cushion') {
      triggerCushionPrayer()
      return
    }
    if (id === 'sky-lantern') {
      triggerSkyLantern()
      return
    }
    if (id === 'market-portal') {
      tryEnterMarket()
      return
    }
    if (id === 'unicorn-portal') {
      ui.toast('獨角獸聖域目前暫不對外開放。', 2600)
      return
    }
    ui.open(id)
  })
  window.addEventListener('temple:interact-touch', () => {
    if (sceneManager?.world === 'market') {
      const market = sceneManager.current as MarketGame
      if (market.active?.id === 'return-temple') void sceneManager.returnTemple()
      else if (market.active) {
        market.openPanel()
        ui.openMarketPanel(market.active.id as MarketVenueId)
      }
      return
    }
    const temple = game
    if (!temple || Date.now() < interactBlockedUntil || temple.worshipping) return
    if (temple.active && (temple.mode === 'explore' || temple.mode === 'browse')) {
      if (temple.active.id === 'cushion') {
        triggerCushionPrayer()
        return
      }
      if (temple.active.id === 'sky-lantern') {
        triggerSkyLantern()
        return
      }
      if (temple.active.id === 'market-portal') {
        tryEnterMarket()
        return
      }
      if (temple.active.id === 'unicorn-portal') {
        ui.toast('獨角獸聖域目前暫不對外開放。', 2600)
        return
      }
      ui.open(temple.active.id)
    }
  })
  window.addEventListener('temple:toast', e => {
    ui.toast((e as CustomEvent<string>).detail, 3200)
  })

  try { localStorage.removeItem('temple_main_hall_scale') } catch {}

  function prepareCoreGame(): Promise<boolean> {
    if (corePromise) return corePromise
    bootState = 'loading'
    ui.setTitleBootState('loading', pendingBegin ? '正在準備 3D 殿堂與物理環境，完成後將自動進入…' : '正在背景準備 3D 殿堂…', pendingBegin)
    const run = (async () => {
      try {
        if ((window as any).__TEMPLE_FORCE_BOOT_FAIL__) {
          throw new Error('模擬核心載入失敗')
        }
        const tImport0 = performance.now()
        const [
          { initPhysics },
          { Renderer, suggestQuality },
          { Assets: AssetsCtor },
          { TempleGame: TempleGameCtor },
          { SceneManager: SceneManagerCtor },
        ] = await Promise.all([
          import('./engine/physics'),
          import('./engine/renderer'),
          import('./engine/assets'),
          import('./game/temple-game'),
          import('./game/scene-manager'),
          Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 300))]),
        ])
        const [{ DRAGON_GUANYIN_POS }, { LOTUS_POND }] = await Promise.all([
          import('./game/temple-world'),
          import('./game/temple-courtyard'),
        ])
        dragonGuanyinPos = DRAGON_GUANYIN_POS
        lotusPondPos = LOTUS_POND
        timings.coreImportMs = Math.round(performance.now() - tImport0)

        const tRapier0 = performance.now()
        await initPhysics()
        timings.rapierMs = Math.round(performance.now() - tRapier0)
        await nextFrame()

        const tRen0 = performance.now()
        if (firstRun) save.update({ quality: suggestQuality() })
        const renderer = new Renderer(canvas, save.data.quality)
        const { isWebGPU } = await renderer.init()
        timings.rendererMs = Math.round(performance.now() - tRen0)
        const webgpuRequested = new URLSearchParams(window.location.search).get('webgpu') === '1'
        if (webgpuRequested && !isWebGPU) {
          window.setTimeout(() => {
            ui.toast('目前裝置未啟用 WebGPU，已自動切換相容模式；建議使用新版 Chrome / Edge 並開啟硬體加速以體驗完整星夜光影。', 5200)
          }, 1800)
        }
        await nextFrame()

        const tWorld0 = performance.now()
        const g = new TempleGameCtor(renderer, input, audio)
        timings.worldMs = Math.round(performance.now() - tWorld0)
        game = g
        g.reducedMotion = save.data.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches
        g.world.reducedSmoke = g.reducedMotion
        await nextFrame()

        const tModels0 = performance.now()
        const assets: Assets = new AssetsCtor()
        await g.loadModels(assets)
        timings.modelsMs = Math.round(performance.now() - tModels0)
        configureTemple(g)
        const initialScale = g.world.getMainHallScale()
        g.setMainHallScale(initialScale)

        if (import.meta.env.DEV) {
          const [{ registerGameTuning }, { tuning }] = await Promise.all([import('../scripts/manus-tuning/adapter.js'), import('./game/tuning')])
          await registerGameTuning(tuning)
        }

        sceneManager = new SceneManagerCtor({
          renderer,
          input,
          audio,
          canEnterMarket: () => false,
          createTemple: async () => {
            const next = new TempleGameCtor(renderer, input, audio)
            configureTemple(next)
            next.setMainHallScale(initialScale)
            return next
          },
          createMarket: async () => {
            const { MarketGame: MarketGameCtor } = await import('./game/market-game')
            const next = new MarketGameCtor(renderer, input, audio)
            next.onNear = point => ui.near(point)
            next.setCharacter(store.data.character)
            next.world.setTimeAtmosphere(game?.world.getTimeOfDay() ?? getRealWorldTimeOfDay().mode)
            return next
          },
          onTransition: (state, message) => ui.setWorldTransition(state !== 'idle', message),
          onWorldChanged: (world: WorldId, active) => {
            ui.setWorld(world)
            if (world === 'temple') {
              game = active as TempleGame
              activeMarketGame = undefined
            } else {
              game = undefined
              activeMarketGame = active as MarketGame
              activeMarketGame.setCharacter(store.data.character)
            }
            ui.setMode(active.mode)

            // 全域 AudioManager：進入市集自動在 1.2 秒內淡出靜音並暫停；離開市集自動恢復
            if (world === 'market') {
              void audio.onEnterMarket()
              ui.toast('已進入市集，背景音樂暫停', 2000)
            } else if (world === 'temple') {
              void audio.onLeaveMarket()
            }
          },
          onError: message => ui.toast(message, 4200),
        })
        sceneManager.adoptInitial(g)

        let stepped = false
        let firstFrameRecorded = false
        loop = new GameLoop({
          beforeFrame: frameSeconds => input.update(frameSeconds),
          step: dt => { sceneManager?.step(dt); stepped = true },
          render: (alpha, frameSeconds) => {
            if (input.consume('pause')) {
              const current = currentGame()
              if (ui.panelOpen) { ui.closePanel(); current?.closePanel(); syncMode() }
              else if (current?.mode === 'explore') exitExplore()
            }
            sceneManager?.render(alpha, frameSeconds)
            if (!firstFrameRecorded) {
              firstFrameRecorded = true
              timings.firstFrameMs = Math.round(performance.now() - bootStart)
            }
            if (stepped) { input.endFrame(); stepped = false }
          },
        })
        g.mode = 'select'
        bootState = 'ready'
        timings.coreReadyMs = Math.round(performance.now() - bootStart)
        ui.setTitleBootState('ready')
        if (pendingBegin) {
          enterSelectIfReady()
        }
        // 先讓瀏覽器完成選角頁／首頁重繪，再啟動 3D 渲染迴圈，避免首幀著色器編譯卡住介面切換
        window.requestAnimationFrame(() => {
          window.setTimeout(() => {
            loop?.start()
          }, 30)
        })
        return true
      } catch (err) {
        console.error('[Temple] Core game init failed:', err)
        bootState = 'error'
        corePromise = null
        pendingBegin = false
        ui.setTitleBootState('error', (err as Error)?.message || '3D 殿堂初始化失敗', false)
        return false
      }
    })()
    if (bootState === 'loading') corePromise = run
    return run
  }
  window.addEventListener('market:interact', e => {
    const id = (e as CustomEvent<string>).detail
    if (id === 'return-temple') {
      void sceneManager?.returnTemple()
      return
    }
    const market = sceneManager?.current as MarketGame | undefined
    if (!market || sceneManager?.world !== 'market') return
    market.openPanel()
    ui.openMarketPanel(id as MarketVenueId)
  })
  window.addEventListener('market:close-panel', () => {
    if (sceneManager?.world === 'market') (sceneManager.current as MarketGame).closePanel()
  })
  window.addEventListener('market:walk-to', e => {
    if (sceneManager?.world !== 'market') return
    const targetId = (e as CustomEvent<string>).detail
    if (targetId) (sceneManager.current as MarketGame).walkToPoint(targetId as any)
  })
  window.addEventListener('market:walk-start', e => {
    const point = (e as CustomEvent<{ title?: string }>).detail
    if (point?.title) ui.toast(`正在前往「${point.title}」…`)
  })
  window.addEventListener('market:camera', e => {
    if (sceneManager?.world !== 'market') return
    const market = sceneManager.current as MarketGame
    const act = (e as CustomEvent<string>).detail
    if (act === 'left') market.rotateCamera(-Math.PI / 4)
    else if (act === 'right') market.rotateCamera(Math.PI / 4)
    else if (act === 'reset' || act === 'overview') market.setOverview()
    else if (act === 'eye-level') market.setEyeLevelView()
    audio.play('ui')
  })
  window.addEventListener('market:open-ziwei', () => {
    if (sceneManager?.world !== 'market') return
    ;(sceneManager.current as MarketGame).openPanel()
    void ui.openZiweiPanel()
  })
  window.addEventListener('market:open-chess', () => {
    void (async () => {
      if (!sceneManager || sceneManager.world !== 'market') return
      ;(sceneManager.current as MarketGame).closePanel()
      await sceneManager.returnTemple()
      game?.setGuide('chess')
      ui.toast('已回到天心宮，正前往天心仙姑問事亭。')
    })()
  })
  window.addEventListener('market:travel-temple', e => {
    void (async () => {
      if (!sceneManager || sceneManager.world !== 'market') return
      ;(sceneManager.current as MarketGame).closePanel()
      await sceneManager.returnTemple()
      const pointId = (e as CustomEvent<ShrinePointId>).detail
      if (pointId && game) {
        game.setGuide(pointId)
        ui.toast('已回到天心宮，正在為您導引前往目標。')
      }
    })()
  })

  document.addEventListener('visibilitychange', () => { if (document.hidden) exitExplore() })
  touch = new TouchControls(document.getElementById('ui')!, input, () => {
    const current = currentGame()
    return current?.mode === 'explore' || current?.mode === 'browse'
  }, () => currentGame()?.mode === 'explore')
  ;(window as unknown as { __game: unknown }).__game = {
    get game() { return sceneManager?.current },
    get bootState() { return bootState },
    get sceneManager() { return sceneManager },
    ui,
    input,
    store,
    retryBoot: () => prepareCoreGame(),
  }
  void prepareCoreGame()
}

function safeGet(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}

boot().catch(err => {
  console.error(err)
  const el = document.getElementById('ui')
  if (el) {
    const box = document.createElement('div')
    box.className = 'fatal'
    const card = document.createElement('section')
    card.className = 'webgpu-fallback-card'
    card.innerHTML = `
      <div class="wf-seal" aria-hidden="true">玉</div>
      <p class="wf-eyebrow">線上 3D 宮廟・星夜水墨導覽</p>
      <h2>《玉皇宮》需要 WebGPU／硬體加速支援</h2>
      <p class="wf-desc">您的裝置或瀏覽器目前尚未開啟 WebGPU 圖形加速，暫時無法進入 3D 宮殿場景。建議您透過以下方式開啟完整體驗：</p>
      <ul class="wf-tips">
        <li>改用桌面版 <b>Google Chrome</b>、<b>Microsoft Edge</b>（113 以上版本）或支援 WebGPU 的最新系統。</li>
        <li>確認瀏覽器設定中的「使用硬體加速」已開啟，並更新顯示卡驅動程式。</li>
      </ul>
      <div class="wf-actions">
        <button type="button" class="btn primary wf-reload">重新嘗試進入</button>
      </div>
      <p class="wf-err">${String((err as Error)?.message ?? err).replace(/[<>&]/g, '')}</p>
    `
    card.querySelector('.wf-reload')?.addEventListener('click', () => location.reload())
    box.appendChild(card)
    el.replaceChildren(box)
  }
})
