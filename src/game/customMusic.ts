const DB_NAME = 'highway_rush_bgm_db';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';
const ACTIVE_KEY = 'active_track';
const VOLUME_PREF_KEY = 'highway_rush_bgm_volume_v1';

export interface SavedMusicTrack {
  name: string;
  type: string;
  blob: Blob;
  updatedAt: number;
}

export interface CustomMusicState {
  hasTrack: boolean;
  trackName: string | null;
  isPlaying: boolean;
  volume: number;
  error: string | null;
}

export function loadSavedMusicVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOLUME_PREF_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        return Math.max(0, Math.min(1, parsed));
      }
    }
  } catch {
    // Ignore storage errors
  }
  return 0.55;
}

export function saveMusicVolume(volume: number): void {
  try {
    window.localStorage.setItem(VOLUME_PREF_KEY, String(Math.max(0, Math.min(1, volume))));
  } catch {
    // Ignore storage errors
  }
}

function openMusicDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open music database'));
  });
}

export async function loadSavedMusicTrack(): Promise<SavedMusicTrack | null> {
  try {
    const db = await openMusicDb();
    return await new Promise<SavedMusicTrack | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(ACTIVE_KEY);
      req.onsuccess = () => {
        const res = req.result as SavedMusicTrack | undefined;
        resolve(res && res.blob ? res : null);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read track'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveMusicTrackFile(file: File): Promise<SavedMusicTrack> {
  const track: SavedMusicTrack = {
    name: file.name,
    type: file.type || 'audio/mpeg',
    blob: file,
    updatedAt: Date.now(),
  };
  const db = await openMusicDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(track, ACTIVE_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to save track'));
    tx.oncomplete = () => db.close();
  });
  return track;
}

export async function clearSavedMusicTrack(): Promise<void> {
  try {
    const db = await openMusicDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(ACTIVE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to clear track'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    // Ignore cleanup errors
  }
}

export class CustomMusicPlayer {
  private audio: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private trackName: string | null = null;
  private volume = loadSavedMusicVolume();
  private muted = false;
  private backgroundLevel: 'full' | 'low' = 'low';
  private isPlaying = false;
  private error: string | null = null;
  private onStateChange: (state: CustomMusicState) => void;

  constructor(onStateChange: (state: CustomMusicState) => void) {
    this.onStateChange = onStateChange;
  }

  public getState(): CustomMusicState {
    return {
      hasTrack: Boolean(this.objectUrl && this.trackName),
      trackName: this.trackName,
      isPlaying: this.isPlaying,
      volume: this.volume,
      error: this.error,
    };
  }

  private emit(): void {
    this.onStateChange(this.getState());
  }

  private applyGain(): void {
    if (!this.audio) return;
    const scale = this.backgroundLevel === 'low' ? 0.24 : 1.0;
    const effective = this.muted ? 0 : this.volume * scale;
    this.audio.volume = Math.max(0, Math.min(1, effective));
    this.audio.muted = this.muted;
  }

  private releaseAudio(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
      this.audio = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    this.isPlaying = false;
  }

  public loadBlobTrack(track: SavedMusicTrack): void {
    this.releaseAudio();
    this.error = null;
    this.trackName = track.name;
    this.objectUrl = URL.createObjectURL(track.blob);

    const el = new Audio(this.objectUrl);
    el.loop = true;
    el.preload = 'auto';
    el.onplay = () => {
      this.isPlaying = true;
      this.emit();
    };
    el.onpause = () => {
      this.isPlaying = false;
      this.emit();
    };
    el.onerror = () => {
      this.error = 'Could not decode audio file. Try MP3, WAV, OGG, or M4A.';
      this.isPlaying = false;
      this.emit();
    };

    this.audio = el;
    this.applyGain();
    this.emit();
  }

  public async play(): Promise<void> {
    if (!this.audio) return;
    this.error = null;
    this.applyGain();
    try {
      await this.audio.play();
    } catch {
      // Browser autoplay policy may wait for next user click; keep UI state clean
    }
  }

  public pause(): void {
    if (!this.audio) return;
    this.audio.pause();
  }

  public seekToStart(): void {
    if (!this.audio) return;
    try {
      this.audio.currentTime = 0;
    } catch {
      // Ignore if metadata not loaded yet
    }
  }

  public async togglePlay(): Promise<void> {
    if (!this.audio) return;
    if (this.audio.paused) {
      await this.play();
    } else {
      this.pause();
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    saveMusicVolume(this.volume);
    this.applyGain();
    this.emit();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  public setDucked(ducked: boolean): void {
    this.backgroundLevel = ducked ? 'low' : 'full';
    this.applyGain();
  }

  public clear(): void {
    this.releaseAudio();
    this.trackName = null;
    this.error = null;
    this.emit();
  }

  public dispose(): void {
    this.releaseAudio();
  }
}
