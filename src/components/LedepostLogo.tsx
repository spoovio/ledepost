import logoUrl from "@/assets/ledepost-logo.svg";
import { cn } from "@/lib/utils";

/** The Ledepost wordmark. Size it with a height class, e.g. "h-4". */
export default function LedepostLogo({ className, decorative = false }: { className?: string; decorative?: boolean }) {
  return (
    <img
      src={logoUrl}
      alt={decorative ? "" : "Ledepost"}
      aria-hidden={decorative || undefined}
      width={692}
      height={135}
      className={cn("w-auto select-none", className)}
      draggable={false}
    />
  );
}
