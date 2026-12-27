"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 pt-16 text-center">
    <h1 className="font-serif text-3xl">Something went wrong</h1>
    <p className="mt-3 text-sm text-neutral-500">Please try again in a moment.</p>
    <button onClick={reset} className="mt-6 bg-charcoal px-7 py-3.5 text-[11px] tracking-[0.18em] text-white">TRY AGAIN</button>
  </div>;
}
