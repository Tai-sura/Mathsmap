/**
 * Uni+ Audio-Master & 3-Clock Synchronization Engine (V2.5)
 * Decouples Scientific Time, Presentation Time (monotonic performance.now()),
 * and Narration Time (audio.currentTime with blob: preloading and loadedmetadata guard),
 * and coordinates 3 mutually exclusive tracks: tour_zh (F), tutor_zh (M), tour_en (M).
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
    this.pendingFetches = new Map(); // src -> Promise<blobUrl> (never aborted)
    this.tourAudioMeta = { stageIdx: -1, lang: 'zh', src: null };
    this.manifestTracks = new Map(); // id -> track record
    this.byKey = new Map(); // `${track}:${sceneIdx}` -> track record
    this.manifestVoices = {};
    this.manifestLoaded = false;
    this.activeChannel = 'none';
    this.activeTrackId = null;
    this.activeVoiceId = null;
    this.playbackRate = 1;
    this.waitFrozen = false;
    this.lastFrameMs = 0;
    this.presentationTime = 0;
    this.scientificTime = 0;
    this.loadNonce = 0;
    this.voiceEnabled = false;
    this.speaking = false;
    this.autoplayBlocked = false;
  }

  async loadManifest(url = './audio/manifest.json') {
    try {
      const resp = await fetch(url);
      if (!resp.ok) return false;
      const data = await resp.json();
      if (!data || !Array.isArray(data.tracks)) return false;
      this.manifestTracks.clear();
      this.byKey.clear();
      for (const item of data.tracks) {
        if (!item || !item.id) continue;
        this.manifestTracks.set(item.id, item);
        this.byKey.set(`${item.track}:${item.sceneIdx}`, item);
      }
      this.manifestVoices = data.voices || {};
      this.manifestLoaded = true;
      return true;
    } catch (_) {
      return false;
    }
  }

  getTrackEntry(trackGroup, sceneIdx) {
    const key = `${trackGroup}:${sceneIdx}`;
    if (this.byKey.has(key)) return this.byKey.get(key);
    const pad = String(sceneIdx).padStart(2, '0');
    const vcfg = this.manifestVoices && this.manifestVoices[trackGroup];
    return {
      id: `${trackGroup}_${pad}_s${sceneIdx}`,
      sceneIdx,
      sceneId: `s${sceneIdx}`,
      track: trackGroup,
      outFile: `audio/${trackGroup}/${pad}-s${sceneIdx}.mp3`,
      voiceId: (vcfg && vcfg.voiceId) || null,
    };
  }

  setPlaybackRate(rate) {
    const clean = Math.max(0.5, Math.min(2, Number(rate) || 1));
    this.playbackRate = clean;
    if (this.audio) {
      try {
        this.audio.playbackRate = clean;
      } catch (_) {}
    }
    return clean;
  }

  setVoiceEnabled(on) {
    this.voiceEnabled = Boolean(on);
    if (!this.voiceEnabled) this.stop();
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
      u.rate = Math.max(0.5, Math.min(2, rate || this.playbackRate || 1));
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
      const audioPlaying = Boolean(
        this.audio &&
        !this.audio.paused &&
        !this.audio.ended &&
        this.state === AUDIO_STATES.PLAYING
      );
      const synthSpeaking = typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.speaking;
      return Boolean(audioPlaying || synthSpeaking || this.speaking);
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

  /**
   * Preloads MP3 bytes as an in-memory blob: URL without ever aborting in-flight fetches
   * so rapid track or language switches never cause failed network requests.
   */
  async preloadAudio(src) {
    if (!src) return null;
    if (this.blobCache.has(src)) return this.blobCache.get(src);
    if (this.pendingFetches.has(src)) return this.pendingFetches.get(src);

    const p = (async () => {
      try {
        const resp = await fetch(src);
        if (!resp.ok) throw new Error(`HTTP ${resp.status} loading ${src}`);
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        this.blobCache.set(src, url);
        return url;
      } finally {
        this.pendingFetches.delete(src);
      }
    })();

    this.pendingFetches.set(src, p);
    return p;
  }

  _pauseAudioElement() {
    if (this.audio) {
      try {
        this.audio.onwaiting = null;
        this.audio.onplaying = null;
        this.audio.onended = null;
        this.audio.pause();
      } catch (_) {}
    }
  }

  pause() {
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

  async resume() {
    if (!this.voiceEnabled || !this.audio || this.audio.ended || this.activeChannel === 'none') {
      return { mode: 'none' };
    }
    try {
      this.audio.playbackRate = this.playbackRate;
      await this.audio.play();
      this.autoplayBlocked = false;
      this.state = AUDIO_STATES.PLAYING;
      return { mode: 'audio' };
    } catch (_) {
      this.autoplayBlocked = true;
      this.state = AUDIO_STATES.PAUSED;
      return { mode: 'paused' };
    }
  }

  stop() {
    this.loadNonce++;
    this.waitFrozen = false;
    this.autoplayBlocked = false;
    this.stopSpeech();
    this._pauseAudioElement();
    this.activeChannel = 'none';
    this.activeTrackId = null;
    this.activeVoiceId = null;
    if (this.state !== AUDIO_STATES.IDLE) {
      this.state = AUDIO_STATES.PAUSED;
    }
  }

  seekToFraction(frac) {
    if (!this.audio || !Number.isFinite(this.audio.duration) || this.audio.duration <= 0) {
      return false;
    }
    const clamped = Math.max(0, Math.min(1, Number(frac) || 0));
    try {
      this.audio.currentTime = clamped * this.audio.duration;
      return true;
    } catch (_) {
      return false;
    }
  }

  getTourSyncSnapshot() {
    const dur = this.audio && Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
    const cur = this.audio && Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
    const isTour = this.activeChannel === 'tour';
    const paused = Boolean(this.audio && this.audio.paused);
    const ended = Boolean(this.audio && this.audio.ended);
    const loading = Boolean(isTour && (this.state === AUDIO_STATES.LOADING || this.state === AUDIO_STATES.BUFFERING || this.waitFrozen));
    const active = Boolean(isTour && this.audio && dur > 0.5 && !this.autoplayBlocked && !ended);
    return {
      active,
      loading,
      paused,
      ended,
      currentTime: cur,
      duration: dur,
      frac: dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0,
    };
  }

  preloadTrack(trackGroup, sceneIdx) {
    if (!this.voiceEnabled || !this.manifestLoaded) return Promise.resolve(null);
    const entry = this.getTrackEntry(trackGroup, sceneIdx);
    if (!entry || !entry.outFile) return Promise.resolve(null);
    return this.preloadAudio(`./${entry.outFile}`).catch(() => null);
  }

  async playChannel({ channel = 'tour', trackGroup, sceneIdx, lang = 'zh', targetFrac = 0, fallbackText = '', rate = 1, onEnded, onAutoplayBlocked } = {}) {
    if (!this.voiceEnabled) return { mode: 'disabled' };
    this.stop();
    const entry = this.getTrackEntry(trackGroup, sceneIdx);
    const src = `./${entry.outFile}`;
    this.setPlaybackRate(rate);
    const res = await this.loadAndPlay({
      stageIdx: sceneIdx,
      lang,
      src,
      targetFrac,
      channel,
      trackId: entry.id,
      voiceId: entry.voiceId || null,
      onEnded,
      onAutoplayBlocked,
    });
    if (res && res.mode === 'silent_fallback' && fallbackText && this.voiceEnabled && this.activeTrackId === entry.id) {
      this.speakFallback(fallbackText, { lang, rate: this.playbackRate });
    }
    return res;
  }

  /**
   * Loads & plays audio for (stageIdx, lang, src) using full metadata tuple check
   * and loadedmetadata seek guard so seeking never flashes 0:00.
   */
  async loadAndPlay({
    stageIdx,
    lang,
    src,
    targetFrac = 0,
    channel = 'tour',
    trackId = null,
    voiceId = null,
    onEnded,
    onAutoplayBlocked,
  }) {
    if (!src) {
      this.tourAudioMeta = { stageIdx, lang, src: null };
      this.activeChannel = 'none';
      this.activeTrackId = null;
      this.activeVoiceId = null;
      this.state = AUDIO_STATES.IDLE;
      this.waitFrozen = false;
      this.autoplayBlocked = false;
      return { mode: 'silent' };
    }

    const sameAudio =
      this.tourAudioMeta.stageIdx === stageIdx &&
      this.tourAudioMeta.lang === lang &&
      this.tourAudioMeta.src === src &&
      this.audio != null;

    if (sameAudio) {
      const nonce = ++this.loadNonce;
      this.stopSpeech();
      this.activeChannel = channel;
      this.activeTrackId = trackId;
      this.activeVoiceId = voiceId;
      const audio = this.audio;
      audio.playbackRate = this.playbackRate;
      if (Number.isFinite(audio.duration) && audio.duration > 0 && targetFrac >= 0) {
        this.state = AUDIO_STATES.SEEKING;
        audio.currentTime = Math.max(0, Math.min(audio.duration, targetFrac * audio.duration));
      }
      audio.onwaiting = () => {
        if (this.audio !== audio) return;
        this.waitFrozen = true;
        this.state = AUDIO_STATES.BUFFERING;
      };
      audio.onplaying = () => {
        if (this.audio !== audio) return;
        this.waitFrozen = false;
        this.autoplayBlocked = false;
        this.state = AUDIO_STATES.PLAYING;
      };
      audio.onended = () => {
        if (this.audio !== audio) return;
        this.waitFrozen = false;
        this.state = AUDIO_STATES.COMPLETED;
        this.activeChannel = 'none';
        if (typeof onEnded === 'function') onEnded();
      };
      this.state = AUDIO_STATES.PLAYING;
      try {
        await audio.play();
        if (nonce === this.loadNonce) {
          this.autoplayBlocked = false;
          this.state = AUDIO_STATES.PLAYING;
        }
      } catch (_) {
        if (nonce === this.loadNonce) {
          this.autoplayBlocked = true;
          this.state = AUDIO_STATES.PAUSED;
          if (typeof onAutoplayBlocked === 'function') onAutoplayBlocked();
        }
      }
      return { mode: 'audio', reused: true, duration: audio.duration || null };
    }

    const nonce = ++this.loadNonce;
    this.stopSpeech();
    this._pauseAudioElement();
    this.loadNonce = nonce;
    this.waitFrozen = true;
    this.autoplayBlocked = false;
    this.state = AUDIO_STATES.LOADING;
    this.tourAudioMeta = { stageIdx, lang, src };
    this.activeChannel = channel;
    this.activeTrackId = trackId;
    this.activeVoiceId = voiceId;

    try {
      const objectUrl = await this.preloadAudio(src);
      if (nonce !== this.loadNonce) return { mode: 'aborted' };

      // Reuse a single persistent HTMLAudioElement to keep user-gesture autoplay unlock alive across all 10 stations
      const audio = this.audio || new Audio();
      this.audio = audio;
      audio.onwaiting = null;
      audio.onplaying = null;
      audio.onended = null;
      audio.preload = 'auto';
      audio.src = objectUrl;
      audio.load();
      audio.playbackRate = this.playbackRate;

      await new Promise((resolve) => {
        if (audio.readyState >= 2) {
          resolve();
          return;
        }
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve();
        }, 1500);
        const cleanup = () => {
          clearTimeout(timer);
          audio.removeEventListener('canplaythrough', onReady);
          audio.removeEventListener('canplay', onReady);
          audio.removeEventListener('loadeddata', onReady);
          audio.removeEventListener('loadedmetadata', onMeta);
          audio.removeEventListener('error', onErr);
        };
        const onReady = () => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve();
        };
        const onMeta = () => {
          if (audio.readyState >= 2) onReady();
        };
        const onErr = () => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve();
        };
        audio.addEventListener('canplaythrough', onReady);
        audio.addEventListener('canplay', onReady);
        audio.addEventListener('loadeddata', onReady);
        audio.addEventListener('loadedmetadata', onMeta);
        audio.addEventListener('error', onErr);
      });

      if (nonce !== this.loadNonce) return { mode: 'aborted' };

      if (targetFrac > 0.005 && Number.isFinite(audio.duration) && audio.duration > 0) {
        this.state = AUDIO_STATES.SEEKING;
        audio.currentTime = Math.max(0, Math.min(audio.duration, targetFrac * audio.duration));
      }

      audio.onwaiting = () => {
        if (this.audio !== audio) return;
        this.waitFrozen = true;
        this.state = AUDIO_STATES.BUFFERING;
      };
      audio.onplaying = () => {
        if (this.audio !== audio) return;
        this.waitFrozen = false;
        this.autoplayBlocked = false;
        this.state = AUDIO_STATES.PLAYING;
      };
      audio.onended = () => {
        if (this.audio !== audio) return;
        this.waitFrozen = false;
        this.state = AUDIO_STATES.COMPLETED;
        this.activeChannel = 'none';
        if (typeof onEnded === 'function') onEnded();
      };

      this.waitFrozen = false;
      this.state = AUDIO_STATES.READY;
      try {
        await audio.play();
        if (nonce === this.loadNonce) {
          this.autoplayBlocked = false;
          this.state = AUDIO_STATES.PLAYING;
        }
      } catch (_) {
        if (nonce === this.loadNonce) {
          this.autoplayBlocked = true;
          this.state = AUDIO_STATES.PAUSED;
          if (typeof onAutoplayBlocked === 'function') onAutoplayBlocked();
        }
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
    if (this.audio && this.tourAudioMeta.src && !this.audio.paused && Number.isFinite(this.audio.currentTime)) {
      return this.audio.currentTime;
    }
    return fallbackElapsedSec;
  }

  getAudioState() {
    return {
      state: this.state,
      channel: this.activeChannel,
      trackId: this.activeTrackId,
      voiceId: this.activeVoiceId,
      src: this.tourAudioMeta.src,
      currentTime: this.audio && Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0,
      duration: this.audio && Number.isFinite(this.audio.duration) ? this.audio.duration : 0,
      autoplayBlocked: this.autoplayBlocked,
      manifestLoaded: this.manifestLoaded,
      trackCount: this.manifestTracks.size,
      cachedCount: this.blobCache.size,
    };
  }

  dispose() {
    this.stop();
    for (const url of this.blobCache.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
    }
    this.blobCache.clear();
  }
}
