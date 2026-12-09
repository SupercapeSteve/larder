import { useState, type ReactNode } from 'react'
import { Link } from '@/components/Link'
import {
  ArrowLeft,
  Car,
  Check,
  ChevronDown,
  ExternalLink,
  Headphones,
  KeyRound,
  ListChecks,
  Mic,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Users,
} from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { SHORTCUT_NAME, SIRI_SHORTCUT_URL } from '@/lib/siri'
import { readLocal, LAST_HOUSEHOLD_KEY } from '@/lib/storage'

/**
 * Public, illustrated setup guide for the Siri shortcut. Anyone in the family
 * can open /siri-guide from a shared link, signed in or not. The phone mockups
 * are drawn in CSS so there are no screenshots to go stale.
 */
export function SiriGuide() {
  const lastHousehold = readLocal(LAST_HOUSEHOLD_KEY)
  const settingsPath = lastHousehold ? `/h/${lastHousehold}/siri` : '/'

  return (
    <AppShell
      wide
      header={
        <div className="flex min-h-tap items-center gap-1 py-3">
          <Link to={settingsPath} className="tap -ml-2 rounded-xl text-larder-700 dark:text-larder-300" aria-label="Back">
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </Link>
          <h1 className="text-lg font-semibold tracking-tight">Siri setup guide</h1>
        </div>
      }
    >
      <SiriGuideBody
        settingsPath={settingsPath}
        connectAction={
          <Link to={settingsPath} className="btn-primary w-full gap-2">
            <KeyRound className="h-4 w-4" aria-hidden /> Open Siri settings
          </Link>
        }
      />
    </AppShell>
  )
}

/**
 * The guide itself. Settings → Siri renders it with a working Connect button
 * and the device list; /siri-guide renders it for anyone with the link.
 */
export function SiriGuideBody({
  settingsPath,
  connectAction,
  afterSetup,
}: {
  settingsPath: string
  connectAction: ReactNode
  afterSetup?: ReactNode
}) {
  return (
    <>
      <style>{GUIDE_CSS}</style>
      <div className="space-y-10 py-6 pb-16 sm:space-y-14">
        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section className="sg-hero relative overflow-hidden rounded-3xl p-6 text-white sm:p-10">
          <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
                <Mic className="h-3.5 w-3.5" aria-hidden /> About a minute to set up
              </p>
              <h2 className="mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                Add to the list without touching your phone.
              </h2>
              <p className="mt-3 text-base text-white/85 sm:text-lg">
                Say <strong className="text-white">“Hey Siri, {SHORTCUT_NAME}”</strong>, tell it what you need, and
                it’s on the list for the whole household, with your name on it.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <button type="button" onClick={() => scrollToSection('setup')} className="sg-cta">
                  Set it up <ChevronDown className="h-4 w-4" aria-hidden />
                </button>
                <button type="button" onClick={() => scrollToSection('say')} className="sg-cta-ghost">
                  What can I say?
                </button>
              </div>
            </div>
            <div className="justify-self-center">
              <Phone>
                <ConversationScreen />
              </Phone>
            </div>
          </div>
        </section>

        {/* ── Setup ────────────────────────────────────────────────────── */}
        <section id="setup" className="scroll-mt-20">
          <SectionTitle eyebrow="Setup" title="Three taps, once per phone" />
          <p className="mt-2 max-w-2xl text-sm text-larder-700 dark:text-larder-300">
            Do this on your own iPhone, signed in to Larder as yourself. Nothing to copy, paste or type.
          </p>

          <ol className="mt-8 grid gap-6 lg:grid-cols-3">
            <StepCard
              n={1}
              title="Get the shortcut"
              phone={<GetShortcutScreen />}
              action={
                SIRI_SHORTCUT_URL ? (
                  <a href={SIRI_SHORTCUT_URL} className="btn-primary w-full gap-2">
                    <ExternalLink className="h-4 w-4" aria-hidden /> Get the shortcut
                  </a>
                ) : null
              }
            >
              Tap <strong>Get the shortcut</strong> (here, or in Larder under Settings → Siri). The Shortcuts app opens:
              tap <strong>Add Shortcut</strong>.
            </StepCard>

            <StepCard
              n={2}
              title="Connect Siri"
              phone={<ConnectScreen />}
              action={connectAction}
            >
              In Larder, go to <strong>Settings → Siri</strong> and tap <strong>Connect Siri</strong>. Shortcuts opens for
              a second and says <em>“Siri is connected”</em>. If it asks for permission, tap <strong>Always Allow</strong>.
            </StepCard>

            <StepCard n={3} title="Just ask" phone={<AskScreen />}>
              Say <strong>“Hey Siri, {SHORTCUT_NAME}”</strong>. When Siri asks <em>“What do you need?”</em>, say the
              items. The first time, Siri may ask to connect to Larder: say <strong>Always Allow</strong>.
            </StepCard>
          </ol>
        </section>

        {afterSetup}

        {/* ── What to say ──────────────────────────────────────────────── */}
        <section id="say" className="scroll-mt-20">
          <SectionTitle eyebrow="Talking to Siri" title="Say it however you like" />
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-larder-950 dark:text-larder-50">When Siri asks “What do you need?”</h3>
              <ul className="mt-3 space-y-2">
                {[
                  'Milk',
                  'Milk, eggs and bread',
                  'Two bottles of olive oil and some bananas',
                  'Can you add toilet paper and dish soap please',
                  'Frozen peas, a tin of tomatoes and garlic',
                ].map((line) => (
                  <li key={line} className="sg-said">
                    <Mic className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden />“{line}”
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-larder-950 dark:text-larder-50">What Larder does with it</h3>
              <ul className="mt-3 space-y-3 text-sm text-larder-700 dark:text-larder-300">
                <Feature icon={<ListChecks className="h-4 w-4" aria-hidden />}>
                  Splits it into separate items and files each one in the right aisle.
                </Feature>
                <Feature icon={<ShieldCheck className="h-4 w-4" aria-hidden />}>
                  Skips anything already on the list, so nothing gets added twice.
                </Feature>
                <Feature icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
                  Brings back items you’d already ticked off instead of duplicating them.
                </Feature>
                <Feature icon={<Users className="h-4 w-4" aria-hidden />}>
                  Shows your name on what you add, and lets the household know.
                </Feature>
                <Feature icon={<Headphones className="h-4 w-4" aria-hidden />}>
                  Works with AirPods, so you can add things while you cook.
                </Feature>
                <Feature icon={<Car className="h-4 w-4" aria-hidden />}>
                  Works in the car with CarPlay, too.
                </Feature>
              </ul>
            </div>
          </div>
        </section>

        {/* ── Help ─────────────────────────────────────────────────────── */}
        <section>
          <SectionTitle eyebrow="Help" title="If something’s not right" />
          <div className="card mt-6 divide-y divide-larder-200 dark:divide-larder-800">
            <Faq q="Siri says the shortcut isn’t connected to Larder">
              Open Larder → Settings → Siri and tap <strong>Connect Siri</strong> again. This also fixes it after you get
              a new phone or someone disconnects your device.
            </Faq>
            <Faq q="Connect Siri opened Shortcuts but nothing was said">
              Connect looks for the shortcut by name, so it must still be called <strong>{SHORTCUT_NAME}</strong>. Rename
              it back in Shortcuts (or add it again from step 1) and tap Connect Siri once more.
            </Faq>
            <Faq q="Siri doesn’t run the shortcut">
              Say the name exactly: “Hey Siri, {SHORTCUT_NAME}”. Pause briefly after it so Siri doesn’t treat the rest
              as part of the name.
            </Faq>
            <Faq q="Can I just say “Hey Siri, add milk to Larder”?">
              Not with a shortcut, unfortunately. Siri starts a shortcut by its name and doesn’t pass along the rest of
              the sentence, so it asks what you need as a second step. Only apps installed from the App Store can take
              the item in the same sentence. You can say several things at once though, so one ask covers the whole
              shop.
            </Faq>
            <Faq q="Can I use a different phrase?">
              Yes. Rename the shortcut in the Shortcuts app; whatever you call it is what you say. If you rename it,
              Connect Siri won’t find it, so connect first and rename afterwards.
            </Faq>
            <Faq q="Siri can’t add anything for me">
              People with view-only access to a household can’t add items. Ask an owner or admin to change your role.
            </Faq>
            <Faq q="Is it safe to share the shortcut?">
              Yes. The shortcut holds no password or key. Each person’s phone gets its own private key when they tap
              Connect Siri, and you can disconnect any device from Settings → Siri.
            </Faq>
          </div>
        </section>

        {SIRI_SHORTCUT_URL ? (
          <section className="sg-hero rounded-3xl p-6 text-center text-white sm:p-8">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Ready? It takes a minute.</h2>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <a href={SIRI_SHORTCUT_URL} className="sg-cta">
                <ExternalLink className="h-4 w-4" aria-hidden /> Get the shortcut
              </a>
              <Link to={settingsPath} className="sg-cta-ghost">
                Then connect Siri
              </Link>
            </div>
          </section>
        ) : null}
      </div>
    </>
  )
}

/**
 * Scrolls the screen (not the page: the document and #root never scroll) so
 * a section sits just under the header. A #hash link would let the browser
 * scroll the clipped app frame itself and break the layout.
 */
function scrollToSection(id: string) {
  const main = document.getElementById('main')
  const target = document.getElementById(id)
  if (!main || !target) return
  const top = target.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - 12
  main.scrollTo({ top, behavior: 'smooth' })
}

// ── Layout pieces ───────────────────────────────────────────────────────────

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-widest text-larder-500">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-bold tracking-tight text-larder-950 dark:text-larder-50">{title}</h2>
    </div>
  )
}

function StepCard({
  n,
  title,
  phone,
  action,
  children,
}: {
  n: number
  title: string
  phone: ReactNode
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <li className="card flex flex-col overflow-hidden">
      <div className="sg-stage flex justify-center px-4 pb-0 pt-6">
        <Phone compact>{phone}</Phone>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-larder-600 text-sm font-bold text-white">
            {n}
          </span>
          <h3 className="text-base font-semibold text-larder-950 dark:text-larder-50">{title}</h3>
        </div>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-larder-700 dark:text-larder-300">{children}</p>
        {action ? <div className="mt-4">{action}</div> : null}
      </div>
    </li>
  )
}

function Feature({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-larder-100 text-larder-700 dark:bg-larder-800 dark:text-larder-300">
        {icon}
      </span>
      <span className="pt-1">{children}</span>
    </li>
  )
}

function Faq({ q, children }: { q: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        type="button"
        className="flex min-h-tap w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-sm font-medium text-larder-900 dark:text-larder-100"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {q}
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open ? <p className="px-5 pb-4 text-sm leading-relaxed text-larder-700 dark:text-larder-300">{children}</p> : null}
    </div>
  )
}

// ── Phone mockups ───────────────────────────────────────────────────────────

function Phone({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  return (
    <div className={`sg-phone ${compact ? 'sg-phone-compact' : ''}`} aria-hidden>
      <div className="sg-island" />
      <div className="sg-screen">{children}</div>
    </div>
  )
}

function Tap() {
  return (
    <span className="sg-tap">
      <span className="sg-ripple" />
      {/* One closed outline, so it fills solid (the icon-font hand is several
          separate strokes and filled with gaps between the fingers). */}
      <svg viewBox="0 0 24 24" className="h-5 w-5" strokeLinejoin="round" strokeLinecap="round">
        <path d="M9 2.5c1.1 0 2 .9 2 2V10l.3-.1c1-.3 2 .1 2.4 1l.2.4.4-.2c1-.4 2.1 0 2.5 1l.1.3.3-.1c1-.3 2.1.3 2.3 1.4L20 19c.3 2-1.2 3.5-3.2 3.5h-5.3c-1 0-1.9-.5-2.5-1.3l-3.9-5.1c-.6-.8-.5-1.9.3-2.5.8-.6 1.9-.5 2.5.2L7 12.5v-8c0-1.1.9-2 2-2z" />
      </svg>
    </span>
  )
}

function SiriOrb({ small = false }: { small?: boolean }) {
  return <span className={`sg-orb ${small ? 'sg-orb-sm' : ''}`} />
}

/** Hero: the whole conversation, bubbles arriving in turn on a loop. */
function ConversationScreen() {
  return (
    <div className="sg-convo flex h-full flex-col justify-end gap-2 p-3 pb-5">
      <div className="sg-b sg-b1 sg-me">Hey Siri, {SHORTCUT_NAME}</div>
      <div className="sg-b sg-b2 sg-siri">What do you need?</div>
      <div className="sg-b sg-b3 sg-me">Milk, eggs and bananas</div>
      <div className="sg-b sg-b4 sg-siri">Added Milk, Eggs and Bananas.</div>
      <div className="mt-2 flex justify-center">
        <SiriOrb />
      </div>
    </div>
  )
}

function GetShortcutScreen() {
  return (
    <div className="flex h-full flex-col bg-[#1c1c1e] p-3 text-white">
      <p className="mt-6 text-center text-[10px] text-white/50">Shortcuts</p>
      <div className="mt-auto rounded-2xl bg-[#2c2c2e] p-3 text-center">
        <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#34c759]">
          <ShoppingCart className="h-5 w-5" />
        </span>
        <p className="mt-2 text-[12px] font-semibold">{SHORTCUT_NAME}</p>
        <p className="text-[9px] text-white/50">Ask for Text · Get Contents of URL · Speak</p>
        <div className="relative mt-3 rounded-xl bg-[#0a84ff] py-2 text-[11px] font-semibold">
          Add Shortcut
          <Tap />
        </div>
      </div>
    </div>
  )
}

function ConnectScreen() {
  return (
    <div className="flex h-full flex-col bg-larder-50 p-3 text-larder-950">
      <p className="mt-6 text-[11px] font-semibold">Siri</p>
      <div className="mt-2 rounded-xl bg-white p-2.5 shadow-sm">
        <p className="text-[9px] font-semibold text-larder-500">STEP 2</p>
        <p className="text-[11px] font-semibold">Connect Siri</p>
        <div className="relative mt-2 flex items-center justify-center gap-1 rounded-lg bg-larder-600 py-1.5 text-[10px] font-semibold text-white">
          <KeyRound className="h-3 w-3" /> Connect Siri
          <Tap />
        </div>
      </div>
      <div className="sg-toast mt-auto flex items-center gap-2 rounded-2xl bg-black/85 p-2.5 text-white">
        <SiriOrb small />
        <span className="text-[10px] font-medium">“Siri is connected”</span>
        <Check className="ml-auto h-3.5 w-3.5 text-[#34c759]" />
      </div>
    </div>
  )
}

function AskScreen() {
  return (
    <div className="sg-ask flex h-full flex-col items-center justify-end gap-2 p-3 pb-5">
      <div className="sg-b sg-b2 sg-siri self-start">What do you need?</div>
      <div className="sg-b sg-b3 sg-me self-end">Toilet paper and coffee</div>
      <div className="sg-b sg-b4 sg-siri self-start">Added Toilet Paper and Coffee.</div>
      <SiriOrb small />
    </div>
  )
}

// Keyframes live here rather than in tailwind.config so the guide stays one
// self-contained file. Everything holds still for reduced-motion users.
const GUIDE_CSS = `
.sg-hero { background: radial-gradient(120% 140% at 0% 0%, rgb(var(--c-500)) 0%, rgb(var(--c-700)) 45%, rgb(var(--c-950)) 100%); }
.sg-hero::after { content: ''; position: absolute; inset: auto -20% -60% auto; width: 70%; aspect-ratio: 1; border-radius: 50%;
  background: radial-gradient(circle, rgba(255,255,255,.18), transparent 65%); pointer-events: none; }
.sg-cta, .sg-cta-ghost { display: inline-flex; align-items: center; gap: .4rem; min-height: 44px; padding: 0 1.1rem;
  border-radius: 9999px; font-size: .875rem; font-weight: 600; transition: transform .15s ease, background .15s ease; }
.sg-cta { background: #fff; color: rgb(var(--c-800)); }
.sg-cta-ghost { background: rgba(255,255,255,.14); color: #fff; }
.sg-cta:active, .sg-cta-ghost:active { transform: scale(.97); }
.sg-stage { background: linear-gradient(180deg, rgb(var(--c-100)) 0%, transparent 100%); }
.dark .sg-stage { background: linear-gradient(180deg, rgb(var(--c-900)) 0%, transparent 100%); }

.sg-phone { position: relative; width: 236px; height: 470px; border-radius: 44px; padding: 10px;
  background: linear-gradient(145deg, #3a3a3c, #121214); box-shadow: 0 30px 60px -20px rgba(0,0,0,.55), inset 0 0 0 1.5px rgba(255,255,255,.08); }
.sg-phone-compact { width: 190px; height: 300px; border-radius: 36px 36px 0 0; padding: 8px 8px 0; box-shadow: 0 20px 40px -24px rgba(0,0,0,.5); }
.sg-phone-compact .sg-screen { border-radius: 29px 29px 0 0; }
.sg-screen { position: relative; height: 100%; overflow: hidden; border-radius: 35px; background: #000; }
.sg-island { position: absolute; z-index: 2; top: 18px; left: 50%; width: 30%; height: 20px; transform: translateX(-50%);
  border-radius: 9999px; background: #000; }
.sg-phone-compact .sg-island { top: 15px; height: 16px; }

.sg-convo, .sg-ask { background: radial-gradient(90% 60% at 50% 100%, rgba(88,86,214,.45), transparent 70%), #08080a; }
.sg-b { max-width: 85%; padding: 7px 11px; border-radius: 16px; font-size: 11.5px; line-height: 1.3; opacity: 0;
  animation: sg-bubble 9s infinite; }
.sg-phone-compact .sg-b { font-size: 10px; padding: 6px 9px; }
.sg-me { align-self: flex-end; background: #0a84ff; color: #fff; border-bottom-right-radius: 5px; }
.sg-siri { align-self: flex-start; background: rgba(255,255,255,.12); color: #fff; border-bottom-left-radius: 5px; backdrop-filter: blur(8px); }
.sg-b1 { animation-delay: 0s; } .sg-b2 { animation-delay: .9s; } .sg-b3 { animation-delay: 2.2s; } .sg-b4 { animation-delay: 3.6s; }
@keyframes sg-bubble { 0% { opacity: 0; transform: translateY(8px) scale(.96); } 6%, 82% { opacity: 1; transform: none; } 92%, 100% { opacity: 0; transform: none; } }

.sg-orb { width: 46px; height: 46px; border-radius: 50%; flex-shrink: 0;
  background: conic-gradient(from 0deg, #ff2d55, #af52de, #0a84ff, #30d158, #ffd60a, #ff2d55);
  filter: blur(.4px) saturate(1.2); box-shadow: 0 0 24px rgba(175,82,222,.6); animation: sg-spin 3s linear infinite, sg-pulse 1.6s ease-in-out infinite; }
.sg-orb-sm { width: 22px; height: 22px; box-shadow: 0 0 12px rgba(175,82,222,.6); }
@keyframes sg-spin { to { rotate: 360deg; } }
@keyframes sg-pulse { 50% { scale: 1.12; } }

.sg-tap { position: absolute; left: calc(56% - 7.5px); top: calc(50% - 2.5px); display: block; width: 20px; height: 20px; transform-origin: 7.5px 2.5px; color: #111; animation: sg-press 3s infinite; }
/* A white hand with a dark outline, like a real pointer: readable on the blue
   Shortcuts button and on Larder's light card alike. */
.sg-tap svg { fill: #fff; stroke: #111; stroke-width: 1.75; filter: drop-shadow(0 2px 3px rgba(0,0,0,.35)); }
.sg-ripple { position: absolute; left: -1.5px; top: -6.5px; width: 18px; height: 18px; border-radius: 50%; background: rgba(255,255,255,.55);
  box-shadow: 0 0 0 1px rgba(0,0,0,.18);
  animation: sg-ripple 3s ease-out infinite; }
/* The hand glides in from the corner, settles, presses (the button dips with
   it), lets go and drifts away, then the loop starts over. */
@keyframes sg-press {
  0% { transform: translate(16px, 20px) rotate(-8deg); opacity: 0; }
  10% { opacity: 1; }
  30% { transform: translate(0, 0) rotate(0deg); animation-timing-function: ease-in; }
  /* The click: the finger lifts a touch, then pushes down and squashes. */
  35% { transform: translate(0, -3px) rotate(-4deg); animation-timing-function: ease-in; }
  41% { transform: translate(0, 1px) rotate(6deg) scale(.86, .78); animation-timing-function: ease-out; }
  46% { transform: translate(0, 0) rotate(0deg) scale(1.06, 1.06); }
  52% { transform: translate(0, 0) scale(1); }
  72% { transform: translate(0, 0); opacity: 1; animation-timing-function: ease-in; }
  90%, 100% { transform: translate(16px, 20px) rotate(-8deg); opacity: 0; }
}
@keyframes sg-ripple { 0%, 40% { transform: scale(0); opacity: 0; } 43% { opacity: .95; } 72%, 100% { transform: scale(2.8); opacity: 0; } }
/* A second, thinner ring that trails the first: reads as a "click". */
.sg-ripple::after { content: ''; position: absolute; inset: 0; border-radius: 50%; border: 1.5px solid rgba(255,255,255,.9);
  box-shadow: 0 0 0 1px rgba(0,0,0,.15); animation: sg-ring 3s ease-out infinite; }
@keyframes sg-ring { 0%, 42% { transform: scale(.4); opacity: 0; } 45% { opacity: 1; } 80%, 100% { transform: scale(1.9); opacity: 0; } }
*:has(> .sg-tap) { animation: sg-btn 3s infinite; }
@keyframes sg-btn { 0%, 36%, 56%, 100% { transform: none; filter: none; } 42%, 48% { transform: scale(.95); filter: brightness(.88); } }

.sg-toast { animation: sg-toast 3s ease-in-out infinite; }
@keyframes sg-toast { 0%, 50% { opacity: 0; transform: translateY(10px); } 62%, 92% { opacity: 1; transform: none; } 100% { opacity: 0; } }

.sg-said { display: flex; align-items: center; gap: .5rem; width: fit-content; max-width: 100%; padding: .5rem .8rem;
  border-radius: 14px 14px 14px 4px; background: rgb(var(--c-100)); color: rgb(var(--c-900)); font-size: .875rem; }
.dark .sg-said { background: rgb(var(--c-800)); color: rgb(var(--c-100)); }

@media (prefers-reduced-motion: reduce) {
  .sg-b, .sg-toast { animation: none; opacity: 1; }
  .sg-orb { animation: none; }
  /* Reduce Motion: no gliding, just a gentle tap in place. */
  .sg-tap { animation: sg-press-still 3s ease-in-out infinite; }
  *:has(> .sg-tap) { animation: none; }
@keyframes sg-press-still { 0%, 36%, 56%, 100% { transform: none; } 44% { transform: scale(.88); } }
}
`
