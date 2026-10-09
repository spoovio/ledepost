import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { translateText } from "@/lib/translate";
import { useIsDesktop } from "@/hooks/use-mobile";
import { OPEN_WELCOME_EVENT, dismissPrototypeBanner } from "@/components/PrototypeBanner";

const STORAGE_KEY = "ledepost-welcome-seen-v1";

const TITLE_EN = "Welcome to Ledepost";
const BODY_EN = [
  "This app is currently in beta.",
  "Sign-ups are capped at 100 readers. Once we hit the limit, new visitors can keep browsing the app as logged-out users.",
  "Whether you are logged in or not, we'd love to hear your feedback — tap the feedback link in the About page anytime.",
].join("\n\n");

const LANGUAGES: { code: string; label: string }[] = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
  { code: "pt", label: "Português" },
  { code: "nl", label: "Nederlands" },
  { code: "el", label: "Ελληνικά" },
  { code: "cs", label: "Čeština" },
  { code: "pl", label: "Polski" },
  { code: "ro", label: "Română" },
  { code: "hu", label: "Magyar" },
  { code: "sv", label: "Svenska" },
  { code: "tr", label: "Türkçe" },
  { code: "uk", label: "Українська" },
  { code: "ar", label: "العربية" },
];

export default function WelcomeModal() {
  const isDesktop = useIsDesktop();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState("en");
  const [title, setTitle] = useState(TITLE_EN);
  const [body, setBody] = useState(BODY_EN);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // On mobile, keep auto-open first-visit behavior. On desktop the banner
    // handles the prototype notice, so don't auto-open.
    if (isDesktop === false && !localStorage.getItem(STORAGE_KEY)) setOpen(true);
    const onOpen = () => {
      dismissPrototypeBanner();
      setOpen(true);
    };
    window.addEventListener(OPEN_WELCOME_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_WELCOME_EVENT, onOpen);
  }, [isDesktop]);


  useEffect(() => {
    let cancelled = false;
    if (lang === "en") {
      setTitle(TITLE_EN);
      setBody(BODY_EN);
      return;
    }
    setLoading(true);
    Promise.all([translateText(TITLE_EN, lang), translateText(BODY_EN, lang)])
      .then(([t, b]) => {
        if (cancelled) return;
        setTitle(t);
        setBody(b);
      })
      .catch(() => {})
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [lang]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) localStorage.setItem(STORAGE_KEY, "1");
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="whitespace-pre-line pt-2 text-sm leading-relaxed">
            {loading ? "…" : body}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-3 pt-2">
          <Select value={lang} onValueChange={setLang}>
            <SelectTrigger className="w-[150px]" aria-label="Language">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l.code} value={l.code}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => handleOpenChange(false)}>Got it</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
