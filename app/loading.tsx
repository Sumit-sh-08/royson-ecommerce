export default function Loading() {
  return <div className="mx-auto max-w-[1500px] animate-pulse px-4 pb-20 pt-32 md:px-8" aria-label="Loading">
    <div className="h-10 w-56 bg-ivory" />
    <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i}><div className="aspect-[3/4] bg-ivory" /><div className="mt-3 h-4 w-3/4 bg-ivory" /></div>)}</div>
  </div>;
}
