import { Link, useRouterState } from "@tanstack/react-router";
import { Home, MessageCircle, Target, PieChart } from "lucide-react";

type NavItem = { to: "/" | "/chat" | "/metas" | "/relatorios"; label: string; Icon: typeof Home; exact?: boolean };
const items: NavItem[] = [
  { to: "/", label: "Início", Icon: Home, exact: true },
  { to: "/chat", label: "Chat", Icon: MessageCircle },
  { to: "/metas", label: "Metas", Icon: Target },
  { to: "/relatorios", label: "Relatórios", Icon: PieChart },
];

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] bg-background/85 backdrop-blur-md border-t border-border px-4 py-3 flex justify-between items-center z-50">
      {items.map(({ to, label, Icon, exact }) => {
        const active = exact ? pathname === to : pathname.startsWith(to);
        return (
          <Link
            key={to}
            to={to}
            className={`flex-1 flex flex-col items-center gap-1 py-1 ${
              active ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <Icon className="size-5" strokeWidth={active ? 2.4 : 1.8} />
            <span className="text-[10px] font-medium tracking-tight">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}