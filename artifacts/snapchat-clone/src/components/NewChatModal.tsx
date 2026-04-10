import { useState } from "react";
import { useApp } from "@/lib/context";
import { generateId } from "@/lib/utils";
import Avatar from "./Avatar";
import { X, Search, Plus } from "lucide-react";
import type { User } from "@/lib/store";

interface NewChatModalProps {
  onClose: () => void;
  onOpen: (convId: string) => void;
}

export default function NewChatModal({ onClose, onOpen }: NewChatModalProps) {
  const { state, dispatch } = useApp();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<User[]>([]);
  const [groupName, setGroupName] = useState("");

  const me = state.currentUser!;
  const allUsers = state.users.filter((u) => u.id !== me.id);
  const filtered = allUsers.filter(
    (u) =>
      u.name.toLowerCase().includes(query.toLowerCase()) ||
      u.username.toLowerCase().includes(query.toLowerCase())
  );

  function toggleUser(user: User) {
    setSelected((prev) =>
      prev.find((u) => u.id === user.id)
        ? prev.filter((u) => u.id !== user.id)
        : [...prev, user]
    );
  }

  function handleCreate() {
    if (selected.length === 0) return;
    const isGroup = selected.length > 1;
    const id = generateId();
    const convName = isGroup ? (groupName.trim() || selected.map((u) => u.name.split(" ")[0]).join(", ")) : undefined;
    dispatch({
      type: "CREATE_CONVERSATION",
      conversation: {
        id,
        isGroup,
        name: convName,
        participantIds: [me.id, ...selected.map((u) => u.id)],
        lastActivity: Date.now(),
        streak: 0,
        unread: false,
      },
    });
    onOpen(id);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="bg-background rounded-2xl w-full max-w-md max-h-[80vh] flex flex-col shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h2 className="font-bold text-lg">New Chat</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-accent transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3">
          <div className="flex items-center gap-2 bg-secondary rounded-full px-3 py-2">
            <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <input
              type="text"
              placeholder="Search friends..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-transparent outline-none text-sm"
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
                className="flex items-center gap-1 bg-[#0EABF4]/10 text-[#0EABF4] text-xs font-semibold px-2 py-1 rounded-full"
              >
                {u.name.split(" ")[0]}
                <X className="w-3 h-3" />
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
              className="w-full bg-secondary rounded-full px-4 py-2 text-sm outline-none"
            />
          </div>
        )}

        {/* User list */}
        <div className="flex-1 overflow-y-auto">
          {filtered.map((user) => {
            const isSelected = !!selected.find((u) => u.id === user.id);
            return (
              <button
                key={user.id}
                onClick={() => toggleUser(user)}
                className="w-full flex items-center gap-3 px-5 py-3 hover:bg-accent/50 transition-colors"
              >
                <Avatar user={user} size="md" showOnline />
                <div className="flex-1 text-left">
                  <p className="font-semibold text-sm">{user.name}</p>
                  <p className="text-xs text-muted-foreground">@{user.username}</p>
                </div>
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                    isSelected
                      ? "border-[#0EABF4] bg-[#0EABF4]"
                      : "border-border"
                  }`}
                >
                  {isSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="py-8 text-center text-muted-foreground text-sm">
              No friends found
            </div>
          )}
        </div>

        {/* Create button */}
        {selected.length > 0 && (
          <div className="p-4 border-t">
            <button
              onClick={handleCreate}
              className="w-full py-3 rounded-xl bg-[#0EABF4] text-white font-bold hover:bg-[#0EABF4]/90 transition-colors"
            >
              {selected.length === 1
                ? `Chat with ${selected[0].name.split(" ")[0]}`
                : `Create Group (${selected.length})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
