import type { ReactNode } from "react";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { HostMenu } from "@/components/host/host-menu";
import { Skeleton } from "@/components/ui/feedback";

export default function HostConsoleLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Brand href="/host" />
          <Suspense fallback={<Skeleton className="h-8 w-40" />}>
            <HostMenu />
          </Suspense>
        </div>
      </header>
      {children}
    </div>
  );
}
