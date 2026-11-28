/*
  THE INTRO'S SOUND LANDS ON THE PICTURE — AND IS THERE AT ALL.

  «مۆشن گرافیکێکم دەوێت … لۆگۆکەم جوڵەی گەورە گەورە بکات و لەگەڵ دەنگێکی تایبەت بە جوڵەکە، بۆ
   نموونە وەک نێتفلیکس» — DLO.IT, 28 November 2026.

  A port of DLO-ERP's suite of the same name. A sound nobody in the room can hear is easy to ship
  broken: silent, clipped, or a beat off the picture, and every screen still looks right. So the
  sound is rendered offline in a real browser (`OfflineAudioContext` — the same Web Audio the app
  plays through) and measured:

    · it is audible, and it does not clip;
    · its two hits are where the picture's are — «TA» when the logo lands, «DUM» a beat later;
    · it is gone by the time the picture is.

  Then the intro itself, in the built app: it covers the screen, it leaves on time, a tap or Escape
  skips it, a reload does not replay it, a sign-in does, and Settings can turn it off.

  Then that it is HEARD. The sound is public/dlo-intro.mp3 played by an <audio> element (see
  lib/dloIntroPlayer.ts — the live Web Audio version was silent almost everywhere), and the overlay
  says `data-sound="playing"` once it really sounds. Where sound may start on its own (Chromium with
  --autoplay-policy=no-user-gesture-required, like the phone and desktop apps) a cold open is heard;
  where a touch is needed first, a cold open is silent, and after one touch a sign-in is heard.

  Then a REAL sign-in through the login form replays it. Nothing leaves the browser for that: the
  app is pointed at a made-up Firebase project and every request to Google is answered (or refused)
  by this suite — the shop's own project is never contacted.

    npm run test:intro          (builds, serves dist/ on 127.0.0.1:4189, runs this)

  INTRO_ORIGIN=http://… runs it against a server that is already up instead.
*/
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

let pass = 0
let fail = 0
const say = (ok, name, extra = '') => {
  if (ok) {
    pass += 1
    console.log(`  ok    ${name}`)
  } else {
    fail += 1
    console.log(`  FAIL  ${name}${extra ? `\n        ${extra}` : ''}`)
  }
}

/* ── a server for dist/, unless one was given ─────────────────────────────────────────── */
let server = null
let ORIGIN = process.env.INTRO_ORIGIN
if (!ORIGIN) {
  if (!existsSync(new URL('../dist/index.html', import.meta.url))) {
    console.error('dist/ is missing — run `npm run build` first (or `npm run test:intro`, which does).')
    process.exit(2)
  }
  ORIGIN = 'http://127.0.0.1:4189'
  server = spawn(process.execPath, [new URL('../node_modules/vite/bin/vite.js', import.meta.url).pathname, 'preview', '--port', '4189', '--strictPort', '--host', '127.0.0.1'], {
    cwd: ROOT,
    stdio: 'ignore',
  })
  const until = Date.now() + 20000
  for (;;) {
    try {
      if ((await fetch(ORIGIN)).ok) break
    } catch {
      /* not up yet */
    }
    if (Date.now() > until) {
      server.kill()
      console.error(`vite preview did not answer on ${ORIGIN}`)
      process.exit(2)
    }
    await new Promise((r) => setTimeout(r, 200))
  }
}

/*
  The module as the browser will run it: Node strips the types (it imports nothing), the exports
  become plain declarations, and the two this suite needs are handed to the page.
*/
const source = stripTypeScriptTypes(readFileSync(new URL('../src/lib/dloIntroSound.ts', import.meta.url), 'utf8'))
const code = `(() => {\n${source.replace(/^export /gm, '')}\nwindow.DloIntroSound = { scheduleDloIntroSound, DLO_INTRO_TIMING }\n})()`

/*
  Sound may start on its own here, like the phone apps' and the desktop app's web views. A browser's
  rule — sound only after a touch — is imposed in the page where a section needs it (`touchRule`):
  headless Chromium's own `--autoplay-policy=user-gesture-required` lets a cold open through, which
  would test the flag rather than the app.
*/
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })

/**
 * The strictest form of a browser's rule, an iPhone's: `play()` is refused unless it is called
 * during a touch, and an element that once played during a touch may play later.
 */
const touchRule = () => {
  if (window.top !== window) return
  let inTouch = false
  const free = new WeakSet()
  for (const name of ['click', 'touchend', 'pointerup', 'keydown']) {
    window.addEventListener(
      name,
      () => {
        inTouch = true
        setTimeout(() => {
          inTouch = false
        }, 0)
      },
      true,
    )
  }
  const real = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    if (!inTouch && !free.has(this)) return Promise.reject(new DOMException('play() needs a touch', 'NotAllowedError'))
    free.add(this)
    return real.call(this)
  }
}

/*
  Every context of this suite: no service worker (it would cache between runs and hide requests),
  and nothing reaches the internet — the built-in Firebase project is the shop's live one.
*/
async function offlineContext(options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', ...options })
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1[:/])/, (route) => route.abort())
  return ctx
}

const introThere = (page) => page.evaluate(() => Boolean(document.querySelector('[data-dlo-intro]')))
const soundOf = (page) => page.evaluate(() => document.querySelector('[data-dlo-intro]')?.getAttribute('data-sound') ?? null)
const heard = (page, ms) =>
  page
    .waitForSelector('[data-dlo-intro][data-sound="playing"]', { timeout: ms })
    .then(() => true)
    .catch(() => false)

/** Keeps hold of the intro's <audio> element (it is never in the DOM), to ask whether it still sounds. */
const catchAudio = () => {
  const real = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    window.__dloIntroAudio = this
    return real.call(this)
  }
}
/**
 * Heard, and STILL sounding 0.6 s later, at full volume: «playing» alone was once true of a sound
 * that the previous intro's fade-out stopped 0.14 s in.
 */
const stillHeard = async (page) => {
  if (!(await heard(page, 1500))) return { ok: false, why: `data-sound=${await soundOf(page)}` }
  await page.waitForTimeout(600)
  const a = await page.evaluate(() => {
    const el = window.__dloIntroAudio
    return el ? { paused: el.paused, at: Number(el.currentTime.toFixed(2)), volume: el.volume } : null
  })
  return { ok: Boolean(a) && !a.paused && a.at > 0.5 && a.volume === 1, why: JSON.stringify(a) }
}

console.log('\n1 · THE SOUND, RENDERED AND MEASURED\n')
{
  const page = await browser.newPage()
  await page.setContent('<html><body></body></html>')
  await page.addScriptTag({ content: code })
  const m = await page.evaluate(async () => {
    const { scheduleDloIntroSound, DLO_INTRO_TIMING } = window.DloIntroSound
    const rate = 44100
    const ctx = new OfflineAudioContext(2, Math.ceil(rate * 3.6), rate)
    scheduleDloIntroSound(ctx, 0)
    const buf = await ctx.startRendering()
    const L = buf.getChannelData(0)
    const R = buf.getChannelData(1)
    let peak = 0
    let sumSq = 0
    for (let i = 0; i < L.length; i += 1) {
      const v = Math.max(Math.abs(L[i]), Math.abs(R[i]))
      if (v > peak) peak = v
      sumSq += L[i] * L[i]
    }
    /* Loudness in 20ms windows, to find where the hits are. */
    const win = Math.floor(rate * 0.02)
    const env = []
    for (let i = 0; i + win <= L.length; i += win) {
      let s = 0
      for (let j = i; j < i + win; j += 1) s += L[j] * L[j]
      env.push(Math.sqrt(s / win))
    }
    const rms = (from, to) => {
      const a = Math.floor(from / 0.02)
      const b = Math.max(a + 1, Math.floor(to / 0.02))
      return Math.max(...env.slice(a, b))
    }
    return {
      peak,
      rms: Math.sqrt(sumSq / L.length),
      before: rms(0, 0.3),
      whoosh: rms(0.4, 0.7),
      ta: rms(DLO_INTRO_TIMING.ta - 0.01, DLO_INTRO_TIMING.ta + 0.1),
      gap: rms(DLO_INTRO_TIMING.ta + 0.18, DLO_INTRO_TIMING.dum - 0.03),
      dum: rms(DLO_INTRO_TIMING.dum - 0.01, DLO_INTRO_TIMING.dum + 0.12),
      tail: rms(3.35, 3.6),
    }
  })
  const f = (x) => x.toFixed(3)
  console.log(`        peak ${f(m.peak)} · rms ${f(m.rms)} · whoosh ${f(m.whoosh)} · ta ${f(m.ta)} · gap ${f(m.gap)} · dum ${f(m.dum)} · tail ${f(m.tail)}`)
  say(m.rms > 0.02, `it is audible (rms ${f(m.rms)})`)
  say(m.peak <= 1.0, `it does not clip (peak ${f(m.peak)})`)
  say(m.before < 0.02, 'nothing before the lines start')
  say(m.whoosh > 0.02, 'the whoosh is under the lines racing in')
  say(m.ta > m.whoosh * 1.5, '«TA» lands when the logo does — louder than the whoosh')
  say(m.dum > m.gap * 1.3, '«DUM» lands a beat later — a second hit, not one long sound')
  say(m.dum >= m.ta * 0.8, '…and it is the bigger of the two, or near it')
  say(m.tail < m.dum * 0.15, 'it has died away by the end of the picture')
  await page.close()
}

console.log('\n2 · THE INTRO IN THE APP\n')
{
  const ctx = await offlineContext()
  /* Local mode (IndexedDB): the app opens straight onto its screens, with no Firebase at all. */
  await ctx.addInitScript(() => localStorage.setItem('gm.firebase.off', '1'))
  const page = await ctx.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  /* An automated browser never gets the intro unless it asks — so nothing else ever sees it. */
  await page.goto(ORIGIN, { waitUntil: 'load' })
  await page.waitForTimeout(600)
  say(!(await introThere(page)), 'an automated browser is not shown it — a suite that clicks in its first seconds would click the intro')
  await page.evaluate(() => {
    localStorage.setItem('dlo-intro-force', '1')
    sessionStorage.removeItem('dlo-intro-played')
  })
  await page.reload({ waitUntil: 'commit' })
  await page.waitForSelector('[data-dlo-intro]', { timeout: 5000 }).catch(() => null)
  const t0 = Date.now()
  const shown = await page.evaluate(() => {
    const el = document.querySelector('[data-dlo-intro]')
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { w: r.width, h: r.height, z: getComputedStyle(el).zIndex, logo: el.querySelector('img')?.getAttribute('src') }
  })
  say(Boolean(shown) && shown.w >= 1280 && shown.h >= 800, 'asked for, it covers the whole screen', JSON.stringify(shown))
  say(/dlo-it-logo-chrome[^/]*\.png$/.test(shown?.logo ?? ''), 'with the chrome logo', shown?.logo)
  const logoLoaded = await page
    .waitForFunction(() => {
      const img = document.querySelector('[data-dlo-intro] img')
      return img && img.complete && img.naturalWidth === 750
    }, null, { timeout: 3000 })
    .then(() => true)
    .catch(() => false)
  say(logoLoaded, 'the logo loads (750 px wide)')
  await page.waitForTimeout(2700 - (Date.now() - t0))
  say(await introThere(page), 'still there at 2.7 s — the camera is flying through the «D»')
  await page.waitForFunction(() => !document.querySelector('[data-dlo-intro]'), null, { timeout: 2000 }).catch(() => null)
  const gone = (Date.now() - t0) / 1000
  say(!(await introThere(page)) && gone <= 3.5, `and is gone on time (${gone.toFixed(2)} s; the picture is 3.15 s)`)
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(800)
  say(!(await introThere(page)), 'not again on a reload in the same session')
  await page.evaluate(() => window.dispatchEvent(new Event('dlo:intro')))
  await page.waitForTimeout(300)
  say(await introThere(page), 'but again on a sign-in')
  await page.mouse.click(640, 400)
  await page.waitForTimeout(500)
  say(!(await introThere(page)), 'a tap skips it')
  await page.evaluate(() => window.dispatchEvent(new Event('dlo:intro')))
  await page.waitForTimeout(300)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  say(!(await introThere(page)), 'so does Escape')

  /* Settings: «ئینترۆی لۆگۆی DLO.IT» — the same three controls as DLO-ERP. */
  await page.goto(`${ORIGIN}/#/settings`, { waitUntil: 'load' })
  const card = page.locator('[data-intro-pref]')
  await card.waitFor({ timeout: 8000 }).catch(() => null)
  say(await page.getByText('ئینترۆی لۆگۆی DLO.IT').isVisible().catch(() => false), 'Settings has «ئینترۆی لۆگۆی DLO.IT»')
  await card.getByRole('button', { name: 'سەیرکردن' }).click()
  await page.waitForTimeout(300)
  say(await introThere(page), '«سەیرکردن» plays it')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  await card.getByRole('button', { name: 'دەنگ: کارا' }).click()
  say((await page.evaluate(() => localStorage.getItem('dlo-intro-sound'))) === 'off', '«دەنگ: کارا» → «دەنگ: ناکارا» silences it on this device')
  say(await card.getByRole('button', { name: 'دەنگ: ناکارا' }).isVisible(), '…and says so')
  await card.getByRole('button', { name: 'ناکارا', exact: true }).click()
  say((await page.evaluate(() => localStorage.getItem('dlo-intro'))) === 'off', '«ناکارا» turns it off on this device')
  say(await card.getByRole('button', { name: 'سەیرکردن' }).isDisabled(), '…and «سەیرکردن» waits until it is on again')
  await page.evaluate(() => window.dispatchEvent(new Event('dlo:intro')))
  await page.waitForTimeout(300)
  say(!(await introThere(page)), 'turned off in Settings, a sign-in does not play it')
  await card.getByRole('button', { name: 'کارا', exact: true }).click()
  say((await page.evaluate(() => localStorage.getItem('dlo-intro'))) === 'on', '«کارا» turns it back on')
  say(errs.length === 0, `no page errors${errs.length ? `: ${errs[0]}` : ''}`)
  await ctx.close()
}

console.log('\n3 · LESS MOTION\n')
{
  const ctx = await offlineContext({ reducedMotion: 'reduce' })
  await ctx.addInitScript(() => {
    localStorage.setItem('gm.firebase.off', '1')
    localStorage.setItem('dlo-intro-force', '1')
  })
  const page = await ctx.newPage()
  await page.goto(ORIGIN, { waitUntil: 'commit' })
  await page.waitForSelector('[data-dlo-intro]', { timeout: 5000 }).catch(() => null)
  const t0 = Date.now()
  const calm = await page.evaluate(() => {
    const el = document.querySelector('[data-dlo-intro]')
    return el ? { calm: el.classList.contains('dlo-intro--calm'), flying: el.querySelectorAll('.dlo-intro-streak, .dlo-intro-spark, .dlo-intro-ring').length } : null
  })
  say(calm?.calm === true && calm.flying === 0, 'a device that asks for less motion gets the logo faded, nothing flying', JSON.stringify(calm))
  await page.waitForFunction(() => !document.querySelector('[data-dlo-intro]'), null, { timeout: 3000 }).catch(() => null)
  const gone = (Date.now() - t0) / 1000
  say(!(await introThere(page)) && gone <= 1.6, `and it is over in 1.2 s (${gone.toFixed(2)} s)`)
  await ctx.close()
}

console.log('\n4 · A REAL SIGN-IN REPLAYS IT\n')
{
  /*
    Cloud mode, but a made-up project: Firebase Auth's two calls are answered here, every other
    request to Google is refused. The login form, the store's signIn and the Firebase SDK all run
    for real; only the server is pretend.
  */
  const PROJECT = 'demo-dlo-intro-test'
  const EMAIL = 'intro@demo.test'
  const UID = 'intro-test-uid'
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const idToken = [
    b64({ alg: 'RS256', typ: 'JWT' }),
    b64({
      iss: `https://securetoken.google.com/${PROJECT}`,
      aud: PROJECT,
      auth_time: now,
      user_id: UID,
      sub: UID,
      iat: now,
      exp: now + 3600,
      email: EMAIL,
      email_verified: false,
      firebase: { identities: { email: [EMAIL] }, sign_in_provider: 'password' },
    }),
    'c2lnbmF0dXJl',
  ].join('.')
  const asked = []
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })
  /* A person's browser: the sound needs a touch — here, the tap on «چوونە ژوورەوە». */
  await ctx.addInitScript(catchAudio)
  await ctx.addInitScript(touchRule)
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1[:/])/, async (route) => {
    const url = route.request().url()
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET' } })
    if (url.includes('identitytoolkit.googleapis.com') && url.includes('accounts:signInWithPassword')) {
      const body = route.request().postDataJSON() ?? {}
      asked.push('signIn')
      if (body.password !== 'right-password') return json(400, { error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS', errors: [{ message: 'INVALID_LOGIN_CREDENTIALS', domain: 'global', reason: 'invalid' }] } })
      return json(200, { kind: 'identitytoolkit#VerifyPasswordResponse', localId: UID, email: EMAIL, displayName: '', idToken, registered: true, refreshToken: 'fake-refresh-token', expiresIn: '3600' })
    }
    if (url.includes('identitytoolkit.googleapis.com') && url.includes('accounts:lookup')) {
      asked.push('lookup')
      return json(200, {
        kind: 'identitytoolkit#GetAccountInfoResponse',
        users: [{ localId: UID, email: EMAIL, emailVerified: false, providerUserInfo: [{ providerId: 'password', email: EMAIL, federatedId: EMAIL, rawId: EMAIL }], lastLoginAt: `${Date.now()}`, createdAt: `${Date.now()}` }],
      })
    }
    return route.abort()
  })
  await ctx.addInitScript(
    ({ project }) => {
      localStorage.setItem('dlo-intro-force', '1')
      /* The open of the session has had its intro; only the sign-in should bring it now. */
      sessionStorage.setItem('dlo-intro-played', '1')
      localStorage.setItem(
        'gm.firebase',
        JSON.stringify({ apiKey: 'fake-api-key', authDomain: `${project}.firebaseapp.com`, projectId: project, storageBucket: `${project}.appspot.com`, messagingSenderId: '0', appId: '1:0:web:0' }),
      )
    },
    { project: PROJECT },
  )
  const page = await ctx.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  await page.goto(ORIGIN, { waitUntil: 'load' })
  const email = page.locator('input[type=email]')
  await email.waitFor({ timeout: 15000 }).catch(() => null)
  say(await email.isVisible().catch(() => false), 'cloud mode, signed out: the login form', `asked: ${asked.join(',')}`)
  say(!(await introThere(page)), 'no intro yet — the session already had it')
  await email.fill(EMAIL)
  await page.locator('input[type=password]').fill('wrong-password')
  await page.getByRole('button', { name: 'چوونە ژوورەوە' }).click()
  await page.getByText('ئیمەیل یان وشەی نهێنی هەڵەیە').waitFor({ timeout: 8000 }).catch(() => null)
  say(await page.getByText('ئیمەیل یان وشەی نهێنی هەڵەیە').isVisible().catch(() => false), 'a wrong password is refused')
  say(!(await introThere(page)), '…and a failed sign-in plays nothing')
  await page.locator('input[type=password]').fill('right-password')
  await page.getByRole('button', { name: 'چوونە ژوورەوە' }).click()
  const played = await page.waitForSelector('[data-dlo-intro]', { timeout: 8000 }).then(() => true).catch(() => false)
  say(played, 'a successful sign-in plays the intro', `asked: ${asked.join(',')}`)
  const signedIn = await stillHeard(page)
  say(signedIn.ok, '…and it is heard: the tap on «چوونە ژوورەوە» unlocked the sound, long before the server answered', signedIn.why)
  say(asked.includes('signIn'), 'through the real sign-in call (answered by this suite, not by Google)')
  await page.waitForFunction(() => !document.querySelector('[data-dlo-intro]'), null, { timeout: 5000 }).catch(() => null)
  say(!(await introThere(page)), 'and it leaves on its own')
  say(errs.length === 0, `no page errors${errs.length ? `: ${errs[0]}` : ''}`)
  await ctx.close()
}

console.log('\n5 · IT IS HEARD\n')
{
  /* public/dlo-intro.mp3 is served — a 404 here would be a silent intro everywhere. */
  const res = await fetch(`${ORIGIN}/dlo-intro.mp3`)
  const type = res.headers.get('content-type') ?? ''
  const bytes = res.ok ? (await res.arrayBuffer()).byteLength : 0
  say(res.ok && /audio\/mpeg/.test(type) && bytes > 50000, `the sound file is served (${res.status} ${type}, ${bytes} bytes)`)

  const open = async (b, extra = () => undefined) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1[:/])/, (route) => route.abort())
    await ctx.addInitScript(catchAudio)
    await ctx.addInitScript(extra)
    await ctx.addInitScript(() => {
      localStorage.setItem('gm.firebase.off', '1')
      localStorage.setItem('dlo-intro-force', '1')
    })
    const page = await ctx.newPage()
    await page.goto(ORIGIN, { waitUntil: 'commit' })
    await page.waitForSelector('[data-dlo-intro]', { timeout: 5000 }).catch(() => null)
    return { ctx, page }
  }

  /* Where sound may start on its own — the phone apps' and the desktop app's web views. */
  {
    const { ctx, page } = await open(browser)
    const cold = await stillHeard(page)
    say(cold.ok, 'sound allowed: a cold open is heard, and keeps sounding', cold.why)
    /* «سەیرکردن» (or a sign-in) while one is sounding: the old one's fade-out must not stop the new one. */
    await page.evaluate(() => window.dispatchEvent(new Event('dlo:intro')))
    const again = await stillHeard(page)
    say(again.ok, 'replayed while it sounds, the new one is heard — not cut off by the old fade-out', again.why)
    await ctx.close()
  }
  {
    const { ctx, page } = await open(browser, () => localStorage.setItem('dlo-intro-sound', 'off'))
    say(!(await heard(page, 1200)) && (await soundOf(page)) === 'silent', '«دەنگ: ناکارا»: the picture plays, silent')
    await ctx.close()
  }

  /* A browser: nothing before a touch, then a sign-in is heard. */
  {
    const { ctx, page } = await open(browser, touchRule)
    say(await introThere(page), 'a touch needed: a cold open still shows the picture')
    say(!(await heard(page, 1200)) && (await soundOf(page)) === 'silent', '…silent, because nobody has touched the page yet')
    await page.mouse.click(640, 400)
    await page.waitForFunction(() => !document.querySelector('[data-dlo-intro]'), null, { timeout: 2000 }).catch(() => null)
    await page.waitForTimeout(300)
    await page.evaluate(() => window.dispatchEvent(new Event('dlo:intro')))
    const afterTouch = await stillHeard(page)
    say(afterTouch.ok, 'after one touch, the sign-in intro is heard', afterTouch.why)
    await page.waitForFunction(() => !document.querySelector('[data-dlo-intro]'), null, { timeout: 5000 }).catch(() => null)
    await page.evaluate(() => window.dispatchEvent(new Event('dlo:intro')))
    const next = await stillHeard(page)
    say(next.ok, '…and so is the next one — «سەیرکردن» in Settings', next.why)
    await ctx.close()
  }
}

await browser.close()
server?.kill()
console.log(`\n${pass} passed, ${fail} failed\n`)
if (fail > 0) process.exit(1)
