export function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <header className="mb-8 max-w-3xl">
    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary sm:text-sm">{eyebrow}</p>
    <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">{title}</h1>
    <p className="mt-4 text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">{description}</p>
  </header>;
}
