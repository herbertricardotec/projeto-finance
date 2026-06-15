import type { ReactNode } from "react";

export function MobileShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-background flex justify-center">
      <div className="w-full max-w-[480px] min-h-screen relative bg-background pb-24 flex flex-col">
        {children}
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  right,
}: {
  eyebrow?: string;
  title: string;
  right?: ReactNode;
}) {
  return (
    <header className="px-6 pt-12 pb-6 flex items-start justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="text-sm font-medium text-muted-foreground mb-1">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-foreground text-balance">
          {title}
        </h1>
      </div>
      {right}
    </header>
  );
}