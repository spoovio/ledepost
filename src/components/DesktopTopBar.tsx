import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LogOut, LogIn } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import NotificationsBell from "@/components/NotificationsBell";
import { PROTO_BANNER_EVENT, isPrototypeBannerVisible } from "@/components/PrototypeBanner";
import LedepostLogo from "@/components/LedepostLogo";


const links = [
  { label: "Feed", path: "/" },
  { label: "Search", path: "/search" },
  { label: "Saved", path: "/saved" },
  { label: "Profile", path: "/profile" },
  { label: "About", path: "/about" },
];

export default function DesktopTopBar() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [bannerVisible, setBannerVisible] = useState(false);

  useEffect(() => {
    setBannerVisible(isPrototypeBannerVisible());
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && typeof detail.visible === "boolean") setBannerVisible(detail.visible);
    };
    window.addEventListener(PROTO_BANNER_EVENT, onChange);
    return () => window.removeEventListener(PROTO_BANNER_EVENT, onChange);
  }, []);

  return (
    <header
      className={cn(
        "hidden lg:flex fixed left-0 right-0 z-40 h-14 bg-card/90 backdrop-blur-xl border-b border-border items-center px-6",
        bannerVisible ? "top-8" : "top-0"
      )}
    >
      <NavLink to="/" className="flex items-center gap-2 mr-8">
        <LedepostLogo className="h-[18px]" />
        <span className="font-mono text-[9px] tracking-[0.2em] uppercase px-1.5 py-0.5 border border-primary/60 text-primary">
          BETA
        </span>
      </NavLink>
      <nav className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1">
        {links.map((l) => (
          <NavLink
            key={l.path}
            to={l.path}
            end={l.path === "/"}
            className={({ isActive }) =>
              cn(
                "px-3 py-1.5 font-mono text-[11px] tracking-[0.2em] uppercase transition-colors",
                isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )
            }
          >
            {l.label}
          </NavLink>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        {user && <NotificationsBell variant="desktop" />}
        {!loading && (
          user ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => signOut()}
              className="gap-1.5 font-mono text-[10px] tracking-[0.2em] uppercase rounded-none"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign out
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => navigate("/auth")}
              className="gap-1.5 font-mono text-[10px] tracking-[0.2em] uppercase rounded-none"
            >
              <LogIn className="w-3.5 h-3.5" /> Sign in
            </Button>
          )
        )}
      </div>
    </header>
  );
}
