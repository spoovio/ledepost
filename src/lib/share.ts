import { toast } from "sonner";
import { addUtm } from "@/lib/utils";

/** Share a story's publisher link with the system share sheet, or copy it. */
export async function shareStoryLink(title: string, storyUrl: string) {
  const url = addUtm(storyUrl, "ledepost");
  if (!url) {
    toast.error("No publisher link available");
    return;
  }
  try {
    if (navigator.share) {
      await navigator.share({ title, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast.success("Publisher link copied");
  } catch (e) {
    if ((e as DOMException)?.name === "AbortError") return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Publisher link copied");
    } catch {
      toast.error("Could not share link");
    }
  }
}

