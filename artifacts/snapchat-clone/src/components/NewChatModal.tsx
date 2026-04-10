import { useState, useEffect } from "react";
import { useApp } from "@/lib/context";
import Avatar from "./Avatar";
import { X, Search } from "lucide-react";
import type { ApiUser, ApiConversation } from "@/lib/api";
import { api } from "@/lib/api";

interface Props {
  onClose: () => void;
  onOpen: (conv: ApiConversation) => void;
}

export default function NewChatModal({ onClose, onOpen }: Props) {
  const { session, createConversation } = useApp();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ApiUser[]>([]);
  const [selected, setSelected] = useState<ApiUser[]>([]);
  const [groupName, setGroupName] = useState("");
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!session) return;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const users = await api.users.search(query, session.userId);
        setResults(users);
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query, session?.userId]);

  function toggleUser(user: ApiUser) {
    setSelected((prev) =>
      prev.find((u) => u.id === user.id)
        ? prev.filter((u) => u.id !== user.id)
        : [...prev, user]
    );
  }

  async function handleCreate() {
    if (selected.length === 0 || creating) return;
    setCreating(true);
    try {
      const isGroup = selected.length > 1;
      const name = isGroup ? (groupName.trim() || selected.map((u) => u.name.split(" ")[0]).join(", ")) : undefined;
      const conv = await createConversation(selected.map((u) => u.id), isGroup, name);
      onOpen(conv);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="bg-[#1e1e1e] rounded-2xl w-full max-w-md max-h-[80vh] flex flex-col shadow-2xl border border-white/8">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <h2 className="font-bold text-lg text-white">New Chat</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-white/8 transition-colors text-white/60 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3">
          <div className="flex items-center gap-2 bg-white/8 rounded-full px-3 py-2">
            <Search className="w-4 h-4 text-white/30 flex-shrink-0" />
            <input
              type="text"
              placeholder="Search by name or @username..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-white/30"
              autoFocus
            />
          </div>
        </div>

        {/* Selected chips */}
        {selected.length > 0 && (
          <div className="px-4 pb-2 flex flex-wrap gap-2">
            {selected.map((u) => (
              <button
                key={u.id}
                onClick={() => toggleUser(u)}
                className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border border-white/15 text-white"
                style={{ backgroundColor: u.colorTheme + "22" }}
              >
                <span style={{ color: u.colorTheme }}>{u.name.split(" ")[0]}</span>
                <X className="w-3 h-3 text-white/50" />
              </button>
            ))}
          </div>
        )}

        {/* Group name input */}
        {selected.length > 1 && (
          <div className="px-4 pb-3">
            <input
              type="text"
              placeholder="Group name (optional)"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full bg-white/8 rounded-full px-4 py-2 text-sm text-white outline-none placeholder:text-white/30"
            />
          </div>
        )}

        {/* Results */}
        <div className="flex-1 overflow-y-auto">
          {loading && results.length === 0 && (
            <div className="py-8 text-center text-white/30 text-sm">Searching...</div>
          )}
          {!loading && results.length === 0 && (
            <div className="py-8 text-center text-white/30 text-sm">
              {query ? "No users found" : "No other users yet — share your username!"}
            </div>
          )}
          {results.map((user) => {
            const isSelected = !!selected.find((u) => u.id === user.id);
            return (
              <button
                key={user.id}
                onClick={() => toggleUser(user)}
                className="w-full flex items-center gap-3 px-5 py-3 hover:bg-white/5 transition-colors"
              >
                <Avatar user={user} size="md" />
                <div className="flex-1 text-left">
                  <p className="font-semibold text-sm text-white">{user.name}</p>
                  <p className="text-xs text-white/40">@{user.username}</p>
                </div>
                <div
                  className={cn("w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors", isSelected ? "border-white bg-white" : "border-white/20")}
                >
                  {isSelected && <div className="w-2 h-2 bg-black rounded-full" />}
                </div>
              </button>
            );
          })}
        </div>

        {/* Create button */}
        {selected.length > 0 && (
          <div className="p-4 border-t border-white/8">
            <button
              onClick={handleCreate}
              disabled={creating}
              className="w-full py-3 rounded-xl bg-white text-black font-bold hover:bg-white/90 transition-colors disabled:opacity-50"
            >
              {creating ? "Starting..." : selected.length === 1
                ? `Chat with ${selected[0].name.split(" ")[0]}`
                : `Create Group (${selected.length} people)`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function cn(...classes: (string | false | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
