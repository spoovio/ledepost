import { useUserData } from "@/hooks/useUserData";
import { useFeedData } from "@/hooks/useFeedData";
import { Link, useNavigate } from "react-router-dom";
import { Bookmark, Heart, LogOut, User as UserIcon, Languages, Star, Globe2, Eye, Lock, ChevronRight, Newspaper } from "lucide-react";
import { useSortPreference } from "@/hooks/useSortPreference";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import PublicProfileForm from "@/components/PublicProfileSettings";
import { usePublicProfile } from "@/hooks/usePublicProfile";
import { useMustReads } from "@/hooks/useMustReads";
import TransferNewsroom, { newsroomDomain as newsroomDomainOf } from "@/components/TransferNewsroom";
import DeleteAccount from "@/components/DeleteAccount";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
  { value: "fr", label: "Français" },
  { value: "de", label: "Deutsch" },
  { value: "el", label: "Ελληνικά" },
  { value: "ar", label: "العربية" },
  { value: "zh", label: "中文" },
  { value: "pt", label: "Português" },
  { value: "ru", label: "Русский" },
];

const AUTO_TRANSLATE_NOTE: Record<string, string> = {
  en: "Show feed and summaries in this language by default. When off, content appears in the original and you can translate manually.",
  es: "Mostrar el feed y los resúmenes en este idioma de forma predeterminada. Si está desactivado, el contenido aparece en el idioma original y puedes traducirlo manualmente.",
  fr: "Afficher le fil et les résumés dans cette langue par défaut. Si désactivé, le contenu apparaît dans la langue d'origine et vous pouvez le traduire manuellement.",
  de: "Feed und Zusammenfassungen standardmäßig in dieser Sprache anzeigen. Wenn deaktiviert, erscheinen die Inhalte in der Originalsprache und du kannst sie manuell übersetzen.",
  el: "Εμφάνιση της ροής και των περιλήψεων σε αυτή τη γλώσσα από προεπιλογή. Όταν είναι απενεργοποιημένο, το περιεχόμενο εμφανίζεται στην πρωτότυπη γλώσσα και μπορείς να το μεταφράσεις χειροκίνητα.",
  ar: "عرض الموجز والملخصات بهذه اللغة افتراضيًا. عند إيقاف التشغيل، يظهر المحتوى بلغته الأصلية ويمكنك ترجمته يدويًا.",
  zh: "默认以此语言显示信息流和摘要。关闭时，内容将以原始语言显示，您可以手动翻译。",
  pt: "Mostrar o feed e os resumos neste idioma por padrão. Quando desativado, o conteúdo aparece no idioma original e você pode traduzi-lo manualmente.",
  ru: "Показывать ленту и сводки на этом языке по умолчанию. Если отключено, содержимое отображается на языке оригинала, и вы можете перевести его вручную.",
};

export default function ProfilePage() {
  const userData = useUserData();
  const { newsrooms, stories } = useFeedData();
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const [language, setLanguage] = useState(() => localStorage.getItem("investigator-language") || "en");
  const [autoTranslate, setAutoTranslate] = useState(
    () => localStorage.getItem("investigator-auto-translate") === "true"
  );
  const updateLanguage = (v: string) => {
    setLanguage(v);
    localStorage.setItem("investigator-language", v);
  };
  const updateAutoTranslate = (v: boolean) => {
    setAutoTranslate(v);
    localStorage.setItem("investigator-auto-translate", String(v));
  };
  const [sortMode, setSortMode] = useSortPreference();
  const { profile: publicProfile } = usePublicProfile();
  const { items: mustReadItems } = useMustReads();
  const mustReadCount = mustReadItems.length;
  const [openDialog, setOpenDialog] = useState<"public" | "reading" | "account" | "transfer" | "delete" | null>(null);

  const [fullName, setFullName] = useState("");
  const [savedName, setSavedName] = useState("");
  const [emailInput, setEmailInput] = useState(user?.email ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [ownedNewsroom, setOwnedNewsroom] = useState<{ id: string; name: string; website: string | null; pending_website?: string | null } | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth", { replace: true });
    }
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (!user) return;
    setEmailInput(user.email ?? "");
    supabase
      .from("profiles")
      .select("full_name")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setFullName(data?.full_name ?? "");
        setSavedName(data?.full_name ?? "");
      });
    supabase
      .from("newsroom_members")
      .select("newsroom_id, newsrooms(id, name, website, pending_website)")
      .eq("user_id", user.id)
      .eq("is_owner", true)
      .maybeSingle()
      .then(({ data }) => {
        const nr = (data as { newsrooms: { id: string; name: string; website: string | null; pending_website: string | null } | null } | null)?.newsrooms;
        if (nr) setOwnedNewsroom(nr);
      });
  }, [user]);

  const newsroomDomain = (() => {
    if (!ownedNewsroom?.website) return null;
    try {
      return new URL(ownedNewsroom.website).hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      return null;
    }
  })();

  // While a newsroom is moving to a new website, the owner may switch to an email on the new domain.
  const pendingDomain = newsroomDomainOf(ownedNewsroom?.pending_website ?? null);
  const allowedDomains = [newsroomDomain, pendingDomain].filter(Boolean) as string[];
  const emailDomain = emailInput.split("@")[1]?.toLowerCase() ?? "";
  const emailDomainOk =
    allowedDomains.length === 0 ||
    (!!emailDomain && allowedDomains.some((d) => emailDomain === d || emailDomain.endsWith("." + d)));
  const nameChanged = fullName.trim() !== (savedName ?? "").trim();
  const emailChanged = !!user && emailInput.trim().toLowerCase() !== (user.email ?? "").toLowerCase();

  const saveName = async () => {
    if (!user || !nameChanged) return;
    setSavingProfile(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim() || null })
      .eq("user_id", user.id);
    setSavingProfile(false);
    if (error) return toast.error(error.message);
    setSavedName(fullName.trim());
    toast.success("Name updated");
  };

  const saveEmail = async () => {
    if (!user || !emailChanged) return;
    if (!emailDomainOk) {
      toast.error(`Email must be on @${allowedDomains.join(" or @")}`);
      return;
    }
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser({ email: emailInput.trim() });
    setSavingEmail(false);
    if (error) return toast.error(error.message);
    toast.success("Confirmation link sent to the new email address");
  };

  const followingCount = newsrooms.filter((n) => userData.isFollowing(n.id)).length;
  const bookmarkedCount = stories.filter((s) => userData.isBookmarked(s.id)).length;

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  const publicName = publicProfile?.display_name || savedName || "Your profile";
  const languageLabel = LANGUAGES.find((l) => l.value === language)?.label ?? "English";

  return (
    <div className="min-h-screen pb-24 pt-6 lg:pt-24 px-4 max-w-lg mx-auto">
      {/* Who you are */}
      <header className="flex items-center gap-4">
        <div
          aria-hidden="true"
          className="w-14 h-14 rounded-full bg-primary/15 text-primary flex items-center justify-center font-heading text-xl font-semibold shrink-0"
        >
          {initials(publicName)}
        </div>
        <div className="min-w-0">
          <h1 className="font-heading font-bold text-xl truncate">{publicName}</h1>
          {publicProfile?.is_public ? (
            <Link to={`/u/${publicProfile.username}`} className="text-xs text-primary hover:underline inline-flex items-center gap-1">
              <Eye className="w-3 h-3" /> Public · ledepost.com/u/{publicProfile.username}
            </Link>
          ) : (
            <button onClick={() => setOpenDialog("public")} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
              <Lock className="w-3 h-3" /> Private profile · Make public
            </button>
          )}
        </div>
      </header>

      {/* Your reading */}
      <div className="grid grid-cols-3 gap-2 mt-6">
        <StatTile icon={Heart} value={followingCount} label="Following" onClick={() => navigate("/saved")} />
        <StatTile icon={Bookmark} value={bookmarkedCount} label="Saved" onClick={() => navigate("/saved")} />
        <StatTile icon={Star} value={mustReadCount} label="Must-Read" onClick={() => navigate("/must-read")} />
      </div>

      {/* Menu */}
      <nav aria-label="Profile settings" className="mt-6 rounded-lg border border-border bg-card divide-y divide-border overflow-hidden">
        <MenuRow icon={Star} label="My Must-Read list" value={mustReadCount ? `${mustReadCount} ${mustReadCount === 1 ? "story" : "stories"}` : "Empty"} onClick={() => navigate("/must-read")} />
        <MenuRow icon={Globe2} label="Public profile" value={publicProfile?.is_public ? "On" : "Off"} onClick={() => setOpenDialog("public")} />
        <MenuRow icon={Languages} label="Reading preferences" value={`${languageLabel} · ${sortMode === "random" ? "Random" : "Newest"}`} onClick={() => setOpenDialog("reading")} />
        <MenuRow icon={UserIcon} label="Account" value={user.email ?? ""} onClick={() => setOpenDialog("account")} />
      </nav>

      <nav aria-label="For newsrooms" className="mt-4 rounded-lg border border-border bg-card divide-y divide-border overflow-hidden">
        {ownedNewsroom ? (
          <MenuRow icon={Newspaper} label="Newsroom dashboard" value={ownedNewsroom.name} onClick={() => navigate("/newsroom-admin")} />
        ) : (
          <MenuRow icon={Newspaper} label="Work at a newsroom?" value="Claim it" onClick={() => navigate("/claim")} />
        )}
      </nav>

      <Button variant="ghost" onClick={() => signOut()} className="mt-6 w-full gap-1.5 text-muted-foreground">
        <LogOut className="w-4 h-4" /> Sign out
      </Button>

      {/* Public profile */}
      <Dialog open={openDialog === "public"} onOpenChange={(o) => !o && setOpenDialog(null)}>
        <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Public profile</DialogTitle>
          </DialogHeader>
          <PublicProfileForm startPublic={!publicProfile?.is_public} onDone={() => setOpenDialog(null)} />
        </DialogContent>
      </Dialog>

      {/* Reading preferences */}
      <Dialog open={openDialog === "reading"} onOpenChange={(o) => !o && setOpenDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reading preferences</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            <div>
              <Label htmlFor="pref-lang">Translate stories into</Label>
              <Select value={language} onValueChange={updateLanguage}>
                <SelectTrigger id="pref-lang" className="mt-1.5" aria-label="Translation language">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((lang) => (
                    <SelectItem key={lang.value} value={lang.value}>
                      {lang.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label htmlFor="pref-auto" className="flex items-start justify-between gap-4 rounded-md border border-border p-3 cursor-pointer">
              <span>
                <span className="block text-sm font-medium">Translate automatically</span>
                <span className="block text-xs text-muted-foreground mt-0.5" dir={language === "ar" ? "rtl" : "ltr"}>
                  {AUTO_TRANSLATE_NOTE[language] ?? AUTO_TRANSLATE_NOTE.en}
                </span>
              </span>
              <Switch id="pref-auto" checked={autoTranslate} onCheckedChange={updateAutoTranslate} />
            </label>
            <div>
              <Label htmlFor="pref-order">Feed order</Label>
              <Select value={sortMode} onValueChange={(v) => setSortMode(v as "random" | "newest")}>
                <SelectTrigger id="pref-order" className="mt-1.5" aria-label="Feed order">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest first</SelectItem>
                  <SelectItem value="random">Random</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">Changes are saved automatically.</p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Account */}
      <Dialog open={openDialog === "account"} onOpenChange={(o) => !o && setOpenDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Account</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            <div>
              <Label htmlFor="acc-name">Your name</Label>
              <p className="text-xs text-muted-foreground">Private. Used in emails from Ledepost.</p>
              <div className="flex gap-2 mt-1.5">
                <Input id="acc-name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your name" maxLength={100} />
                <Button onClick={saveName} disabled={!nameChanged || savingProfile}>
                  {savingProfile ? "Saving…" : "Save"}
                </Button>
              </div>
            </div>
            <div>
              <Label htmlFor="acc-email">Email</Label>
              <div className="flex gap-2 mt-1.5">
                <Input id="acc-email" type="email" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} />
                <Button onClick={saveEmail} disabled={!emailChanged || savingEmail || !emailDomainOk}>
                  {savingEmail ? "Saving…" : "Save"}
                </Button>
              </div>
              {newsroomDomain && (
                <p className={`text-xs mt-1 ${emailChanged && !emailDomainOk ? "text-destructive" : "text-muted-foreground"}`}>
                  Your account is linked to {ownedNewsroom?.name}. Email must use @{newsroomDomain}
                  {pendingDomain ? ` or, to finish the website move, @${pendingDomain}` : ""}.
                </p>
              )}
              {emailChanged && emailDomainOk && (
                <p className="text-xs text-muted-foreground mt-1">We'll send a confirmation link to the new address.</p>
              )}
            </div>

            {ownedNewsroom && (
              <div className="pt-4 border-t border-border">
                <div className="text-sm font-medium">Your newsroom</div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  You manage {ownedNewsroom.name}. You can hand it over to a colleague at any time.
                </p>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => setOpenDialog("transfer")}>
                  Transfer to a colleague
                </Button>
              </div>
            )}

            <div className="pt-4 border-t border-border">
              <div className="text-sm font-medium">Delete account</div>
              <p className="text-xs text-muted-foreground mt-0.5">Permanently remove your account and everything in it.</p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2 -ml-3 text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => setOpenDialog("delete")}
              >
                Delete my account…
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Transfer newsroom (owners only) */}
      {ownedNewsroom && (
        <Dialog open={openDialog === "transfer"} onOpenChange={(o) => !o && setOpenDialog(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Transfer {ownedNewsroom.name}</DialogTitle>
            </DialogHeader>
            <TransferNewsroom
              newsroom={ownedNewsroom}
              onCancel={() => setOpenDialog("account")}
              onDone={() => {
                setOwnedNewsroom(null);
                setOpenDialog(null);
              }}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Delete account */}
      <Dialog open={openDialog === "delete"} onOpenChange={(o) => !o && setOpenDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
          </DialogHeader>
          <DeleteAccount
            ownedNewsroom={ownedNewsroom}
            onTransferFirst={() => setOpenDialog("transfer")}
            onCancel={() => setOpenDialog(null)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return (words[0][0] + (words[1]?.[0] ?? "")).toUpperCase();
}

function StatTile({
  icon: Icon,
  value,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  value: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="rounded-lg border border-border bg-card py-3 text-center hover:border-primary transition-colors"
    >
      <Icon className="w-4 h-4 text-primary mx-auto" />
      <div className="font-heading font-bold text-lg mt-1">{value}</div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </button>
  );
}

function MenuRow({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value?: string;
  onClick: () => void;
}) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-secondary/60 transition-colors">
      <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
      <span className="text-sm font-medium flex-1">{label}</span>
      {value && <span className="text-xs text-muted-foreground truncate max-w-[45%]">{value}</span>}
      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
    </button>
  );
}
