import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Smartphone, X } from "lucide-react";

const DISMISS_KEY = "investigator:installPromptDismissed";

export default function DesktopInstallPrompt() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
    const dismissed = localStorage.getItem(DISMISS_KEY);
    if (isDesktop && !dismissed) {
      const t = setTimeout(() => setOpen(true), 800);
      return () => clearTimeout(t);
    }
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setOpen(false);
  };

  const url = typeof window !== "undefined" ? window.location.origin : "";
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&bgcolor=0A0A0B&color=FF8FAB&margin=8&data=${encodeURIComponent(url)}`;

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : dismiss())}>
      <DialogContent className="max-w-md bg-card border-border font-mono">
        <DialogHeader className="text-left">
          <div className="flex items-center gap-2 mb-2">
            <Smartphone className="w-5 h-5 text-primary" />
            <span className="text-[10px] uppercase tracking-[0.2em] text-primary">// mobile first</span>
          </div>
          <DialogTitle className="text-left font-mono font-bold text-xl leading-tight">
            Built for your phone.
          </DialogTitle>
          <DialogDescription className="text-left text-foreground/70 font-mono text-sm leading-relaxed pt-1">
            Ledepost is a vertical scroll feed. Scan the code to open on mobile and add it to your home screen.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-4 mt-2">
          <div className="rounded-md overflow-hidden border border-border bg-background p-2 shrink-0">
            <img src={qr} alt="QR code to open on mobile" width={120} height={120} className="block" />
          </div>
          <div className="text-xs text-muted-foreground leading-relaxed">
            <p className="text-foreground mb-1">→ Install</p>
            <p>
              <span className="text-primary">iOS:</span> Share → Add to Home Screen
            </p>
            <p>
              <span className="text-primary">Android:</span> Menu → Install app
            </p>
          </div>
        </div>

      </DialogContent>
    </Dialog>
  );
}
