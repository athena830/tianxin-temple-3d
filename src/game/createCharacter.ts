import * as THREE from 'three'
import { Chibi, CHIBI_PALETTES, type ChibiPalette } from './chibi'
import { PLAYER_TARGET_HEIGHT, normalizeScaleToHeight } from './sceneConfig'

export { Chibi, CHIBI_PALETTES }
export type { ChibiPalette }

export interface CharacterCreationOptions {
  /** 色盤 ID（參見 CHIBI_PALETTES，預設 'jade'） */
  palette?: string
  /** 目標身高校正（預設 PLAYER_TARGET_HEIGHT，與玉皇宮 100% 一致） */
  targetHeight?: number
  /** 腳底貼齊之地面 Y 座標（預設 0） */
  groundY?: number
  /** 是否開啟陰影投射與接收（預設 true） */
  castShadow?: boolean
  receiveShadow?: boolean
  /** 是否啟用「星星斗篷使者（拜拜可愛人偶）」程式化 3D 造型（預設 false） */
  useStarlightModel?: boolean
}

export function createCharacter(options: CharacterCreationOptions = {}): Chibi {
  const chibi = new Chibi()
  const palette = options.palette ?? 'jade'
  chibi.setPalette(palette)

  if (options.useStarlightModel) {
    chibi.enableStarCloakMessenger()
  }

  const targetHeight = options.targetHeight ?? PLAYER_TARGET_HEIGHT
  const groundY = options.groundY ?? 0
  normalizeScaleToHeight(chibi.root, targetHeight, groundY)

  const castShadow = options.castShadow ?? true
  const receiveShadow = options.receiveShadow ?? true
  chibi.root.traverse(child => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = castShadow
      child.receiveShadow = receiveShadow
    }
  })

  return chibi
}
