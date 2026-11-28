import { useEffect, useMemo, useRef, useState } from 'react'
import { Save, Cloud, Download, Upload, Trash2, Plus, Building2, Percent, FileSignature, Database, Loader2, Image as ImgIcon, FlaskConical, Eraser, HardDrive, Sparkles, Vibrate, Volume2, VolumeX, Clapperboard, Play } from 'lucide-react'
import { useApp, DEFAULT_SETTINGS } from '../store/app'
import { PageHead } from '../components/Layout'
import { Field, MoneyInput, Picker, Segmented, Switch, useConfirm } from '../components/ui'
import { fx, haptic, sound, getFx, setFx, onFxChange, type FxPrefs } from '../lib/feedback'
import { FirebaseSetup } from '../components/FirebaseSetup'
import { DLO_INTRO_EVENT, DLO_INTRO_PREF_KEY, DLO_INTRO_SOUND_KEY } from '../lib/dloIntroPrefs'
import { compress } from '../components/PhotoUploader'
import { getRepo, COLLECTIONS } from '../lib/repo'
import { downloadFile } from '../lib/exportHtml'
import { CITIES, DEFAULT_TERMS, DEFAULT_TERMS_AR } from '../lib/catalog'
import { demoData } from '../lib/demo'
import { fmtBytes, fmtRate, rateFrom100, ratePer100, todayISO } from '../lib/format'
import type { Settings } from '../lib/types'

function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="flex items-center gap-2.5 mb-4">
        <span className="w-8 h-8 rounded-lg bg-brand/15 text-brand grid place-items-center shrink-0">{icon}</span>
        <h2 className="font-bold text-[15px]">{title}</h2>
      </div>
      {children}
    </section>
  )
}

/* ڕێکخستنی لەرزین و دەنگ — بۆ هەر ئامێرێک بە جیا خەزن دەکرێت */
function FeedbackCard() {
  const [p, setP] = useState<FxPrefs>(getFx)
  useEffect(() => {
    const off = onFxChange(setP)
    return () => off()
  }, [])

  const tests: { k: Parameters<typeof fx>[0]; label: string }[] = [
    { k: 'tap', label: 'دەستلێدان' },
    { k: 'ok', label: 'سەرکەوتوو' },
    { k: 'bad', label: 'هەڵە' },
    { k: 'scan', label: 'سکانی VIN' },
    { k: 'money', label: 'عەقد' },
  ]

  return (
    <Card icon={<Vibrate size={17} />} title="لەرزین و دەنگ">
      <div className="divide-y divide-line -my-1">
        <Switch
          checked={p.haptics}
          onChange={(v) => {
            setFx({ haptics: v })
            if (v) haptic('toggle')
          }}
          label="لەرزین"
          hint="لەرزینێکی کورت لە کاتی دەستلێدان و کردارەکان"
          icon={<Vibrate size={17} />}
        />
        <Switch
          checked={p.sound}
          onChange={(v) => {
            setFx({ sound: v })
            if (v) sound('toggle')
          }}
          label="دەنگ"
          hint="دەنگی نەرم بۆ کلیک، سەرکەوتن و هەڵە"
          icon={<Volume2 size={17} />}
        />
      </div>

      <div className="mt-4 pt-4 border-t border-line">
        <p className="text-xs text-muted mb-2.5">تاقیکردنەوە:</p>
        <div className="flex flex-wrap gap-2">
          {tests.map((t) => (
            <button key={t.k} type="button" data-nofx onClick={() => fx(t.k)} className="btn-ghost !py-1.5 !px-3 text-[13px]">
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-muted/80 mt-4 leading-5">
        ئەم ڕێکخستنانە تەنها بۆ ئەم ئامێرەن. لەسەر ئایفۆن، ئەگەر سویچی بێدەنگی (Silent) کارا بێت، دەنگەکان نایەن.
      </p>
    </Card>
  )
}

/*
  ئینترۆی لۆگۆی DLO.IT — وەک DLO-ERP: کارا/ناکارا، دەنگ، و «سەیرکردن».
  بۆ هەر ئامێرێک بە جیا (localStorage)، بێ دوگمەی خەزنکردن: DloIntroHost ڕاستەوخۆ لێرەوە دەیخوێنێتەوە.
*/
const readIntroPref = (key: string): 'on' | 'off' => {
  try {
    return window.localStorage.getItem(key) === 'off' ? 'off' : 'on'
  } catch {
    return 'on'
  }
}
const writeIntroPref = (key: string, v: 'on' | 'off') => {
  try {
    window.localStorage.setItem(key, v)
  } catch {
    /* Private mode: the intro keeps its default. */
  }
}

function DloIntroCard() {
  const [pref, setPref] = useState<'on' | 'off'>(() => readIntroPref(DLO_INTRO_PREF_KEY))
  const [snd, setSnd] = useState<'on' | 'off'>(() => readIntroPref(DLO_INTRO_SOUND_KEY))

  return (
    <Card icon={<Clapperboard size={17} />} title="ئینترۆی لۆگۆی DLO.IT">
      <p className="text-[13px] text-muted leading-6 mb-3.5">
        لە کاتی کردنەوەی ئەپ و چوونەژوورەوە، لۆگۆکە بە جوڵە و دەنگەوە دەردەکەوێت. بە دەستلێدان تێدەپەڕێت.
      </p>
      <div className="space-y-2.5" data-intro-pref="">
        <Segmented
          value={pref}
          onChange={(v) => {
            setPref(v)
            writeIntroPref(DLO_INTRO_PREF_KEY, v)
          }}
          options={[
            { v: 'on' as const, label: 'کارا' },
            { v: 'off' as const, label: 'ناکارا' },
          ]}
        />
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            className="btn-ghost"
            disabled={pref === 'off'}
            onClick={() => {
              const next = snd === 'on' ? 'off' : 'on'
              setSnd(next)
              writeIntroPref(DLO_INTRO_SOUND_KEY, next)
            }}
          >
            {snd === 'on' ? <Volume2 size={17} /> : <VolumeX size={17} />}
            {snd === 'on' ? 'دەنگ: کارا' : 'دەنگ: ناکارا'}
          </button>
          {/* data-nofx: the intro brings its own sound; a click under it would only blur the «TA». */}
          <button
            type="button"
            data-nofx
            className="btn-ghost"
            disabled={pref === 'off'}
            onClick={() => window.dispatchEvent(new Event(DLO_INTRO_EVENT))}
          >
            <Play size={17} /> سەیرکردن
          </button>
        </div>
      </div>
    </Card>
  )
}

export default function SettingsPage() {
  const app = useApp()
  const { settings, save, say, can, mode, cars, customers, contracts, txs, debts, partners, exchangers, hawalas } = app
  const { ask, node } = useConfirm()
  const [s, setS] = useState<Settings>({ ...DEFAULT_SETTINGS, ...settings })
  const [fb, setFb] = useState(false)
  const [busy, setBusy] = useState(false)
  const logoInp = useRef<HTMLInputElement>(null)
  const importInp = useRef<HTMLInputElement>(null)
  const dirty = useRef(false)

  // هاوکاتکردن لەگەڵ داتابەیس تا ئەو کاتەی بەکارهێنەر دەستکاری نەکردووە
  useEffect(() => {
    if (!dirty.current) setS({ ...DEFAULT_SETTINGS, ...settings })
  }, [settings])

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => {
    dirty.current = true
    setS((p) => ({ ...p, [k]: v }))
  }

  const submit = async () => {
    setBusy(true)
    await save('settings', { ...s, id: 'main' })
    dirty.current = false
    say('ڕێکخستنەکان خەزنکران')
    setBusy(false)
  }

  const pickLogo = async (f: File | undefined) => {
    if (!f) return
    const blob = await compress(f, 512, 0.85)
    const r = new FileReader()
    r.onload = () => set('logo', String(r.result))
    r.readAsDataURL(blob)
  }

  const backup = async () => {
    const data = { version: 3, at: new Date().toISOString(), cars, customers, contracts, txs, partners, exchangers, hawalas, settings: s }
    downloadFile(`باکئەپ_${todayISO()}.json`, JSON.stringify(data, null, 2), 'application/json')
    say('باکئەپ داگیرا')
  }

  const restore = async (file: File | undefined) => {
    if (!file) return
    if (!(await ask('داتای ناو فایلەکە زیاد دەکرێت بۆ سیستەم. بەردەوامبم؟'))) return
    setBusy(true)
    try {
      const data = JSON.parse(await file.text())
      const repo = await getRepo()
      for (const coll of COLLECTIONS) {
        const rows = (data as any)[coll]
        if (Array.isArray(rows) && rows.length) await repo.putMany(coll as any, rows)
      }
      if (data.settings) await repo.put('settings', { ...data.settings, id: 'main' })
      say('داتاکان گەڕێنرانەوە')
    } catch (e) {
      console.error(e)
      say('فایلەکە دروست نییە', 'bad')
    } finally {
      setBusy(false)
      if (importInp.current) importInp.current.value = ''
    }
  }

  const loadDemo = async () => {
    if (!(await ask('داتای نموونە زیاد دەکرێت (٤ ئۆتۆمبێل، ١ عەقد، چەند جوڵەی پارە). بەردەوامبم؟'))) return
    setBusy(true)
    try {
      const repo = await getRepo()
      const d = demoData()
      await repo.putMany('cars', d.cars as any)
      await repo.putMany('customers', d.customers as any)
      await repo.putMany('contracts', d.contracts as any)
      await repo.putMany('txs', d.txs as any)
      await repo.putMany('partners', d.partners as any)
      await repo.putMany('exchangers', d.exchangers as any)
      await repo.putMany('hawalas', d.hawalas as any)
      say('داتای نموونە زیادکرا')
    } finally {
      setBusy(false)
    }
  }

  const wipe = async () => {
    if (!(await ask('هەموو ئۆتۆمبێل، عەقد، کریار و جوڵەکانی پارە دەسڕدرێنەوە. ئەمە نەگەڕاوەیە! دڵنیایت؟'))) return
    setBusy(true)
    try {
      const repo = await getRepo()
      for (const [coll, rows] of [['cars', cars], ['customers', customers], ['contracts', contracts], ['txs', txs], ['debts', debts], ['partners', partners], ['exchangers', exchangers], ['hawalas', hawalas]] as const) {
        for (const r of rows as { id: string }[]) await repo.del(coll as any, r.id)
      }
      say('هەموو داتاکان سڕانەوە', 'info')
    } catch {
      say('نەتوانرا هەموو داتاکان بسڕدرێنەوە؛ دەسەڵات و پەیوەندی داتا پشکنین بکە', 'bad')
    } finally {
      setBusy(false)
    }
  }

  /** ئامارەکانی وێنە — بۆ زانینی بۆشایی بەکارهاتوو */
  const photoStats = useMemo(() => {
    let count = 0
    let full = 0
    let bytes = 0
    let soldFull = 0
    let soldBytes = 0
    for (const c of cars) {
      for (const p of c.photos || []) {
        count++
        if (p.thumb) bytes += p.thumb.length * 0.75
        const isFull = !!p.path || (p.url || '').startsWith('data:')
        const sz = p.size || (p.url?.startsWith('data:') ? p.url.length * 0.75 : 250_000)
        if (isFull) {
          full++
          bytes += sz
          if (c.status === 'sold') {
            soldFull++
            soldBytes += sz
          }
        }
      }
    }
    return { count, full, bytes, soldFull, soldBytes }
  }, [cars])

  /** سڕینەوەی وێنەی تەواوی ئۆتۆمبێلە فرۆشراوەکان — وێنە بچووکەکان دەمێننەوە */
  const cleanSold = async () => {
    if (!photoStats.soldFull) return say('هیچ شتێک بۆ پاککردنەوە نییە', 'info')
    if (
      !(await ask(
        `وێنەی تەواوی ${photoStats.soldFull} وێنەی ئۆتۆمبێلی فرۆشراو دەسڕدرێتەوە و نزیکەی ${fmtBytes(photoStats.soldBytes)} ئازاد دەکات. وێنە بچووکەکان دەمێننەوە بۆ مێژوو. بەردەوامبم؟`,
      ))
    )
      return
    setBusy(true)
    try {
      const repo = await getRepo()
      let n = 0
      for (const c of cars) {
        if (c.status !== 'sold') continue
        const photos = c.photos || []
        if (!photos.some((p) => p.path || (p.url || '').startsWith('data:'))) continue
        const next = []
        for (const p of photos) {
          if (p.path) await repo.deleteImage(p.path)
          if (p.path || (p.url || '').startsWith('data:')) {
            n++
            next.push({ id: p.id, thumb: p.thumb || '', cover: p.cover })
          } else next.push(p)
        }
        await repo.put('cars', { ...c, photos: next } as never)
      }
      say(`${n} وێنە پاککرایەوە`)
    } finally {
      setBusy(false)
    }
  }

  const editable = can('settings.edit')

  return (
    <>
      <PageHead
        title="ڕێکخستن"
        action={
          editable ? (
            <button onClick={submit} disabled={busy} className="btn-brand shrink-0">
              {busy ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} <span className="hidden sm:inline">خەزنکردن</span>
            </button>
          ) : undefined
        }
      />

      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-4">
        {/* پێشانگا */}
        <Card icon={<Building2 size={17} />} title="زانیاری پێشانگا">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <button onClick={() => logoInp.current?.click()} disabled={!editable} className="w-20 h-20 rounded-2xl border-2 border-dashed border-line hover:border-brand/60 grid place-items-center overflow-hidden shrink-0">
                {s.logo ? <img src={s.logo} alt="" className="w-full h-full object-cover" /> : <ImgIcon size={22} className="text-muted" />}
              </button>
              <div className="text-[13px] text-muted leading-6">
                لۆگۆی پێشانگا — لەسەر عەقدەکان دەردەکەوێت.
                {s.logo && (
                  <button onClick={() => set('logo', undefined)} className="block text-bad text-xs mt-1">
                    سڕینەوە
                  </button>
                )}
              </div>
              <input ref={logoInp} type="file" accept="image/*" className="hidden" onChange={(e) => pickLogo(e.target.files?.[0])} />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="ناوی پێشانگا (کوردی)">
                <input value={s.showroomName} onChange={(e) => set('showroomName', e.target.value)} className="field" disabled={!editable} />
              </Field>
              <Field label="ناوی پێشانگا (عەرەبی)">
                <input value={s.showroomNameAr} onChange={(e) => set('showroomNameAr', e.target.value)} className="field" disabled={!editable} />
              </Field>
              <Field label="ناوی خاوەن">
                <input value={s.ownerName} onChange={(e) => set('ownerName', e.target.value)} className="field" disabled={!editable} />
              </Field>
              <Field label="شار">
                <Picker value={s.city} onChange={(v) => set('city', v)} options={CITIES} disabled={!editable} />
              </Field>
              <Field label="ژمارەی تەلەفۆن">
                <input dir="ltr" value={s.phone} onChange={(e) => set('phone', e.target.value)} className="field text-start num" disabled={!editable} />
              </Field>
              <Field label="ژمارەی دووەم">
                <input dir="ltr" value={s.phone2 || ''} onChange={(e) => set('phone2', e.target.value)} className="field text-start num" disabled={!editable} />
              </Field>
              <Field label="ناونیشان" className="sm:col-span-2">
                <input value={s.address} onChange={(e) => set('address', e.target.value)} className="field" disabled={!editable} />
              </Field>
            </div>
          </div>
        </Card>

        {/* پارە */}
        <Card icon={<Percent size={17} />} title="دراو و عەقد">
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="نرخی دۆلار — ١٠٠ دۆلار بەرامبەر دینار" hint={fmtRate(s.usdRate)}>
              <MoneyInput value={ratePer100(s.usdRate)} onChange={(n) => set('usdRate', rateFrom100(n))} />
            </Field>
            <Field label="پێشگری عەقد" hint="نموونە: 2026">
              <input value={s.contractPrefix} onChange={(e) => set('contractPrefix', e.target.value)} className="field num text-start" disabled={!editable} />
            </Field>
            <Field label="ژمارەی داهاتوو">
              <MoneyInput value={s.contractCounter} onChange={(n) => set('contractCounter', Math.max(1, Math.round(n)))} />
            </Field>
          </div>
        </Card>

        {/* لەرزین و دەنگ */}
        <FeedbackCard />

        {/* ئینترۆی لۆگۆی DLO.IT */}
        <DloIntroCard />

        {/* مەرجەکان */}
        <Card icon={<FileSignature size={17} />} title="مەرجەکانی عەقد">
          <TermsEditor label="کوردی" list={s.terms} onChange={(v) => set('terms', v)} onReset={() => set('terms', DEFAULT_TERMS)} disabled={!editable} />
          <div className="h-5" />
          <TermsEditor label="عەرەبی" list={s.termsAr} onChange={(v) => set('termsAr', v)} onReset={() => set('termsAr', DEFAULT_TERMS_AR)} disabled={!editable} dir="rtl" />
        </Card>

        {/* داتا */}
        <Card icon={<Database size={17} />} title="داتا و پەیوەندی">
          <div className="space-y-3">
            <Field
              label="شوێنی خەزنکردنی وێنەکان"
              hint={
                s.photoStore === 'storage'
                  ? 'Firebase Storage — پێویستی بە پلانی Blaze هەیە (کارتی بانکی)'
                  : s.photoStore === 'cloudinary'
                    ? 'Cloudinary — ٢٥ گیگا خۆڕایی مانگانە، بێ کارتی بانکی'
                    : 'ناو خودی داتابەیس — لەسەر پلانی خۆڕایی کاردەکات (~٣٠٠٠ وێنە)'
              }
            >
              <Segmented
                value={s.photoStore || 'firestore'}
                onChange={(v) => set('photoStore', v)}
                options={[
                  { v: 'firestore' as const, label: 'Firestore' },
                  { v: 'cloudinary' as const, label: 'Cloudinary' },
                  { v: 'storage' as const, label: 'Storage' },
                ]}
                size="sm"
              />
            </Field>

            {s.photoStore === 'cloudinary' && (
              <div className="bg-surface2 border border-line rounded-xl p-3.5 space-y-3 animate-in">
                <div className="grid sm:grid-cols-2 gap-3">
                  <Field label="Cloud name">
                    <input dir="ltr" value={s.cloudinaryName || ''} onChange={(e) => set('cloudinaryName', e.target.value.trim())} className="field field-sm text-start" placeholder="dxxxxxxx" disabled={!editable} />
                  </Field>
                  <Field label="Upload preset">
                    <input dir="ltr" value={s.cloudinaryPreset || ''} onChange={(e) => set('cloudinaryPreset', e.target.value.trim())} className="field field-sm text-start" placeholder="dlo_unsigned" disabled={!editable} />
                  </Field>
                </div>
                <details>
                  <summary className="cursor-pointer text-[13px] font-medium text-brand">چۆن ئەم دووانە دەهێنم؟</summary>
                  <ol className="text-xs text-muted leading-6 list-decimal ps-5 mt-2 space-y-1">
                    <li>لە <span className="num text-ink">cloudinary.com</span> هەژمارێکی خۆڕایی دروست بکە (کارتی بانکی ناوێت).</li>
                    <li>لە <b className="text-ink">Dashboard</b>، <span className="num text-ink">Cloud name</span> کۆپی بکە و لێرە دایبنێ.</li>
                    <li>بڕۆ <b className="text-ink">Settings ⚙️ → Upload → Upload presets → Add upload preset</b>.</li>
                    <li><b className="text-ink">Signing Mode</b> بکە <span className="num text-ink">Unsigned</span>، ناوێکی بدە (نموونە <span className="num text-ink">dlo_unsigned</span>) و <b className="text-ink">Save</b> بکە.</li>
                    <li>ناوی preset ـەکە لێرە دایبنێ و <b className="text-ink">خەزنکردن</b> لێبدە.</li>
                  </ol>
                  <p className="text-xs text-warn mt-2 leading-6">
                    تێبینی: وێنە بارکراوەکان بە لینکی گشتین (هەرکەس لینکەکەی هەبێت دەیبینێت) — بۆ وێنەی ئۆتۆمبێل کێشە نییە.
                    سڕینەوەی وێنە دەبێت لە داشبۆردی Cloudinary بکرێت.
                  </p>
                </details>
              </div>
            )}

            <button onClick={() => setFb(true)} className="btn-ghost w-full justify-between">
              <span className="flex items-center gap-2">
                <Cloud size={17} /> پەیوەندی Firebase
              </span>
              <span className={`chip ${mode === 'cloud' ? 'bg-ok/15 text-ok border-ok/30' : 'bg-warn/15 text-warn border-warn/30'}`}>
                {mode === 'cloud' ? 'پەیوەستە' : 'ناوخۆیی'}
              </span>
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button onClick={backup} className="btn-ghost">
                <Download size={17} /> باکئەپ
              </button>
              <button onClick={() => importInp.current?.click()} className="btn-ghost">
                <Upload size={17} /> گەڕاندنەوە
              </button>
              <input ref={importInp} type="file" accept="application/json" className="hidden" onChange={(e) => restore(e.target.files?.[0])} />
            </div>
            <p className="text-xs text-muted leading-6">
              ئێستا: <span className="num">{cars.length}</span> ئۆتۆمبێل · <span className="num">{contracts.length}</span> عەقد ·{' '}
              <span className="num">{customers.length}</span> کریار · <span className="num">{txs.length}</span> جوڵەی پارە
            </p>

            {/* بۆشایی */}
            <div className="bg-surface2 border border-line rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <HardDrive size={15} className="text-brand" /> بۆشایی وێنەکان
                </span>
                <span className="num text-muted">
                  {fmtBytes(photoStats.bytes)} / 1 GB
                </span>
              </div>
              <div className="h-2 bg-bg rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${photoStats.bytes > 8e8 ? 'bg-bad' : photoStats.bytes > 6e8 ? 'bg-warn' : 'bg-ok'}`}
                  style={{ width: `${Math.min(100, (photoStats.bytes / 1073741824) * 100)}%` }}
                />
              </div>
              <p className="text-[11px] text-muted leading-5">
                <span className="num">{photoStats.count}</span> وێنە ·{' '}
                نزیکەی <span className="num">{Math.max(0, Math.round((1073741824 - photoStats.bytes) / 260000))}</span> وێنەی تر جێگای هەیە
              </p>
              {photoStats.soldFull > 0 && can('settings.edit') && (
                <button onClick={cleanSold} disabled={busy} className="btn-ghost w-full !py-2 !text-[13px]">
                  <Sparkles size={15} /> ئازادکردنی <span className="num">{fmtBytes(photoStats.soldBytes)}</span> لە ئۆتۆمبێلە فرۆشراوەکان
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button onClick={loadDemo} disabled={busy} className="btn-ghost !text-[13px]">
                <FlaskConical size={16} /> داتای نموونە
              </button>
              <button onClick={wipe} disabled={busy} className="btn-bad !text-[13px]">
                <Eraser size={16} /> سڕینەوەی هەموو داتا
              </button>
            </div>
          </div>
        </Card>

        <p className="text-center text-xs text-muted pb-6 leading-6">
          سیستەمی بەڕێوەبردنی پێشانگای ئۆتۆمبێل · وەشانی <span className="num">1.0</span>
          <br />
          بۆ دانانی وەک ئەپ لەسەر مۆبایل: لە وێبگەڕ «Add to Home Screen» هەڵبژێرە.
        </p>
      </div>

      <FirebaseSetup open={fb} onClose={() => setFb(false)} />
      {node}
    </>
  )
}

function TermsEditor({
  label,
  list,
  onChange,
  onReset,
  disabled,
  dir,
}: {
  label: string
  list: string[]
  onChange: (v: string[]) => void
  onReset: () => void
  disabled?: boolean
  dir?: string
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="label !mb-0">{label}</label>
        <button onClick={onReset} disabled={disabled} className="text-xs text-brand">
          گەڕاندنەوە بۆ بنەڕەت
        </button>
      </div>
      <div className="space-y-2">
        {(list || []).map((t, i) => (
          <div key={i} className="flex gap-2 items-start">
            <span className="w-7 h-9 grid place-items-center text-xs text-muted num shrink-0">{i + 1}</span>
            <textarea
              rows={2}
              dir={dir}
              value={t}
              disabled={disabled}
              onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))}
              className="field !py-2 text-[13px]"
            />
            <button onClick={() => onChange(list.filter((_, j) => j !== i))} disabled={disabled} className="btn-quiet !p-2 hover:!text-bad shrink-0">
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        <button onClick={() => onChange([...(list || []), ''])} disabled={disabled} className="btn-quiet w-full !py-2 !text-[13px]">
          <Plus size={14} /> مەرجێکی نوێ
        </button>
      </div>
    </div>
  )
}
