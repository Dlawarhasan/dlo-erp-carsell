/**
 * dloIntroPlayer.ts — WHERE THE INTRO'S SOUND IS PLAYED, AND WHY IT IS A FILE.
 *
 * «لە دلۆ ئی ئارپیەکە سەوتی نییە، هەم لە مۆبایل هەم لە براوسەر» — DLO.IT, 28 November 2026, the day
 * the intro shipped.
 *
 * The first version synthesised the sound live with Web Audio and was heard almost nowhere:
 *
 *   · it created the audio context and asked «are you running?» in the same instant. A new context
 *     answers «suspended» until it has started, a moment later — so even the phone apps, whose web
 *     view lets sound start on its own (Capacitor sets that), played nothing;
 *   · it woke the context on `pointerdown` / `touchstart`, and a phone does not count either as a
 *     touch that allows sound — only `touchend`, `click` and a key do;
 *   · and on an iPhone, Web Audio is muted by the silent switch, which most people keep on.
 *
 * So the sound is the same sound rendered to `public/dlo-intro.mp3` (rendered in DLO-ERP from
 * dloIntroSound.ts, which stays the source, and copied here as it is), played by an `<audio>`
 * element — which an iPhone plays with the switch on — unlocked on the first real touch, and
 * brought into step with the picture the moment it actually starts: a little late is caught up,
 * too late to land on «TA» is not played at all.
 *
 * A browser still refuses any sound before the first touch. Opened cold and never touched, the
 * intro is silent there; at sign-in, at «سەیرکردن», in the phone apps and in the desktop app it is
 * heard.
 */
import { DLO_INTRO_TIMING } from './dloIntroSound'

/* public/dlo-intro.mp3, under this app's base ('./' — it is built to be opened from any folder). */
export const DLO_INTRO_AUDIO_URL = `${import.meta.env.BASE_URL}dlo-intro.mp3`

/** Past this many seconds the «TA» has gone by; a sound starting now would land on nothing. */
const TOO_LATE = DLO_INTRO_TIMING.ta - 0.1

let audio: HTMLAudioElement | null = null
let unlocked = false
/**
 * Which play owns the one element now. An intro that is replaced while it sounds — React's dev
 * double mount, or «سەیرکردن» / a sign-in during an intro — fades the OLD sound out over 0.18 s; that
 * fade must not go on to pause the NEW one, which shares the element. It used to: «playing» was
 * reported, and the sound stopped 0.14 s in.
 */
let owner = 0

function element(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null
  if (!audio) {
    try {
      audio = new Audio(DLO_INTRO_AUDIO_URL)
      audio.preload = 'auto'
    } catch {
      audio = null
    }
  }
  return audio
}

/**
 * Fetch the file now, so a cold open has it by its first hit, and unlock it on the first real
 * touch: played muted for an instant from inside that touch, an `<audio>` element may play later
 * without one — which a sign-in needs, because the intro starts after the sign-in's network round
 * trip, long after the tap that asked for it.
 */
export function prepareDloIntroAudio(): void {
  if (typeof window === 'undefined' || !element()) return
  const events = ['click', 'touchend', 'pointerup', 'keydown'] as const
  const off = () => events.forEach((name) => window.removeEventListener(name, unlock, true))
  function unlock() {
    const a = element()
    if (!a || unlocked) return off()
    /* Already sounding — the intro is playing; that IS the unlock. */
    if (!a.paused) {
      unlocked = true
      return off()
    }
    a.muted = true
    const started = a.play()
    if (!started) return
    started
      .then(() => {
        a.pause()
        try {
          a.currentTime = 0
        } catch {
          /* Not seekable yet; the next play starts from the top anyway. */
        }
        a.muted = false
        unlocked = true
        off()
      })
      .catch(() => {
        a.muted = false
      })
  }
  events.forEach((name) => window.addEventListener(name, unlock, { capture: true, passive: true }))
}

/**
 * Play the sound in step with a picture that started at `startedAt` (a `performance.now()`).
 * `onHeard` is called once it is really sounding. Returns a way to stop it — a skipped intro must
 * not keep booming. Refused by the browser (nobody has touched the page yet), it simply stays
 * silent; the picture never waits.
 */
export function playDloIntroAudio(startedAt: number, onHeard?: () => void): () => void {
  const a = element()
  if (!a) return () => undefined
  owner += 1
  const mine = owner
  let stopped = false
  const onPlaying = () => {
    if (stopped) return
    const late = (performance.now() - startedAt) / 1000
    if (late > TOO_LATE) {
      a.pause()
      return
    }
    if (Math.abs(a.currentTime - late) > 0.06) {
      try {
        a.currentTime = late
      } catch {
        /* Not seekable — a few frames behind is still the same intro. */
      }
    }
    onHeard?.()
  }
  a.addEventListener('playing', onPlaying, { once: true })
  try {
    a.pause()
    a.currentTime = 0
  } catch {
    /* Not loaded yet: it starts from the top. */
  }
  a.muted = false
  a.volume = 1
  const started = a.play()
  if (started) started.catch(() => a.removeEventListener('playing', onPlaying))
  return () => {
    if (stopped) return
    stopped = true
    a.removeEventListener('playing', onPlaying)
    if (a.paused || mine !== owner) return
    /* Faded where the volume can be set; an iPhone cannot set it, and stops at the end of the fade. */
    let step = 0
    const fade = window.setInterval(() => {
      if (mine !== owner) {
        /* A newer intro has taken the element: its sound is not ours to fade or stop. */
        window.clearInterval(fade)
        return
      }
      step += 1
      try {
        a.volume = Math.max(0, 1 - step / 6)
      } catch {
        /* Read-only volume. */
      }
      if (step >= 6) {
        window.clearInterval(fade)
        a.pause()
        a.volume = 1
      }
    }, 30)
  }
}
