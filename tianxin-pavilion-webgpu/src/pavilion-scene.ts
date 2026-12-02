import * as THREE from 'three/webgpu'
import { instancedBufferAttribute, texture, uv, vec2 } from 'three/tsl'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { hash2D } from './noise.ts'
import {
  createChessPieceAtlas,
  createChessboardTexture,
  createLanternSilkTexture,
  createPlaqueTexture,
  createTableSkirtTexture,
} from './textures.ts'
import { createBambooWindMaterial, createLanternSilkMaterial, type FloatUniform } from './gpu-effects.ts'
import { createMoonFairyCeladon, type MoonFairyCeladonInstance } from './moon-fairy-celadon.ts'

export interface LanternPendulum {
  baseX: number
  baseY: number
  baseZ: number
  angleX: number
  angleZ: number
  velX: number
  velZ: number
  phase: number
}

export interface PavilionSceneBundle {
  group: THREE.Group
  lanterns: LanternPendulum[]
  interiorLights: THREE.PointLight[]
  moonFairy: MoonFairyCeladonInstance
  moonGroup: THREE.Group
  updateLanterns: (dt: number, simTime: number, windMult: number) => void
}

/** 合併同材質幾何體，大幅壓低 Draw Call */
function mergePart(
  geos: THREE.BufferGeometry[],
  mat: THREE.Material,
  name: string,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const normalized = geos.map(g => {
    const c = g.index ? g.toNonIndexed() : g.clone()
    if (!c.attributes.uv) {
      const count = c.attributes.position.count
      c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2))
    }
    // 確保合併幾何屬性集合一致
    for (const key of Object.keys(c.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        c.deleteAttribute(key)
      }
    }
    return c
  })
  const merged = mergeGeometries(normalized, false)
  for (const g of normalized) g.dispose()
  const mesh = new THREE.Mesh(merged, mat)
  mesh.name = name
  mesh.castShadow = castShadow
  mesh.receiveShadow = receiveShadow
  return mesh
}

function addBox(
  list: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  const g = new THREE.BoxGeometry(w, h, d)
  if (rx) g.rotateX(rx)
  if (ry) g.rotateY(ry)
  if (rz) g.rotateZ(rz)
  g.translate(x, y, z)
  list.push(g)
}

function addCyl(
  list: THREE.BufferGeometry[],
  rt: number,
  rb: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs)
  if (rx) g.rotateX(rx)
  if (ry) g.rotateY(ry)
  if (rz) g.rotateZ(rz)
  g.translate(x, y, z)
  list.push(g)
}

function addSphere(
  list: THREE.BufferGeometry[],
  r: number,
  wSegs: number,
  hSegs: number,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
): void {
  const g = new THREE.SphereGeometry(r, wSegs, hSegs)
  if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz)
  g.translate(x, y, z)
  list.push(g)
}

/** 建立經典中局對弈象棋殘局布局（32 枚，紅黑各 16 枚） */
function getChessEndgameLayout(): { col: number; row: number; glyphIdx: number }[] {
  return [
    { col: 4, row: 0, glyphIdx: 7 },
    { col: 3, row: 0, glyphIdx: 8 },
    { col: 5, row: 1, glyphIdx: 8 },
    { col: 2, row: 0, glyphIdx: 9 },
    { col: 4, row: 2, glyphIdx: 9 },
    { col: 1, row: 0, glyphIdx: 10 },
    { col: 7, row: 2, glyphIdx: 10 },
    { col: 2, row: 2, glyphIdx: 11 },
    { col: 6, row: 2, glyphIdx: 11 },
    { col: 1, row: 2, glyphIdx: 12 },
    { col: 7, row: 4, glyphIdx: 12 },
    { col: 0, row: 3, glyphIdx: 13 },
    { col: 2, row: 4, glyphIdx: 13 },
    { col: 4, row: 3, glyphIdx: 13 },
    { col: 6, row: 3, glyphIdx: 13 },
    { col: 8, row: 3, glyphIdx: 13 },
    { col: 4, row: 9, glyphIdx: 0 },
    { col: 3, row: 9, glyphIdx: 1 },
    { col: 5, row: 8, glyphIdx: 1 },
    { col: 2, row: 9, glyphIdx: 2 },
    { col: 6, row: 7, glyphIdx: 2 },
    { col: 3, row: 6, glyphIdx: 3 },
    { col: 8, row: 8, glyphIdx: 3 },
    { col: 2, row: 7, glyphIdx: 4 },
    { col: 6, row: 6, glyphIdx: 4 },
    { col: 4, row: 7, glyphIdx: 5 },
    { col: 1, row: 7, glyphIdx: 5 },
    { col: 0, row: 6, glyphIdx: 6 },
    { col: 2, row: 6, glyphIdx: 6 },
    { col: 4, row: 5, glyphIdx: 6 },
    { col: 6, row: 5, glyphIdx: 6 },
    { col: 8, row: 6, glyphIdx: 6 },
  ]
}

export function buildPavilionAndBamboo(
  uWindStrength: FloatUniform,
  uCandleIntensity: FloatUniform,
): PavilionSceneBundle {
  const group = new THREE.Group()
  group.name = 'Tianxin_Pavilion_Root'

  const podiumTop = 0.45

  // PBR WebGPU 節點材質定義
  const matGranite = new THREE.MeshStandardNodeMaterial({ color: '#6b757d', roughness: 0.76, metalness: 0.06 })
  const matStonePlinth = new THREE.MeshStandardNodeMaterial({ color: '#505c64', roughness: 0.72, metalness: 0.08 })
  const matVermilion = new THREE.MeshStandardNodeMaterial({ color: '#9E241C', roughness: 0.34, metalness: 0.08 })
  const matDarkWood = new THREE.MeshStandardNodeMaterial({ color: '#3b1d12', roughness: 0.46, metalness: 0.06 })
  const matTeak = new THREE.MeshPhysicalNodeMaterial({
    color: '#4A2511',
    roughness: 0.40,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  })
  const matGlazedTile = new THREE.MeshPhysicalNodeMaterial({
    color: '#1B4D3E',
    roughness: 0.20,
    metalness: 0.14,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  })
  const matBronzeGold = new THREE.MeshStandardNodeMaterial({ color: '#dfb55c', metalness: 0.90, roughness: 0.24 })

  const graniteGeos: THREE.BufferGeometry[] = []
  const plinthGeos: THREE.BufferGeometry[] = []
  const vermilionGeos: THREE.BufferGeometry[] = []
  const darkWoodGeos: THREE.BufferGeometry[] = []
  const teakGeos: THREE.BufferGeometry[] = []
  const bronzeGeos: THREE.BufferGeometry[] = []
  const roofSubGeos: THREE.BufferGeometry[] = []

  // 1. 八角形花崗岩台基 (中心 0, 0, 0，外接圓半徑 3.8m，高 0.45m) + 正面三階台階 (+Z)
  addCyl(graniteGeos, 3.8, 3.88, podiumTop, 8, 0, podiumTop * 0.5, 0, 0, Math.PI / 8, 0)
  for (let s = 0; s < 3; s += 1) {
    const stepH = 0.15
    const y = stepH * (s + 0.5)
    const z = 4.05 - s * 0.34
    addBox(graniteGeos, 2.2, stepH, 0.40, 0, y, z)
  }

  // 2. 8 根朱漆木柱＋鼓形青斗石柱礎＋斗拱雀替
  const colRadius = 3.45
  const colH = 3.1
  const colPositions: [number, number][] = []
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    const cx = Math.sin(a) * colRadius
    const cz = Math.cos(a) * colRadius
    colPositions.push([cx, cz])

    addCyl(plinthGeos, 0.20, 0.24, 0.16, 14, cx, podiumTop + 0.08, cz)
    addCyl(vermilionGeos, 0.14, 0.145, colH, 16, cx, podiumTop + colH * 0.5, cz)
    addBox(darkWoodGeos, 0.46, 0.14, 0.46, cx, podiumTop + colH + 0.04, cz)
    addBox(vermilionGeos, 0.62, 0.10, 0.24, cx, podiumTop + colH + 0.15, cz, 0, a, 0)
  }

  // 3. 亭柱之間七面美人靠與長椅（正面入口 i=7 -> 0 寬敞全開）
  for (let i = 0; i < 8; i += 1) {
    const next = (i + 1) % 8
    if (i === 7) continue
    const [x1, z1] = colPositions[i]
    const [x2, z2] = colPositions[next]
    const mx = (x1 + x2) * 0.5
    const mz = (z1 + z2) * 0.5
    const len = Math.hypot(x2 - x1, z2 - z1) - 0.28
    const ang = Math.atan2(x2 - x1, z2 - z1)

    addBox(darkWoodGeos, 0.10, 0.08, len, mx, podiumTop + 0.72, mz, 0, ang, 0)
    addBox(darkWoodGeos, 0.10, 0.08, len, mx, podiumTop + 0.14, mz, 0, ang, 0)
    for (let k = -2; k <= 2; k += 1) {
      const t = k * 0.36
      const px = mx + Math.sin(ang) * t
      const pz = mz + Math.cos(ang) * t
      addBox(vermilionGeos, 0.06, 0.56, 0.06, px, podiumTop + 0.43, pz, 0, ang, 0)
    }
    addBox(darkWoodGeos, 0.36, 0.06, len * 0.92, mx * 0.88, podiumTop + 0.42, mz * 0.88, 0, ang, 0)
  }

  // 額枋
  for (let i = 0; i < 8; i += 1) {
    const next = (i + 1) % 8
    const [x1, z1] = colPositions[i]
    const [x2, z2] = colPositions[next]
    const mx = (x1 + x2) * 0.5
    const mz = (z1 + z2) * 0.5
    const len = Math.hypot(x2 - x1, z2 - z1)
    const ang = Math.atan2(x2 - x1, z2 - z1)
    addBox(vermilionGeos, 0.22, 0.28, len, mx, podiumTop + colH - 0.10, mz, 0, ang, 0)
  }

  // 重簷八角琉璃瓦頂結構＋金邊脊飾＋寶頂葫蘆
  const lowerEaveY = podiumTop + colH + 0.18
  const upperEaveY = lowerEaveY + 1.05
  const peakY = 6.18
  addCyl(roofSubGeos, 2.35, 4.35, 0.95, 8, 0, lowerEaveY + 0.42, 0, 0, Math.PI / 8, 0)
  addCyl(roofSubGeos, 0.22, 2.75, 1.38, 8, 0, upperEaveY + 0.68, 0, 0, Math.PI / 8, 0)

  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    const rx = Math.sin(a)
    const rz = Math.cos(a)
    addBox(bronzeGeos, 0.14, 0.12, 1.05, rx * 3.95, lowerEaveY + 0.12, rz * 3.95, -0.18, a, 0)
    addBox(bronzeGeos, 0.12, 0.10, 2.45, rx * 1.35, upperEaveY + 0.72, rz * 1.35, 0.52, a, 0)
  }
  addCyl(bronzeGeos, 0.16, 0.24, 0.22, 16, 0, peakY - 0.12, 0)
  addCyl(bronzeGeos, 0.04, 0.15, 0.48, 16, 0, peakY + 0.20, 0)

  // 4. InstancedMesh 黛綠琉璃瓦片 (1 Draw Call)
  const tileMatrices: THREE.Matrix4[] = []
  const dummy = new THREE.Object3D()
  const addRoofTiles = (rInner: number, rOuter: number, yTop: number, yBot: number, rows: number, colsPerSide: number) => {
    for (let side = 0; side < 8; side += 1) {
      const a0 = (side / 8) * Math.PI * 2 - Math.PI / 8
      const a1 = ((side + 1) / 8) * Math.PI * 2 - Math.PI / 8
      for (let r = 0; r < rows; r += 1) {
        const t = r / Math.max(1, rows - 1)
        const rad = THREE.MathUtils.lerp(rInner, rOuter, t)
        const ty = THREE.MathUtils.lerp(yTop, yBot, t) + Math.pow(t, 3) * 0.14
        const cols = Math.max(4, Math.round(colsPerSide * (0.45 + 0.55 * t)))
        for (let c = 0; c < cols; c += 1) {
          const u = (c + 0.5) / cols
          const p0x = Math.sin(a0) * rad
          const p0z = Math.cos(a0) * rad
          const p1x = Math.sin(a1) * rad
          const p1z = Math.cos(a1) * rad
          dummy.position.set(THREE.MathUtils.lerp(p0x, p1x, u), ty, THREE.MathUtils.lerp(p0z, p1z, u))
          dummy.rotation.set(0.46, (a0 + a1) * 0.5, 0)
          dummy.scale.set(1, 1, 1)
          dummy.updateMatrix()
          tileMatrices.push(dummy.matrix.clone())
        }
      }
    }
  }
  addRoofTiles(2.38, 4.38, lowerEaveY + 0.90, lowerEaveY + 0.04, 10, 14)
  addRoofTiles(0.32, 2.78, upperEaveY + 1.36, upperEaveY + 0.06, 12, 11)

  const tileGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.28, 6, 1, false, 0, Math.PI)
  tileGeo.rotateX(Math.PI / 2)
  const tileInstanced = new THREE.InstancedMesh(tileGeo, matGlazedTile, tileMatrices.length)
  tileInstanced.name = 'Glazed_Roof_Tiles'
  tileInstanced.castShadow = true
  tileInstanced.receiveShadow = true
  tileMatrices.forEach((m, idx) => tileInstanced.setMatrixAt(idx, m))
  tileInstanced.instanceMatrix.needsUpdate = true
  group.add(tileInstanced)

  // 黑底金字「天心仙姑」匾額（懸掛於正面簷下）
  const plaqueZ = colRadius * Math.cos(Math.PI / 8) + 0.14
  const plaqueY = podiumTop + colH - 0.12
  addBox(darkWoodGeos, 1.72, 0.56, 0.09, 0, plaqueY, plaqueZ)
  const plaqueTex = createPlaqueTexture('天 心 仙 姑')
  const plaqueMat = new THREE.MeshStandardNodeMaterial({ map: plaqueTex, roughness: 0.34, metalness: 0.18 })
  const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.46), plaqueMat)
  plaqueFace.name = 'Tianxin_Plaque'
  plaqueFace.position.set(0, plaqueY, plaqueZ + 0.05)
  group.add(plaqueFace)

  // 入口兩盆荷花缸（與玉皇宮原版設計一致，合併同材質壓低 Draw Call）
  const lotusPotGeos: THREE.BufferGeometry[] = []
  const lotusPadGeos: THREE.BufferGeometry[] = []
  const lotusPetalGeos: THREE.BufferGeometry[] = []
  for (const px of [-1.72, 1.72]) {
    const pz = 4.18
    addCyl(lotusPotGeos, 0.50, 0.38, 0.60, 16, px, 0.30, pz)
    addCyl(lotusPadGeos, 0.44, 0.44, 0.02, 16, px, 0.58, pz)
    for (let k = 0; k < 3; k += 1) {
      const lx = px + Math.cos(k * 2.1) * 0.21
      const lz = pz + Math.sin(k * 2.1) * 0.21
      addCyl(lotusPadGeos, 0.15, 0.15, 0.015, 10, lx, 0.61, lz)
    }
    for (let p = 0; p < 6; p += 1) {
      const pa = (p / 6) * Math.PI * 2
      addSphere(lotusPetalGeos, 0.11, 8, 6, px + Math.cos(pa) * 0.07, 0.70, pz + Math.sin(pa) * 0.07, 0.6, 1.1, 0.6)
    }
  }
  group.add(
    mergePart(lotusPotGeos, new THREE.MeshStandardNodeMaterial({ color: '#7c5a43', roughness: 0.78 }), 'Lotus_Pots', false, true),
  )
  group.add(
    mergePart(lotusPadGeos, new THREE.MeshStandardNodeMaterial({ color: '#4f7a4c', roughness: 0.62 }), 'Lotus_Pads', false, true),
  )
  group.add(
    mergePart(
      lotusPetalGeos,
      new THREE.MeshStandardNodeMaterial({ color: '#efb3b6', roughness: 0.42, emissive: '#5a2228', emissiveIntensity: 0.18 }),
      'Lotus_Flowers',
      false,
      false,
    ),
  )

  // 5. 問事案桌＋暗金刺繡桌圍＋花梨木象棋盤＋32 枚立體象棋子（無竹籤筒、無香爐、無聖筊）
  const tableZ = 0.05
  const tableTop = podiumTop + 0.78
  addBox(teakGeos, 1.6, 0.06, 0.68, 0, tableTop - 0.03, tableZ)
  for (const sx of [-0.70, 0.70]) {
    for (const sz of [-0.26, 0.26]) {
      addBox(teakGeos, 0.08, 0.72, 0.08, sx, podiumTop + 0.36, tableZ + sz)
    }
  }
  addCyl(teakGeos, 0.058, 0.058, 0.046, 16, -0.35, tableTop + 0.023, tableZ + 0.12)
  addCyl(teakGeos, 0.058, 0.058, 0.046, 16, 0.35, tableTop + 0.023, tableZ - 0.12)

  const skirtTex = createTableSkirtTexture()
  const matSkirt = new THREE.MeshStandardNodeMaterial({ map: skirtTex, roughness: 0.62, metalness: 0.12 })
  const skirtMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.62), matSkirt)
  skirtMesh.position.set(0, tableTop - 0.36, tableZ + 0.345)
  skirtMesh.castShadow = false
  group.add(skirtMesh)

  const boardW = 0.44
  const boardD = 0.48
  const boardH = 0.024
  const boardTex = createChessboardTexture()
  const matBoard = new THREE.MeshPhysicalNodeMaterial({ map: boardTex, roughness: 0.32, clearcoat: 0.45 })
  const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(boardW, boardH, boardD), matBoard)
  boardMesh.name = 'Xiangqi_Board'
  boardMesh.position.set(0, tableTop + boardH * 0.5, tableZ)
  boardMesh.castShadow = false
  boardMesh.receiveShadow = true
  group.add(boardMesh)

  const layout = getChessEndgameLayout()
  const pieceGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.014, 24)
  const atlasTex = createChessPieceAtlas()
  const atlasOffsets = new Float32Array(layout.length * 2)
  const pieceY = tableTop + boardH + 0.007

  const padX = (112 / 1024) * boardW
  const padZ = (82 / 1024) * boardD
  const stepX = (boardW - padX * 2) / 8
  const stepZ = (boardD - padZ * 2) / 9

  const pieceAttr = new THREE.InstancedBufferAttribute(atlasOffsets, 2)
  const uvOffsetNode = instancedBufferAttribute(pieceAttr) as unknown as ReturnType<typeof vec2>
  const pieceAtlasUV = uv().mul(vec2(1 / 7, 1 / 2)).add(uvOffsetNode)
  const matPiece = new THREE.MeshStandardNodeMaterial({ roughness: 0.36, metalness: 0.06 })
  matPiece.colorNode = texture(atlasTex, pieceAtlasUV).rgb

  const pieceInstanced = new THREE.InstancedMesh(pieceGeo, matPiece, layout.length)
  pieceInstanced.name = 'Xiangqi_Pieces_32'
  pieceInstanced.castShadow = false
  pieceInstanced.receiveShadow = true

  layout.forEach((p, idx) => {
    const px = -boardW * 0.5 + padX + p.col * stepX
    const pz = tableZ - boardD * 0.5 + padZ + p.row * stepZ
    dummy.position.set(px, pieceY, pz)
    dummy.rotation.set(0, p.glyphIdx < 7 ? 0 : Math.PI, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    pieceInstanced.setMatrixAt(idx, dummy.matrix)

    const col = p.glyphIdx % 7
    const row = Math.floor(p.glyphIdx / 7)
    atlasOffsets[idx * 2] = col / 7
    atlasOffsets[idx * 2 + 1] = row === 0 ? 0.5 : 0.0
  })
  pieceInstanced.instanceMatrix.needsUpdate = true
  pieceAttr.needsUpdate = true
  group.add(pieceInstanced)

  // 6. 玉皇宮外圍圍牆（無縫銜接大面積青石磚廣場，消除懸空孤島切邊）
  const wallGeos: THREE.BufferGeometry[] = []
  const wallCapGeos: THREE.BufferGeometry[] = []
  addBox(wallGeos, 56, 3.6, 0.7, 0, 1.8, -22)
  addBox(wallGeos, 0.7, 3.6, 48, -28, 1.8, 2)
  addBox(wallGeos, 0.7, 3.6, 48, 28, 1.8, 2)
  addBox(wallCapGeos, 56.6, 0.35, 1.1, 0, 3.75, -22)
  addBox(wallCapGeos, 1.1, 0.35, 48.6, -28, 3.75, 2)
  addBox(wallCapGeos, 1.1, 0.35, 48.6, 28, 3.75, 2)
  group.add(
    mergePart(wallGeos, new THREE.MeshStandardNodeMaterial({ color: '#2b2019', roughness: 0.88 }), 'Courtyard_Walls', false, true),
  )
  group.add(
    mergePart(wallCapGeos, new THREE.MeshStandardNodeMaterial({ color: '#1b382f', roughness: 0.42 }), 'Courtyard_Wall_Caps', false, true),
  )

  // 合併亭身主結構幾何體入場景（保留核心梁柱與琉璃瓦屋頂投影，微件不重複繪製陰影以確保 Draw Calls <= 60）
  group.add(mergePart(graniteGeos, matGranite, 'Octagonal_Granite_Podium', false, true))
  group.add(mergePart(plinthGeos, matStonePlinth, 'Column_Plinths', false, true))
  group.add(mergePart(vermilionGeos, matVermilion, 'Pavilion_Vermilion_Frame', true, true))
  group.add(mergePart(darkWoodGeos, matDarkWood, 'Pavilion_Railings_Dougong', true, true))
  group.add(mergePart(roofSubGeos, matDarkWood, 'Roof_Substructure', false, true))
  group.add(mergePart(teakGeos, matTeak, 'Consultation_Table', false, true))
  group.add(mergePart(bronzeGeos, matBronzeGold, 'Roof_Finials', false, true))

  // 7. 八角宮燈（雙 InstancedMesh，僅 2 次 Draw Call，具備 TSL 透光與阻尼單擺物理）
  const silkTex = createLanternSilkTexture()
  const matLanternSilk = createLanternSilkMaterial(silkTex, uCandleIntensity)
  const lanterns: LanternPendulum[] = []
  const lanternFrameGeos: THREE.BufferGeometry[] = []
  addCyl(lanternFrameGeos, 0.008, 0.008, 0.24, 6, 0, -0.12, 0)
  addCyl(lanternFrameGeos, 0.05, 0.17, 0.08, 6, 0, -0.24, 0)
  addCyl(lanternFrameGeos, 0.13, 0.06, 0.05, 6, 0, -0.58, 0)
  const mergedLanternFrameGeo = mergeGeometries(
    lanternFrameGeos.map(g => (g.index ? g.toNonIndexed() : g)),
    false,
  )
  for (const g of lanternFrameGeos) g.dispose()

  const lanternShadeGeo = new THREE.CylinderGeometry(0.14, 0.12, 0.30, 6)
  lanternShadeGeo.translate(0, -0.41, 0)

  const lanternFrameInst = new THREE.InstancedMesh(mergedLanternFrameGeo, matDarkWood, 8)
  lanternFrameInst.name = 'Octagonal_Lantern_Frames'
  const lanternShadeInst = new THREE.InstancedMesh(lanternShadeGeo, matLanternSilk, 8)
  lanternShadeInst.name = 'Octagonal_Lantern_Shades'

  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    const lx = Math.sin(a) * 4.18
    const lz = Math.cos(a) * 4.18
    const ly = lowerEaveY + 0.02
    lanterns.push({ baseX: lx, baseY: ly, baseZ: lz, angleX: 0, angleZ: 0, velX: 0, velZ: 0, phase: i * 0.9 })
    dummy.position.set(lx, ly, lz)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    lanternFrameInst.setMatrixAt(i, dummy.matrix)
    lanternShadeInst.setMatrixAt(i, dummy.matrix)
  }
  lanternFrameInst.instanceMatrix.needsUpdate = true
  lanternShadeInst.instanceMatrix.needsUpdate = true
  group.add(lanternFrameInst, lanternShadeInst)

  // 宮燈暖橘點光源 (#FF9E44) — 照亮亭內象棋桌、木柱與青石磚暖色光暈（主陰影由月光方向光統一投射以壓低 Draw Calls <= 60）
  const centerLight = new THREE.PointLight('#FF9E44', 4.6, 16, 1.4)
  centerLight.position.set(0, 3.05, tableZ)
  group.add(centerLight)

  const frontWarmLight = new THREE.PointLight('#FF9E44', 2.6, 13, 1.55)
  frontWarmLight.position.set(0, 2.75, 3.6)
  group.add(frontWarmLight)

  // 8. 原汁原味復用「天心仙姑」3D 模型 (tianxin-fairy-3d.glb) 正面朝向 +Z 端坐於亭內棋盤後方
  const fairyLoader = new GLTFLoader()
  fairyLoader.load(
    './assets/tianxin-fairy-3d.glb',
    gltf => {
      const model = gltf.scene
      model.name = 'Tianxin_Fairy_GLB'
      model.traverse(child => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true
          child.receiveShadow = true
        }
      })
      model.rotation.y = -Math.PI / 2
      const rawBox = new THREE.Box3().setFromObject(model)
      const rawSize = rawBox.getSize(new THREE.Vector3())
      const targetH = 1.62
      const s = rawSize.y > 0.01 ? targetH / rawSize.y : 1
      model.scale.setScalar(s)
      model.updateMatrixWorld(true)
      const scaledBox = new THREE.Box3().setFromObject(model)
      const center = scaledBox.getCenter(new THREE.Vector3())
      model.position.set(-center.x, podiumTop - scaledBox.min.y, -0.95 - center.z)
      group.add(model)
    },
    undefined,
    err => console.warn('[Pavilion] tianxin-fairy-3d.glb 載入失敗：', err),
  )

  // 9. 原汁原味復用「月華仙子（青瓷款）」3D 公仔，立於亭前青石廣場迎接參拜者
  const moonFairy = createMoonFairyCeladon()
  moonFairy.root.name = 'Moon_Fairy_Celadon'
  moonFairy.root.position.set(-1.35, 0, 5.15)
  moonFairy.root.rotation.y = 0.22
  moonFairy.root.scale.setScalar(1.18)
  // 將同材質靜態微件（髮絲、珠飾、衣褶等）批次合併，保留透明蝶翼與飄浮星塵動態，大幅壓低 Draw Call <= 60
  moonFairy.root.updateMatrixWorld(true)
  const mfRootInv = new THREE.Matrix4().copy(moonFairy.root.matrixWorld).invert()
  const mfBuckets = new Map<THREE.Material, { geo: THREE.BufferGeometry; mesh: THREE.Mesh }[]>()
  moonFairy.root.traverse(obj => {
    if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh) return
    if (Array.isArray(obj.material)) return
    const mat = obj.material as THREE.MeshStandardMaterial
    // 保留半透明光翼（略過重複的 CPU 小光球，由 1,500 顆 GPU Compute 靈氣粒子統一渲染以壓低 Draw Calls <= 60）
    if (mat.transparent) {
      obj.castShadow = false
      const gName = obj.geometry.type
      if (gName === 'SphereGeometry' || gName === 'OctahedronGeometry') {
        obj.visible = false
      }
      return
    }
    obj.castShadow = false
    const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone()
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(mfRootInv, obj.matrixWorld))
    if (!g.attributes.normal) g.computeVertexNormals()
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    }
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
    }
    if (!mfBuckets.has(mat)) mfBuckets.set(mat, [])
    mfBuckets.get(mat)!.push({ geo: g, mesh: obj })
  })
  for (const [mat, items] of mfBuckets) {
    if (items.length <= 1) {
      items.forEach(it => it.geo.dispose())
      continue
    }
    const merged = mergeGeometries(
      items.map(it => it.geo),
      false,
    )
    items.forEach(it => it.geo.dispose())
    if (!merged) continue
    const batched = new THREE.Mesh(merged, mat)
    batched.castShadow = false
    batched.receiveShadow = true
    moonFairy.root.add(batched)
    for (const it of items) it.mesh.parent?.remove(it.mesh)
  }
  group.add(moonFairy.root)

  // 10. 42 竿程序化翠竹與竹葉叢（TSL 微風頂點擺動，2 個 InstancedMesh）
  const matBambooStalk = createBambooWindMaterial('#2e6243', 0.46, uWindStrength, false)
  const matBambooLeaf = createBambooWindMaterial('#3f7c52', 0.52, uWindStrength, true)

  const bambooCount = 42
  const stalkSegments = 7
  const stalkInstanced = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.055, 0.068, 0.92, 8),
    matBambooStalk,
    bambooCount * stalkSegments,
  )
  stalkInstanced.name = 'Bamboo_Stalks_42'
  stalkInstanced.castShadow = false
  stalkInstanced.receiveShadow = true

  const leafPerBamboo = 14
  const leafGeo = new THREE.PlaneGeometry(0.14, 0.62)
  leafGeo.translate(0, 0.31, 0)
  const leafInstanced = new THREE.InstancedMesh(leafGeo, matBambooLeaf, bambooCount * leafPerBamboo)
  leafInstanced.name = 'Bamboo_Leaves'

  let stalkIdx = 0
  let leafIdx = 0
  for (let i = 0; i < bambooCount; i += 1) {
    const hA = hash2D(i, 101)
    const hR = hash2D(i, 202)
    const hH = hash2D(i, 303)
    // 避開正面鏡頭視線扇區
    const angle = Math.PI * 0.38 + hA * (Math.PI * 1.24)
    const rad = 6.0 + hR * 7.5
    const bx = Math.sin(angle) * rad
    const bz = Math.cos(angle) * rad
    const heightScale = 0.85 + hH * 0.55

    for (let s = 0; s < stalkSegments; s += 1) {
      const sy = (s + 0.5) * 0.90 * heightScale
      const taper = 1 - s * 0.075
      dummy.position.set(bx, sy, bz)
      dummy.rotation.set(
        (hash2D(i, s + 11) - 0.5) * 0.04,
        hash2D(i, s + 21) * Math.PI,
        (hash2D(i, s + 31) - 0.5) * 0.04,
      )
      dummy.scale.set(taper, heightScale, taper)
      dummy.updateMatrix()
      stalkInstanced.setMatrixAt(stalkIdx++, dummy.matrix)
    }

    for (let l = 0; l < leafPerBamboo; l += 1) {
      const ly = (2.4 + hash2D(i, l + 400) * 3.8) * heightScale
      const la = hash2D(i, l + 500) * Math.PI * 2
      dummy.position.set(bx + Math.cos(la) * 0.08, ly, bz + Math.sin(la) * 0.08)
      dummy.rotation.set(0.65 + hash2D(i, l + 600) * 0.55, la, 0)
      dummy.scale.setScalar(0.85 + hash2D(i, l + 700) * 0.55)
      dummy.updateMatrix()
      leafInstanced.setMatrixAt(leafIdx++, dummy.matrix)
    }
  }
  stalkInstanced.instanceMatrix.needsUpdate = true
  leafInstanced.instanceMatrix.needsUpdate = true
  group.add(stalkInstanced, leafInstanced)

  // 11. 玉皇宮經典櫻花樹叢（6 株，InstancedMesh 樹幹＋粉櫻樹冠，僅 2 Draw Calls）
  const sakuraCoords: [number, number, number][] = [
    [-7.8, -5.2, 1.08],
    [8.2, -4.8, 1.12],
    [-11.2, 1.8, 0.96],
    [11.4, 2.2, 1.02],
    [-6.2, -11.5, 1.18],
    [6.6, -11.2, 1.15],
  ]
  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.28, 3.2, 10),
    new THREE.MeshStandardNodeMaterial({ color: '#462b22', roughness: 0.85 }),
    sakuraCoords.length,
  )
  trunkInst.name = 'Sakura_Trunks'
  trunkInst.castShadow = false

  const blossomPerTree = 5
  const blossomInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1.15, 12, 10),
    new THREE.MeshStandardNodeMaterial({
      color: '#e88aa8',
      roughness: 0.72,
      emissive: '#4a1b2c',
      emissiveIntensity: 0.22,
    }),
    sakuraCoords.length * blossomPerTree,
  )
  blossomInst.name = 'Sakura_Blossoms'
  blossomInst.castShadow = false

  let bIdx = 0
  sakuraCoords.forEach(([tx, tz, sc], idx) => {
    dummy.position.set(tx, 1.6 * sc, tz)
    dummy.rotation.set(0, idx * 1.1, 0)
    dummy.scale.set(sc, sc, sc)
    dummy.updateMatrix()
    trunkInst.setMatrixAt(idx, dummy.matrix)

    const offsets: [number, number, number, number][] = [
      [0, 3.55, 0, 1.15],
      [-0.95, 3.1, 0.55, 0.86],
      [0.95, 3.05, -0.45, 0.90],
      [0.35, 3.2, 0.85, 0.82],
      [-0.45, 3.15, -0.82, 0.84],
    ]
    for (const [ox, oy, oz, os] of offsets) {
      dummy.position.set(tx + ox * sc, oy * sc, tz + oz * sc)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(os * sc, os * 0.78 * sc, os * sc)
      dummy.updateMatrix()
      blossomInst.setMatrixAt(bIdx++, dummy.matrix)
    }
  })
  trunkInst.instanceMatrix.needsUpdate = true
  blossomInst.instanceMatrix.needsUpdate = true
  group.add(trunkInst, blossomInst)

  // 12. 深藍夜空高懸明月（柔和徑向光暈，構圖位於雙層琉璃瓦頂後方偏左上）
  const moonGroup = new THREE.Group()
  moonGroup.name = 'Night_Full_Moon'
  moonGroup.position.set(-5.6, 10.6, -24)
  const haloCv = document.createElement('canvas')
  haloCv.width = 256
  haloCv.height = 256
  const hCtx = haloCv.getContext('2d')!
  const hGrad = hCtx.createRadialGradient(128, 128, 18, 128, 128, 128)
  hGrad.addColorStop(0.0, 'rgba(255, 250, 228, 0.96)')
  hGrad.addColorStop(0.24, 'rgba(244, 240, 214, 0.90)')
  hGrad.addColorStop(0.32, 'rgba(165, 198, 242, 0.34)')
  hGrad.addColorStop(0.65, 'rgba(110, 152, 215, 0.10)')
  hGrad.addColorStop(1.0, 'rgba(110, 152, 215, 0.0)')
  hCtx.fillStyle = hGrad
  hCtx.fillRect(0, 0, 256, 256)
  const haloTex = new THREE.CanvasTexture(haloCv)
  haloTex.colorSpace = THREE.SRGBColorSpace
  const moonHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 11.5),
    new THREE.MeshBasicNodeMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  moonGroup.add(moonHalo)
  group.add(moonGroup)

  const updateLanterns = (dt: number, simTime: number, windMult: number) => {
    const kSpring = 18.0
    const kDamp = 2.4
    for (let i = 0; i < lanterns.length; i += 1) {
      const l = lanterns[i]
      const gustX =
        (Math.sin(simTime * 1.45 + l.phase) * 0.48 + Math.sin(simTime * 3.1 + l.phase * 1.7) * 0.22) * windMult
      const gustZ =
        (Math.cos(simTime * 1.25 + l.phase * 0.8) * 0.36 + Math.cos(simTime * 2.7 + l.phase) * 0.18) * windMult

      l.velX += (-kSpring * l.angleX - kDamp * l.velX + gustX) * dt
      l.velZ += (-kSpring * l.angleZ - kDamp * l.velZ + gustZ) * dt
      l.angleX += l.velX * dt
      l.angleZ += l.velZ * dt

      dummy.position.set(l.baseX, l.baseY, l.baseZ)
      dummy.rotation.set(l.angleX, 0, l.angleZ)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      lanternFrameInst.setMatrixAt(i, dummy.matrix)
      lanternShadeInst.setMatrixAt(i, dummy.matrix)
    }
    lanternFrameInst.instanceMatrix.needsUpdate = true
    lanternShadeInst.instanceMatrix.needsUpdate = true
  }

  return {
    group,
    lanterns,
    interiorLights: [centerLight, frontWarmLight],
    moonFairy,
    moonGroup,
    updateLanterns,
  }
}
