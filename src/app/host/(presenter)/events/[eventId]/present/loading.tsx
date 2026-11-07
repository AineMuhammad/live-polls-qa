import { Spinner } from "@/components/ui/spinner";

export default function PresenterLoading() {
  return (
    <main id="main" className="theme-presenter flex min-h-screen flex-1 items-center justify-center bg-background text-muted">
      <Spinner className="size-10" label="Loading presenter view" />
    </main>
  );
}
