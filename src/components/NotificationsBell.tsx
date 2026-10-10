import { Bell, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useNotifications } from "@/hooks/useNotifications";
import { cn } from "@/lib/utils";
import { useState } from "react";

interface Props {
  variant?: "desktop" | "mobile";
  className?: string;
}


function timeAgo(iso: string): string {
  const d = Date.now() - new Date(iso).getTime();
  const m = Math.floor(d / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  return `${days}d ago`;
}

export default function NotificationsBell({ variant = "desktop", className }: Props) {
  const { items, unreadCount, markAllRead, markOneRead, clearAll } = useNotifications();
  const [open, setOpen] = useState(false);

  const trigger =
    variant === "desktop" ? (
      <button
        className={cn(
          "relative p-2 text-muted-foreground hover:text-foreground transition-colors",
          className
        )}
        aria-label="Notifications"
      >

        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 bg-primary text-primary-foreground font-mono text-[9px] tracking-wider flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
    ) : (
      <button
        className={cn(
          "relative flex flex-col items-center gap-0.5 px-4 py-1 transition-colors",
          unreadCount > 0 ? "text-primary" : "text-muted-foreground",
          className
        )}

        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        <span className="text-[10px] font-medium">Alerts</span>
        {unreadCount > 0 && (
          <span className="absolute top-0 right-3 min-w-[16px] h-[16px] px-1 bg-primary text-primary-foreground font-mono text-[9px] tracking-wider flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
    );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) markAllRead();
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        className="w-[92vw] max-w-md p-0 rounded-none border-border bg-card gap-0 [&>button]:hidden"
      >
        <DialogTitle className="sr-only">Notifications</DialogTitle>
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
            Notifications
          </div>
          {items.length > 0 && (
            <button
              onClick={clearAll}
              className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.2em] uppercase text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Clear notifications"
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
          )}
        </div>
        <div className="max-h-[70vh] overflow-y-auto">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
                No notifications yet
              </div>
              <div className="text-xs text-muted-foreground mt-2">
                Follow newsrooms to get updates when they publish.
              </div>
            </div>
          ) : (
            items.map((n) => (
              <Link
                key={n.id}
                to={
                  n.kind === "ownership"
                    ? "/newsroom-admin"
                    : n.kind === "domain_change"
                    ? "/admin"
                    : n.newsroom
                    ? n.kind === "update"
                      ? `/newsroom/${n.newsroom.slug}?tab=updates&new=${n.story_count}`
                      : `/newsroom/${n.newsroom.slug}?new=${n.story_count}`
                    : "#"
                }
                onClick={() => { markOneRead(n.id); setOpen(false); }}
                className={cn(
                  "block px-4 py-3 border-b border-border/60 hover:bg-muted/40 transition-colors",
                  !n.read_at && "bg-primary/5"
                )}
              >
                {n.kind === "domain_change" ? (
                  <div className="text-sm text-foreground leading-snug">
                    <span className="font-medium">{n.newsroom?.name ?? "A newsroom"}</span> moved to a new website.{" "}
                    <span className="text-primary">Check its feed settings</span>
                  </div>
                ) : n.kind === "ownership" ? (
                  <div className="text-sm text-foreground leading-snug">
                    You now manage <span className="font-medium">{n.newsroom?.name ?? "a newsroom"}</span> on Ledepost.{" "}
                    <span className="text-primary">Open the dashboard</span>
                  </div>
                ) : (
                <div className="text-sm text-foreground leading-snug">
                  <span className="font-medium">{n.newsroom?.name ?? "A newsroom"}</span>{" "}
                  published{" "}
                  <span className="text-primary font-mono">{n.story_count}</span>{" "}
                  new{" "}
                  {n.kind === "update"
                    ? n.story_count === 1 ? "update" : "updates"
                    : n.story_count === 1 ? "story" : "stories"}
                  .
                </div>
                )}
                <div className="font-mono text-[9px] tracking-[0.2em] uppercase text-muted-foreground mt-1">
                  {timeAgo(n.created_at)}
                </div>
              </Link>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
