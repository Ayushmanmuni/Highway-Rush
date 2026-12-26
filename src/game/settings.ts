export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  steeringSensitivity: number;
  controlMode: 'auto' | 'touch' | 'keyboard';
  graphicsQuality: 'low' | 'medium' | 'high';
}

const SETTINGS_STORAGE_KEY = 'highway_rush_settings_v1';

const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.9,
  musicVolume: 0.8,
  sfxVolume: 0.9,
  steeringSensitivity: 1.0,
  controlMode: 'auto',
  graphicsQuality: 'high',
};

export function loadGameSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      masterVolume: typeof parsed.masterVolume === 'number' ? Math.max(0, Math.min(1, parsed.masterVolume)) : DEFAULT_SETTINGS.masterVolume,
      musicVolume: typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(1, parsed.musicVolume)) : DEFAULT_SETTINGS.musicVolume,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
      steeringSensitivity: typeof parsed.steeringSensitivity === 'number' ? Math.max(0.5, Math.min(2.0, parsed.steeringSensitivity)) : DEFAULT_SETTINGS.steeringSensitivity,
      controlMode: parsed.controlMode === 'auto' || parsed.controlMode === 'touch' || parsed.controlMode === 'keyboard' ? parsed.controlMode : DEFAULT_SETTINGS.controlMode,
      graphicsQuality: parsed.graphicsQuality === 'low' || parsed.graphicsQuality === 'medium' || parsed.graphicsQuality === 'high' ? parsed.graphicsQuality : DEFAULT_SETTINGS.graphicsQuality,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
