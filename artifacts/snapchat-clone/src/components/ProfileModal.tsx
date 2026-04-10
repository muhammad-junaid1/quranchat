import { useState } from "react";
import { useApp } from "@/lib/context";
import Avatar from "./Avatar";
import { X, Edit2, LogOut } from "lucide-react";
import { generateAvatarColor } from "@/lib/utils";

interface ProfileModalProps {
  onClose: () => void;
}

export default function ProfileModal({ onClose }: ProfileModalProps) {
  const { state, dispatch } = useApp();
  const me = state.currentUser!;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(me.name);
  const [username, setUsername] = useState(me.username);

  function handleSave() {
    if (!name.trim() || !username.trim()) return;
    dispatch({
      type: "SET_USER",
      user: {
        ...me,
        name: name.trim(),
        username: username.toLowerCase().trim(),
        bitmoji: generateAvatarColor(username.trim()),
      },
    });
    setEditing(false);
  }

  function handleLogout() {
    localStorage.clear();
    window.location.reload();
  }

  const conversations = state.conversations;
  const totalMessages = Object.values(state.messages).flat().filter(
    (m) => m.senderId === me.id
  ).length;
  const bestStreak = Math.max(0, ...conversations.map((c) => c.streak));

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="bg-background rounded-2xl w-full max-w-sm shadow-xl overflow-hidden">
        {/* Header */}
        <div className="relative bg-[#FFFC00] px-6 py-8 text-center">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1 rounded-full bg-black/10 hover:bg-black/20 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex justify-center mb-3">
            <Avatar user={me} size="xl" />
          </div>
          {editing ? (
            <div className="space-y-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full text-center font-bold bg-white/50 rounded-lg px-3 py-1.5 text-black outline-none border-2 border-transparent focus:border-black/20"
              />
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-black/50">@</span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  className="w-full text-center pl-6 font-medium bg-white/50 rounded-lg px-3 py-1.5 text-black/80 outline-none border-2 border-transparent focus:border-black/20"
                />
              </div>
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => setEditing(false)}
                  className="flex-1 py-1.5 rounded-lg bg-black/10 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  className="flex-1 py-1.5 rounded-lg bg-black text-[#FFFC00] text-sm font-bold"
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <>
              <h2 className="font-black text-xl text-black">{me.name}</h2>
              <p className="text-black/60 text-sm">@{me.username}</p>
              <button
                onClick={() => setEditing(true)}
                className="mt-2 p-1.5 rounded-full bg-black/10 hover:bg-black/20 transition-colors"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 divide-x divide-border border-b">
          <div className="py-4 text-center">
            <p className="font-black text-xl">{conversations.length}</p>
            <p className="text-xs text-muted-foreground">Friends</p>
          </div>
          <div className="py-4 text-center">
            <p className="font-black text-xl">{totalMessages}</p>
            <p className="text-xs text-muted-foreground">Snaps Sent</p>
          </div>
          <div className="py-4 text-center">
            <p className="font-black text-xl">{bestStreak > 0 ? `${bestStreak}🔥` : "—"}</p>
            <p className="text-xs text-muted-foreground">Best Streak</p>
          </div>
        </div>

        {/* Actions */}
        <div className="p-4">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-destructive/30 text-destructive hover:bg-destructive/5 transition-colors text-sm font-semibold"
          >
            <LogOut className="w-4 h-4" />
            Sign out & Reset
          </button>
          <p className="text-xs text-center text-muted-foreground mt-3">
            This will clear all your chats and data
          </p>
        </div>
      </div>
    </div>
  );
}
