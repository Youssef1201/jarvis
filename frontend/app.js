// JARVIS HUD -- vanilla JS, pas de dependance externe.
// Sphere holographique (canvas 2D) + websocket temps reel + capture micro + lecture TTS reactive.

// ---------------------------------------------------------------------------
// Sphere : nuage de points sur une sphere 3D, projete en 2D, avec liaisons.
// ---------------------------------------------------------------------------
class Sphere {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.points = [];
    this.rotation = 0;
    this.amplitude = 0; // 0..1, pousse par l'audio pendant SPEAKING
    this.state = "idle";
    this.pointCount = 240;
    this._buildPoints();
    this._resize();
    window.addEventListener("resize", () => this._resize());
  }

  _buildPoints() {
    // Distribution de Fibonacci sur une sphere unite.
    const n = this.pointCount;
    const golden = Math.PI * (3 - Math.sqrt(5));
    this.points = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const radius = Math.sqrt(1 - y * y);
      const theta = golden * i;
      const x = Math.cos(theta) * radius;
      const z = Math.sin(theta) * radius;
      // seeds pour une deformation organique propre a chaque point (effet "blob" type Siri).
      this.points.push({ x, y, z, seed: i * 0.618, seed2: i * 1.37 });
    }
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;
  }

  setState(state) {
    this.state = state;
  }

  setAmplitude(v) {
    this.amplitude = v;
  }

  static palette(state) {
    switch (state) {
      case "listening":
        return { color: "77,216,255", speed: 0.012, jitter: 0.05, baseScale: 1.02 };
      case "thinking":
        return { color: "155,125,255", speed: 0.02, jitter: 0.03, baseScale: 0.97 };
      case "speaking":
        return { color: "77,216,255", speed: 0.014, jitter: 0.0, baseScale: 1.0 };
      case "error":
        return { color: "255,77,94", speed: 0.03, jitter: 0.08, baseScale: 0.95 };
      default:
        return { color: "77,216,255", speed: 0.004, jitter: 0.015, baseScale: 0.92 };
    }
  }

  render(t) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const baseR = Math.min(w, h) * 0.36;
    const { color, speed, jitter, baseScale } = Sphere.palette(this.state);

    this.rotation += speed;
    const wobble = Math.sin(t / 900) * jitter;
    const pulse = baseScale + wobble + this.amplitude * 0.22;

    const cosR = Math.cos(this.rotation);
    const sinR = Math.sin(this.rotation);
    const cosT = Math.cos(this.rotation * 0.6);
    const sinT = Math.sin(this.rotation * 0.6);

    // Deformation organique : chaque point respire a son propre rythme, pour
    // que la sphere ne soit jamais parfaitement ronde -- un blob holographique
    // vivant plutot qu'une forme geometrique figee (cf. l'orbe Siri).
    const wobbleT = t / 1000;

    const projected = [];
    for (const p of this.points) {
      // rotation Y puis X legere, pour un mouvement organique.
      let x = p.x * cosR - p.z * sinR;
      let z = p.x * sinR + p.z * cosR;
      let y = p.y * cosT - z * sinT;
      z = p.y * sinT + z * cosT;

      const organic =
        Math.sin(wobbleT * 0.7 + p.seed) * 0.5 +
        Math.sin(wobbleT * 1.3 + p.seed2) * 0.3 +
        Math.sin(wobbleT * 0.45 + p.seed * 2.2) * 0.2;
      const localPulse = pulse * (1 + organic * 0.14);

      const scale = baseR * localPulse;
      const perspective = 1 / (2 - z);
      const sx = cx + x * scale * perspective;
      const sy = cy + y * scale * perspective;
      projected.push({ sx, sy, z, perspective });
    }

    // Liaisons entre points proches (effet reseau neuronal).
    ctx.lineWidth = 0.6;
    const maxDist = baseR * 0.34;
    for (let i = 0; i < projected.length; i++) {
      for (let j = i + 1; j < projected.length; j++) {
        const a = projected[i];
        const b = projected[j];
        const dx = a.sx - b.sx;
        const dy = a.sy - b.sy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < maxDist) {
          const alpha = (1 - dist / maxDist) * 0.22 * ((a.perspective + b.perspective) / 2);
          ctx.strokeStyle = `rgba(${color},${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();
        }
      }
    }

    // Points.
    for (const p of projected) {
      const depthAlpha = 0.35 + 0.65 * ((p.z + 1) / 2);
      const r = 1.1 * p.perspective * (1 + this.amplitude * 0.6);
      ctx.beginPath();
      ctx.fillStyle = `rgba(${color},${depthAlpha.toFixed(3)})`;
      ctx.arc(p.sx, p.sy, Math.max(r, 0.6), 0, Math.PI * 2);
      ctx.fill();
    }

    // Halo central.
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseR * pulse * 0.9);
    gradient.addColorStop(0, `rgba(${color},0.16)`);
    gradient.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * pulse * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// DnaHelix : double helice decorative (purement esthetique, aucune donnee reelle).
// ---------------------------------------------------------------------------
class DnaHelix {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this._resize();
    window.addEventListener("resize", () => this._resize());
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;
  }

  render(t) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);

    const rungs = 22;
    const amp = w * 0.28;
    const cx = w / 2;
    const speed = t / 900;

    const points1 = [];
    const points2 = [];
    for (let i = 0; i < rungs; i++) {
      const y = (i / (rungs - 1)) * h;
      const phase = speed + i * 0.45;
      const x1 = cx + Math.sin(phase) * amp;
      const x2 = cx + Math.sin(phase + Math.PI) * amp;
      const depth1 = (Math.cos(phase) + 1) / 2;
      const depth2 = (Math.cos(phase + Math.PI) + 1) / 2;
      points1.push({ x: x1, y, depth: depth1 });
      points2.push({ x: x2, y, depth: depth2 });
    }

    // Barreaux entre les deux brins.
    for (let i = 0; i < rungs; i++) {
      const a = points1[i];
      const b = points2[i];
      const alpha = 0.08 + Math.max(a.depth, b.depth) * 0.18;
      ctx.strokeStyle = `rgba(77,216,255,${alpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Les deux brins.
    for (const strand of [points1, points2]) {
      ctx.beginPath();
      strand.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = "rgba(77,216,255,0.35)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      for (const p of strand) {
        const alpha = 0.3 + p.depth * 0.6;
        const r = 1.3 + p.depth * 1.4;
        ctx.beginPath();
        ctx.fillStyle = `rgba(140,230,255,${alpha.toFixed(3)})`;
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// ---------------------------------------------------------------------------
// VoiceWave : waveform du module voix, reactive a l'audio quand JARVIS parle.
// ---------------------------------------------------------------------------
class VoiceWave {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.data = null; // Uint8Array partagee avec l'analyser audio, ou null si inactif
    this._resize();
    window.addEventListener("resize", () => this._resize());
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;
  }

  setData(data) {
    this.data = data;
  }

  render(t) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);

    const bars = 32;
    const gap = 2;
    const barWidth = w / bars - gap;
    ctx.fillStyle = "rgba(77,216,255,0.75)";

    for (let i = 0; i < bars; i++) {
      let magnitude;
      if (this.data) {
        const idx = Math.floor((i / bars) * this.data.length);
        magnitude = this.data[idx] / 255;
      } else {
        // Ligne "au repos" doucement ondulante quand JARVIS ne parle pas.
        magnitude = 0.08 + Math.sin(t / 500 + i * 0.5) * 0.03;
      }
      const barHeight = Math.max(2, magnitude * h);
      const x = i * (barWidth + gap);
      const y = (h - barHeight) / 2;
      ctx.fillRect(x, y, barWidth, barHeight);
    }
  }
}

// ---------------------------------------------------------------------------
// BgDepth : grille + particules tres discretes, juste pour la profondeur.
// ---------------------------------------------------------------------------
class BgDepth {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dots = [];
    this._resize();
    window.addEventListener("resize", () => this._resize());
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;
    const count = Math.floor((this.width * this.height) / 26000);
    this.dots = Array.from({ length: count }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      seed: Math.random() * 1000,
    }));
  }

  render(t) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(77,216,255,0.05)";
    ctx.lineWidth = 1;
    const step = 90;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    for (const d of this.dots) {
      const drift = Math.sin(t / 4000 + d.seed) * 6;
      const alpha = 0.15 + Math.sin(t / 2000 + d.seed) * 0.1;
      ctx.beginPath();
      ctx.fillStyle = `rgba(77,216,255,${Math.max(alpha, 0.05).toFixed(3)})`;
      ctx.arc(d.x + drift, d.y, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---------------------------------------------------------------------------
// Application
// ---------------------------------------------------------------------------
const STATE_LABELS = {
  idle: "",
  listening: "ECOUTE...",
  thinking: "JARVIS REFLECHIT...",
  speaking: "JARVIS REPOND...",
  error: "ERREUR",
};

const el = (id) => document.getElementById(id);

const canvas = el("sphere");
const sphere = new Sphere(canvas);
const dnaHelix = new DnaHelix(el("dna"));
const voiceWave = new VoiceWave(el("voice-wave"));
const bgDepth = new BgDepth(el("bg-depth"));

const stateLabel = el("state-label");
const transcriptUser = el("transcript-user");
const transcriptResponse = el("transcript-response");
const connStatus = el("conn-status");
const modeBadge = el("mode-badge");
const coreStatus = el("core-status");
const micBtn = el("mic-btn");
const stopBtn = el("stop-btn");
const btnMemory = el("btn-memory");
const btnTextToggle = el("btn-text-toggle");
const btnMute = el("btn-mute");
const textInputBar = el("text-input-bar");
const textInput = el("text-input");
const memoryPanel = el("memory-panel");
const memoryClose = el("memory-close");
const memoryContent = el("memory-content");
const memoryForm = el("memory-form");

let serverState = "idle"; // dernier etat envoye par le serveur
let audioOverride = false; // true pendant la lecture TTS reelle -> force l'affichage "speaking"
let muted = false;
let ws = null;
let reconnectDelay = 1000;

function effectiveState() {
  if (audioOverride) return "speaking";
  return serverState;
}

const CORE_STATUS_LABELS = {
  idle: "ONLINE",
  listening: "ECOUTE",
  thinking: "ANALYSE",
  speaking: "PAROLE",
  error: "ERREUR",
};

function applyState(state) {
  sphere.setState(state);
  stateLabel.textContent = STATE_LABELS[state] ?? "";
  stopBtn.classList.toggle("hidden", !(state === "thinking" || state === "speaking"));
  micBtn.classList.toggle("recording", state === "listening");
  if (coreStatus) coreStatus.textContent = CORE_STATUS_LABELS[state] ?? "ONLINE";
}

function setServerState(state) {
  serverState = state;
  applyState(effectiveState());
}

// ---------------------------------------------------------------------------
// Horloge + stats systeme (donnees reelles uniquement)
// ---------------------------------------------------------------------------
function tickClock() {
  el("clock").textContent = new Date().toLocaleTimeString("fr-FR");
}
setInterval(tickClock, 1000);
tickClock();

async function pollSystem() {
  try {
    const res = await fetch("/api/system");
    if (!res.ok) return;
    const data = await res.json();
    el("cpu-value").textContent = `${Math.round(data.cpu_percent)}%`;
    el("ram-value").textContent = `${Math.round(data.ram_percent)}%`;
  } catch {
    // pas grave, on reessaiera au prochain tick
  }
}
setInterval(pollSystem, 4000);
pollSystem();

// ---------------------------------------------------------------------------
// Websocket
// ---------------------------------------------------------------------------
function connect() {
  const protocol = location.protocol === "https:" ? "wss" : "ws";
  ws = new WebSocket(`${protocol}://${location.host}/ws`);

  ws.addEventListener("open", () => {
    connStatus.classList.add("connected");
    connStatus.querySelector(".conn-label").textContent = "SYSTEM ONLINE";
    reconnectDelay = 1000;
  });

  ws.addEventListener("close", () => {
    connStatus.classList.remove("connected");
    connStatus.querySelector(".conn-label").textContent = "HORS LIGNE";
    setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 1.6, 10000);
  });

  ws.addEventListener("error", () => ws.close());

  ws.addEventListener("message", (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    handleServerMessage(msg);
  });
}

function handleServerMessage(msg) {
  switch (msg.type) {
    case "state":
      setServerState(msg.state);
      break;
    case "transcript":
      transcriptUser.textContent = msg.text;
      transcriptResponse.textContent = "";
      break;
    case "mode":
      setMode(msg.mode);
      break;
    case "response_delta":
      transcriptResponse.textContent += msg.text;
      break;
    case "response_done":
      transcriptResponse.textContent = msg.text;
      if (!muted && msg.text.trim()) playTTS(msg.text);
      break;
    case "response_cancelled":
      stopAudioPlayback();
      break;
    case "error":
      showError(msg.message);
      break;
    default:
      break;
  }
}

function setMode(mode) {
  modeBadge.textContent = mode === "study" ? "ETUDE" : "NORMAL";
  modeBadge.classList.toggle("mode-study", mode === "study");
  modeBadge.classList.toggle("mode-normal", mode !== "study");
}

let errorTimer = null;
function showError(message) {
  let toast = document.querySelector(".error-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "error-toast";
    document.getElementById("app").appendChild(toast);
  }
  toast.textContent = message;
  clearTimeout(errorTimer);
  errorTimer = setTimeout(() => toast.remove(), 4000);
}

connect();

// ---------------------------------------------------------------------------
// Micro : enregistrement push-to-talk (clic pour demarrer / arreter)
// ---------------------------------------------------------------------------
let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;

function pickMimeType() {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  for (const type of candidates) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}

async function startRecording() {
  if (!navigator.mediaDevices?.getUserMedia) {
    showError("Microphone non disponible sur ce navigateur.");
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = pickMimeType();
    mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    audioChunks = [];
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) audioChunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(audioChunks, { type: mimeType || "audio/webm" });
      if (ws && ws.readyState === WebSocket.OPEN && blob.size > 0) {
        ws.send(blob);
      }
    };
    mediaRecorder.start();
    isRecording = true;
    setServerState("listening"); // feedback local immediat, avant toute reponse serveur
  } catch (err) {
    showError("Impossible d'acceder au microphone.");
  }
}

function stopRecording() {
  if (mediaRecorder && isRecording) {
    mediaRecorder.stop();
    isRecording = false;
  }
}

micBtn.addEventListener("click", () => {
  ensureAudioContext(); // geste utilisateur reel : on en profite pour reveiller l'audio
  if (isRecording) {
    stopRecording();
    return;
  }
  // Si JARVIS parle ou reflechit, on l'interrompt avant de reprendre la main.
  if (effectiveState() === "speaking" || effectiveState() === "thinking") {
    sendInterrupt();
  }
  startRecording();
});

stopBtn.addEventListener("click", sendInterrupt);

function sendInterrupt() {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: "interrupt" }));
  }
  stopAudioPlayback();
  setServerState("idle");
}

// ---------------------------------------------------------------------------
// Lecture TTS (ElevenLabs) avec analyse audio en temps reel pour la sphere.
// ---------------------------------------------------------------------------
let currentAudio = null;
let audioCtx = null;
let analyser = null;
let analyserSource = null;
let rafAmplitude = null;

// Les navigateurs bloquent le son tant qu'un AudioContext n'a pas ete "reveille"
// par un vrai geste utilisateur. La lecture TTS, elle, est declenchee par un
// message serveur (asynchrone) -> on prepare/reveille le contexte des le clic
// sur le micro ou l'envoi du formulaire texte, pour qu'il soit deja pret.
function ensureAudioContext() {
  audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

async function playTTS(text) {
  console.log(`[VOICE] Requete TTS pour ${text.length} caracteres...`);
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) {
      // Pas de voix configuree ou erreur ElevenLabs : on reste en texte, pas bloquant,
      // mais on loggue la vraie raison pour pouvoir diagnostiquer.
      let detail = res.statusText;
      try {
        detail = (await res.json()).detail || detail;
      } catch {
        /* corps non-JSON, on garde statusText */
      }
      console.error(`[VOICE] /api/tts a echoue (${res.status}): ${detail}`);
      return;
    }

    const contentType = res.headers.get("content-type");
    const blob = await res.blob();
    console.log(`[VOICE] Audio recu: ${(blob.size / 1024).toFixed(1)} KB, MIME: ${contentType}`);
    if (blob.size === 0) {
      console.error("[VOICE] Blob audio vide -> rien a jouer.");
      return;
    }

    const url = URL.createObjectURL(blob);
    stopAudioPlayback();

    currentAudio = new Audio(url);
    audioOverride = true;
    applyState(effectiveState());

    await setupAnalyser(currentAudio);

    currentAudio.addEventListener("ended", () => {
      console.log("[VOICE] Playback ended");
      onAudioFinished();
    });
    currentAudio.addEventListener("error", () => {
      console.error("[VOICE] Erreur de lecture audio (element <audio>)", currentAudio?.error);
      onAudioFinished();
    });
    await currentAudio.play();
    console.log("[VOICE] Playback started");
    setVoiceStatus(true);
  } catch (err) {
    console.error("[VOICE] Exception pendant la lecture:", err);
    if (err && err.name === "NotAllowedError") {
      showError("Le navigateur a bloque la lecture audio. Clique une fois sur l'interface puis reessaie.");
    }
    onAudioFinished();
  }
}

async function setupAnalyser(audioEl) {
  try {
    const ctx = ensureAudioContext();
    console.log(`[VOICE] AudioContext state: ${ctx.state}`);
    // Si le contexte reste suspendu (aucun geste utilisateur recent), on ne le
    // branche pas au graphe Web Audio : l'element <audio> jouera quand meme le
    // son nativement, juste sans la reactivite visuelle sur la sphere.
    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
      console.log(`[VOICE] AudioContext apres resume(): ${ctx.state}`);
    }
    if (ctx.state === "suspended") {
      console.warn("[VOICE] AudioContext toujours suspendu -> lecture native sans reactivite visuelle.");
      return;
    }

    analyserSource = ctx.createMediaElementSource(audioEl);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyserSource.connect(analyser);
    analyser.connect(ctx.destination);
    const data = new Uint8Array(analyser.frequencyBinCount);

    const loop = () => {
      if (!analyser) return;
      analyser.getByteFrequencyData(data);
      const avg = data.reduce((sum, v) => sum + v, 0) / data.length;
      sphere.setAmplitude(Math.min(avg / 90, 1));
      voiceWave.setData(data);
      rafAmplitude = requestAnimationFrame(loop);
    };
    loop();
  } catch (err) {
    // Web Audio non disponible (ex: Safari avec restrictions) : on lit l'audio sans reactivite.
    console.warn("[VOICE] Web Audio indisponible, lecture native sans reactivite:", err);
  }
}

function onAudioFinished() {
  stopAudioPlayback();
}

function setVoiceStatus(speaking) {
  const dot = el("voice-dot");
  const status = el("voice-status");
  if (dot) dot.classList.toggle("speaking", speaking);
  if (status) status.textContent = speaking ? "SPEAKING" : "READY";
}

function stopAudioPlayback() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.removeEventListener("ended", onAudioFinished);
    currentAudio.removeEventListener("error", onAudioFinished);
    currentAudio = null;
  }
  if (rafAmplitude) {
    cancelAnimationFrame(rafAmplitude);
    rafAmplitude = null;
  }
  if (analyserSource) {
    try { analyserSource.disconnect(); } catch {}
    analyserSource = null;
  }
  analyser = null;
  voiceWave.setData(null);
  sphere.setAmplitude(0);
  audioOverride = false;
  setVoiceStatus(false);
  applyState(effectiveState());
}

// ---------------------------------------------------------------------------
// Entree texte (fallback / accessibilite, sans passer par le micro)
// ---------------------------------------------------------------------------
btnTextToggle.addEventListener("click", () => {
  textInputBar.classList.toggle("hidden");
  btnTextToggle.classList.toggle("active");
  if (!textInputBar.classList.contains("hidden")) textInput.focus();
});

textInputBar.addEventListener("submit", (e) => {
  e.preventDefault();
  ensureAudioContext(); // geste utilisateur reel : on en profite pour reveiller l'audio
  const text = textInput.value.trim();
  if (!text || !ws || ws.readyState !== WebSocket.OPEN) return;
  transcriptUser.textContent = text;
  transcriptResponse.textContent = "";
  ws.send(JSON.stringify({ type: "text_message", text }));
  textInput.value = "";
});

// ---------------------------------------------------------------------------
// Mute
// ---------------------------------------------------------------------------
btnMute.addEventListener("click", () => {
  muted = !muted;
  btnMute.textContent = `Voix : ${muted ? "OFF" : "ON"}`;
  btnMute.classList.toggle("active", muted);
  if (muted) stopAudioPlayback();
});

// ---------------------------------------------------------------------------
// Panneau memoire
// ---------------------------------------------------------------------------
async function loadMemory() {
  try {
    const res = await fetch("/api/memory");
    const data = await res.json();
    renderMemory(data);
    updateMemoryCount(data);
  } catch {
    memoryContent.innerHTML = '<div class="memory-empty">Impossible de charger la memoire.</div>';
  }
}

function updateMemoryCount(data) {
  const el2 = el("memory-count");
  if (!el2) return;
  const total = Object.values(data).reduce((sum, cat) => sum + Object.keys(cat || {}).length, 0);
  el2.textContent = total;
}

function renderMemory(data) {
  const labels = { profile: "Profil", preferences: "Preferences", study: "Etudes", projects: "Projets" };
  memoryContent.innerHTML = "";
  const categories = Object.keys(labels);
  const hasAny = categories.some((c) => data[c] && Object.keys(data[c]).length > 0);

  if (!hasAny) {
    memoryContent.innerHTML = '<div class="memory-empty">Aucun souvenir enregistre pour l\'instant.</div>';
    return;
  }

  for (const category of categories) {
    const entries = data[category] || {};
    const keys = Object.keys(entries);
    if (keys.length === 0) continue;

    const title = document.createElement("div");
    title.className = "memory-category-title";
    title.textContent = labels[category];
    memoryContent.appendChild(title);

    for (const key of keys) {
      const row = document.createElement("div");
      row.className = "memory-entry";
      row.innerHTML = `<span class="k">${escapeHtml(key)}:</span><span class="v">${escapeHtml(entries[key].value)}</span>`;
      const delBtn = document.createElement("button");
      delBtn.textContent = "supprimer";
      delBtn.addEventListener("click", async () => {
        await fetch(`/api/memory/${category}/${encodeURIComponent(key)}`, { method: "DELETE" });
        loadMemory();
      });
      row.appendChild(delBtn);
      memoryContent.appendChild(row);
    }
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

btnMemory.addEventListener("click", () => {
  memoryPanel.classList.toggle("hidden");
  if (!memoryPanel.classList.contains("hidden")) loadMemory();
});
memoryClose.addEventListener("click", () => memoryPanel.classList.add("hidden"));

memoryForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const category = el("memory-category").value;
  const key = el("memory-key").value.trim();
  const value = el("memory-value").value.trim();
  if (!key || !value) return;
  await fetch("/api/memory", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category, key, value }),
  });
  el("memory-key").value = "";
  el("memory-value").value = "";
  loadMemory();
});

// ---------------------------------------------------------------------------
// Boucle de rendu
// ---------------------------------------------------------------------------
function frame(t) {
  sphere.render(t);
  dnaHelix.render(t);
  voiceWave.render(t);
  bgDepth.render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

applyState("idle");
setVoiceStatus(false);
loadMemory();
