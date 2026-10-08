import { useEffect, useState } from "react";

// Cron runs at 00:00, 06:00, 12:00, 18:00 UTC (every 6 hours)
function getNextUpdate(): Date {
  const now = new Date();
  const next = new Date(now);
  next.setUTCMinutes(0, 0, 0);
  const h = now.getUTCHours();
  const nextHour = (Math.floor(h / 6) + 1) * 6;
  next.setUTCHours(nextHour);
  return next;
}

function format(ms: number): string {
  if (ms < 0) ms = 0;
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

export default function NextUpdateCountdown({ className = "" }: { className?: string }) {
  const [target, setTarget] = useState<Date>(() => getNextUpdate());
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      if (t >= target.getTime()) {
        setTarget(getNextUpdate());
      }
      setNow(t);
    }, 1000 * 30);
    return () => clearInterval(id);
  }, [target]);

  return (
    <div className={`flex flex-col items-start gap-0.5 ${className}`}>
      <span className="text-[7px] tracking-[0.25em] uppercase text-muted-foreground/70">
        Slow journalism needs time
      </span>
      <span className="text-[9px] tracking-[0.2em] uppercase text-muted-foreground">
        Next update in {format(target.getTime() - now)}
      </span>
    </div>
  );
}
