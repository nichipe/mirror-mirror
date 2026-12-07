/** Segnaposti mostrati subito durante il passaggio tra schermate (loading.tsx). */

function Bone({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-ink/[0.07] dark:bg-white/[0.08] ${className}`} />;
}

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Caricamento" className="flex flex-col gap-4 pt-2">
      <div className="flex flex-col gap-2 pb-2">
        <Bone className="h-4 w-20" />
        <Bone className="h-9 w-44" />
      </div>
      <div className="glass h-40 rounded-3xl" />
      <div className="glass h-24 rounded-3xl" />
    </div>
  );
}

export function GridSkeleton() {
  return (
    <div aria-busy="true" aria-label="Caricamento" className="flex flex-col pt-2">
      <div className="flex flex-col gap-2 pb-6">
        <Bone className="h-4 w-16" />
        <Bone className="h-9 w-36" />
      </div>
      <Bone className="mb-3 h-11 w-full rounded-full" />
      <div className="mb-4 flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} className="h-8 w-20 rounded-full" />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <li key={i} className="glass aspect-[4/5] animate-pulse rounded-3xl" />
        ))}
      </ul>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Caricamento" className="flex flex-col gap-5 pt-2">
      <Bone className="h-10 w-28 rounded-full" />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10">
        <div className="glass aspect-square animate-pulse rounded-[2rem]" />
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Bone className="h-8 w-48" />
            <Bone className="h-4 w-32" />
          </div>
          <div className="glass h-48 rounded-3xl" />
        </div>
      </div>
    </div>
  );
}
