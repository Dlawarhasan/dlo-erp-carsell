/**
 * dloIntroSound.ts — THE SOUND OF THE DLO.IT INTRO, MADE IN THE BROWSER.
 *
 * «مۆشن گرافیکێکم دەوێت … لۆگۆکەم جوڵەی گەورە گەورە بکات و لەگەڵ دەنگێکی تایبەت بە جوڵەکە، بۆ
 *  نموونە وەک نێتفلیکس» — DLO.IT, 28 November 2026.
 *
 * Synthesised, not a file: nothing to download before the first frame, nothing that can 404 on a
 * slow connection, and every hit lands on the frame it belongs to because both are timed from the
 * same moment. Three parts, laid on the picture's own timeline (`DLO_INTRO_TIMING`):
 *
 *   · a WHOOSH as the circuit lines race in — filtered noise swept upwards;
 *   · «TA» as the logo lands — a short, deep punch;
 *   · «DUM» a beat later — a longer punch, a sub-bass and a D-minor chord that opens like a curtain,
 *     all of it through a reverb so it fills the room and dies away under the zoom.
 *
 * A browser only lets sound start after the person has touched the page. The context is created on
 * the first touch or key (`primeDloIntroAudio`) — by the time somebody has typed a password and
 * pressed «چوونەژوورەوە», the intro is allowed to be heard. On a cold open with nobody touching
 * anything yet, the picture plays in silence; it never waits for the sound.
 */

/** When each thing happens, in seconds from the start — shared with the picture (DloIntro.tsx). */
export const DLO_INTRO_TIMING = {
  whooshFrom: 0.05,
  ta: 0.72,
  dum: 0.98,
  zoomFrom: 2.45,
  end: 3.15,
} as const

let shared: AudioContext | null = null

type AudioContextCtor = typeof AudioContext

function contextClass(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

/** The one context, if a touch has already allowed it. Never created before then. */
export function dloIntroAudio(): AudioContext | null {
  return shared && shared.state !== 'closed' ? shared : null
}

/**
 * Create and wake the context on the first touch or key — from inside that gesture, which is the
 * only place a browser lets it start. Safe to call more than once.
 */
export function primeDloIntroAudio(): void {
  if (typeof window === 'undefined') return
  const wake = () => {
    const Ctor = contextClass()
    if (!Ctor) return
    try {
      if (!shared || shared.state === 'closed') shared = new Ctor()
      if (shared.state === 'suspended') void shared.resume()
    } catch {
      /* No sound on this device; the picture does not need it. */
    }
  }
  window.addEventListener('pointerdown', wake, { capture: true, passive: true })
  window.addEventListener('keydown', wake, { capture: true })
  window.addEventListener('touchstart', wake, { capture: true, passive: true })
}

/**
 * Try for a context now, without a touch. The desktop app and the phone apps let sound start on
 * their own, so the intro is heard on a cold open there; a browser answers «suspended» and the
 * first touch wakes it (`primeDloIntroAudio`) — the picture never waits either way.
 */
export function tryDloIntroAudioNow(): void {
  if (dloIntroAudio()) return
  const Ctor = contextClass()
  if (!Ctor) return
  try {
    shared = new Ctor()
    if (shared.state === 'suspended') void shared.resume().catch(() => undefined)
  } catch {
    shared = null
  }
}

function noiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds))
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1
  return buffer
}

/** A room for it to ring in: noise decaying over `seconds`, a little different in each ear. */
function reverbImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2)
  }
  return buffer
}

/** A punch: a sine dropping in pitch, loud at once and gone in `decay` seconds. */
function punch(
  ctx: BaseAudioContext,
  out: AudioNode,
  at: number,
  opts: { from: number; to: number; drop: number; decay: number; level: number },
) {
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(opts.from, at)
  osc.frequency.exponentialRampToValueAtTime(opts.to, at + opts.drop)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(opts.level, at + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + opts.decay)
  osc.connect(gain).connect(out)
  osc.start(at)
  osc.stop(at + opts.decay + 0.05)
  /* The skin of the drum: a breath of noise at the very front. */
  const click = ctx.createBufferSource()
  click.buffer = noiseBuffer(ctx, 0.05)
  const clickFilter = ctx.createBiquadFilter()
  clickFilter.type = 'lowpass'
  clickFilter.frequency.value = 1800
  const clickGain = ctx.createGain()
  clickGain.gain.setValueAtTime(opts.level * 0.35, at)
  clickGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.045)
  click.connect(clickFilter).connect(clickGain).connect(out)
  click.start(at)
  click.stop(at + 0.06)
}

/**
 * Play the intro's sound now — returns at once with a way to fade it out (a skipped intro must not
 * keep booming), or `null` when there is no allowed context: no touch yet, or no Web Audio at all.
 */
export function playDloIntroSound(volume = 0.85): (() => void) | null {
  const ctx = dloIntroAudio()
  if (!ctx || ctx.state !== 'running') return null
  try {
    return scheduleDloIntroSound(ctx, ctx.currentTime + 0.02, volume)
  } catch {
    return null
  }
}

/**
 * Lay the whole sound on `ctx` from `t0` — a live context, or an `OfflineAudioContext` for a test
 * to render and measure. Returns a fade-out.
 */
export function scheduleDloIntroSound(ctx: BaseAudioContext, t0: number, volume = 0.85): () => void {
  {
    const T = DLO_INTRO_TIMING

    const master = ctx.createGain()
    master.gain.value = volume
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.knee.value = 6
    limiter.ratio.value = 8
    limiter.attack.value = 0.003
    limiter.release.value = 0.25
    master.connect(limiter).connect(ctx.destination)

    const reverb = ctx.createConvolver()
    reverb.buffer = reverbImpulse(ctx, 2.8)
    const wet = ctx.createGain()
    wet.gain.value = 0.42
    reverb.connect(wet).connect(master)
    const dry = ctx.createGain()
    dry.gain.value = 1
    dry.connect(master)
    const both = ctx.createGain()
    both.connect(dry)
    both.connect(reverb)

    /* WHOOSH — the lines racing in. */
    const whoosh = ctx.createBufferSource()
    whoosh.buffer = noiseBuffer(ctx, 1)
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = 0.9
    band.frequency.setValueAtTime(260, t0 + T.whooshFrom)
    band.frequency.exponentialRampToValueAtTime(3600, t0 + T.ta)
    const whooshGain = ctx.createGain()
    whooshGain.gain.setValueAtTime(0.0001, t0 + T.whooshFrom)
    whooshGain.gain.exponentialRampToValueAtTime(0.32, t0 + T.ta - 0.06)
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, t0 + T.ta + 0.12)
    whoosh.connect(band).connect(whooshGain).connect(both)
    whoosh.start(t0 + T.whooshFrom)
    whoosh.stop(t0 + T.ta + 0.2)

    /* TA */
    punch(ctx, both, t0 + T.ta, { from: 150, to: 52, drop: 0.12, decay: 0.42, level: 0.9 })

    /* DUM — longer, lower, and under it the sub and the chord. */
    const dum = t0 + T.dum
    punch(ctx, both, dum, { from: 128, to: 41, drop: 0.28, decay: 1.7, level: 1 })
    const sub = ctx.createOscillator()
    sub.type = 'sine'
    sub.frequency.value = 36.7
    const subGain = ctx.createGain()
    subGain.gain.setValueAtTime(0.0001, dum)
    subGain.gain.exponentialRampToValueAtTime(0.55, dum + 0.04)
    subGain.gain.exponentialRampToValueAtTime(0.0001, dum + 2.3)
    sub.connect(subGain).connect(dry)
    sub.start(dum)
    sub.stop(dum + 2.4)

    /* The chord: D, A, D, F, A — sawtooths, slightly apart, behind a filter that opens. */
    const curtain = ctx.createBiquadFilter()
    curtain.type = 'lowpass'
    curtain.Q.value = 2.5
    curtain.frequency.setValueAtTime(240, dum)
    curtain.frequency.exponentialRampToValueAtTime(2800, dum + 0.85)
    curtain.frequency.exponentialRampToValueAtTime(520, dum + 2.6)
    const chordGain = ctx.createGain()
    chordGain.gain.setValueAtTime(0.0001, dum)
    chordGain.gain.exponentialRampToValueAtTime(0.16, dum + 0.05)
    chordGain.gain.setValueAtTime(0.16, dum + 0.6)
    chordGain.gain.exponentialRampToValueAtTime(0.0001, dum + 2.9)
    curtain.connect(chordGain).connect(both)
    for (const freq of [73.42, 110, 146.83, 174.61, 220]) {
      for (const cents of [-7, 7]) {
        const osc = ctx.createOscillator()
        osc.type = 'sawtooth'
        osc.frequency.value = freq
        osc.detune.value = cents
        osc.connect(curtain)
        osc.start(dum)
        osc.stop(dum + 3)
      }
    }
    /* A glint on top as the shine crosses the logo — far away, mostly reverb. */
    const glint = ctx.createOscillator()
    glint.type = 'triangle'
    glint.frequency.value = 1174.66
    const glintGain = ctx.createGain()
    glintGain.gain.setValueAtTime(0.0001, dum + 0.3)
    glintGain.gain.exponentialRampToValueAtTime(0.05, dum + 0.36)
    glintGain.gain.exponentialRampToValueAtTime(0.0001, dum + 1.6)
    glint.connect(glintGain).connect(reverb)
    glint.start(dum + 0.3)
    glint.stop(dum + 1.7)
    return () => {
      const now = ctx.currentTime
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(master.gain.value, now)
      master.gain.linearRampToValueAtTime(0, now + 0.18)
    }
  }
}
