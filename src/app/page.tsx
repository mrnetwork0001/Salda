import Link from "next/link";
import type { CSSProperties } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Camera,
  Check,
  Droplets,
  GraduationCap,
  HeartPulse,
  House,
  Lightbulb,
  Lock,
  MessageCircle,
  PiggyBank,
  ShoppingBasket,
  Smartphone,
  Store,
  Terminal,
  Users,
  Wrench,
} from "lucide-react";
import { FeeCompare } from "@/components/fee-compare";
import { CircleDemo } from "@/components/landing/circle-demo";
import { CountUp } from "@/components/landing/count-up";
import { DailyStream } from "@/components/landing/daily-stream";
import { LivePhone } from "@/components/landing/live-phone";
import { MotionRoot } from "@/components/landing/motion-root";
import { SettlementField } from "@/components/landing/settlement-field";
import { Words } from "@/components/landing/words";
import { Logo, SaldaMark } from "@/components/ui";
import { TYPICAL_TRANSFER_PCT } from "@/lib/fees";
import "./landing.css";

const launchButton =
  "btn-shine btn-glow inline-flex items-center justify-center gap-2 rounded-full bg-moss-600 px-6 py-3.5 text-[15px] font-semibold text-white hover:bg-moss-700";

/** Stagger index for reveal transitions (see landing.css). */
const at = (i: number) => ({ ["--i" as string]: i }) as CSSProperties;

export default function Landing() {
  return (
    <div className="overflow-x-clip bg-paper text-ink">
      <MotionRoot />
      <Nav />
      <Hero />
      <Facts />
      <UseCases />
      <Products />
      <Protection />
      <MoreWays />
      <Fees />
      <Today />
      <Honest />
      <UnderTheHood />
      <FinalCta />
      <Footer />
    </div>
  );
}

function Nav() {
  return (
    <header className="landing-nav sticky top-0 z-40 border-b border-sand-200/70 bg-paper/85 backdrop-blur">
      <div className="mx-auto flex max-w-[calc(75%+18rem)] items-center justify-between px-5 py-3.5">
        <Logo />
        <nav className="hidden items-center gap-8 text-sm font-medium text-ink/65 md:flex" aria-label="Page sections">
          <a href="#products" className="nav-link transition-colors hover:text-ink">What it does</a>
          <a href="#protection" className="nav-link transition-colors hover:text-ink">Protected payments</a>
          <a href="#fees" className="nav-link transition-colors hover:text-ink">Fees</a>
          <a href="#honest" className="nav-link transition-colors hover:text-ink">What&apos;s real</a>
        </nav>
        <Link
          href="/app"
          className="btn-shine inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss-800"
        >
          Launch app
        </Link>
      </div>
      <span aria-hidden className="scroll-progress" />
    </header>
  );
}

function Hero() {
  return (
    <section className="relative">
      <div
        aria-hidden
        className="blob-drift pointer-events-none absolute -right-40 -top-40 h-[560px] w-[560px] rounded-full bg-moss-200/50 blur-3xl"
      />
      <div
        aria-hidden
        className="blob-drift-2 pointer-events-none absolute -left-32 top-72 h-[360px] w-[360px] rounded-full bg-gold-100 blur-3xl"
      />
      <SettlementField className="field-mask pointer-events-none absolute inset-0" />

      <div className="relative mx-auto grid max-w-[calc(50%+36rem)] items-center gap-14 px-5 pb-20 pt-14 lg:grid-cols-[1.08fr_0.92fr] lg:pb-28 lg:pt-24">
        <div>
          <p className="hero-in inline-flex items-center gap-2 rounded-full border border-sand-300 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-ink/70 backdrop-blur">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-moss-500 opacity-70" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-moss-500" />
            </span>
            Europe → Nigeria · built on Nervos Fiber Network
          </p>

          <h1 className="hero-words mt-6 font-display text-[2.75rem] font-semibold leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.25rem]">
            <Words text="Send money home." />
            <br />
            <span className="text-moss-600">
              <Words text="Release it when the job is done." offset={3} />
            </span>
          </h1>

          <p className="hero-in mt-6 max-w-xl text-lg leading-relaxed text-ink/70" style={{ ["--d" as string]: "520ms" }}>
            Salda is built to get euros to family in Nigeria in about a second. And when you are paying a builder, a landlord or a
            supplier back home, it holds the money until you have seen the work.
          </p>

          <div className="hero-in mt-8 flex flex-wrap items-center gap-3" style={{ ["--d" as string]: "640ms" }}>
            <Link href="/app" className={launchButton} data-magnetic>
              Launch app
            </Link>
            <a
              href="#protection"
              className="btn-shine inline-flex items-center gap-2 rounded-full border border-sand-300 bg-white px-6 py-3.5 text-[15px] font-semibold text-ink hover:border-moss-300 hover:bg-sand-50"
            >
              See how protection works
            </a>
          </div>

          <p className="hero-in mt-5 text-sm text-ink/50" style={{ ["--d" as string]: "760ms" }}>
            No sign-up to try it. Runs on live Fiber nodes on CKB testnet, with test funds.
          </p>
        </div>

        <div className="hero-in" style={{ ["--d" as string]: "200ms" }}>
          <LivePhone />
          <p className="mt-3 text-center text-xs text-ink/45">Illustration with example amounts. The app shows live ones.</p>
        </div>
      </div>
    </section>
  );
}

function Facts() {
  const facts = [
    {
      key: "cost",
      figure: <CountUp value={TYPICAL_TRANSFER_PCT} decimals={2} suffix="%" />,
      text: "of the amount is the average cost of sending $200 across borders.",
      source: "World Bank, Remittance Prices Worldwide, Q1 2025",
      extra: null,
    },
    {
      key: "speed",
      figure: "~1 second",
      text: "is how long a payment takes on a Fiber payment channel. Every receipt shows the time it actually took.",
      source: "Measured per payment in the app",
      extra: (
        <div className="mt-4 flex items-center gap-2">
          <div className="second-bar flex-1" />
          <span className="second-tick flex h-5 w-5 items-center justify-center rounded-full bg-moss-600 text-white">
            <Check className="h-3 w-3" />
          </span>
        </div>
      ),
    },
    {
      key: "back",
      figure: <CountUp value={100} suffix="% back" duration={1200} />,
      text: "if a protected stage is not approved in time. The refund is automatic, not a support ticket.",
      source: "Fiber hold invoices",
      extra: null,
    },
  ];
  return (
    <section className="border-y border-sand-200 bg-white">
      <div className="mx-auto grid max-w-[calc(50%+36rem)] gap-px bg-sand-200 md:grid-cols-3">
        {facts.map((f, i) => (
          <div key={f.key} className="bg-white px-5 py-8 transition-colors hover:bg-sand-50 md:px-8">
            <div data-reveal style={at(i)}>
              <p className="font-display text-4xl font-semibold tracking-tight text-moss-700">{f.figure}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink/75">{f.text}</p>
              <p className="mt-2 text-xs text-ink/45">{f.source}</p>
              {f.extra}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function SectionHeading({ eyebrow, title, lead }: { eyebrow: string; title: string; lead?: string }) {
  return (
    <div className="max-w-2xl">
      <p data-reveal="fade" className="eyebrow-line text-sm font-semibold uppercase tracking-[0.14em] text-moss-600">
        {eyebrow}
      </p>
      <h2 data-reveal="words" className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-[2.6rem]">
        <Words text={title} />
      </h2>
      {lead && (
        <p data-reveal style={at(3)} className="mt-4 text-lg leading-relaxed text-ink/65">
          {lead}
        </p>
      )}
    </div>
  );
}

/** What people actually send money home for. Two rows drifting in opposite directions; hover holds them. */
function UseCases() {
  const rowA = [
    { icon: Lightbulb, label: "Mum's electricity meter" },
    { icon: GraduationCap, label: "School fees" },
    { icon: House, label: "A new roof in Lekki" },
    { icon: Smartphone, label: "Airtime and data" },
    { icon: HeartPulse, label: "A hospital bill" },
    { icon: ShoppingBasket, label: "Weekly market money" },
    { icon: Wrench, label: "The mechanic, after the repair" },
  ];
  const rowB = [
    { icon: PiggyBank, label: "Ajo with cousins" },
    { icon: Users, label: "Esusu across three cities" },
    { icon: PiggyBank, label: "Arisan in Jakarta" },
    { icon: Users, label: "Paluwagan in Manila" },
    { icon: Store, label: "Stock for a family shop" },
    { icon: BookOpen, label: "Rent, paid on approval" },
    { icon: MessageCircle, label: "A vendor link on WhatsApp" },
  ];
  const Row = ({ items, reverse, dur }: { items: typeof rowA; reverse?: boolean; dur: string }) => (
    <div className={`marquee ${reverse ? "marquee-reverse" : ""}`} style={{ ["--dur" as string]: dur }}>
      <div className="marquee-track py-1.5">
        {[0, 1].map((copy) =>
          items.map(({ icon: Icon, label }) => (
            <span
              key={`${copy}-${label}`}
              aria-hidden={copy === 1 || undefined}
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-sand-200 bg-white px-4 py-2 text-sm font-medium text-ink/75 shadow-sm transition-colors hover:border-moss-300 hover:text-ink"
            >
              <Icon className="h-4 w-4 text-moss-600" />
              {label}
            </span>
          ))
        )}
      </div>
    </div>
  );
  return (
    <section aria-label="What people send money home for" className="py-10">
      <p data-reveal="fade" className="mb-5 text-center text-xs font-semibold uppercase tracking-[0.16em] text-ink/45">
        What people send money home for
      </p>
      <div className="space-y-3">
        <Row items={rowA} dur="52s" />
        <Row items={rowB} reverse dur="60s" />
      </div>
    </section>
  );
}

function Products() {
  const products = [
    {
      icon: Lightbulb,
      title: "Send and pay bills",
      body: "Top up the electricity meter, buy data, or send €5 to your mum. Small amounts make sense because the fee is a fraction of a cent, not a flat charge.",
      points: ["From €0.50", "Built to arrive in about a second", "A receipt for every payment"],
    },
    {
      icon: Lock,
      title: "Protected payments",
      body: "Split a job into stages. Each stage's money is set aside where the vendor can see it but cannot touch it, and is paid only when you approve.",
      points: ["Vendor needs no account", "Photo proof from their phone", "Automatic refund if time runs out"],
      featured: true,
    },
    {
      icon: Users,
      title: "Savings circles",
      body: "Run your Ajo or Esusu across two continents, or your Arisan from Kuala Lumpur to Surabaya. Each round is all or nothing: the pot is paid only when every member is in.",
      points: ["No one pays for a no-show", "Rotating recipient", "Everyone refunded if a round fails"],
    },
  ];
  return (
    <section id="products" className="mx-auto max-w-[calc(50%+36rem)] scroll-mt-20 px-5 py-20 lg:py-28">
      <SectionHeading
        eyebrow="What it does"
        title="Three things the diaspora already does, without the fees and the blind trust."
      />
      <div className="mt-12 grid gap-5 lg:grid-cols-3">
        {products.map(({ icon: Icon, title, body, points, featured }, i) => (
          <article
            key={title}
            data-reveal
            data-spotlight
            style={at(i)}
            className={
              featured
                ? "spot spot-dark rounded-3xl bg-moss-800 p-7 text-white shadow-lift"
                : "spot spot-light rounded-3xl border border-sand-200 bg-white p-7 shadow-card"
            }
          >
            <span
              className={`spot-icon flex h-11 w-11 items-center justify-center rounded-2xl ${featured ? "bg-white/10 text-moss-200" : "bg-moss-50 text-moss-700"}`}
            >
              <Icon className="h-5 w-5" />
            </span>
            <h3 className="mt-5 font-display text-2xl font-semibold">{title}</h3>
            <p className={`mt-2 text-[15px] leading-relaxed ${featured ? "text-white/75" : "text-ink/65"}`}>{body}</p>
            <ul className="mt-5 space-y-2">
              {points.map((p) => (
                <li key={p} className={`flex items-center gap-2 text-sm ${featured ? "text-white/90" : "text-ink/80"}`}>
                  <Check className={`h-4 w-4 shrink-0 ${featured ? "text-moss-200" : "text-moss-600"}`} />
                  {p}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}

function Protection() {
  const steps = [
    {
      icon: Lock,
      title: "You set the money aside",
      body: "Choose a stage and tap once. The money leaves your spendable balance and is locked for that vendor.",
    },
    {
      icon: MessageCircle,
      title: "They get a link on WhatsApp",
      body: "The vendor opens it and sees the amount in naira, guaranteed and waiting. No app, no account.",
    },
    {
      icon: Camera,
      title: "They send proof",
      body: "A photo of the delivered materials or the finished work, straight from their phone camera.",
    },
    {
      icon: Check,
      title: "You approve, or it comes back",
      body: "Approve and they are paid at once. Do nothing and the money returns to you when the timer ends.",
    },
  ];
  return (
    <section id="protection" className="scroll-mt-16 bg-moss-900 text-white">
      <div className="mx-auto max-w-[calc(50%+36rem)] px-5 py-20 lg:py-28">
        <div className="max-w-2xl">
          <p data-reveal="fade" className="eyebrow-line text-sm font-semibold uppercase tracking-[0.14em] text-moss-300">
            Protected payments
          </p>
          <h2 data-reveal="words" className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-[2.6rem]">
            <Words text="Everyone has a story about money sent for a roof that never got built." />
          </h2>
          <p data-reveal style={at(3)} className="mt-4 text-lg leading-relaxed text-white/65">
            Salda takes the leap of faith out of it. The vendor knows the money exists before they start. You know it
            only moves when the work does.
          </p>
        </div>

        <div data-reveal="fade" className="flow-track mt-14 hidden lg:block" aria-hidden>
          <span className="flow-rail" />
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="flow-node" style={{ left: `${12.5 + i * 25}%`, ["--i" as string]: i }}>
              {i + 1}
            </span>
          ))}
          <span className="flow-coin">€</span>
        </div>

        <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:mt-6 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, body }, i) => (
            <li key={title} data-reveal style={at(i)} className="rounded-3xl">
              <div className="flow-step h-full rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/10" style={at(i)}>
              <div className="flex items-center justify-between">
                <span className="flow-icon flex h-10 w-10 items-center justify-center rounded-xl bg-moss-600 text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-display text-4xl font-semibold text-white/15">{i + 1}</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/65">{body}</p>
              </div>
            </li>
          ))}
        </ol>

        <p data-reveal className="mt-10 max-w-3xl text-sm leading-relaxed text-white/55">
          Why stages? A lock that lasts for weeks ties up money and is fragile. Short stages keep each lock brief and
          limit what is at risk to one step of the job at a time.
        </p>
      </div>
    </section>
  );
}

function MoreWays() {
  return (
    <section className="mx-auto max-w-[calc(50%+36rem)] px-5 py-20 lg:py-28">
      <div className="grid gap-5 lg:grid-cols-2">
        <article data-reveal data-spotlight className="spot spot-light rounded-3xl border border-sand-200 bg-white p-7 shadow-card sm:p-9">
          <span className="spot-icon flex h-11 w-11 items-center justify-center rounded-2xl bg-moss-50 text-moss-700">
            <Droplets className="h-5 w-5" />
          </span>
          <h3 className="mt-5 font-display text-2xl font-semibold">A little every day, not one lump sum</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-ink/65">
            €5 a day lasts the month better than €150 on the first. Thirty separate payments would be absurd on any
            rail that charges per transfer. On payment channels they cost almost nothing.
          </p>
          <DailyStream />
          <p className="mt-3 text-xs text-ink/50">
            Illustration. In the app you can watch a 30-day stream run in about a minute. Each square is its own payment with its own
            receipt.
          </p>
        </article>

        <article data-reveal data-spotlight style={at(1)} className="spot spot-light rounded-3xl border border-sand-200 bg-white p-7 shadow-card sm:p-9">
          <span className="spot-icon flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-100 text-gold-700">
            <Users className="h-5 w-5" />
          </span>
          <h3 className="mt-5 font-display text-2xl font-semibold">A savings circle that cannot half-fail</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-ink/65">
            Ajo, Esusu, Arisan, Paluwagan: the name changes, the problem does not. One late payer and the organiser is
            chasing people on WhatsApp. Here, contributions are locked, not sent, until the whole circle is in.
          </p>
          <CircleDemo />
          <p className="mt-3 text-xs text-ink/50">
            Illustration. In the app the family circle runs on testnet: your share is yours, the other members are demo
            members whose shares come from Salda.
          </p>
        </article>
      </div>
    </section>
  );
}

function Fees() {
  return (
    <section id="fees" className="scroll-mt-16 border-y border-sand-200 bg-white">
      <div className="mx-auto grid max-w-[calc(50%+36rem)] items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:py-28">
        <SectionHeading
          eyebrow="Fees"
          title="The honest comparison, footnotes included."
          lead="We would rather show you a number you can check than a headline that says zero. Here is what moving €100 costs, where the figure comes from, and what our side does not include yet."
        />
        <div data-reveal="scale" style={at(1)}>
          <FeeCompare amountEur={100} />
        </div>
      </div>
    </section>
  );
}

/** Where Salda is: live nodes, people who have used it, users waiting for mainnet. */
function Today() {
  const items = [
    {
      figure: "5",
      title: "Fiber nodes live on CKB testnet",
      text: "A sender, a routing hub, a recipient, a node for the builder (run by Salda in this demo), and an LSP for wallets that keep their own keys.",
    },
    {
      figure: "18+",
      title: "people shown Salda on testnet",
      text: "They watched real payments move on live nodes and gave us their feedback and suggestions.",
    },
    {
      figure: "Europe",
      title: "users ready for mainnet",
      text: "People in Europe are ready to start sending with Salda as soon as it goes live on Fiber mainnet.",
    },
    {
      figure: "2",
      title: "corridors working end to end",
      text: "Europe to Nigeria with the Ajo, and Malaysia to Indonesia with the Arisan, on the same nodes.",
    },
  ];
  return (
    <section id="today" className="border-y border-sand-200 bg-white">
      <div className="mx-auto max-w-[calc(50%+36rem)] scroll-mt-16 px-5 py-20 lg:py-24">
        <SectionHeading
          eyebrow="Where Salda is today"
          title="Running on live Fiber nodes, with people using it."
          lead="Not a mock-up: every payment in the app is a real Fiber payment, and every receipt can be checked by anyone."
        />
        <div className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-sand-200 bg-sand-200 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((it, i) => (
            <div key={it.title} data-reveal style={at(i)} className="bg-white p-6 transition-colors hover:bg-sand-50">
              <p className="font-display text-4xl font-semibold tracking-tight text-moss-700">{it.figure}</p>
              <p className="mt-2 text-[15px] font-semibold text-ink">{it.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink/65">{it.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Honest() {
  const real = [
    "Payments and bills over real Fiber nodes and channels on CKB testnet",
    "Protected stages on Fiber hold invoices: the release key stays on your device, refunds are automatic",
    "The builder's link with photo proof, and an early claim the node itself refuses",
    "All-or-nothing savings circle rounds",
    "Your own wallet: a channel signed only in your browser, funded from JoyID, MetaMask, Rabby or an email login",
    "Nigerian airtime and data through a live provider account, with a small daily cap",
    "Live exchange rates in the app, with the source and time shown",
    "Receipts anyone can verify, and an Inspector that shows the Fiber calls behind each action",
  ];
  const notYet = [
    "Real money: testnet CKB has no market value; mainnet settles in a stablecoin channel",
    "Cash-out to a naira or rupiah bank account, through a licensed partner",
    "Electricity tokens for real (the provider runs in its test mode on testnet)",
    "Accounts, identity checks and spending limits",
  ];
  return (
    <section id="honest" className="mx-auto max-w-[calc(50%+36rem)] scroll-mt-16 px-5 py-20 lg:py-28">
      <SectionHeading
        eyebrow="What's real"
        title="Real Fiber payments today. Real money with mainnet."
        lead="Every screen and every receipt shows LIVE FIBER when the app is connected to real Fiber nodes. This is what testnet changes, and what mainnet adds."
      />
      <div className="mt-12 grid gap-5 lg:grid-cols-2">
        <div data-reveal data-spotlight className="spot spot-light rounded-3xl border border-moss-200 bg-moss-50 p-7">
          <h3 className="font-display text-xl font-semibold text-moss-900">Works in this build</h3>
          <ul data-reveal="fade" className="honest-list mt-4 space-y-3">
            {real.map((item, i) => (
              <li key={item} style={at(i)} className="flex gap-3 text-[15px] text-ink/80">
                <Check className="tick mt-0.5 h-5 w-5 shrink-0 text-moss-600" /> {item}
              </li>
            ))}
          </ul>
        </div>
        <div data-reveal data-spotlight style={at(1)} className="spot spot-light rounded-3xl border border-sand-300 bg-sand-50 p-7">
          <h3 className="font-display text-xl font-semibold">Comes with mainnet</h3>
          <ul data-reveal="fade" className="honest-list mt-4 space-y-3">
            {notYet.map((item, i) => (
              <li key={item} style={at(i)} className="flex gap-3 text-[15px] text-ink/70">
                <span className="tick mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400" /> {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function UnderTheHood() {
  const rows = [
    ["Send and pay bills", "new_invoice → send_payment over a payment channel"],
    ["Set money aside", "Hold invoice: new_invoice with only a payment_hash"],
    ["Approve and pay", "settle_invoice reveals the preimage"],
    ["Automatic refund", "cancel_invoice when the stage's window ends"],
    ["Verifiable receipt", "SHA-256(preimage) = payment_hash, checked in the browser"],
    ["Savings circle round", "One hold invoice per member, settled together or cancelled together"],
  ];
  return (
    <section className="bg-ink text-white">
      <div className="mx-auto grid max-w-[calc(50%+36rem)] gap-12 px-5 py-20 lg:grid-cols-[0.9fr_1.1fr] lg:py-28">
        <div>
          <p data-reveal="fade" className="eyebrow-line flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.14em] text-moss-300">
            <Terminal className="h-4 w-4" /> For judges and builders
          </p>
          <h2 data-reveal="words" className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-[2.6rem]">
            <Words text="Plain words on top. Fiber Network underneath." />
          </h2>
          <p data-reveal style={at(3)} className="mt-4 text-lg leading-relaxed text-white/65">
            The main screens never say &quot;HTLC&quot;. Open the Inspector in the app to see the raw JSON-RPC request
            and response for every action, the channel balance before and after, and the channel&apos;s funding
            transaction on the CKB explorer when running live.
          </p>
          <Link
            href="/app"
            className="btn-shine mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-ink hover:bg-moss-100"
          >
            Open the app and the Inspector
          </Link>
        </div>

        <div data-reveal="scale" className="overflow-hidden rounded-3xl bg-white/[0.02] ring-1 ring-white/10">
          <div className="flex items-center gap-1.5 border-b border-white/10 px-5 py-3" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-clay-600/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-gold-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-moss-500/70" />
            <span className="ml-3 font-mono text-xs text-white/40">
              fiber inspector<span className="caret" />
            </span>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.06] text-xs uppercase tracking-wider text-white/50">
              <tr>
                <th className="px-5 py-3 font-semibold">What you tap</th>
                <th className="px-5 py-3 font-semibold">What Fiber does</th>
              </tr>
            </thead>
            <tbody data-reveal="fade" className="print-rows divide-y divide-white/10">
              {rows.map(([tap, fiber], i) => (
                <tr key={tap} style={at(i)}>
                  <td className="px-5 py-3.5 align-top font-medium">{tap}</td>
                  <td className="mono-print px-5 py-3.5 font-mono text-[12.5px] leading-relaxed text-moss-200" style={at(i)}>
                    {fiber}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="mx-auto max-w-[calc(50%+36rem)] px-5 py-20 lg:py-28">
      <div data-reveal="scale" className="relative overflow-hidden rounded-[2rem] bg-moss-700 px-6 py-16 text-center text-white sm:px-12">
        <div aria-hidden className="cta-grid pointer-events-none absolute inset-0" />
        <div aria-hidden className="blob-drift pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-moss-500/40 blur-3xl" />
        <div aria-hidden className="blob-drift-2 pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-gold-400/20 blur-3xl" />
        <h2 data-reveal="words" className="relative mx-auto max-w-2xl font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
          <Words text="Try it in two minutes. No sign-up." />
        </h2>
        <p data-reveal style={at(3)} className="relative mx-auto mt-4 max-w-xl text-lg text-white/75">
          Send a payment, protect a job, open the vendor link on your phone, and verify the receipt yourself.
        </p>
        <Link
          href="/app"
          data-magnetic
          className="btn-shine relative mt-8 inline-flex items-center gap-2 rounded-full bg-white px-7 py-4 text-base font-semibold text-moss-800 hover:bg-moss-50 hover:shadow-[0_0_0_8px_rgba(255,255,255,0.12)]"
        >
          Launch app
        </Link>
      </div>
    </section>
  );
}

const FOOTER_COLUMNS: { title: string; links: { label: string; href: string; external?: boolean }[] }[] = [
  {
    title: "App",
    links: [
      { label: "Send money", href: "/app?tab=send" },
      { label: "Protected payments", href: "/app?tab=protected" },
      { label: "Family circle", href: "/app?tab=circle" },
      { label: "Your own wallet", href: "/app?tab=wallet" },
      { label: "Activity and receipts", href: "/app?tab=activity" },
    ],
  },
  {
    title: "How it works",
    links: [
      { label: "Three ways to send", href: "#products" },
      { label: "Money set aside", href: "#protection" },
      { label: "What it costs", href: "#fees" },
      { label: "What is real today", href: "#honest" },
      { label: "Take the tour", href: "/app?tour=1" },
    ],
  },
  {
    title: "Built on",
    links: [
      { label: "Fiber Network", href: "https://github.com/nervosnetwork/fiber", external: true },
      { label: "Nervos CKB", href: "https://www.nervos.org", external: true },
      { label: "Fiber LSP SDK", href: "https://github.com/joii2020/fiber-lsp-sdk-ts", external: true },
      { label: "Every Fiber call, live", href: "/app?inspector=1" },
    ],
  },
];

function Footer() {
  return (
    <footer
      className="border-t border-white/10 bg-[#0A1813] text-white"
      style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)", backgroundSize: "26px 26px" }}
    >
      <div className="mx-auto grid max-w-[calc(50%+36rem)] gap-12 px-5 pb-12 pt-16 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-10 lg:pt-20">
        <div className="max-w-md">
          <Link href="/" aria-label="Salda home" className="inline-flex items-center gap-3">
            <SaldaMark className="h-10 w-10 text-moss-300" />
            <span className="font-display text-4xl font-semibold tracking-tight">Salda</span>
          </Link>
          <p className="mt-6 text-[17px] leading-8 text-white/55">
            Send money home in seconds, keep it safe until the work is done, and save together as a family. Built on
            Nervos CKB and the Fiber Network for Europe to Nigeria and Malaysia to Indonesia.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-3">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="font-mono text-xs uppercase tracking-[0.3em] text-white/55">{column.title}</h2>
              <ul className="mt-6 space-y-4">
                {column.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-[17px] text-white/70 transition hover:text-white"
                      >
                        {link.label}
                        <ArrowUpRight className="h-4 w-4 text-white/45" aria-hidden="true" />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    ) : (
                      <Link href={link.href} className="text-[17px] text-white/70 transition hover:text-white">
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[calc(50%+36rem)] flex-col gap-2 px-5 py-6 text-sm text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Salda. From the Italian saldare, &quot;to settle&quot;.</p>
          <p>Built for the Fiber Network Product Hackathon. Test funds only; not a licensed payment service.</p>
        </div>
      </div>
    </footer>
  );
}
