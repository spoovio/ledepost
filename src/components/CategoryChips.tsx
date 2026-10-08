import { useNavigate } from "react-router-dom";
import { CATEGORY_LABELS, type StoryCategory, STORY_CATEGORIES } from "@/lib/categories";
import { cn } from "@/lib/utils";

interface Props {
  categories: string[];
  size?: "sm" | "xs";
  className?: string;
  onNavigate?: () => void;
}

const VALID = new Set<string>(STORY_CATEGORIES);

export default function CategoryChips({ categories, size = "sm", className, onNavigate }: Props) {
  const navigate = useNavigate();
  const list = (categories ?? []).filter((c) => VALID.has(c)) as StoryCategory[];
  if (list.length === 0) return null;
  const base =
    size === "xs"
      ? "text-[9px] px-1.5 py-0.5"
      : "text-[10px] px-2 py-0.5";
  return (
    <div className={cn("flex flex-wrap gap-1", className)}>
      {list.map((c) => (
        <button
          key={c}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onNavigate?.();
            navigate(`/?category=${encodeURIComponent(c)}`);
          }}
          className={cn(
            "tracking-[0.15em] uppercase border border-primary/60 text-primary bg-background/70 backdrop-blur-sm hover:bg-primary hover:text-primary-foreground transition-colors",
            base
          )}
        >
          {CATEGORY_LABELS[c]}
        </button>
      ))}
    </div>
  );
}
