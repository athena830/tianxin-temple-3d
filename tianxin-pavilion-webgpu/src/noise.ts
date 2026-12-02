/**
 * 確定性整數雜湊與雙線性平滑雜訊系統
 * 確保青石板紋理、木紋年輪、棋盤木紋、竹節高度與竹葉分布位置每次開啟皆完全一致。
 */
export function hash2D(x: number, y: number): number {
  let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801)
  n = Math.imul(n ^ (n >>> 16), 2246822519)
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296
}

export function smoothstep01(t: number): number {
  return t * t * (3 - 2 * t)
}

/** 連續雜訊：採相鄰四格雙線性平滑插值 */
export function valueNoise2D(x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const fx = smoothstep01(x - xi)
  const fy = smoothstep01(y - yi)

  const v00 = hash2D(xi, yi)
  const v10 = hash2D(xi + 1, yi)
  const v01 = hash2D(xi, yi + 1)
  const v11 = hash2D(xi + 1, yi + 1)

  const nx0 = v00 + (v10 - v00) * fx
  const nx1 = v01 + (v11 - v01) * fx
  return nx0 + (nx1 - nx0) * fy
}

export function fbm2D(x: number, y: number, octaves = 4): number {
  let value = 0
  let amp = 0.5
  let freq = 1
  let norm = 0
  for (let i = 0; i < octaves; i += 1) {
    value += amp * valueNoise2D(x * freq, y * freq)
    norm += amp
    amp *= 0.5
    freq *= 2.02
  }
  return value / norm
}
