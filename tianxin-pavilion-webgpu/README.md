# 《玉皇宮 · 天心仙姑問事亭》WebGPU 3D 互動網頁

本專案為《玉皇宮 · 天心仙姑問事亭》（Tianxin Immortal Pavilion）之純 **WebGPU (`three/webgpu` + `three/tsl`)** 3D 互動網頁，原汁原味復用玉皇宮既有 3D 資產與角色模型，不依賴任何外部網路貼圖或遠端模型。

## 本機預覽網址
- **獨立 WebGPU 問事亭觀測頁**：http://localhost:5174/
- **玉皇宮主場景（WebGPURenderer 統合版，VER 3.75.90）**：http://localhost:5173/

> 請使用支援 WebGPU 的最新版桌面 Chrome／Edge，並透過安全連線（`http://localhost` 或 `https://`）開啟以啟用 `navigator.gpu`。

## 鎖定技術棧
| 套件 | 版本 |
| :--- | :--- |
| `vite` | `7.3.7` |
| `typescript` | `5.9.3` |
| `three` | `0.185.1`（`three/webgpu` + `three/tsl`） |
| `@types/three` | `0.185.4` |

## 實機效能測試報告（1440×900）
| 測試項目 | 實測結果 |
| :--- | :--- |
| 測試瀏覽器 | Google Chrome `158.0.0.0`（硬體加速啟用） |
| 顯示卡資訊（GPU Adapter Info） | `intel / xe-lpg` |
| 繪圖後端驗證 | `WebGPU（已驗證）`（`isWebGPUBackend === true`，禁止靜默退回 WebGL） |
| 平均幀率（FPS） | **60 FPS**（深夜全景 60 FPS / 案前棋局 60 FPS / 暮色全景 60 FPS） |
| 單幀繪製次數（Draw Calls） | **57 ~ 58 次**（`renderer.info.autoReset = false` 手動重置實測，符合 ≤ 60 紅線） |
| 單幀三角形數（Triangles） | `137,899 ~ 137,901` |
| GPU Compute 靈氣粒子數 | `1,500` 顆（金色 `#FFD27A` 與淡藍 `#9BD4FF` 靈氣光塵） |
| 主控台錯誤 / WGSL 警告 | **0 Errors / 0 Warnings** |

## 核心還原與 WebGPU 特效清單
- **建築與環境復用**：重簷八角黛綠琉璃瓦屋頂（`InstancedMesh`）、金邊脊飾、黑底金字「天心仙姑」匾額、入口兩盆荷花缸、三階青石台基、76×76 米青石磚廣場地坪（TSL 縫隙月光與宮燈暖火反光）、圍牆、42 竿 TSL 微風翠竹、6 株玉皇宮櫻花樹、深藍夜空（`#070D19` → `#132038`）與柔和明月。
- **既有角色與問事桌面**：亭內端坐原版 `天心仙姑` 3D 模型（`public/assets/tianxin-fairy-3d.glb`），亭前立有原版 `月華仙子（青瓷款）` 3D 公仔（`src/moon-fairy-celadon.ts`，含半透明光翼）；問事案桌中央擺設花梨木象棋盤與 32 枚立體象棋子（全場無竹籤筒、無香爐、無聖筊）。
- **極簡四區原生 HTML 介面**：左上「靈樞觀測所」、右上「即時觀測＋可收合場景設定」、左下「天心仙姑問事亭」、底部三顆互動膠囊按鈕（`🌙 暮色 / 深夜`、`♟ 案前棋局 / 全景`、`⟲ 還原視角`）。

## 1440×900 實景截圖

### 深夜全景（明月・八角重簷亭・天心仙姑・月華仙子）
![深夜全景 1440x900](./docs/pavilion-night-panorama-1440x900.png)

### 案前棋局特寫（花梨木象棋盤・32 枚立體棋子・天心仙姑）
![案前棋局特寫 1440x900](./docs/pavilion-chess-closeup-1440x900.png)

### 暮色全景（切換時辰與宮燈亮度）
![暮色全景 1440x900](./docs/pavilion-dusk-panorama-1440x900.png)
