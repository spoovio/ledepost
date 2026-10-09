import { useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useMustReads, MUST_READ_NOTE_MAX, type MustRead } from "@/hooks/useMustReads";
import { cleanTitle } from "@/hooks/useFeedData";
import { addUtm } from "@/lib/utils";

function Row({
  item,
  index,
  first,
  last,
  onMove,
  onRemove,
  onSaveNote,
}: {
  item: MustRead;
  index: number;
  first: boolean;
  last: boolean;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  onSaveNote: (note: string) => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(item.note ?? "");
  const title = cleanTitle(item.title);

  return (
    <li className="py-4 border-b border-border flex gap-3">
      <span className="font-heading text-lg font-semibold text-primary/80 w-6 shrink-0 tabular-nums">{index + 1}</span>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground">{item.newsroom_name}</div>
        <a
          href={addUtm(item.url, "ledepost")}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-semibold leading-snug hover:text-primary"
        >
          {title}
          <ExternalLink className="inline w-3 h-3 ml-1 -mt-0.5 opacity-60" />
        </a>

        {editing ? (
          <div className="mt-2 space-y-2">
            <Textarea
              autoFocus
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={MUST_READ_NOTE_MAX}
              rows={3}
              placeholder="Why should people read this?"
              aria-label={`Your note on ${title}`}
              className="text-sm"
            />
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={async () => {
                  await onSaveNote(note);
                  setEditing(false);
                }}
              >
                Save note
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setNote(item.note ?? "");
                  setEditing(false);
                }}
              >
                Cancel
              </Button>
              <span className="ml-auto text-[11px] text-muted-foreground">
                {note.length}/{MUST_READ_NOTE_MAX}
              </span>
            </div>
          </div>
        ) : item.note ? (
          <button
            onClick={() => setEditing(true)}
            className="mt-2 block text-left border-l-2 border-primary pl-3 text-sm italic text-foreground/90 hover:text-foreground"
            title="Edit note"
          >
            {item.note}
          </button>
        ) : (
          <button onClick={() => setEditing(true)} className="mt-1.5 text-xs text-primary hover:underline">
            + Add a note
          </button>
        )}
      </div>
      <div className="flex flex-col items-center shrink-0 -mr-2">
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
          aria-label={`Remove ${title} from your Must-Read list`}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </li>
  );
}

export default function MustReadManager() {
  const { items, isLoading, move, remove, saveNote } = useMustReads();

  if (isLoading) return null;

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        <Star className="w-6 h-6 mx-auto mb-2 text-primary" />
        Your list is empty. Tap the <Star className="inline w-3.5 h-3.5 -mt-0.5" /> star on any story to add it here.
      </div>
    );
  }

  return (
    <ol className="border-t border-border">
      {items.map((m, i) => (
        <Row
          key={m.id}
          item={m}
          index={i}
          first={i === 0}
          last={i === items.length - 1}
          onMove={(d) => move(m.id, d)}
          onRemove={() => remove(m.id)}
          onSaveNote={(n) => saveNote(m.id, n)}
        />
      ))}
    </ol>
  );
}
