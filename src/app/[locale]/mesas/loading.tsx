import { Skeleton } from "@/components/ui/skeleton";
import { LARGURA_SITE } from "@/components/site/container";

export default function CarregandoMesas() {
  return (
    <div className={`${LARGURA_SITE} py-16`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <Skeleton className="size-10 rounded-xl" />
          <Skeleton className="mt-4 h-9 w-48" />
          <Skeleton className="mt-2 h-5 w-72" />
        </div>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Skeleton className="h-9 w-36 rounded-full" />
        <Skeleton className="h-9 w-40 rounded-full" />
        <Skeleton className="h-9 w-32 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-80 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
