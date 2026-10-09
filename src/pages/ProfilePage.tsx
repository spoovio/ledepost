import { useUserData } from "@/hooks/useUserData";
import { useFeedData } from "@/hooks/useFeedData";
import { useNavigate } from "react-router-dom";
import { Bookmark, Heart, Settings, LogOut, Shuffle, User as UserIcon, Languages } from "lucide-react";
import { useSortPreference } from "@/hooks/useSortPreference";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import PublicProfileSettings from "@/components/PublicProfileSettings";
import MustReadManager from "@/components/MustReadManager";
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

  const [fullName, setFullName] = useState("");
  const [savedName, setSavedName] = useState("");
  const [emailInput, setEmailInput] = useState(user?.email ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [ownedNewsroom, setOwnedNewsroom] = useState<{ id: string; name: string; website: string | null } | null>(null);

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
      .select("newsroom_id, newsrooms(id, name, website)")
      .eq("user_id", user.id)
      .eq("is_owner", true)
      .maybeSingle()
      .then(({ data }) => {
        const nr = (data as { newsrooms: { id: string; name: string; website: string | null } | null } | null)?.newsrooms;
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

  const emailDomain = emailInput.split("@")[1]?.toLowerCase() ?? "";
  const emailDomainOk =
    !newsroomDomain || (!!emailDomain && (emailDomain === newsroomDomain || emailDomain.endsWith("." + newsroomDomain)));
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
      toast.error(`Email must be on @${newsroomDomain}`);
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

  return (
    <div className="min-h-screen pb-20 pt-4 lg:pt-20 px-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="min-w-0">
          <h1 className="font-heading font-bold text-xl truncate">{savedName || "My Profile"}</h1>
          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => signOut()} className="gap-1.5">
          <LogOut className="w-4 h-4" /> Sign out
        </Button>
      </div>

      {/* Account */}
      <section className="mb-6">
        <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
          <UserIcon className="w-4 h-4" /> Account
        </h2>
        <div className="bg-card border border-border rounded-lg p-4 space-y-4">
          <div>
            <Label htmlFor="acc-name" className="text-xs">Name</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="acc-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                maxLength={100}
              />
              <Button size="sm" onClick={saveName} disabled={!nameChanged || savingProfile}>
                {savingProfile ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
          <div>
            <Label htmlFor="acc-email" className="text-xs">Email</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="acc-email"
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
              />
              <Button
                size="sm"
                onClick={saveEmail}
                disabled={!emailChanged || savingEmail || !emailDomainOk}
              >
                {savingEmail ? "Saving…" : "Save"}
              </Button>
            </div>
            {newsroomDomain && (
              <p className={`text-xs mt-1 ${emailChanged && !emailDomainOk ? "text-destructive" : "text-muted-foreground"}`}>
                Your account is linked to {ownedNewsroom?.name}. Email must use @{newsroomDomain}.
              </p>
            )}
            {emailChanged && emailDomainOk && (
              <p className="text-xs text-muted-foreground mt-1">
                We'll send a confirmation link to the new address.
              </p>
            )}
          </div>
        </div>
      </section>

      <PublicProfileSettings />
      <MustReadManager />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <button
          onClick={() => navigate("/saved")}
          className="bg-card border border-border rounded-lg p-4 text-center hover:border-primary transition-colors"
        >
          <Heart className="w-5 h-5 text-primary mx-auto mb-1" />
          <span className="font-heading font-bold text-lg">{followingCount}</span>
          <p className="text-xs text-muted-foreground">Following</p>
        </button>
        <button
          onClick={() => navigate("/saved")}
          className="bg-card border border-border rounded-lg p-4 text-center hover:border-primary transition-colors"
        >
          <Bookmark className="w-5 h-5 text-primary mx-auto mb-1" />
          <span className="font-heading font-bold text-lg">{bookmarkedCount}</span>
          <p className="text-xs text-muted-foreground">Bookmarked</p>
        </button>
      </div>

      {/* Settings */}
      <section className="mb-6">
        <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
          <Settings className="w-4 h-4" /> Settings
        </h2>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">Translation Language</span>
            </div>
            <Select value={language} onValueChange={updateLanguage}>
              <SelectTrigger className="w-36 h-8 text-xs bg-secondary border-border" aria-label="Translation language">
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
          <label className="mt-3 flex items-start gap-2 cursor-pointer">
            <Checkbox
              checked={autoTranslate}
              onCheckedChange={(v) => updateAutoTranslate(v === true)}
              className="mt-0.5"
            />
            <span
              className="text-xs text-muted-foreground leading-relaxed"
              dir={language === "ar" ? "rtl" : "ltr"}
            >
              {AUTO_TRANSLATE_NOTE[language] ?? AUTO_TRANSLATE_NOTE.en}
            </span>
          </label>
          <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shuffle className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">Feed Order</span>
            </div>
            <Select value={sortMode} onValueChange={(v) => setSortMode(v as "random" | "newest")}>
              <SelectTrigger className="w-36 h-8 text-xs bg-secondary border-border" aria-label="Feed order">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="random">Random</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>



      <section>
        <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3">
          For newsrooms
        </h2>
        <div className="bg-card border border-border rounded-lg p-4 space-y-2">
          <Button variant="outline" className="w-full" onClick={() => navigate("/newsroom-admin")}>
            Newsroom dashboard
          </Button>
          <Button
            variant="ghost"
            className="w-full text-sm"
            onClick={() => navigate("/claim")}
            disabled={!!ownedNewsroom}
            title={ownedNewsroom ? `You already own ${ownedNewsroom.name}` : undefined}
          >
            {ownedNewsroom ? "Newsroom already claimed" : "Claim a newsroom"}
          </Button>
        </div>
      </section>
    </div>
  );
}
