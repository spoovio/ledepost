import { useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useMustReads, MUST_READ_NOTE_MAX, type MustRead } from "@/hooks/useMustReads";
import { cleanTitle } from "@/hooks/useFeedData";
import { addUtm } from "@/lib/utils";

function Row({
  item,
  first,
  last,
  onMove,
  onRemove,
  onSaveNote,
}: {
  item: MustRead;
  first: boolean;
  last: boolean;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  onSaveNote: (note: string) => void;
}) {
  const [note, setNote] = useState(item.note ?? "");
  const noteChanged = note.trim() !== (item.note ?? "");

  return (
    <li className="p-3 rounded border border-border space-y-2">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground">{item.newsroom_name}</div>
          <a
            href={addUtm(item.url, "ledepost")}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-semibold leading-snug hover:text-primary inline-flex gap-1"
          >
            {cleanTitle(item.title)}
            <ExternalLink className="w-3 h-3 shrink-0 mt-1 opacity-60" />
          </a>
        </div>
        <div className="flex items-center shrink-0">
          <Button size="icon" variant="ghost" className="h-8 w-8" disabled={first} onClick={() => onMove(-1)} aria-label="Move up">
            <ArrowUp className="w-4 h-4" />
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" disabled={last} onClick={() => onMove(1)} aria-label="Move down">
            <ArrowDown className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-muted-foreground hover:text-destructive"
            onClick={onRemove}
            aria-label="Remove from Must-Read list"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>
      <Textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={MUST_READ_NOTE_MAX}
        rows={2}
        placeholder="Why should people read this? (optional)"
        aria-label={`Your note on ${cleanTitle(item.title)}`}
        className="text-sm"
      />
      {noteChanged && (
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-muted-foreground">
            {note.length}/{MUST_READ_NOTE_MAX}
          </span>
          <Button size="sm" onClick={() => onSaveNote(note)}>
            Save note
          </Button>
        </div>
      )}
    </li>
  );
}

export default function MustReadManager() {
  const { items, isLoading, move, remove, saveNote } = useMustReads();

  return (
    <section className="mb-6">
      <h2 className="font-heading font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
        <Star className="w-4 h-4" /> My Must-Read list ({items.length})
      </h2>
      {isLoading ? null : items.length === 0 ? (
        <div className="bg-card border border-border rounded-lg p-4 text-sm text-muted-foreground">
          Tap the <Star className="inline w-3.5 h-3.5 -mt-0.5" /> star on any story to add it here. Your Must-Read list
          appears on your public profile, with a note from you on each story if you like.
        </div>
      ) : (
        <ol className="space-y-2">
          {items.map((m, i) => (
            <Row
              key={m.id}
              item={m}
              first={i === 0}
              last={i === items.length - 1}
              onMove={(d) => move(m.id, d)}
              onRemove={() => remove(m.id)}
              onSaveNote={(n) => saveNote(m.id, n)}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
