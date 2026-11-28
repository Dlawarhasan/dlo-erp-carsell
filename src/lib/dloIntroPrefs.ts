/**
 * dloIntroPrefs.ts — when the DLO.IT intro may play, and whether it is heard. See DloIntro.tsx.
 *
 * Kept out of the component file so that file exports components only (fast refresh), and so the
 * app can read and write the same two settings without importing the intro itself.
 */

/** The app dispatches this on a sign-in. */
export const DLO_INTRO_EVENT = 'dlo:intro'
/** Settings: 'off' turns the intro off on this device; anything else is on. */
export const DLO_INTRO_PREF_KEY = 'dlo-intro'
/** Settings: 'off' keeps the picture and silences it. */
export const DLO_INTRO_SOUND_KEY = 'dlo-intro-sound'
/** Session storage: the intro already played when this session opened. */
export const DLO_INTRO_PLAYED_KEY = 'dlo-intro-played'
/** For a test only: play even in an automated browser. */
export const DLO_INTRO_FORCE_KEY = 'dlo-intro-force'

export const readDloIntroStore = (store: Storage | undefined, key: string): string | null => {
  try {
    return store?.getItem(key) ?? null
  } catch {
    return null
  }
}

/**
 * On, and somewhere it should play: not inside a frame, not turned off on this device, and not for
 * an automated browser — a suite that clicks in its first three seconds would click the intro —
 * unless a test asks for it.
 */
export function dloIntroEnabled(): boolean {
  if (typeof window === 'undefined' || window.top !== window) return false
  if (readDloIntroStore(window.localStorage, DLO_INTRO_PREF_KEY) === 'off') return false
  const automated = typeof navigator !== 'undefined' && navigator.webdriver === true
  return !automated || readDloIntroStore(window.localStorage, DLO_INTRO_FORCE_KEY) === '1'
}

export const dloIntroSoundOn = (): boolean =>
  readDloIntroStore(typeof window === 'undefined' ? undefined : window.localStorage, DLO_INTRO_SOUND_KEY) !== 'off'
