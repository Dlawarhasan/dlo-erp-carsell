/**
 * DloIntro — THE DLO.IT LOGO, OPENING THE APP THE WAY A FILM STUDIO OPENS A FILM.
 *
 * «مۆشن گرافیکێکم دەوێت بۆ کاتی لۆدەکان یان چوونە ژوورەوە، کە زۆر بە شێوەیەکی سەرسوڕهێنەر لۆگۆکەم
 *  جوڵەی گەورە گەورە بکات، لەگەڵ دەنگێکی تایبەت بە جوڵەکە، بۆ نموونە وەک نێتفلیکس» — DLO.IT,
 *  28 November 2026.
 *
 * Three seconds, on black. The circuit lines of the logo race in from the side; the logo lands on
 * «TA» with a flash and a shock-ring; on «DUM» it flares, sparks fly, a blue glow opens behind it and
 * a shine runs across the chrome; then the camera flies THROUGH it into the app. The sound is
 * `dloIntroSound.ts`, rendered to /dlo-intro.mp3 and played in step by `dloIntroPlayer.ts`.
 *
 * When it plays: once when the app opens — it covers the load — and at every sign-in (the app
 * sends `DLO_INTRO_EVENT`). Never inside a frame, never for an automated browser unless a test asks
 * for it, and not at all when the shop has turned it off in Settings. A tap, a click or Escape skips
 * it. A device that asks for less motion gets the logo faded in and out, nothing flying.
 *
 * Mounted beside <App/> in main.tsx, not inside it: the app re-draws a great deal, and none of it
 * has to happen for the intro to run smoothly on top.
 *
 * A port of DLO-ERP's src/components/DloIntro.tsx — the same picture, sound and rules in every
 * DLO.IT system. Here the sign-in that replays it is the form in pages/Login.tsx, and its switches
 * are «ئینترۆی لۆگۆی DLO.IT» in Settings.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { DLO_INTRO_TIMING } from '../lib/dloIntroSound'
import { playDloIntroAudio, prepareDloIntroAudio } from '../lib/dloIntroPlayer'
import {
  DLO_INTRO_PLAYED_KEY,
  DLO_INTRO_EVENT,
  dloIntroEnabled,
  dloIntroSoundOn,
  readDloIntroStore,
} from '../lib/dloIntroPrefs'
import './DloIntro.css'
/*
  The logo with its black made clear — chrome only — so the camera can fly through the «D» into
  the app, and the shine lands on metal and nowhere else. Made from dlo-it-logo.png: brightness
  became opacity, cropped to the drawing (750 × 316). Imported rather than put in public/: this app
  is built with `base: './'`, and Vite gives an imported file the right address under any base.
*/
import CHROME_LOGO from '../assets/dlo-it-logo-chrome.png'

const prefersLessMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches


/**
 * Seven lines, like the seven traces at the left of the «D» — how high each runs (in hundredths of
 * the logo's width from its middle), how late it starts, how long it is.
 */
const STREAKS = [
  { y: -8.2, delay: 0.1, len: 46 },
  { y: -6.3, delay: 0.22, len: 38 },
  { y: -4.3, delay: 0.05, len: 54 },
  { y: -2.4, delay: 0.16, len: 42 },
  { y: -0.4, delay: 0.26, len: 50 },
  { y: 1.6, delay: 0.12, len: 36 },
  { y: 3.5, delay: 0.3, len: 44 },
] as const

/** Sparks thrown out on «DUM»: an angle and a distance each. */
const SPARKS = Array.from({ length: 14 }, (_, i) => ({ angle: (360 / 14) * i + (i % 2 ? 9 : -6), dist: 26 + ((i * 37) % 22) }))

function DloIntro({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)
  /* Set once the sound is really playing — what a test, or anyone inspecting the page, can see. */
  const [heard, setHeard] = useState(false)
  const stopSound = useRef<null | (() => void)>(null)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])
  const calm = prefersLessMotion()

  useEffect(() => {
    if (dloIntroSoundOn()) stopSound.current = playDloIntroAudio(performance.now(), () => setHeard(true))
    const total = (calm ? 1.2 : DLO_INTRO_TIMING.end) * 1000
    const end = window.setTimeout(() => done.current(), total)
    return () => {
      window.clearTimeout(end)
      stopSound.current?.()
    }
  }, [calm])

  useEffect(() => {
    if (!leaving) return
    stopSound.current?.()
    const id = window.setTimeout(() => done.current(), 280)
    return () => window.clearTimeout(id)
  }, [leaving])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') setLeaving(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      className={`dlo-intro${calm ? ' dlo-intro--calm' : ''}${leaving ? ' is-leaving' : ''}`}
      data-dlo-intro=""
      data-sound={heard ? 'playing' : 'silent'}
      role="presentation"
      onPointerDown={() => setLeaving(true)}
    >
      <div className="dlo-intro-stage">
        <div className="dlo-intro-glow" />
        {calm ? null : <div className="dlo-intro-flash" />}
        {calm ? null : <div className="dlo-intro-flare" />}
        {calm ? null : (
          <div className="dlo-intro-streaks" aria-hidden="true">
            {STREAKS.map((s, i) => (
              <span
                key={i}
                className="dlo-intro-streak"
                style={{ '--y': s.y, '--d': `${s.delay}s`, '--len': `${s.len}vw` } as CSSProperties}
              />
            ))}
          </div>
        )}
        {calm ? null : <div className="dlo-intro-ring" />}
        {calm ? null : <div className="dlo-intro-ring dlo-intro-ring--late" />}
        <div className="dlo-intro-logo-wrap">
          <img className="dlo-intro-logo" src={CHROME_LOGO} alt="DLO.IT" draggable={false} />
          {calm ? null : <div className="dlo-intro-shine" style={{ '--logo': `url(${CHROME_LOGO})` } as CSSProperties} />}
        </div>
        {calm ? null : (
          <div className="dlo-intro-sparks" aria-hidden="true">
            {SPARKS.map((s, i) => (
              <span
                key={i}
                className="dlo-intro-spark"
                style={{ '--a': `${s.angle}deg`, '--r': `${s.dist}vmin` } as CSSProperties}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Where the intro lives: decides when it plays, and plays it. Once when the app opens in this
 * browser session, and again on every sign-in.
 */
export function DloIntroHost() {
  const [run, setRun] = useState(() => {
    if (!dloIntroEnabled()) return 0
    if (readDloIntroStore(window.sessionStorage, DLO_INTRO_PLAYED_KEY) === '1') return 0
    return 1
  })

  useEffect(() => {
    prepareDloIntroAudio()
    const onSignIn = () => {
      if (dloIntroEnabled()) setRun((n) => n + 1)
    }
    window.addEventListener(DLO_INTRO_EVENT, onSignIn)
    return () => window.removeEventListener(DLO_INTRO_EVENT, onSignIn)
  }, [])

  useEffect(() => {
    if (!run) return
    try {
      window.sessionStorage.setItem(DLO_INTRO_PLAYED_KEY, '1')
    } catch {
      /* A private window keeps no session; the intro simply plays again next open. */
    }
  }, [run])

  if (!run) return null
  return <DloIntro key={run} onDone={() => setRun(0)} />
}
