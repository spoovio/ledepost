import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, Lock, Share2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePublicProfile } from "@/hooks/usePublicProfile";
import { useMustReads } from "@/hooks/useMustReads";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import MustReadManager from "@/components/MustReadManager";
import PublicProfileForm, { shareProfileLink } from "@/components/PublicProfileSettings";

export default function MustReadPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { profile } = usePublicProfile();
  const { items } = useMustReads();
  const [editingProfile, setEditingProfile] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/auth?redirect=/must-read", { replace: true });
  }, [user, loading, navigate]);

  if (!user) return null;
  const isPublic = !!profile?.is_public;

  return (
    <div className="min-h-screen pb-24 pt-4 lg:pt-20 px-4 max-w-lg mx-auto">
      <Link to="/profile" className="inline-flex items-center gap-1 text-sm text-muted-foreground mb-5">
        <ArrowLeft className="w-4 h-4" /> Profile
      </Link>

      <h1 className="font-heading font-bold text-2xl">My Must-Read list</h1>
      <p className="text-sm text-muted-foreground mt-1">
        The stories you'd recommend to anyone. {items.length > 0 && `${items.length} of 50.`}
      </p>

      <div className="mt-4 mb-6 rounded-lg border border-border bg-card p-3 flex items-center gap-3">
        {isPublic ? (
          <>
            <Eye className="w-4 h-4 text-primary shrink-0" />
            <p className="text-xs text-muted-foreground flex-1">
              Public at <span className="text-foreground">ledepost.com/u/{profile!.username}</span>
            </p>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => shareProfileLink(profile!.username, profile!.display_name)}>
              <Share2 className="w-3.5 h-3.5" /> Share
            </Button>
          </>
        ) : (
          <>
            <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
            <p className="text-xs text-muted-foreground flex-1">Only you can see this list right now.</p>
            <Button size="sm" variant="outline" onClick={() => setEditingProfile(true)}>
              Make it public
            </Button>
          </>
        )}
      </div>

      <MustReadManager />

      <Dialog open={editingProfile} onOpenChange={setEditingProfile}>
        <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Public profile</DialogTitle>
          </DialogHeader>
          <PublicProfileForm startPublic onDone={() => setEditingProfile(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
