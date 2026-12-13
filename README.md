# SwimPace Pro — 游泳計時鐘 PWA

專為泳池現場環境打造的跨平台游泳配速計時鐘（React + TypeScript + Vite + Tailwind CSS + Offline PWA）。

🌐 **線上使用（GitHub Pages）**：https://nono0325.github.io/Pace-Clock/

## 核心功能
- **遠距超大字體 LED 數位鐘**：等寬防跳動大字體，25m–50m 池邊清晰可讀，支援 60 秒單圈模式與即時系統同步。
- **四組泳池高對比主題一鍵切換**：經典紅光 LED、經典螢光綠 LED、現代極簡運動深色、戶外強光抗反光白底（點擊右上角主題鍵或按快捷鍵 `T`）。
- **零漂移單調計時核心**：採用 `performance.now()` 單調時鐘基準，搭配 `requestAnimationFrame` 渲染，長時間運作與分頁切換皆不漂移。
- **快速包乾 / 間歇模式**：常用泳池包乾快捷（0:30–2:30）、趟數 × 包乾時間設定、起跳預備倒數、3-2-1-GO Web Audio 離線蜂鳴器／哨音與全螢幕邊框閃爍。
- **多段訓練課表編輯器（Workout Builder）**：內建 4 組游泳訓練範本，支援自訂熱身／主課表／休息／緩和並儲存於本機。
- **泳池配速換算器（Pace Calculator）**：支援 25m / 50m / 25yd 池長，自動計算各距離過點與 5 秒取整包乾建議，一鍵送至快速包乾。
- **分段碼表（Stopwatch & Splits）**：記錄每圈單趟／累計成績、自動統計最快與平均圈速，並支援一鍵複製 CSV。
- **泳池現場防護**：Screen Wake Lock 螢幕恆亮、濕手防誤觸鎖定（長按 1.4 秒解鎖）、全螢幕模式與 100% 離線可用 PWA。

## 啟動與指令

```bash
# 開發模式（本機預覽）
npm run dev

# 區網分享（讓同 Wi-Fi 的 iPad / 手機直接連線測試）
npm run dev -- --host

# 執行單元測試
npm test

# 正式建置（含離線 Service Worker 與 PWA Manifest）
npm run build
```

## 鍵盤快捷鍵（池邊筆電適用）
- `Space`：開始 / 暫停
- `R`：重置
- `L`：計圈（分段碼表模式）
- `T`：一鍵切換主題
- `F`：切換全螢幕
