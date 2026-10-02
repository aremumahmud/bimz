import { Link } from "@tanstack/react-router";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-4">
        <Link to="/" className="font-display text-lg tracking-[0.28em] text-foreground">
          BIMZ HAIR
        </Link>
        <span className="rounded-[3px] bg-lavender px-2.5 py-1 text-[11px] tracking-wide text-deep-purple">
          Live builder · prototype
        </span>
        <a
          href="https://bimzhair.com"
          className="ml-auto text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Back to bimzhair.com
        </a>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-hairline px-5 py-10">
      <div className="mx-auto max-w-6xl space-y-3">
        <p className="script-accent text-xl text-rose">Confidence looks good on you</p>
        <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
          Prototype. Images are Bimz-approved photos of real pieces; colours shown are a guide and
          your consultant confirms the final shade.
        </p>
        <Link to="/approve" className="inline-block text-xs text-muted-foreground hover:text-foreground">
          Studio image approvals
        </Link>
      </div>
    </footer>
  );
}
