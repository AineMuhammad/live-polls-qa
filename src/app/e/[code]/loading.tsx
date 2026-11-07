import { Skeleton } from "@/components/ui/feedback";

export default function AttendeeLoading() {
  return (
    <div className="flex flex-1 flex-col" aria-busy="true">
      <span className="sr-only">Loading event…</span>
      <div className="h-14 border-b border-border" />
      <main id="main" className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-6">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Skeleton className="h-10 rounded-xl" />
        <Skeleton className="h-72 rounded-card" />
      </main>
    </div>
  );
}
