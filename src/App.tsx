import { useState, useEffect, useRef } from "react";

interface Ticket {
  id: number;
  ticket: string;
  description: string;
  url: string;
}

const STORAGE_KEY = "sprint_stash_tickets";

export default function App() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [newTicket, setNewTicket] = useState({ ticket: "", description: "", url: "" });
  const [loading, setLoading] = useState(true);
  const [undoStack, setUndoStack] = useState<{ ticket: Ticket; index: number } | null>(null);
  const [undoCountdown, setUndoCountdown] = useState(0);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const dragIdx = useRef<number | null>(null);
  const dragOverIdx = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setTickets(JSON.parse(raw));
    } catch (_) {}
    setLoading(false);
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, []);

  const save = (updated: Ticket[]) => {
    setTickets(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  const add = () => {
    if (!newTicket.ticket.trim()) return;
    save([...tickets, { ...newTicket, id: Date.now() }]);
    setNewTicket({ ticket: "", description: "", url: "" });
  };

  const remove = (id: number, idx: number) => {
    const removed = tickets[idx];
    save(tickets.filter((t) => t.id !== id));
    if (undoTimer.current) { clearTimeout(undoTimer.current); clearInterval(countdownRef.current!); }
    setUndoStack({ ticket: removed, index: idx });
    setUndoCountdown(5);
    countdownRef.current = setInterval(() => {
      setUndoCountdown((c) => { if (c <= 1) { clearInterval(countdownRef.current!); return 0; } return c - 1; });
    }, 1000);
    undoTimer.current = setTimeout(() => { setUndoStack(null); setUndoCountdown(0); }, 5000);
  };

  const undo = () => {
    if (!undoStack) return;
    if (undoTimer.current) clearTimeout(undoTimer.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    const restored = [...tickets];
    restored.splice(undoStack.index, 0, undoStack.ticket);
    save(restored);
    setUndoStack(null);
    setUndoCountdown(0);
  };

  const handleKey = (e: React.KeyboardEvent) => { if (e.key === "Enter") add(); };

  const onDragStart = (i: number) => { dragIdx.current = i; };
  const onDragEnter = (i: number) => { dragOverIdx.current = i; };
  const onDragEnd = () => {
    const from = dragIdx.current, to = dragOverIdx.current;
    if (from === null || to === null || from === to) return;
    const r = [...tickets];
    const [moved] = r.splice(from, 1);
    r.splice(to, 0, moved);
    save(r);
    dragIdx.current = null;
    dragOverIdx.current = null;
  };

  return (
    <div style={{ fontFamily: "sans-serif", padding: "1rem", maxWidth: 720, margin: "0 auto", boxSizing: "border-box" }}>
      <h2 style={{ marginBottom: "1rem", fontSize: "clamp(1.1rem, 4vw, 1.4rem)" }}>🗂 Sprint Stash</h2>

      {undoStack && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", background: "#fff3cd", border: "1px solid #ffc107", borderRadius: 8, padding: "0.6rem 0.8rem", marginBottom: "1rem", flexWrap: "wrap" }}>
          <span style={{ fontSize: 13 }}>🗑 <b>{undoStack.ticket.ticket}</b> removed.</span>
          <button onClick={undo} style={{ padding: "0.35rem 0.9rem", background: "#0052cc", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 13 }}>
            ↩ Undo ({undoCountdown}s)
          </button>
        </div>
      )}

      {loading ? <p style={{ color: "#999" }}>Loading...</p> : (
        <>
          {tickets.length === 0 ? (
            <div style={{ textAlign: "center", padding: "2rem 1rem", color: "#999", border: "1px dashed #ddd", borderRadius: 8, marginBottom: "1rem" }}>
              No tickets yet. Add one below.
            </div>
          ) : (
            <div style={{ marginBottom: "1rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "24px 1fr 1.8fr 36px", gap: "0.5rem", padding: "0.4rem 0.6rem", background: "#f0f0f0", borderRadius: "8px 8px 0 0", fontWeight: 600, fontSize: 13, color: "#555" }}>
                <span></span><span>Ticket</span><span>Description</span><span></span>
              </div>
              {tickets.map((t, i) => (
                <div
                  key={t.id}
                  draggable
                  onDragStart={() => onDragStart(i)}
                  onDragEnter={() => onDragEnter(i)}
                  onDragEnd={onDragEnd}
                  onDragOver={(e) => e.preventDefault()}
                  style={{ display: "grid", gridTemplateColumns: "24px 1fr 1.8fr 36px", gap: "0.5rem", alignItems: "start", padding: "0.65rem 0.6rem", borderBottom: "1px solid #eee", background: "#fff", cursor: "grab" }}
                >
                  <span style={{ color: "#bbb", fontSize: 18, lineHeight: 1, paddingTop: 2, userSelect: "none" }}>⠿</span>
                  <span style={{ fontSize: 14, fontWeight: 500, wordBreak: "break-word" }}>
                    {t.url ? (
                      <a href={t.url} target="_blank" rel="noopener noreferrer" style={{ color: "#0052cc", textDecoration: "none" }}>
                        {t.ticket}
                      </a>
                    ) : t.ticket}
                  </span>
                  <span style={{ fontSize: 13, color: "#444", wordBreak: "break-word" }}>{t.description}</span>
                  <button onClick={() => remove(t.id, i)} style={{ background: "none", border: "none", color: "#ccc", cursor: "pointer", fontSize: 18, padding: 0 }}>✕</button>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <input
              placeholder="Paste Jira URL (auto-fills Ticket ID)"
              value={newTicket.url}
              onChange={(e) => {
                const url = e.target.value;
                const id = url.split("/").filter(Boolean).pop() || "";
                setNewTicket({ ...newTicket, url, ticket: id });
              }}
              onKeyDown={handleKey}
              style={inputStyle}
            />
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <input placeholder="Ticket ID" value={newTicket.ticket} onChange={(e) => setNewTicket({ ...newTicket, ticket: e.target.value })} onKeyDown={handleKey} style={{ ...inputStyle, flex: "0 0 120px" }} />
              <input placeholder="Description" value={newTicket.description} onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })} onKeyDown={handleKey} style={{ ...inputStyle, flex: 1 }} />
            </div>
            <button onClick={add} style={{ padding: "0.65rem", background: "#0052cc", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 15, fontWeight: 600 }}>
              + Add Ticket
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = { padding: "0.6rem 0.75rem", border: "1px solid #ccc", borderRadius: 8, fontSize: 14, width: "100%", boxSizing: "border-box" };