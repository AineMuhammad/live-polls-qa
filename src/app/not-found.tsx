import { Brand } from "@/components/brand";
import { ArrowLeftIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="relative flex flex-1 flex-col items-center justify-center gap-8 overflow-hidden px-4 py-16 text-center">
      <div aria-hidden className="backdrop-grid pointer-events-none absolute inset-x-0 top-0 h-96" />
      <Brand className="relative" />
      <div className="relative flex flex-col items-center gap-3">
        <p className="font-mono text-sm tracking-widest text-primary">404</p>
        <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
        <p className="max-w-sm text-muted text-balance">
          The page or event you&rsquo;re looking for doesn&rsquo;t exist, or the host has ended it.
        </p>
      </div>
      <ButtonLink href="/" className="relative">
        <ArrowLeftIcon /> Back to home
      </ButtonLink>
    </main>
  );
}
