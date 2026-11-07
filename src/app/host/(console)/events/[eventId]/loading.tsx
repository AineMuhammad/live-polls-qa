import { Skeleton } from "@/components/ui/feedback";

export default function HostEventLoading() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6" aria-busy="true">
      <span className="sr-only">Loading event…</span>
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-36" />
      <div className="grid gap-6 lg:grid-cols-5">
        <Skeleton className="h-80 lg:col-span-3" />
        <Skeleton className="h-80 lg:col-span-2" />
      </div>
    </main>
  );
}
