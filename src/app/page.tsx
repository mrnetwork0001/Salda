import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Check,
  Clock,
  Droplets,
  Lock,
  MessageCircle,
  ShieldCheck,
  Terminal,
  Users,
  Zap,
} from "lucide-react";
import { FeeCompare } from "@/components/fee-compare";
import { Logo } from "@/components/ui";
import { TYPICAL_TRANSFER_PCT } from "@/lib/fees";

const launchButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-moss-600 px-6 py-3.5 text-[15px] font-semibold text-white transition hover:bg-moss-700";

export default function Landing() {
  return (
    <div className="overflow-x-hidden bg-paper text-ink">
      <Nav />
      <Hero />
      <Facts />
      <Products />
      <Protection />
      <MoreWays />
      <Fees />
      <Honest />
      <UnderTheHood />
      <FinalCta />
      <Footer />
    </div>
  );
}

function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-sand-200/70 bg-paper/85 backdrop-blur">
      <div className="mx-auto flex max-w-[calc(50%+36rem)] items-center justify-between px-5 py-3.5">
        <Logo />
        <nav className="hidden items-center gap-8 text-sm font-medium text-ink/65 md:flex" aria-label="Page sections">
          <a href="#products" className="hover:text-ink">What it does</a>
          <a href="#protection" className="hover:text-ink">Protected payments</a>
          <a href="#fees" className="hover:text-ink">Fees</a>
          <a href="#honest" className="hover:text-ink">What&apos;s real</a>
        </nav>
        <Link
          href="/app"
          className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:bg-moss-800"
        >
          Launch app <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 -top-40 h-[560px] w-[560px] rounded-full bg-moss-200/50 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 top-72 h-[360px] w-[360px] rounded-full bg-gold-100 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-[calc(50%+36rem)] items-center gap-14 px-5 pb-20 pt-14 lg:grid-cols-[1.08fr_0.92fr] lg:pb-28 lg:pt-24">
        <div className="animate-rise">
          <p className="inline-flex items-center gap-2 rounded-full border border-sand-300 bg-white/70 px-3.5 py-1.5 text-xs font-semibold text-ink/70">
            <span className="h-1.5 w-1.5 rounded-full bg-moss-500" />
            Europe → Nigeria · built on Nervos Fiber Network
          </p>

          <h1 className="mt-6 font-display text-[2.75rem] font-semibold leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.25rem]">
            Send money home.
            <br />
            <span className="text-moss-600">Release it when the job is done.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink/70">
            Salda sends euros to family in Nigeria in about a second. And when you are paying a builder, a landlord or a
            supplier back home, it holds the money until you have seen the work.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/app" className={launchButton}>
              Launch app <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#protection"
              className="inline-flex items-center gap-2 rounded-full border border-sand-300 bg-white px-6 py-3.5 text-[15px] font-semibold text-ink transition hover:bg-sand-50"
            >
              See how protection works
            </a>
          </div>

          <p className="mt-5 text-sm text-ink/50">
            No sign-up to try it. Hackathon build: test funds only, cash-out is simulated.
          </p>
        </div>

        <HeroVisual />
      </div>
    </section>
  );
}

/** A static picture of the product's central moment: a stage waiting for approval. */
function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[400px] animate-rise [animation-delay:120ms]" aria-hidden>
      <div className="absolute -left-12 -top-7 z-10 hidden rotate-[-4deg] rounded-2xl bg-white px-4 py-3 shadow-lift lg:block">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-moss-600 text-white">
            <Check className="h-3.5 w-3.5" />
          </span>
          €4.00 arrived in 46 ms
        </p>
        <p className="mt-0.5 pl-8 text-xs text-ink/50">Electricity · Lagos</p>
      </div>

      <div className="rounded-[2.2rem] bg-ink p-2.5 shadow-lift">
        <div className="overflow-hidden rounded-[1.75rem] bg-paper">
          <div className="bg-moss-800 px-5 pb-5 pt-6 text-white">
            <p className="text-xs text-white/60">Available to send</p>
            <p className="font-display text-3xl font-semibold tabular-nums">€345.85</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px]">
              <ShieldCheck className="h-3 w-3 text-moss-200" /> €150.00 set aside in protected payments
            </p>
          </div>

          <div className="space-y-3 p-4">
            <div>
              <p className="font-display text-[15px] font-semibold leading-snug">New roof, family house in Lekki</p>
              <p className="text-xs text-ink/55">Chinedu Building Supplies</p>
            </div>

            <div className="rounded-xl border border-moss-200 bg-moss-50/70 p-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium">1 · Materials delivered</p>
                  <p className="text-xs text-ink/55">€150.00 · ₦256,500</p>
                </div>
                <span className="rounded-full bg-moss-100 px-2 py-0.5 text-[10px] font-semibold text-moss-800">
                  Proof received
                </span>
              </div>
              <div className="mt-2.5 flex h-20 items-end rounded-lg bg-gradient-to-br from-sand-300 via-gold-100 to-moss-200 p-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-white/85 px-2 py-1 text-[10px] font-medium">
                  <Camera className="h-3 w-3" /> 40 roofing sheets on site
                </span>
              </div>
              <p className="mt-2.5 flex items-center gap-1 text-[11px] text-ink/60">
                <Clock className="h-3 w-3" /> Returns to you in <strong className="text-ink">21:48</strong> unless you
                approve
              </p>
              <div className="mt-2.5 flex gap-2">
                <span className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-moss-600 py-2 text-xs font-semibold text-white">
                  <Check className="h-3.5 w-3.5" /> Approve and pay
                </span>
                <span className="rounded-lg border border-clay-600/30 px-3 py-2 text-xs font-semibold text-clay-600">
                  Cancel
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-sand-200 bg-white p-3 opacity-60">
              <p className="text-sm font-medium">2 · Labour: roof fitted</p>
              <p className="text-xs text-ink/55">€90.00</p>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -right-16 bottom-3 z-10 hidden rotate-[3deg] rounded-2xl bg-white px-4 py-3 shadow-lift lg:block">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Lock className="h-4 w-4 text-moss-600" /> ₦256,500 guaranteed
        </p>
        <p className="mt-0.5 text-xs text-ink/50">What the vendor sees on their phone</p>
      </div>
    </div>
  );
}

function Facts() {
  const facts = [
    {
      figure: `${TYPICAL_TRANSFER_PCT}%`,
      text: "of the amount is the average cost of sending $200 across borders.",
      source: "World Bank, Remittance Prices Worldwide, Q1 2025",
    },
    {
      figure: "~1 second",
      text: "is how long a payment takes on a Fiber payment channel. Every receipt shows the time it actually took.",
      source: "Measured per payment in the app",
    },
    {
      figure: "100% back",
      text: "if a protected stage is not approved in time. The refund is automatic, not a support ticket.",
      source: "Fiber hold invoices",
    },
  ];
  return (
    <section className="border-y border-sand-200 bg-white">
      <div className="mx-auto grid max-w-[calc(50%+36rem)] gap-px bg-sand-200 md:grid-cols-3">
        {facts.map((f) => (
          <div key={f.figure} className="bg-white px-5 py-8 md:px-8">
            <p className="font-display text-4xl font-semibold tracking-tight text-moss-700">{f.figure}</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink/75">{f.text}</p>
            <p className="mt-2 text-xs text-ink/45">{f.source}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function SectionHeading({ eyebrow, title, lead }: { eyebrow: string; title: string; lead?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-moss-600">{eyebrow}</p>
      <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-[2.6rem]">{title}</h2>
      {lead && <p className="mt-4 text-lg leading-relaxed text-ink/65">{lead}</p>}
    </div>
  );
}

function Products() {
  const products = [
    {
      icon: Zap,
      title: "Send and pay bills",
      body: "Top up the electricity meter, buy data, or send €5 to your mum. Small amounts make sense because the fee is a fraction of a cent, not a flat charge.",
      points: ["From €0.50", "Arrives in about a second", "A receipt for every payment"],
    },
    {
      icon: ShieldCheck,
      title: "Protected payments",
      body: "Split a job into stages. Each stage's money is set aside where the vendor can see it but cannot touch it, and is paid only when you approve.",
      points: ["Vendor needs no account", "Photo proof from their phone", "Automatic refund if time runs out"],
      featured: true,
    },
    {
      icon: Users,
      title: "Savings circles",
      body: "Run your Ajo or Esusu across two continents. Each round is all or nothing: the pot is paid only when every member is in.",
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
        {products.map(({ icon: Icon, title, body, points, featured }) => (
          <article
            key={title}
            className={
              featured
                ? "rounded-3xl bg-moss-800 p-7 text-white shadow-lift"
                : "rounded-3xl border border-sand-200 bg-white p-7 shadow-card"
            }
          >
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-2xl ${featured ? "bg-white/10 text-moss-200" : "bg-moss-50 text-moss-700"}`}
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
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-moss-300">Protected payments</p>
          <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-[2.6rem]">
            Everyone has a story about money sent for a roof that never got built.
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-white/65">
            Salda takes the leap of faith out of it. The vendor knows the money exists before they start. You know it
            only moves when the work does.
          </p>
        </div>

        <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/10">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-moss-600 text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-display text-4xl font-semibold text-white/15">{i + 1}</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/65">{body}</p>
            </li>
          ))}
        </ol>

        <p className="mt-10 max-w-3xl text-sm leading-relaxed text-white/55">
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
        <article className="rounded-3xl border border-sand-200 bg-white p-7 shadow-card sm:p-9">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-moss-50 text-moss-700">
            <Droplets className="h-5 w-5" />
          </span>
          <h3 className="mt-5 font-display text-2xl font-semibold">A little every day, not one lump sum</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-ink/65">
            €5 a day lasts the month better than €150 on the first. Thirty separate payments would be absurd on any
            rail that charges per transfer. On payment channels they cost almost nothing.
          </p>
          <div className="mt-6 grid grid-cols-10 gap-1.5" aria-hidden>
            {Array.from({ length: 30 }, (_, i) => (
              <span
                key={i}
                className={`flex aspect-square items-center justify-center rounded-md text-[10px] font-semibold ${
                  i < 19 ? "bg-moss-600 text-white" : "bg-sand-200 text-ink/35"
                }`}
              >
                {i + 1}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink/50">
            In the app you can watch a 30-day stream run in about a minute. Each square is its own payment with its own
            receipt.
          </p>
        </article>

        <article className="rounded-3xl border border-sand-200 bg-white p-7 shadow-card sm:p-9">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-100 text-gold-700">
            <Users className="h-5 w-5" />
          </span>
          <h3 className="mt-5 font-display text-2xl font-semibold">A savings circle that cannot half-fail</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-ink/65">
            Ajo, Esusu, Arisan, Paluwagan: the name changes, the problem does not. One late payer and the organiser is
            chasing people on WhatsApp. Here, contributions are locked, not sent, until the whole circle is in.
          </p>
          <ul className="mt-6 space-y-2" aria-hidden>
            {[
              { name: "You", city: "Milan", state: "Locked in" },
              { name: "Tunde A.", city: "Rome", state: "Locked in" },
              { name: "Damilola K.", city: "Berlin", state: "Waiting" },
              { name: "Amaka O.", city: "Lagos", state: "Receives this round" },
            ].map((m) => (
              <li key={m.name} className="flex items-center justify-between rounded-xl border border-sand-200 px-4 py-2.5">
                <span className="text-sm font-medium">
                  {m.name} <span className="font-normal text-ink/50">· {m.city}</span>
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    m.state === "Locked in"
                      ? "bg-moss-100 text-moss-800"
                      : m.state === "Waiting"
                        ? "bg-sand-100 text-ink/60"
                        : "bg-gold-100 text-gold-700"
                  }`}
                >
                  {m.state}
                </span>
              </li>
            ))}
          </ul>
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
        <FeeCompare amountEur={100} />
      </div>
    </section>
  );
}

function Honest() {
  const real = [
    "Instant payments and bill payments over Fiber invoices",
    "Protected stages using Fiber hold invoices, with automatic refund",
    "The vendor link, photo proof and live status",
    "All-or-nothing savings circle rounds",
    "Receipts anyone can verify in their own browser",
    "The Inspector: every network call the app makes, unedited",
  ];
  const notYet = [
    "Cash-out to a naira bank account or mobile wallet",
    "Delivery to real billers (electricity, airtime)",
    "A live exchange rate: the euro-to-naira rate shown is indicative",
    "Accounts, identity checks and spending limits",
    "Independent release: today Salda's server holds the key that releases a protected payment",
  ];
  return (
    <section id="honest" className="mx-auto max-w-[calc(50%+36rem)] scroll-mt-16 px-5 py-20 lg:py-28">
      <SectionHeading
        eyebrow="What's real"
        title="A working product, with the unfinished parts labelled."
        lead="This is a hackathon build. The app always shows whether it is connected to real Fiber nodes or to its built-in simulator, on every screen and every receipt."
      />
      <div className="mt-12 grid gap-5 lg:grid-cols-2">
        <div className="rounded-3xl border border-moss-200 bg-moss-50 p-7">
          <h3 className="font-display text-xl font-semibold text-moss-900">Works in this build</h3>
          <ul className="mt-4 space-y-3">
            {real.map((item) => (
              <li key={item} className="flex gap-3 text-[15px] text-ink/80">
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-moss-600" /> {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl border border-sand-300 bg-sand-50 p-7">
          <h3 className="font-display text-xl font-semibold">Simulated or not built yet</h3>
          <ul className="mt-4 space-y-3">
            {notYet.map((item) => (
              <li key={item} className="flex gap-3 text-[15px] text-ink/70">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400" /> {item}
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
          <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.14em] text-moss-300">
            <Terminal className="h-4 w-4" /> For judges and builders
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-[2.6rem]">
            Plain words on top. Fiber Network underneath.
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-white/65">
            The main screens never say &quot;HTLC&quot;. Open the Inspector in the app to see the raw JSON-RPC request
            and response for every action, the channel balance before and after, and the channel&apos;s funding
            transaction on the CKB explorer when running live.
          </p>
          <Link
            href="/app"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-ink transition hover:bg-moss-100"
          >
            Open the app and the Inspector <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="overflow-hidden rounded-3xl ring-1 ring-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.06] text-xs uppercase tracking-wider text-white/50">
              <tr>
                <th className="px-5 py-3 font-semibold">What you tap</th>
                <th className="px-5 py-3 font-semibold">What Fiber does</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {rows.map(([tap, fiber]) => (
                <tr key={tap}>
                  <td className="px-5 py-3.5 align-top font-medium">{tap}</td>
                  <td className="px-5 py-3.5 font-mono text-[12.5px] leading-relaxed text-moss-200">{fiber}</td>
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
      <div className="relative overflow-hidden rounded-[2rem] bg-moss-700 px-6 py-16 text-center text-white sm:px-12">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-moss-500/40 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-gold-400/20 blur-3xl" />
        <h2 className="relative mx-auto max-w-2xl font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Try it in two minutes. No sign-up.
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/75">
          Send a payment, protect a job, open the vendor link on your phone, and verify the receipt yourself.
        </p>
        <Link
          href="/app"
          className="relative mt-8 inline-flex items-center gap-2 rounded-full bg-white px-7 py-4 text-base font-semibold text-moss-800 transition hover:bg-moss-50"
        >
          Launch app <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-sand-200">
      <div className="mx-auto flex max-w-[calc(50%+36rem)] flex-col gap-4 px-5 py-8 text-sm text-ink/55 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Logo />
          <span>From the Italian saldare, &quot;to settle&quot;.</span>
        </div>
        <p>
          Built for the Fiber Network Product Hackathon on Nervos CKB. Test funds only; not a licensed payment service.
        </p>
      </div>
    </footer>
  );
}
