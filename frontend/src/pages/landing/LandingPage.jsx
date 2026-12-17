import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

/* =========================================================
   INVOICEPRO — LANDING PAGE

   Direction:
   Clean editorial + modern SaaS.
   Minimal decoration, stronger typography,
   subtle motion, soft surfaces.
========================================================= */

/* =========================================================
   MOTION HELPERS
========================================================= */

function useInView(threshold = 0.18) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const element = ref.current;

    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.unobserve(element);
        }
      },
      {
        threshold,
        rootMargin: "0px 0px -50px 0px",
      }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [threshold]);

  return [ref, inView];
}

function Enter({
  children,
  className = "",
  delay = 0,
  direction = "up",
}) {
  const [ref, inView] = useInView();

  const transforms = {
    up: "translateY(30px)",
    left: "translateX(-30px)",
    right: "translateX(30px)",
    scale: "scale(.96)",
  };

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: inView ? 1 : 0,
        transform: inView
          ? "translate(0) scale(1)"
          : transforms[direction],
        transition: `
          opacity 700ms cubic-bezier(.22,1,.36,1) ${delay}ms,
          transform 850ms cubic-bezier(.22,1,.36,1) ${delay}ms
        `,
      }}
    >
      {children}
    </div>
  );
}

/* =========================================================
   LOGO
========================================================= */

function Mark({ light = false }) {
  return (
    <Link
      to="/"
      className={`inline-flex items-center gap-2.5 ${
        light ? "text-white" : "text-[#14181F]"
      }`}
      aria-label="InvoicePro home"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#1B3765]">
        <svg
          width="25"
          height="25"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Dokumen putih */}
          <path
            d="M14 6H39L54 21V58H14V6Z"
            fill="#FFFFFF"
          />

          {/* Lipatan sudut kanan atas */}
          <path
            d="M39 6V21H54L39 6Z"
            fill="#DCE7F5"
          />

          {/* Garis isi dokumen */}
          <rect
            x="21"
            y="28"
            width="26"
            height="4"
            rx="2"
            fill="#1B3765"
          />

          <rect
            x="21"
            y="38"
            width="26"
            height="4"
            rx="2"
            fill="#1B3765"
          />

          <rect
            x="21"
            y="48"
            width="16"
            height="4"
            rx="2"
            fill="#1B3765"
          />
        </svg>
      </span>

      <span className="text-[17px] font-semibold tracking-[-0.02em]">
        InvoicePro
      </span>
    </Link>
  );
}

/* =========================================================
   BUTTONS
========================================================= */

function Primary({
  to = "/register",
  children,
  className = "",
}) {
  return (
    <Link
      to={to}
      className={`ip-focus group inline-flex items-center justify-center gap-3 rounded-full bg-[#17335E] px-5 py-3 text-[13px] font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#10294C] hover:shadow-[0_12px_30px_rgba(23,51,94,.18)] ${className}`}
    >
      {children}

      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 transition-transform duration-300 group-hover:translate-x-0.5">
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
        >
          <path
            d="M2 6h7M6 3l3 3-3 3"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </Link>
  );
}

function Ghost({
  href,
  children,
  className = "",
}) {
  return (
    <a
      href={href}
      className={`ip-focus inline-flex items-center justify-center rounded-full border border-[#D8D3C7] bg-white/40 px-5 py-3 text-[13px] font-semibold text-[#14181F] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#17335E] hover:bg-white hover:text-[#17335E] ${className}`}
    >
      {children}
    </a>
  );
}

function Tick({ tone = "#17335E" }) {
  return (
    <span
      className="mt-[3px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
      style={{
        background: `${tone}12`,
        color: tone,
      }}
    >
      <svg
        width="11"
        height="11"
        viewBox="0 0 11 11"
        fill="none"
      >
        <path
          d="M2 5.6 4.2 7.7 9 2.8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/* =========================================================
   HEADER
========================================================= */

const NAV = [
  {
    label: "What it does",
    href: "#features",
  },
  {
    label: "Templates",
    href: "#templates",
  },
  {
    label: "How it works",
    href: "#workflow",
  },
  {
    label: "Pricing",
    href: "#pricing",
  },
];

function Header() {
  const [stuck, setStuck] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setStuck(window.scrollY > 20);
    };

    onScroll();

    window.addEventListener("scroll", onScroll, {
      passive: true,
    });

    return () =>
      window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menu ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [menu]);

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-all duration-300 ${
        stuck
          ? "border-[#E4E0D6] bg-[#FBFAF6]/90 shadow-[0_5px_30px_rgba(20,24,31,.04)] backdrop-blur-xl"
          : "border-transparent bg-[#FBFAF6]"
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between px-5 lg:px-8">
        <Mark />

        <nav
          className="hidden items-center gap-8 md:flex"
          aria-label="Main"
        >
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="ip-focus relative rounded-sm py-2 text-[13px] font-medium text-[#5C6270] transition-colors hover:text-[#14181F]"
            >
              {item.label}

              <span className="absolute bottom-0 left-1/2 h-px w-0 -translate-x-1/2 bg-[#FF7055] transition-all duration-300 hover:w-full" />
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/login"
            className="hidden rounded-full px-4 py-2 text-[13px] font-medium text-[#5C6270] transition-colors hover:text-[#14181F] sm:block"
          >
            Log in
          </Link>

          <Primary className="hidden sm:inline-flex">
            Start free
          </Primary>

          <button
            type="button"
            onClick={() => setMenu(true)}
            aria-label="Open menu"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#14181F] md:hidden"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
            >
              <path
                d="M3 6h14M3 10h14M3 14h14"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {menu && (
        <div className="fixed inset-0 z-[60] bg-[#FBFAF6] md:hidden">
          <div className="flex h-[72px] items-center justify-between border-b border-[#E4E0D6] px-5">
            <Mark />

            <button
              type="button"
              onClick={() => setMenu(false)}
              aria-label="Close menu"
              className="flex h-10 w-10 items-center justify-center rounded-full"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
              >
                <path
                  d="M5 5l10 10M15 5L5 15"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          <nav className="px-5 pt-3">
            {NAV.map((item, index) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenu(false)}
                className="mobile-menu-item block border-b border-[#E4E0D6] py-5 text-[21px] font-medium text-[#14181F]"
                style={{
                  animationDelay: `${index * 70}ms`,
                }}
              >
                {item.label}
              </a>
            ))}

            <div className="mt-8 flex flex-col gap-3">
              <Primary className="w-full">
                Start free
              </Primary>

              <Link
                to="/login"
                className="rounded-full border border-[#D8D3C7] py-3 text-center text-[13px] font-semibold"
              >
                Log in
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

/* =========================================================
   HERO INVOICE
========================================================= */

const HERO_LINES = [
  ["Brand identity", "12 hrs", "Rp1.440.000"],
  ["Landing page design", "9 hrs", "Rp1.080.000"],
  ["Revisions", "3 hrs", "Rp360.000"],
];

function HeroDocument() {
  return (
    <div className="hero-document-wrap">
      <div
        className="hero-document"
        role="img"
        aria-label="Sample invoice"
      >
        <div className="flex items-start justify-between gap-6 border-b border-[#E8E4DA] pb-5">
          <div>
            <div className="display-font text-[25px] leading-none text-[#14181F]">
              Invoice
            </div>

            <div className="mt-2 text-[11px] tabular-nums text-[#8A8578]">
              INV-0248 · issued 18 Sep
            </div>
          </div>

          <div className="hero-paid-stamp">
            Awaiting payment
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 border-b border-[#E8E4DA] py-5">
          <div>
            <div className="text-[10px] text-[#8A8578]">
              Billed to
            </div>

            <div className="mt-1.5 text-[13px] font-semibold">
              Northlight Studio
            </div>

            <div className="mt-1 text-[10.5px] leading-[1.6] text-[#6A707C]">
              14 Jalan Tunjungan
              <br />
              Surabaya 60275
            </div>
          </div>

          <div>
            <div className="text-[10px] text-[#8A8578]">
              Due
            </div>

            <div className="mt-1.5 text-[13px] font-semibold tabular-nums">
              26 Sep 2026
            </div>

            <div className="mt-1 text-[10.5px] text-[#C9852A]">
              Payment due soon
            </div>
          </div>
        </div>

        <div className="py-2">
          {HERO_LINES.map((line, index) => (
            <div
              key={line[0]}
              className="hero-document-row grid grid-cols-[1fr_auto_auto] items-baseline gap-4 border-b border-[#F0ECE4] py-3 text-[11.5px]"
              style={{
                animationDelay: `${0.7 + index * 0.15}s`,
              }}
            >
              <span>{line[0]}</span>

              <span className="tabular-nums text-[#8A8578]">
                {line[1]}
              </span>

              <span className="w-[65px] text-right font-semibold tabular-nums">
                {line[2]}
              </span>
            </div>
          ))}
        </div>

        <div className="hero-document-total flex items-end justify-between pt-5">
          <div className="text-[11px] text-[#6A707C]">
            Total due
          </div>

          <div className="display-font text-[31px] leading-none tabular-nums">
            Rp2.880.000
          </div>
        </div>

        <div className="mt-6 border-t border-[#E8E4DA] pt-4 text-center text-[9px] text-[#8A8578]">
          Thank you for your business.
        </div>
      </div>

      <div className="hero-document-note">
        <span />
        Payment due in 6 days
      </div>
    </div>
  );
}

/* =========================================================
   HERO
========================================================= */

function Hero() {
  return (
    <section className="relative overflow-hidden bg-[#FBFAF6]">
      <div className="hero-background-shape hero-shape-one" />
      <div className="hero-background-shape hero-shape-two" />

      <div className="mx-auto grid max-w-[1200px] gap-16 px-5 pb-20 pt-16 lg:grid-cols-[1fr_.92fr] lg:items-center lg:gap-20 lg:px-8 lg:pb-28 lg:pt-24">
        <div className="max-w-[620px]">
          <div className="hero-reveal hero-delay-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A8578]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF7055]" />

            Invoicing for studios, freelancers and small teams
          </div>

          <h1 className="display-font hero-reveal hero-delay-2 mt-6 max-w-[650px] text-[49px] leading-[.98] tracking-[-0.045em] text-[#14181F] sm:text-[66px] lg:text-[72px]">
            Send the invoice.
            <br />

            <span className="relative inline-block">
              Get on with the work.
              <span className="hero-title-line" />
            </span>
          </h1>

          <p className="hero-reveal hero-delay-3 mt-7 max-w-[540px] text-[16px] leading-[1.75] text-[#5C6270] sm:text-[17px]">
            Manage customers, products, branded templates and
            invoice documents in one workspace. Create an invoice,
            download its PDF and send it to your customer by email
            without rebuilding the same details every time.
          </p>

          <div className="hero-reveal hero-delay-4 mt-9 flex flex-wrap items-center gap-3">
            <Primary>
              Create your first invoice
            </Primary>

            <Ghost href="#templates">
              See a sample
            </Ghost>
          </div>

          <p className="hero-reveal hero-delay-5 mt-4 text-[11.5px] text-[#8A8578]">
            Start free with 10 invoices. No payment card needed.
          </p>
        </div>

        <div className="lg:pl-4">
          <HeroDocument />
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   FIGURES
========================================================= */

const FIGURES = [
  ["10 invoices", "included in the Free plan"],
  ["2 templates", "included in the Free plan"],
  ["10 customers", "can be saved on Free"],
];

function Figures() {
  return (
    <section className="border-y border-[#E4E0D6] bg-[#F4F1E9]">
      <div className="mx-auto grid max-w-[1200px] gap-px bg-[#E4E0D6] sm:grid-cols-3">
        {FIGURES.map(([figure, caption]) => (
          <div
            key={figure}
            className="figure-item bg-[#F4F1E9] px-5 py-8 sm:px-8 sm:py-10"
          >
            <div className="display-font text-[34px] leading-none tabular-nums text-[#17335E]">
              {figure}
            </div>

            <div className="mt-2 max-w-[24ch] text-[13px] leading-[1.6] text-[#5C6270]">
              {caption}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* =========================================================
   SECTION HEADER
========================================================= */

function SectionHeader({
  eyebrow,
  title,
  note,
}) {
  return (
    <Enter>
      <div className="grid gap-7 lg:grid-cols-[1.1fr_.9fr] lg:items-end">
        <div>
          <div className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8578]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF7055]" />

            {eyebrow}
          </div>

          <h2 className="display-font max-w-[650px] text-[40px] leading-[1.02] tracking-[-0.04em] text-[#14181F] sm:text-[53px]">
            {title}
          </h2>
        </div>

        {note && (
          <p className="max-w-[480px] text-[15px] leading-[1.75] text-[#5C6270]">
            {note}
          </p>
        )}
      </div>
    </Enter>
  );
}

/* =========================================================
   FEATURES
========================================================= */

function LineEditorArt() {
  return (
    <div className="feature-art group">
      <div className="flex items-center justify-between border-b border-[#EFEBE2] pb-3">
        <span className="text-[10px] uppercase tracking-[0.12em] text-[#8A8578]">
          Invoice items
        </span>

        <span className="rounded-full bg-[#F4F1E9] px-2 py-1 text-[9px] text-[#8A8578]">
          2 items
        </span>
      </div>

      {[
        ["Brand identity", "$1,440"],
        ["Landing page design", "$1,080"],
      ].map(([item, amount]) => (
        <div
          key={item}
          className="flex items-center justify-between border-b border-[#EFEBE2] py-3 text-[11.5px]"
        >
          <span className="text-[#5C6270]">
            {item}
          </span>

          <span className="font-semibold tabular-nums">
            {amount}
          </span>
        </div>
      ))}

      <div className="mt-3 flex items-center gap-2 rounded-[8px] border border-dashed border-[#D4CFC3] px-3 py-2.5 text-[10.5px] text-[#8A8578] transition-colors group-hover:border-[#17335E]/30 group-hover:text-[#17335E]">
        <span className="text-[15px] leading-none">
          +
        </span>

        Add another item
      </div>
    </div>
  );
}

function SwatchArt() {
  const colors = [
    "#17335E",
    "#0E7C66",
    "#7A4B2A",
    "#14181F",
    "#5A4B8C",
  ];

  return (
    <div className="feature-art group">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-[0.12em] text-[#8A8578]">
          Brand style
        </span>

        <span className="text-[10px] text-[#8A8578]">
          Applied
        </span>
      </div>

      <div className="mt-5 flex items-center gap-2.5">
        {colors.map((color, index) => (
          <span
            key={color}
            className={`h-8 w-8 rounded-full border border-black/5 transition-all duration-300 group-hover:-translate-y-1 ${
              index === 0
                ? "ring-4 ring-[#17335E]/10"
                : ""
            }`}
            style={{
              background: color,
              transitionDelay: `${index * 35}ms`,
            }}
          />
        ))}
      </div>

      <div className="mt-5 flex items-center justify-between rounded-[8px] bg-[#F4F1E9] px-3 py-2.5">
        <span className="text-[11px] text-[#5C6270]">
          Northlight Studio
        </span>

        <span className="h-5 w-5 rounded-[5px] bg-[#17335E]" />
      </div>
    </div>
  );
}

function StatusArt() {
  const statuses = [
    ["0248", "Sent", "#C9852A", "#F8EFDF"],
    ["0246", "Due soon", "#C9852A", "#F8EFDF"],
    ["0243", "Reminder planned", "#17335E", "#EBEFF6"],
  ];

  return (
    <div className="feature-art group">
      <div className="mb-2 text-[10px] uppercase tracking-[0.12em] text-[#8A8578]">
        Invoice status
      </div>

      {statuses.map(([id, label, color, background]) => (
        <div
          key={id}
          className="flex items-center justify-between py-2.5"
        >
          <span className="text-[11.5px] tabular-nums text-[#5C6270]">
            Invoice {id}
          </span>

          <span
            className="rounded-full px-2.5 py-1 text-[10px] font-semibold transition-transform duration-300 group-hover:translate-x-1"
            style={{
              color,
              background,
            }}
          >
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}

const FEATURES = [
  {
    title: "A builder that already knows your client",
    text: "Pick a client and the address, terms and tax rate fill themselves in. Save the services you sell once and drop them into any invoice afterwards.",
    art: <LineEditorArt />,
  },
  {
    title: "Invoices that carry your business identity",
    text: "Save your company details, upload a logo and signature, and choose a layout. Keep the documents you create consistent with your business identity.",
    art: <SwatchArt />,
  },
  {
    title: "Payment tools designed for the next step",
    text: "The planned payment workflow brings together payment records, customer reminders and online Virtual Account payments for Pro users. These tools should only be advertised as available after their release.",
    art: <StatusArt />,
  },
];

function Features() {
  return (
    <section
      id="features"
      className="scroll-mt-20 bg-[#FBFAF6] px-5 py-24 lg:px-8 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px]">
        <SectionHeader
          eyebrow="What it does"
          title="Everything behind a single invoice."
          note="Most invoicing tools stop at the document. InvoicePro keeps the client record, the price list, the branding and the money that comes back afterwards in the same workspace."
        />

        <div className="mt-16">
          {FEATURES.map((feature, index) => (
            <Enter
              key={feature.title}
              delay={index * 90}
              direction={
                index % 2 === 0
                  ? "left"
                  : "right"
              }
            >
              <div className="feature-row group grid gap-8 border-t border-[#E4E0D6] py-10 lg:grid-cols-[60px_1fr_380px] lg:items-center lg:gap-10">
                <div className="display-font text-[21px] text-[#C8C2B5]">
                  {String(index + 1).padStart(2, "0")}
                </div>

                <div>
                  <h3 className="max-w-[23ch] text-[22px] font-semibold leading-[1.25] tracking-[-0.025em] text-[#14181F]">
                    {feature.title}
                  </h3>

                  <p className="mt-3 max-w-[53ch] text-[14px] leading-[1.75] text-[#5C6270]">
                    {feature.text}
                  </p>
                </div>

                {feature.art}
              </div>
            </Enter>
          ))}
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   TEMPLATES
========================================================= */

/*
  TEMPAT GAMBAR 30 TEMPLATE

  Nanti cukup ganti:
  /images/invoice-templates-30.png

  dengan file gambar yang kamu buat sendiri.

  Contoh:
  frontend/public/images/invoice-templates-30.png
*/

function Templates() {
  return (
    <section
      id="templates"
      className="scroll-mt-20 overflow-hidden bg-[#F4F1E9] px-5 py-24 lg:px-8 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px]">
        <SectionHeader
          eyebrow="Templates"
          title="30 templates. Two included in Free."
          note="Choose a layout that fits your business, then keep your company details, logo and signature consistent across the invoices you create."
        />

        <div className="mt-16 grid gap-12 lg:grid-cols-[.7fr_1.3fr] lg:items-center lg:gap-20">
          <Enter direction="left">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A8578]">
                Built for different kinds of work
              </div>

              <h3 className="display-font mt-4 max-w-[14ch] text-[34px] leading-[1.05] tracking-[-0.035em] text-[#14181F] sm:text-[42px]">
                Find a look that fits your business.
              </h3>

              <p className="mt-5 max-w-[46ch] text-[14px] leading-[1.75] text-[#5C6270]">
                From clean and corporate to warmer studio styles,
                InvoicePro offers 30 invoice templates. Two are included
                in Free, while the full collection is part of Pro.
              </p>

              <ul className="mt-8 space-y-3">
                {[
                  "30 invoice templates across the collection",
                  "2 free templates; full collection with Pro",
                  "Company details, logo and signature",
                  "Download invoice documents as PDF",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex gap-2.5 text-[13px] leading-[1.6] text-[#4A5160]"
                  >
                    <Tick tone="#17335E" />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="mt-9">
                <Primary>
                  Create your first invoice
                </Primary>
              </div>
            </div>
          </Enter>

          <Enter
            direction="right"
            delay={120}
          >
            <div className="relative">
              <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#FF7055]/10 blur-3xl" />

              <div className="template-gallery">
                <div className="template-gallery-header">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#8A8578]">
                      InvoicePro collection
                    </div>

                    <div className="mt-1 text-[14px] font-semibold text-[#14181F]">
                      30 invoice templates
                    </div>
                  </div>

                  <div className="rounded-full bg-white px-3 py-1.5 text-[9px] font-semibold text-[#17335E] shadow-sm">
                    30 styles
                  </div>
                </div>

                <div className="template-gallery-image">
                  <img
                    src="/images/invoice-templates-30.png"
                    alt="InvoicePro 30 invoice templates"
                    className="h-auto w-full object-contain"
                  />
                </div>

                <div className="template-gallery-footer">
                  <span>
                    Two free styles. More with Pro.
                  </span>

                  <span className="font-semibold text-[#17335E]">
                    InvoicePro
                  </span>
                </div>
              </div>
            </div>
          </Enter>
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   PAYMENTS
========================================================= */

function Money() {
  const paymentStages = [
    ["Invoice sent", "Customer receives the invoice by email", "Sent"],
    ["Payment recorded", "Record a bank transfer received offline", "Manual"],
    ["Online payment", "Dynamic Virtual Account through Midtrans", "Pro"],
    ["Payment reminders", "Reminders adapt to each invoice due date", "Pro"],
  ];

  return (
    <section className="bg-[#FBFAF6] px-5 py-24 lg:px-8 lg:py-32">
      <div className="mx-auto max-w-[1200px]">
        <div className="grid gap-16 lg:grid-cols-[.85fr_1.15fr] lg:items-center lg:gap-20">
          <Enter direction="left">
            <div>
              <div className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8578]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#0E7C66]" />
                Payments
              </div>

              <h2 className="display-font max-w-[16ch] text-[40px] leading-[1.03] tracking-[-0.04em] text-[#14181F] sm:text-[50px]">
                Keep every invoice and its payment journey connected.
              </h2>

              <p className="mt-6 max-w-[50ch] text-[15px] leading-[1.75] text-[#5C6270]">
                Keep invoice details in one place. InvoicePro is being
                extended with manual payment records, online Virtual Account
                payments and due-date reminders. These payment tools should
                be enabled only when their implementation is complete.
              </p>

              <ul className="mt-8 space-y-3">
                {[
                  "Keep customer, invoice and payment details connected",
                  "Payment recording for offline bank transfers",
                  "Pro automation: Virtual Account and due-date reminders",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex gap-2.5 text-[13px] leading-[1.6] text-[#4A5160]"
                  >
                    <Tick tone="#0E7C66" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </Enter>

          <Enter direction="right" delay={120}>
            <div className="payment-panel">
              <div className="flex items-center justify-between border-b border-white/10 pb-5">
                <div className="text-[12px] font-medium text-white/70">
                  Invoice payment workflow
                </div>
                <div className="rounded-full bg-white/8 px-3 py-1.5 text-[10px] text-white/50">
                  InvoicePro
                </div>
              </div>

              <div className="py-5">
                {paymentStages.map(([title, description, tag], index) => (
                  <div
                    key={title}
                    className="payment-row flex items-start justify-between gap-4 border-b border-white/7 py-4 last:border-b-0"
                  >
                    <div className="flex gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] text-white/70">
                        {index + 1}
                      </span>
                      <div>
                        <div className="text-[12px] font-medium text-white">
                          {title}
                        </div>
                        <div className="mt-1 max-w-[32ch] text-[10px] leading-[1.6] text-white/40">
                          {description}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[9px] font-semibold text-white/65">
                      {tag}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-white/10 pt-4 text-[10px] leading-[1.6] text-white/40">
                Online payment and automated reminder availability depends on
                the active InvoicePro plan and payment-service readiness.
              </div>
            </div>
          </Enter>
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   WORKFLOW
========================================================= */

const STEPS = [
  [
    "Choose the customer",
    "Select a saved customer or add their billing details.",
  ],
  [
    "Add products and quantities",
    "Choose saved products, set quantities and review the totals.",
  ],
  [
    "Customize the invoice",
    "Choose a template and apply your company details and branding.",
  ],
  [
    "Download and send",
    "Download the PDF or send the invoice to your customer by email.",
  ],
];

function Workflow() {
  return (
    <section
      id="workflow"
      className="scroll-mt-20 bg-[#F4F1E9] px-5 py-24 lg:px-8 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px]">
        <SectionHeader
          eyebrow="How it works"
          title="Four steps, start to sent."
          note="The order never changes, which is the point — after the first invoice, the rest is muscle memory."
        />

        <div className="workflow-grid mt-16">
          {STEPS.map(([title, text], index) => (
            <Enter
              key={title}
              delay={index * 90}
              direction="up"
            >
              <div className="workflow-card group">
                <div className="flex items-center gap-3">
                  <span className="display-font text-[18px] text-[#17335E]">
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <span className="h-px flex-1 bg-[#DED9CE] transition-colors duration-300 group-hover:bg-[#FF7055]" />
                </div>

                <div className="workflow-number">
                  {index + 1}
                </div>

                <h3 className="relative mt-8 text-[18px] font-semibold tracking-[-0.02em]">
                  {title}
                </h3>

                <p className="relative mt-3 text-[13px] leading-[1.7] text-[#5C6270]">
                  {text}
                </p>
              </div>
            </Enter>
          ))}
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   PRICING
========================================================= */

const PLANS = [
  {
    name: "Free",
    price: "Rp0",
    period: "selamanya",
    line: "Untuk mulai membuat dan mengirim invoice.",
    cta: "Mulai gratis",
    features: [
      "10 invoice selama masa akun Free",
      "10 kali download PDF selama masa akun Free",
      "2 template gratis",
      "Maksimal 10 produk",
      "Maksimal 10 customer",
      "Informasi rekening dan pencatatan pembayaran manual",
      "Data lama tetap dapat diakses",
    ],
  },
  {
    name: "Pro",
    price: "Upgrade",
    period: "lihat pilihan di aplikasi",
    line: "Untuk bisnis yang membutuhkan kapasitas dan otomatisasi.",
    cta: "Lihat Pro",
    highlight: true,
    features: [
      "Invoice dan download PDF dengan batas lebih besar",
      "Semua template premium",
      "Produk dan customer dengan batas lebih besar",
      "Recurring invoice automation (coming soon)",
      "Automatic due-date reminders (coming soon)",
      "Customer payments through Midtrans Virtual Account (coming soon)",
      "Payment history and expanded reports",
    ],
  },
];

function Pricing() {
  return (
    <section
      id="pricing"
      className="scroll-mt-20 bg-[#F4F1E9] px-5 py-24 lg:px-8 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px]">
        <SectionHeader
          eyebrow="Pricing"
          title="Start free. Upgrade when your workflow grows."
          note="Free includes one-time usage limits. Pro is designed for businesses that need more capacity and automation. Features marked “coming soon” will be advertised as available only after release."
        />

        <div className="pricing-grid mt-10">
          {PLANS.map((plan, index) => (
            <Enter
              key={plan.name}
              delay={index * 100}
              direction="up"
            >
              <div
                className={`pricing-card ${
                  plan.highlight ? "pricing-featured" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-[17px] font-semibold">
                    {plan.name}
                  </h3>

                  {plan.highlight && (
                    <span className="rounded-full bg-[#EBEFF6] px-2.5 py-1 text-[9px] font-semibold text-[#17335E]">
                      For growing businesses
                    </span>
                  )}
                </div>

                <p className="mt-2 text-[12px] text-[#8A8578]">
                  {plan.line}
                </p>

                <div className="mt-8">
                  <div className="display-font text-[38px] leading-none tracking-[-0.03em]">
                    {plan.price}
                  </div>
                  <div className="mt-2 text-[11px] text-[#8A8578]">
                    {plan.period}
                  </div>
                </div>

                <ul className="mt-8 flex-1 space-y-3">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex gap-2.5 text-[12.5px] leading-[1.5] text-[#4A5160]"
                    >
                      <Tick tone={plan.highlight ? "#17335E" : "#8A8578"} />
                      {feature}
                    </li>
                  ))}
                </ul>

                <Link
                  to="/register"
                  className={`mt-9 block rounded-full px-5 py-3 text-center text-[12px] font-semibold transition-all duration-300 ${
                    plan.highlight
                      ? "bg-[#17335E] text-white hover:-translate-y-0.5 hover:bg-[#10294C] hover:shadow-lg"
                      : "border border-[#D8D3C7] text-[#14181F] hover:border-[#17335E] hover:text-[#17335E]"
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            </Enter>
          ))}
        </div>

        <p className="mt-6 text-center text-[11px] leading-[1.7] text-[#8A8578]">
          Free quotas are lifetime limits, not monthly resets. Invoice edits do
          not use another invoice credit; failed PDF downloads should not use a
          download credit.
        </p>
      </div>
    </section>
  );
}

/* =========================================================
   FAQ
========================================================= */

const FAQS = [
  [
    "How many invoices can I create on Free?",
    "Free includes 10 invoices for the lifetime of the Free account. The quota is not reset monthly. Editing an existing invoice does not use another invoice credit.",
  ],
  [
    "How many PDF downloads are included?",
    "Free includes 10 successful PDF downloads for the lifetime of the Free account. A failed download should not consume a download credit.",
  ],
  [
    "What happens when I reach a Free limit?",
    "You can continue viewing and managing your existing records. To create more invoices, add more products or customers beyond the Free limits, or use Pro features, you will need to upgrade.",
  ],
  [
    "Can customers pay an invoice online?",
    "InvoicePro is being prepared for customer payments through Midtrans Virtual Account. Availability depends on the merchant account and the release of the payment feature. Manual payment recording and bank-transfer details are part of the planned invoice workflow.",
  ],
  [
    "What happens to my data if I downgrade?",
    "Your existing invoices, customers and products should remain available. The Free limits apply to creating new records; existing data should not be deleted because of a downgrade.",
  ],
];

function Faq() {
  const [open, setOpen] = useState(0);

  return (
    <section className="bg-[#FBFAF6] px-5 py-24 lg:px-8 lg:py-32">
      <div className="mx-auto max-w-[1200px]">
        <div className="grid gap-14 lg:grid-cols-[.75fr_1.25fr] lg:gap-20">
          <Enter direction="left">
            <div>
              <div className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8578]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF7055]" />

                Questions
              </div>

              <h2 className="display-font max-w-[14ch] text-[40px] leading-[1.03] tracking-[-0.04em] text-[#14181F] sm:text-[48px]">
                Before you sign up.
              </h2>

              <p className="mt-6 max-w-[36ch] text-[14px] leading-[1.75] text-[#5C6270]">
                Still unsure? Write to hello@invoicepro.app and
                a person will answer you the same working day.
              </p>
            </div>
          </Enter>

          <Enter
            direction="right"
            delay={100}
          >
            <div className="border-t border-[#E4E0D6]">
              {FAQS.map(
                ([question, answer], index) => {
                  const expanded = open === index;

                  return (
                    <div
                      key={question}
                      className="faq-item"
                    >
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() =>
                          setOpen(
                            expanded ? -1 : index
                          )
                        }
                        className="flex w-full items-start justify-between gap-8 py-5 text-left"
                      >
                        <span className="text-[15px] font-medium leading-[1.5] text-[#14181F]">
                          {question}
                        </span>

                        <span
                          className="faq-plus"
                          style={{
                            transform: expanded
                              ? "rotate(45deg)"
                              : "none",
                          }}
                        >
                          <svg
                            width="15"
                            height="15"
                            viewBox="0 0 15 15"
                            fill="none"
                          >
                            <path
                              d="M7.5 2v11M2 7.5h11"
                              stroke="currentColor"
                              strokeWidth="1.4"
                              strokeLinecap="round"
                            />
                          </svg>
                        </span>
                      </button>

                      <div
                        className="faq-answer"
                        data-open={expanded}
                      >
                        <p>
                          {answer}
                        </p>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </Enter>
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   CLOSING
========================================================= */

function Closing() {
  return (
    <section className="relative overflow-hidden bg-[#14181F] px-5 py-24 text-white lg:px-8 lg:py-32">
      <div className="closing-glow" />

      <div className="relative mx-auto max-w-[1200px]">
        <div className="grid gap-12 border-t border-white/10 pt-10 lg:grid-cols-[1.1fr_.9fr] lg:items-end">
          <Enter direction="left">
            <h2 className="display-font max-w-[14ch] text-[42px] leading-[1.02] tracking-[-0.04em] sm:text-[58px]">
              Your next invoice could be sent in two minutes.
            </h2>
          </Enter>

          <Enter
            direction="right"
            delay={100}
          >
            <div>
              <p className="max-w-[44ch] text-[14px] leading-[1.75] text-white/50">
                Start with 10 free invoices. Upgrade when you need
                more capacity and payment automation.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/register"
                  className="rounded-full bg-white px-5 py-3 text-[12px] font-semibold text-[#14181F] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl"
                >
                  Create your first invoice
                </Link>

                <Link
                  to="/login"
                  className="rounded-full border border-white/20 px-5 py-3 text-[12px] font-semibold text-white transition-all duration-300 hover:border-white/50"
                >
                  Log in
                </Link>
              </div>
            </div>
          </Enter>
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   FOOTER
========================================================= */

const FOOTER = [
  [
    "Product",
    [
      ["What it does", "#features"],
      ["Templates", "#templates"],
      ["How it works", "#workflow"],
      ["Pricing", "#pricing"],
    ],
  ],
  [
    "Company",
    [
      ["About", "#"],
      ["Changelog", "#"],
      ["Contact", "#"],
    ],
  ],
  [
    "Legal",
    [
      ["Terms", "#"],
      ["Privacy", "#"],
      ["Security", "#"],
    ],
  ],
];

function Footer() {
  return (
    <footer className="bg-[#14181F] px-5 pb-10 text-white lg:px-8">
      <div className="mx-auto max-w-[1200px] border-t border-white/10 pt-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(3,.8fr)]">
          <div>
            <Mark light />

            <p className="mt-4 max-w-[34ch] text-[12.5px] leading-[1.7] text-white/40">
              Simple invoicing for people who would rather
              spend their time doing the work than managing paperwork.
            </p>
          </div>

          {FOOTER.map(([title, links]) => (
            <div key={title}>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/30">
                {title}
              </div>

              <div className="mt-5 space-y-3">
                {links.map(([label, href]) => (
                  <a
                    key={label}
                    href={href}
                    className="block text-[12.5px] text-white/55 transition-colors hover:text-white"
                  >
                    {label}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-[10.5px] text-white/30 sm:flex-row sm:items-center sm:justify-between">
          <span>
            © 2026 InvoicePro. All rights reserved.
          </span>

          <span>
            Built for independent work.
          </span>
        </div>
      </div>
    </footer>
  );
}

/* =========================================================
   PAGE
========================================================= */

export default function LandingPage() {
  useEffect(() => {
    const previousTitle = document.title;

    document.title =
      "InvoicePro";

    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#FBFAF6] text-[#14181F]">
      <Header />

      <main>
        <Hero />
        <Figures />
        <Features />
        <Templates />
        <Money />
        <Workflow />
        <Pricing />
        <Faq />
        <Closing />
      </main>

      <Footer />
    </div>
  );
}

/* =========================================================
   LANDING PAGE STYLES
========================================================= */

const landingStyles = `
 ...

  .display-font {
    font-family: "DM Sans", sans-serif;
  }

  .landing-page,
  body {
    font-family: "Plus Jakarta Sans", sans-serif;
  }

  .ip-focus:focus-visible {
    outline: 2px solid #FF7055;
    outline-offset: 3px;
  }

  .hero-background-shape {
    position: absolute;
    pointer-events: none;
    border-radius: 9999px;
    filter: blur(1px);
  }

  .hero-shape-one {
    width: 420px;
    height: 420px;
    right: -180px;
    top: 80px;
    background: rgba(23, 51, 94, 0.045);
    animation: heroFloatOne 8s ease-in-out infinite;
  }

  .hero-shape-two {
    width: 280px;
    height: 280px;
    left: -150px;
    bottom: -100px;
    background: rgba(255, 112, 85, 0.05);
    animation: heroFloatTwo 10s ease-in-out infinite;
  }

  .hero-reveal {
    opacity: 0;
    animation: heroReveal 800ms cubic-bezier(.22,1,.36,1) forwards;
  }

  .hero-delay-1 {
    animation-delay: 100ms;
  }

  .hero-delay-2 {
    animation-delay: 220ms;
  }

  .hero-delay-3 {
    animation-delay: 340ms;
  }

  .hero-delay-4 {
    animation-delay: 460ms;
  }

  .hero-delay-5 {
    animation-delay: 580ms;
  }

  .hero-title-line {
    position: absolute;
    left: 0;
    bottom: -8px;
    width: 0;
    height: 3px;
    border-radius: 9999px;
    background: #FF7055;
    animation: titleLine 900ms cubic-bezier(.22,1,.36,1) 900ms forwards;
  }

  .hero-document-wrap {
    position: relative;
    animation: documentFloat 7s ease-in-out infinite;
  }

  .hero-document {
    position: relative;
    width: 100%;
    max-width: 520px;
    margin-left: auto;
    padding: 28px;
    border: 1px solid #E4E0D6;
    border-radius: 20px;
    background: #FFFFFF;
    box-shadow:
      0 25px 70px rgba(20, 24, 31, 0.08),
      0 5px 20px rgba(20, 24, 31, 0.04);
    overflow: hidden;
  }

  .hero-document-row {
    opacity: 0;
    animation: documentRow 700ms cubic-bezier(.22,1,.36,1) forwards;
  }

  .hero-document-total {
    opacity: 0;
    animation: documentTotal 800ms cubic-bezier(.22,1,.36,1) 1.2s forwards;
  }

  .hero-paid-stamp {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 7px 12px;
    border: 1.5px solid #0E7C66;
    border-radius: 7px;
    color: #0E7C66;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: .1em;
    transform: rotate(-5deg) scale(.7);
    opacity: 0;
    animation: paidStamp 650ms cubic-bezier(.22,1,.36,1) 1.55s forwards;
  }

  .hero-document-note {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 13px;
    padding-right: 15px;
    color: #8A8578;
    font-size: 10px;
    opacity: 0;
    animation: fadeUp 700ms ease 1.8s forwards;
  }

  .hero-document-note span {
    width: 5px;
    height: 5px;
    border-radius: 9999px;
    background: #0E7C66;
  }

  .figure-item {
    transition:
      transform 300ms ease,
      background 300ms ease;
  }

  .figure-item:hover {
    transform: translateY(-3px);
    background: #F8F5EE;
  }

  .feature-row {
    transition:
      background 300ms ease,
      padding-left 300ms ease,
      padding-right 300ms ease;
  }

  .feature-row:hover {
    background: rgba(255,255,255,.45);
    padding-left: 12px;
    padding-right: 12px;
  }

  .feature-art {
    border: 1px solid #E4E0D6;
    border-radius: 14px;
    background: #FFFFFF;
    padding: 20px;
    transition:
      transform 400ms cubic-bezier(.22,1,.36,1),
      box-shadow 400ms ease;
  }

  .feature-art:hover {
    transform: translateY(-5px);
    box-shadow: 0 15px 40px rgba(20,24,31,.06);
  }

  /* =====================================================
     30 TEMPLATE GALLERY
  ===================================================== */

  .template-gallery {
    position: relative;
    overflow: hidden;
    border: 1px solid #DED9CE;
    border-radius: 22px;
    background: #FBFAF6;
    box-shadow:
      0 25px 70px rgba(20, 24, 31, .07),
      0 5px 20px rgba(20, 24, 31, .035);
    transition:
      transform 500ms cubic-bezier(.22,1,.36,1),
      box-shadow 500ms ease;
  }

  .template-gallery:hover {
    transform: translateY(-6px);
    box-shadow:
      0 35px 85px rgba(20, 24, 31, .1),
      0 8px 25px rgba(20, 24, 31, .045);
  }

  .template-gallery-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    padding: 18px 22px;
    border-bottom: 1px solid #E4E0D6;
    background: #F8F6F0;
  }

  .template-gallery-image {
    position: relative;
    min-height: 390px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background:
      radial-gradient(
        circle at 50% 20%,
        rgba(23,51,94,.045),
        transparent 45%
      ),
      #FFFFFF;
  }

  .template-gallery-image::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      linear-gradient(
        110deg,
        transparent 35%,
        rgba(255,255,255,.5) 50%,
        transparent 65%
      );
    transform: translateX(-100%);
    animation: templateShine 5s ease-in-out infinite;
  }

  .template-gallery-image img {
    position: relative;
    z-index: 1;
    display: block;
    max-height: 560px;
    border-radius: 10px;
    transition:
      transform 500ms cubic-bezier(.22,1,.36,1),
      filter 500ms ease;
  }

  .template-gallery:hover .template-gallery-image img {
    transform: scale(1.015);
  }

  .template-gallery-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    padding: 15px 22px;
    border-top: 1px solid #E4E0D6;
    color: #8A8578;
    font-size: 10px;
  }

  .workflow-grid {
    display: grid;
    gap: 12px;
  }

  @media (min-width: 768px) {
    .workflow-grid {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  @media (min-width: 1024px) {
    .workflow-grid {
      grid-template-columns: repeat(4, 1fr);
    }
  }

  .workflow-card {
    position: relative;
    min-height: 285px;
    overflow: hidden;
    border: 1px solid #E0DBD0;
    border-radius: 15px;
    background: #FBFAF6;
    padding: 22px;
    transition:
      transform 400ms cubic-bezier(.22,1,.36,1),
      box-shadow 400ms ease,
      border-color 300ms ease;
  }

  .workflow-card:hover {
    transform: translateY(-6px);
    border-color: #CFC8BA;
    box-shadow: 0 20px 45px rgba(20,24,31,.06);
  }

  .workflow-number {
    position: absolute;
    right: -10px;
    bottom: -34px;
    font-family: "DM Sans", sans-serif;
    font-size: 150px;
    line-height: 1;
    font-weight: 600;
    color: rgba(23,51,94,.035);
    transition:
      transform 500ms cubic-bezier(.22,1,.36,1),
      color 500ms ease;
  }

  .workflow-card:hover .workflow-number {
    transform: translate(-5px,-5px);
    color: rgba(255,112,85,.08);
  }

  .payment-panel {
    overflow: hidden;
    border-radius: 18px;
    background: #17335E;
    padding: 25px;
    color: white;
    box-shadow: 0 25px 70px rgba(23,51,94,.16);
    transition:
      transform 500ms cubic-bezier(.22,1,.36,1),
      box-shadow 500ms ease;
  }

  .payment-panel:hover {
    transform: translateY(-5px);
    box-shadow: 0 35px 80px rgba(23,51,94,.2);
  }

  .payment-row {
    transition:
      background 250ms ease,
      padding-left 250ms ease,
      padding-right 250ms ease;
  }

  .payment-row:hover {
    background: rgba(255,255,255,.045);
    padding-left: 8px;
    padding-right: 8px;
  }

  .pricing-grid {
    display: grid;
    gap: 16px;
  }

  @media (min-width: 768px) {
    .pricing-grid {
      grid-template-columns: repeat(3, 1fr);
    }
  }

  .pricing-card {
    display: flex;
    min-height: 455px;
    flex-direction: column;
    border: 1px solid #DED9CE;
    border-radius: 17px;
    background: #FBFAF6;
    padding: 27px;
    transition:
      transform 400ms cubic-bezier(.22,1,.36,1),
      box-shadow 400ms ease,
      border-color 300ms ease;
  }

  .pricing-card:hover {
    transform: translateY(-6px);
    border-color: #CFC8BA;
    box-shadow: 0 22px 50px rgba(20,24,31,.07);
  }

  .pricing-featured {
    border-color: #17335E;
    box-shadow: 0 15px 40px rgba(23,51,94,.08);
  }

  .pricing-switch {
    position: relative;
    width: 42px;
    height: 24px;
    border-radius: 9999px;
    background: #D8D3C7;
    transition: background 300ms ease;
  }

  .pricing-switch span {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 18px;
    height: 18px;
    border-radius: 9999px;
    background: white;
    box-shadow: 0 2px 5px rgba(0,0,0,.12);
    transition: transform 300ms cubic-bezier(.22,1,.36,1);
  }

  .pricing-switch.active {
    background: #17335E;
  }

  .pricing-switch.active span {
    transform: translateX(18px);
  }

  .faq-item {
    border-bottom: 1px solid #E4E0D6;
  }

  .faq-plus {
    display: flex;
    flex-shrink: 0;
    color: #8A8578;
    transition:
      transform 300ms cubic-bezier(.22,1,.36,1),
      color 300ms ease;
  }

  .faq-item:hover .faq-plus {
    color: #17335E;
  }

  .faq-answer {
    display: grid;
    grid-template-rows: 0fr;
    transition: grid-template-rows 400ms cubic-bezier(.22,1,.36,1);
  }

  .faq-answer[data-open="true"] {
    grid-template-rows: 1fr;
  }

  .faq-answer p {
    overflow: hidden;
    margin: 0;
    color: #5C6270;
    font-size: 13px;
    line-height: 1.75;
  }

  .faq-answer[data-open="true"] p {
    padding-bottom: 20px;
  }

  .closing-glow {
    position: absolute;
    width: 500px;
    height: 500px;
    right: -180px;
    top: -220px;
    border-radius: 9999px;
    background: rgba(255,112,85,.08);
    filter: blur(70px);
    animation: closingGlow 8s ease-in-out infinite;
  }

  .mobile-menu-item {
    animation: mobileMenuIn 450ms cubic-bezier(.22,1,.36,1) both;
  }

  @keyframes heroReveal {
    from {
      opacity: 0;
      transform: translateY(20px);
    }

    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes titleLine {
    from {
      width: 0;
    }

    to {
      width: 100%;
    }
  }

  @keyframes documentRow {
    from {
      opacity: 0;
      transform: translateX(14px);
    }

    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  @keyframes documentTotal {
    from {
      opacity: 0;
      transform: translateY(10px);
    }

    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes paidStamp {
    from {
      opacity: 0;
      transform: rotate(-5deg) scale(.7);
    }

    to {
      opacity: 1;
      transform: rotate(-5deg) scale(1);
    }
  }

  @keyframes fadeUp {
    from {
      opacity: 0;
      transform: translateY(8px);
    }

    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes documentFloat {
    0%,
    100% {
      transform: translateY(0);
    }

    50% {
      transform: translateY(-8px);
    }
  }

  @keyframes heroFloatOne {
    0%,
    100% {
      transform: translate(0,0);
    }

    50% {
      transform: translate(-15px,12px);
    }
  }

  @keyframes heroFloatTwo {
    0%,
    100% {
      transform: translate(0,0);
    }

    50% {
      transform: translate(12px,-15px);
    }
  }

  @keyframes templateShine {
    0%,
    55% {
      transform: translateX(-100%);
    }

    75%,
    100% {
      transform: translateX(100%);
    }
  }

  @keyframes closingGlow {
    0%,
    100% {
      transform: translate(0,0) scale(1);
    }

    50% {
      transform: translate(-25px,20px) scale(1.08);
    }
  }

  @keyframes mobileMenuIn {
    from {
      opacity: 0;
      transform: translateX(-12px);
    }

    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      scroll-behavior: auto !important;
      transition-duration: 0.01ms !important;
    }
  }

  @media (max-width: 767px) {
    .hero-document {
      padding: 20px;
      border-radius: 16px;
    }

    .template-gallery-image {
      min-height: 250px;
      padding: 12px;
    }

    .template-gallery-header,
    .template-gallery-footer {
      padding-left: 16px;
      padding-right: 16px;
    }

    .payment-panel {
      padding: 20px;
    }
  }
`;

if (
  typeof document !== "undefined" &&
  !document.getElementById("invoicepro-landing-styles")
) {
  const style = document.createElement("style");
  style.id = "invoicepro-landing-styles";
  style.textContent = landingStyles;
  document.head.appendChild(style);
}