import type { Metadata } from "next";
import Link from "next/link";
import { EnvelopeSimple } from "@phosphor-icons/react/dist/ssr";
import { BUSINESS_WHATSAPP_NUMBER } from "@/lib/contact";
import { RecoverForm } from "./RecoverForm";

export const metadata: Metadata = {
  title: "Get your dashboard link — Après-midi",
  robots: { index: false, follow: false },
};

export default async function RecoverDashboardPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;

  return (
    <main
      className="flex min-h-dvh items-center justify-center px-6 py-16"
      style={{ fontFamily: "Inter, sans-serif", color: "var(--ink)", background: "var(--cream)" }}
    >
      <div className="w-full max-w-md rounded-[28px] bg-white p-8 text-center md:p-10" style={{ boxShadow: "0 30px 70px rgba(31,36,48,0.10)" }}>
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full" style={{ background: "var(--blue)" }}>
          <EnvelopeSimple size={26} weight="fill" style={{ color: "var(--ink)" }} />
        </div>
        <h1 className="display text-2xl font-bold">Get your dashboard link</h1>

        {sent ? (
          <>
            <p role="status" className="mt-3 text-[14.5px] leading-relaxed text-[var(--ink)]/75">
              If this email has an invitation with us, we&apos;ve sent your dashboard link to it. It can take a few minutes, so
              check your spam folder too.
            </p>
            <p className="mt-6 text-[13px] font-semibold text-[var(--ink)]/75">Didn&apos;t get it?</p>
            <Link
              href="/dashboard/recover"
              className="mt-3 flex w-full items-center justify-center rounded-full border border-black/15 py-3.5 text-sm font-semibold transition hover:border-black/30 active:scale-[0.97]"
            >
              Try another email
            </Link>
            <a
              href={`https://wa.me/${BUSINESS_WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex w-full items-center justify-center rounded-full border border-black/15 py-3.5 text-sm font-semibold transition hover:border-black/30 active:scale-[0.97]"
            >
              Message us on WhatsApp
            </a>
          </>
        ) : (
          <>
            <p className="mt-3 text-[14.5px] leading-relaxed opacity-70">
              Type the email you used when ordering. We&apos;ll send the link to your private dashboard there.
            </p>
            <RecoverForm />
          </>
        )}

        <Link href="/" className="mt-6 inline-block text-[13px] font-semibold text-[var(--ink)]/75 hover:text-[var(--ink)]">
          Back to Après-midi
        </Link>
      </div>
    </main>
  );
}
