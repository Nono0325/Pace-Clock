import React from 'react';
import { Bell, Palette, Play, Sliders, Sun, Volume2, X } from 'lucide-react';
import { THEME_ORDER, THEMES } from '../data/presets';
import { audioEngine } from '../engine/audioEngine';
import type { SoundProfile, ThemeConfig, UserPreferences } from '../types/paceClock';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  prefs: UserPreferences;
  onChange: (patch: Partial<UserPreferences>) => void;
  theme: ThemeConfig;
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
}

const SOUND_PROFILES: { id: SoundProfile; label: string; desc: string }[] = [
  { id: 'buzzer', label: '泳池電子蜂鳴', desc: '雙音起跳喇叭，穿透力最強' },
  { id: 'whistle', label: '教練哨音', desc: '模擬池邊高頻哨聲' },
  { id: 'beep', label: '清晰純高音', desc: '俐落電子提示音' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  prefs,
  onChange,
  theme,
  wakeLockSupported,
  wakeLockActive,
}) => {
  if (!open) return null;

  const ToggleRow = ({
    label,
    desc,
    checked,
    onToggle,
  }: {
    label: string;
    desc: string;
    checked: boolean;
    onToggle: () => void;
  }) => (
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center justify-between gap-3 p-3 rounded-xl text-left cursor-pointer"
      style={{ backgroundColor: theme.bg, border: `1px solid ${theme.border}` }}
    >
      <div>
        <div className="text-sm font-bold">{label}</div>
        <div className="text-xs mt-0.5" style={{ color: theme.muted }}>
          {desc}
        </div>
      </div>
      <div
        className="w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
        style={{
          backgroundColor: checked ? theme.accent : theme.border,
          justifyContent: checked ? 'flex-end' : 'flex-start',
        }}
      >
        <span
          className="w-5 h-5 rounded-full block shadow"
          style={{ backgroundColor: theme.isLight ? '#ffffff' : '#09090b' }}
        />
      </div>
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl p-5 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5"
        style={{
          backgroundColor: theme.surface,
          border: `1px solid ${theme.border}`,
          color: theme.text,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5" style={{ color: theme.accent }} />
            <h2 className="text-lg font-bold">泳池顯示與音效設定</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl cursor-pointer"
            style={{ backgroundColor: theme.bg, color: theme.muted }}
            aria-label="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Themes */}
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold mb-2.5" style={{ color: theme.muted }}>
            <Palette className="w-4 h-4" />
            視覺主題（亦可於頂部列一鍵循環切換）
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {THEME_ORDER.map((tid) => {
              const t = THEMES[tid];
              const selected = prefs.theme === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => onChange({ theme: tid })}
                  className="p-3 rounded-xl text-left cursor-pointer transition-transform active:scale-98"
                  style={{
                    backgroundColor: t.bg,
                    border: `2px solid ${selected ? t.accent : t.border}`,
                    color: t.text,
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-black">{t.name}</span>
                    <span
                      className="w-3.5 h-3.5 rounded-full"
                      style={{ backgroundColor: t.accent, boxShadow: t.glow }}
                    />
                  </div>
                  <div className="text-[11px] leading-snug" style={{ color: t.muted }}>
                    {t.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Audio Profile */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-1.5 text-xs font-bold" style={{ color: theme.muted }}>
              <Volume2 className="w-4 h-4" />
              出發提示音效
            </span>
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playGo(prefs.soundProfile);
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: theme.bg,
                border: `1px solid ${theme.border}`,
                color: theme.accent,
              }}
            >
              <Play className="w-3 h-3" />
              試聽起跳音
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {SOUND_PROFILES.map((sp) => {
              const active = prefs.soundProfile === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    onChange({ soundProfile: sp.id });
                    audioEngine.unlock();
                    audioEngine.playCountdown(sp.id);
                  }}
                  className="p-2.5 rounded-xl text-left cursor-pointer"
                  style={{
                    backgroundColor: active ? `${theme.accent}22` : theme.bg,
                    border: `1.5px solid ${active ? theme.accent : theme.border}`,
                  }}
                >
                  <div className="text-xs font-black">{sp.label}</div>
                  <div className="text-[10px] mt-0.5 leading-tight" style={{ color: theme.muted }}>
                    {sp.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold mb-1" style={{ color: theme.muted }}>
            <Bell className="w-4 h-4" />
            提示與計時細節
          </div>
          <ToggleRow
            label="出發聲音提示（3-2-1-GO）"
            desc="支援外接藍牙喇叭，離線零延遲合成音訊"
            checked={prefs.soundEnabled}
            onToggle={() => onChange({ soundEnabled: !prefs.soundEnabled })}
          />
          <ToggleRow
            label="全螢幕邊框視覺閃爍"
            desc="倒數 3 秒黃光閃爍、出發瞬間綠光閃爍（戴泳帽超實用）"
            checked={prefs.flashEnabled}
            onToggle={() => onChange({ flashEnabled: !prefs.flashEnabled })}
          />
          <ToggleRow
            label="顯示 1/10 秒小數（.d）"
            desc="於數位計時模式顯示十分之一秒精度"
            checked={prefs.showTenths}
            onToggle={() => onChange({ showTenths: !prefs.showTenths })}
          />
          <ToggleRow
            label="自由鐘 60 秒單圈模式（:00–:59）"
            desc="開啟後自由鐘僅循環顯示秒數 :00 至 :59，仿傳統泳池壁掛電子鐘"
            checked={prefs.wrap60Seconds}
            onToggle={() => onChange({ wrap60Seconds: !prefs.wrap60Seconds })}
          />
          <ToggleRow
            label="自由鐘同步系統即時時間"
            desc="與真實時鐘分秒同步走時，無須手動按開始"
            checked={prefs.wallSyncMode}
            onToggle={() => onChange({ wallSyncMode: !prefs.wallSyncMode })}
          />
          <ToggleRow
            label="螢幕恆亮（Screen Wake Lock）"
            desc={
              wakeLockSupported
                ? wakeLockActive
                  ? '目前運作中：訓練時裝置不會自動休眠'
                  : '支援：啟動計時後自動防止休眠'
                : '此瀏覽器不支援 Wake Lock API，請於系統設定延長螢幕休眠'
            }
            checked={prefs.wakeLockEnabled}
            onToggle={() => onChange({ wakeLockEnabled: !prefs.wakeLockEnabled })}
          />
        </div>

        {/* Shortcuts footnote */}
        <div
          className="rounded-xl p-3 text-xs flex items-center gap-2"
          style={{ backgroundColor: theme.bg, color: theme.muted }}
        >
          <Sun className="w-4 h-4 shrink-0" style={{ color: theme.accent }} />
          <span>
            快捷鍵：<strong>Space</strong> 開始/暫停 · <strong>R</strong> 重置 ·{' '}
            <strong>L</strong> 計圈 · <strong>T</strong> 一鍵切換主題 · <strong>F</strong> 全螢幕
          </span>
        </div>
      </div>
    </div>
  );
};
