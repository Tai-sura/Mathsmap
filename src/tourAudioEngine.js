/**
 * Uni+ Audio-Master & 3-Clock Synchronization Engine
 * Decouples Scientific Time, Presentation Time (monotonic performance.now()),
 * and Narration Time (audio.currentTime with blob: preloading and loadedmetadata guard).
 */

export const AUDIO_STATES = {
  IDLE: 'IDLE',
  LOADING: 'LOADING',
  READY: 'READY',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  BUFFERING: 'BUFFERING',
  SEEKING: 'SEEKING',
  COMPLETED: 'COMPLETED',
  ERROR: 'ERROR',
};

export class TourAudioEngine {
  constructor() {
    this.state = AUDIO_STATES.IDLE;
    this.audio = null;
    this.blobCache = new Map(); // src -> blobUrl
    this.tourAudioMeta = { stageIdx: -1, lang: 'zh', src: null };
    this.waitFrozen = false;
    this.lastFrameMs = 0;
    this.presentationTime = 0;
    this.scientificTime = 0;
    this.loadNonce = 0;
    this.voiceEnabled = false;
    this.speaking = false;
  }

  setVoiceEnabled(on) {
    this.voiceEnabled = Boolean(on);
    if (!this.voiceEnabled) this.stopSpeech();
  }

  stopSpeech() {
    this.speaking = false;
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  speakFallback(text, { lang = 'zh', rate = 1 } = {}) {
    if (!this.voiceEnabled || !text) return false;
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      this.speaking = false;
      return false;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      const targetLang = lang === 'en' ? 'en-GB' : 'zh-HK';
      u.lang = targetLang;
      u.rate = Math.max(0.5, Math.min(2, rate || 1));
      const voices = typeof window.speechSynthesis.getVoices === 'function' ? window.speechSynthesis.getVoices() : [];
      if (voices && voices.length) {
        const prefix = lang === 'en' ? 'en' : 'zh';
        const exact = voices.find((v) => v.lang && v.lang.toLowerCase() === targetLang.toLowerCase());
        const loose = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix));
        if (exact || loose) u.voice = exact || loose;
      }
      this.speaking = false;
      u.onstart = () => { this.speaking = true; };
      u.onend = () => { this.speaking = false; };
      u.onerror = () => { this.speaking = false; };
      window.speechSynthesis.speak(u);
      return true;
    } catch (_) {
      this.speaking = false;
      return false;
    }
  }

  isSpeaking() {
    try {
      const synthSpeaking = typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.speaking;
      return Boolean(synthSpeaking || this.speaking);
    } catch (_) {
      return Boolean(this.speaking);
    }
  }

  resetMonotonicClock(nowMs = performance.now()) {
    this.lastFrameMs = nowMs;
  }

  /**
   * Computes monotonic real elapsed delta (unclamped for timeline fidelity,
   * while physics callers may clamp separately if desired).
   */
  stepClocks(nowMs = performance.now(), { playing = true, speed = 1 } = {}) {
    if (!this.lastFrameMs) this.lastFrameMs = nowMs;
    const rawDt = Math.max(0, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;
    const dt = Math.min(0.25, rawDt);
    if (playing && !this.waitFrozen) {
      this.presentationTime += rawDt * speed;
      this.scientificTime += dt * speed;
    }
    return { rawDt, dt, presentationTime: this.presentationTime, scientificTime: this.scientificTime };
  }

  async preloadAudio(src) {
    if (!src) return null;
    if (this.blobCache.has(src)) return this.blobCache.get(src);
    const resp = await fetch(src);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} loading ${src}`);
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    this.blobCache.set(src, url);
    return url;
  }

  stop() {
    this.loadNonce++;
    this.waitFrozen = false;
    this.stopSpeech();
    if (this.audio) {
      try {
        this.audio.pause();
      } catch (_) {}
    }
    if (this.state !== AUDIO_STATES.IDLE) {
      this.state = AUDIO_STATES.PAUSED;
    }
  }

  /**
   * Loads & plays audio for (stageIdx, lang, src) using full metadata tuple check
   * and loadedmetadata seek guard so seeking never flashes 0:00.
   */
  async loadAndPlay({ stageIdx, lang, src, targetFrac = 0, onEnded }) {
    if (!src) {
      this.tourAudioMeta = { stageIdx, lang, src: null };
      this.state = AUDIO_STATES.IDLE;
      this.waitFrozen = false;
      return { mode: 'silent' };
    }

    const sameAudio =
      this.tourAudioMeta.stageIdx === stageIdx &&
      this.tourAudioMeta.lang === lang &&
      this.tourAudioMeta.src === src &&
      this.audio != null;

    if (sameAudio) {
      if (this.audio.duration && targetFrac >= 0) {
        this.state = AUDIO_STATES.SEEKING;
        this.audio.currentTime = Math.max(0, Math.min(this.audio.duration, targetFrac * this.audio.duration));
      }
      this.state = AUDIO_STATES.PLAYING;
      try {
        await this.audio.play();
      } catch (_) {
        this.state = AUDIO_STATES.PAUSED;
      }
      return { mode: 'audio', reused: true };
    }

    const nonce = ++this.loadNonce;
    this.stop();
    this.loadNonce = nonce; // preserve across stop()
    this.waitFrozen = true;
    this.state = AUDIO_STATES.LOADING;
    this.tourAudioMeta = { stageIdx, lang, src };

    try {
      const objectUrl = await this.preloadAudio(src);
      if (nonce !== this.loadNonce) return { mode: 'aborted' };
      const audio = new Audio(objectUrl);
      audio.preload = 'metadata';
      this.audio = audio;

      await new Promise((resolve) => {
        if (audio.readyState >= 1) {
          resolve();
          return;
        }
        const onReady = () => {
          audio.removeEventListener('loadedmetadata', onReady);
          resolve();
        };
        const onErr = () => {
          audio.removeEventListener('error', onErr);
          resolve();
        };
        audio.addEventListener('loadedmetadata', onReady);
        audio.addEventListener('error', onErr);
      });

      if (nonce !== this.loadNonce) return { mode: 'aborted' };

      if (targetFrac > 0.005 && isFinite(audio.duration) && audio.duration > 0) {
        this.state = AUDIO_STATES.SEEKING;
        audio.currentTime = targetFrac * audio.duration;
      }

      audio.onwaiting = () => {
        this.waitFrozen = true;
        this.state = AUDIO_STATES.BUFFERING;
      };
      audio.onplaying = () => {
        this.waitFrozen = false;
        this.state = AUDIO_STATES.PLAYING;
      };
      audio.onended = () => {
        this.waitFrozen = false;
        this.state = AUDIO_STATES.COMPLETED;
        if (typeof onEnded === 'function') onEnded();
      };

      this.waitFrozen = false;
      this.state = AUDIO_STATES.READY;
      try {
        await audio.play();
        this.state = AUDIO_STATES.PLAYING;
      } catch (_) {
        this.state = AUDIO_STATES.PAUSED;
      }
      return { mode: 'audio', duration: audio.duration || null };
    } catch (_) {
      if (nonce !== this.loadNonce) return { mode: 'aborted' };
      this.waitFrozen = false;
      this.state = AUDIO_STATES.ERROR;
      return { mode: 'silent_fallback' };
    }
  }

  getMasterTimeSec(fallbackElapsedSec) {
    if (this.audio && this.tourAudioMeta.src && !this.audio.paused && isFinite(this.audio.currentTime)) {
      return this.audio.currentTime;
    }
    return fallbackElapsedSec;
  }

  dispose() {
    this.stop();
    this.stopSpeech();
    for (const url of this.blobCache.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
    }
    this.blobCache.clear();
  }
}
