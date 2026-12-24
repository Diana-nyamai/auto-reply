"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import {
  Activity, ArrowUpRight, BarChart3, ChevronRight, FlaskConical, LayoutGrid, LogOut, Menu,
  Moon, Settings, Sun, UsersRound, X, Zap,
} from "lucide-react";
import { Brand } from "./brand";
import { Button } from "./ui/button";

const navigation = [
  { name: "Overview", href: "/dashboard", icon: LayoutGrid },
  { name: "Automations", href: "/automations", icon: Zap },
  { name: "Contacts", href: "/contacts", icon: UsersRound },
  { name: "Activity", href: "/activity", icon: Activity },
  { name: "Analytics", href: "/analytics", icon: BarChart3 },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function ThemeButton() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button variant="outline" size="icon" aria-label="Toggle color theme" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      <Sun size={17} className="theme-sun" /><Moon size={17} className="theme-moon" />
    </Button>
  );
}

export function Shell({ children, workspaceName, userName, demo }: {
  children: ReactNode; workspaceName: string; userName: string; demo: boolean;
}) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const section = navigation.find(({ href }) => pathname === href || pathname.startsWith(href + "/"));
  const pageName = pathname.startsWith("/simulator") ? "Event simulator" : section?.name ?? "Workspace";

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: KeyboardEvent) => { if (event.key === "Escape") setOpenPath(null); };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [open]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">Skip to content</a>
      {open && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setOpenPath(null)} />}
      <aside id="workspace-navigation" className={open ? "sidebar sidebar-open" : "sidebar"}>
        <div className="sidebar-brand"><Brand /><Button className="mobile-close" size="icon" variant="ghost" aria-label="Close navigation" onClick={() => setOpenPath(null)}><X size={19} /></Button></div>
        <Link className="workspace-link" href="/settings" onClick={() => setOpenPath(null)}>
          <span className="workspace-avatar">{workspaceName.charAt(0).toUpperCase()}</span>
          <span><strong>{workspaceName}</strong><small>Workspace</small></span>
          <ChevronRight size={15} className="ml-auto text-muted-foreground" />
        </Link>
        <nav className="side-nav" aria-label="Workspace">
          {navigation.map(({ name, href, icon: Icon }) => {
            const active = href === section?.href;
            return <Link key={href} className={active ? "nav-link nav-current" : "nav-link"} href={href} aria-current={active ? "page" : undefined} onClick={() => setOpenPath(null)}><Icon size={17} />{name}</Link>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <Link href="/simulator" className="sandbox-link" onClick={() => setOpenPath(null)}>
            <span className="sandbox-icon"><FlaskConical size={16} /></span>
            <span><strong>Event simulator</strong><small>Test your automations</small></span><ArrowUpRight size={14} className="ml-auto shrink-0" />
          </Link>
          <div className="user-block"><span className="user-avatar">{userName.split(" ").slice(0, 2).map((piece) => piece[0]).join("")}</span><span><strong>{userName}</strong><small>{demo ? "Demo owner" : "Signed in"}</small></span>
            {!demo && <Button className="ml-auto" size="icon" variant="ghost" aria-label="Sign out" onClick={() => signOut({ callbackUrl: "/sign-in" })}><LogOut size={16} /></Button>}
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <Button className="mobile-menu" variant="ghost" size="icon" aria-label="Open navigation" aria-controls="workspace-navigation" aria-expanded={open} onClick={() => setOpenPath(pathname)}><Menu size={20} /></Button>
          <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><span>{pageName}</span></div>
          <div className="topbar-actions"><span className="badge badge-purple"><span className="status-dot" />{demo || pathname === "/simulator" ? "Sandbox mode" : "Live replies off"}</span><ThemeButton /></div>
        </header>
        <main className="content" id="main">{children}</main>
      </div>
    </div>
  );
}
