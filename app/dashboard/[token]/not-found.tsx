import Link from "next/link";
import { LinkBreak } from "@phosphor-icons/react/dist/ssr";
import { BUSINESS_WHATSAPP_NUMBER } from "@/lib/contact";

// A dashboard link that doesn't open one: cut short (WhatsApp sometimes
// splits long links), mistyped, or for an invitation that's no longer live.
// Same card as the recover page, with the two ways back in.
export default function DashboardNotFound() {
  return (
    <main
      className="flex min-h-dvh items-center justify-center px-6 py-16"
      style={{ fontFamily: "Inter, sans-serif", color: "var(--ink)", background: "var(--cream)" }}
    >
      <div className="w-full max-w-md rounded-[28px] bg-white p-8 text-center md:p-10" style={{ boxShadow: "0 30px 70px rgba(31,36,48,0.10)" }}>
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full" style={{ background: "var(--yellow)" }}>
          <LinkBreak size={26} weight="bold" style={{ color: "var(--ink)" }} />
        </div>
        <h1 className="display text-2xl font-bold">This dashboard link doesn&apos;t work</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-[var(--ink)]/75">
          The link may be incomplete. WhatsApp sometimes cuts long links. Open it again from your email, or we&apos;ll send it to
          you.
        </p>
        <Link
          href="/dashboard/recover"
          className="mt-7 flex w-full items-center justify-center rounded-full py-3.5 text-sm font-semibold transition hover:opacity-90 active:scale-[0.97]"
          style={{ background: "var(--ink)", color: "var(--cream)" }}
        >
          Email me my dashboard link
        </Link>
        <a
          href={`https://wa.me/${BUSINESS_WHATSAPP_NUMBER}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex w-full items-center justify-center rounded-full border border-black/15 py-3.5 text-sm font-semibold transition hover:border-black/30 active:scale-[0.97]"
        >
          Message us on WhatsApp
        </a>
        <Link href="/" className="mt-6 inline-block text-[13px] font-semibold text-[var(--ink)]/75 hover:text-[var(--ink)]">
          Back to Après-midi
        </Link>
      </div>
    </main>
  );
}
