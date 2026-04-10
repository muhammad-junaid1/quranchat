import { useState } from "react";
import { useApp } from "@/lib/context";

const PRESET_COLORS = [
  "#0EABF4", "#FF6B6B", "#4ECDC4", "#A855F7",
  "#F59E0B", "#10B981", "#EC4899", "#6366F1",
  "#F97316", "#14B8A6", "#EF4444", "#84CC16",
];

export default function Onboarding() {
  const { login, isLoading, error } = useApp();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [localError, setLocalError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setLocalError("Please enter your name"); return; }
    if (!username.trim()) { setLocalError("Please enter a username"); return; }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      setLocalError("Only letters, numbers, and underscores");
      return;
    }
    setLocalError("");
    try {
      await login(name.trim(), username.toLowerCase().trim(), color);
    } catch (e: unknown) {
      setLocalError((e as Error).message || "Something went wrong");
    }
  }

  return (
    <div className="min-h-screen bg-[#0d0d0d] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">
        {/* Logo area */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-4 border border-white/10">
            <span
              className="text-3xl"
              style={{ fontFamily: "'Amiri', serif", color: "white", lineHeight: 1 }}
              dir="rtl"
            >
              آيات
            </span>
          </div>
          <h1 className="text-3xl font-black text-center text-white mb-1">Ayat</h1>
          <p className="text-center text-white/40 text-sm">Share Quran verses with those you love.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Color Picker */}
          <div>
            <p className="text-xs text-white/40 font-semibold uppercase tracking-widest mb-2 ml-1">
              Your Color
            </p>
            <div className="flex flex-wrap gap-2.5">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className="w-8 h-8 rounded-full transition-all duration-150"
                  style={{
                    backgroundColor: c,
                    outline: color === c ? `3px solid white` : "none",
                    outlineOffset: "2px",
                    transform: color === c ? "scale(1.15)" : "scale(1)",
                  }}
                />
              ))}
            </div>
            <div className="mt-3 flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm"
                style={{ backgroundColor: color }}
              >
                {name ? name.trim()[0]?.toUpperCase() || "?" : "?"}
              </div>
              <span className="text-white/50 text-sm">
                {name.trim() || "Your Name"} · @{username.trim() || "username"}
              </span>
            </div>
          </div>

          <input
            type="text"
            placeholder="Your Name"
            value={name}
            onChange={(e) => { setName(e.target.value); setLocalError(""); }}
            className="w-full px-4 py-3.5 rounded-xl text-white placeholder:text-white/30 font-medium text-base outline-none border border-white/10 focus:border-white/30 transition-all"
            style={{ backgroundColor: "rgba(255,255,255,0.07)" }}
            autoFocus
            maxLength={40}
          />
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 font-medium">@</span>
            <input
              type="text"
              placeholder="username"
              value={username}
              onChange={(e) => { setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "")); setLocalError(""); }}
              className="w-full pl-8 pr-4 py-3.5 rounded-xl text-white placeholder:text-white/30 font-medium text-base outline-none border border-white/10 focus:border-white/30 transition-all"
              style={{ backgroundColor: "rgba(255,255,255,0.07)" }}
              maxLength={30}
            />
          </div>

          {(localError || error) && (
            <p className="text-red-400 text-sm text-center font-medium">{localError || error}</p>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-4 rounded-xl font-black text-base tracking-wide transition-all active:scale-[0.98] disabled:opacity-50 text-white"
            style={{ backgroundColor: color }}
          >
            {isLoading ? "Setting up..." : "Get Started"}
          </button>
        </form>

        <p className="mt-5 text-xs text-center text-white/25">
          Same username = sign back in to your account
        </p>
      </div>
    </div>
  );
}
