import { useState } from "react";
import { useApp } from "@/lib/context";
import Avatar from "./Avatar";
import { X, Edit2, LogOut } from "lucide-react";

const PRESET_COLORS = [
  "#0EABF4", "#FF6B6B", "#4ECDC4", "#A855F7",
  "#F59E0B", "#10B981", "#EC4899", "#6366F1",
  "#F97316", "#14B8A6", "#EF4444", "#84CC16",
];

interface Props {
  onClose: () => void;
}

export default function ProfileModal({ onClose }: Props) {
  const { currentUser, session, updateProfile, logout, conversations, messages } = useApp();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(currentUser?.name ?? "");
  const [color, setColor] = useState(currentUser?.colorTheme ?? PRESET_COLORS[0]);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), colorTheme: color });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  const totalSent = Object.values(messages).flat().filter((m) => m.senderId === session?.userId).length;
  const bestStreak = Math.max(0, ...conversations.map((c) => c.streak));

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="bg-[#1e1e1e] rounded-2xl w-full max-w-sm shadow-2xl border border-white/8 overflow-hidden">
        {/* Header */}
        <div className="relative px-6 py-8 text-center" style={{ backgroundColor: color + "22" }}>
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/8 hover:bg-white/12 text-white/60 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex justify-center mb-3">
            <Avatar user={currentUser} size="xl" />
          </div>

          {editing ? (
            <div className="space-y-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full text-center font-bold bg-white/10 rounded-lg px-3 py-1.5 text-white outline-none border border-white/15"
              />
              {/* Color picker */}
              <div className="flex flex-wrap gap-2 justify-center mt-3">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className="w-7 h-7 rounded-full transition-all"
                    style={{
                      backgroundColor: c,
                      outline: color === c ? "2px solid white" : "none",
                      outlineOffset: "2px",
                      transform: color === c ? "scale(1.15)" : "scale(1)",
                    }}
                  />
                ))}
              </div>
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => setEditing(false)}
                  className="flex-1 py-1.5 rounded-lg bg-white/10 text-sm text-white/70 font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 py-1.5 rounded-lg text-white text-sm font-bold disabled:opacity-50"
                  style={{ backgroundColor: color }}
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          ) : (
            <>
              <h2 className="font-black text-xl text-white">{currentUser?.name}</h2>
              <p className="text-white/40 text-sm">@{currentUser?.username}</p>
              <button
                onClick={() => setEditing(true)}
                className="mt-2 p-1.5 rounded-full bg-white/8 hover:bg-white/12 text-white/50 hover:text-white transition-colors"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 divide-x divide-white/8 border-b border-white/8">
          <div className="py-4 text-center">
            <p className="font-black text-xl text-white">{conversations.length}</p>
            <p className="text-xs text-white/40">Friends</p>
          </div>
          <div className="py-4 text-center">
            <p className="font-black text-xl text-white">{totalSent}</p>
            <p className="text-xs text-white/40">Sent</p>
          </div>
          <div className="py-4 text-center">
            <p className="font-black text-xl text-white">{bestStreak > 0 ? `${bestStreak}🔥` : "—"}</p>
            <p className="text-xs text-white/40">Best Streak</p>
          </div>
        </div>

        {/* Sign out */}
        <div className="p-4">
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/8 transition-colors text-sm font-semibold"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
          <p className="text-xs text-center text-white/25 mt-2">
            Same username will restore your account
          </p>
        </div>
      </div>
    </div>
  );
}
