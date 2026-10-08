import { useEffect, useState } from "react";
import { getAutoTranslateTarget, translateText } from "@/lib/translate";

export default function TranslatedText({ text, className }: { text: string; className?: string }) {
  const [out, setOut] = useState(text);

  useEffect(() => {
    setOut(text);
    const target = getAutoTranslateTarget();
    if (!target) return;
    let cancelled = false;
    translateText(text, target)
      .then((t) => {
        if (!cancelled) setOut(t);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [text]);

  return <span className={className}>{out}</span>;
}
