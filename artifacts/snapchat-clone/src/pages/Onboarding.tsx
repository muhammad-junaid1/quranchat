import { useState } from "react";
import { useApp } from "@/lib/context";
import AyatLogo from "@/components/AyatLogo";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";

const PRESET_COLORS = [
  "#0EABF4", "#FF6B6B", "#4ECDC4", "#A855F7",
  "#F59E0B", "#10B981", "#EC4899", "#6366F1",
  "#F97316", "#14B8A6", "#EF4444", "#84CC16",
];

type Step = "identity" | "color" | "welcome";

export default function Onboarding() {
  const { login, isLoading, error } = useApp();
  const [step, setStep] = useState<Step>("identity");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [localError, setLocalError] = useState("");

  function handleIdentityNext(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setLocalError("Please enter your name"); return; }
    if (!username.trim()) { setLocalError("Please enter a username"); return; }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      setLocalError("Only letters, numbers, and underscores");
      return;
    }
    setLocalError("");
    setStep("color");
  }

  function handleColorNext() {
    setStep("welcome");
  }

  async function handleStart() {
    setLocalError("");
    try {
      await login(name.trim(), username.toLowerCase().trim(), color);
    } catch (e: unknown) {
      setLocalError((e as Error).message || "Something went wrong");
      setStep("identity");
    }
  }

  return (
    <div className="min-h-screen bg-[#0d0d0d] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">

        {/* Logo — always visible */}
        <div className="flex flex-col items-center mb-8">
          <AyatLogo size={72} className="mb-3 drop-shadow-lg" />
          <h1 className="text-2xl font-black text-white">Ayat</h1>
          <p className="text-amber-400/50 text-base mt-0.5" style={{ fontFamily: "'Amiri', serif" }} dir="rtl">آيات</p>
        </div>

        {/* Step dots */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {(["identity", "color", "welcome"] as Step[]).map((s, i) => (
            <div key={s} className={cn("h-1.5 rounded-full transition-all duration-300", step === s ? "w-6 bg-emerald-400" : (["identity", "color", "welcome"].indexOf(step) > i ? "w-1.5 bg-emerald-700" : "w-1.5 bg-white/15"))} />
          ))}
        </div>

        {/* ---- STEP 1: Identity ---- */}
        {step === "identity" && (
          <form onSubmit={handleIdentityNext} className="space-y-4 animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div>
              <p className="text-white font-bold text-lg mb-1">What's your name?</p>
              <p className="text-white/35 text-sm mb-5">Others will see this in chats and stories.</p>
            </div>

            <input
              type="text"
              placeholder="Your full name"
              value={name}
              onChange={(e) => { setName(e.target.value); setLocalError(""); }}
              className="w-full px-4 py-3.5 rounded-xl text-white placeholder:text-white/25 font-medium text-base outline-none border border-white/10 focus:border-white/30 bg-white/7 transition-all"
              autoFocus
              maxLength={40}
            />

            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 font-medium select-none">@</span>
              <input
                type="text"
                placeholder="username"
                value={username}
                onChange={(e) => { setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "")); setLocalError(""); }}
                className="w-full pl-8 pr-4 py-3.5 rounded-xl text-white placeholder:text-white/25 font-medium text-base outline-none border border-white/10 focus:border-white/30 bg-white/7 transition-all"
                maxLength={30}
              />
            </div>

            {localError && <p className="text-red-400 text-sm text-center">{localError}</p>}

            <button type="submit"
              className="w-full py-4 rounded-xl font-black text-base text-white bg-emerald-700 hover:bg-emerald-600 transition-colors flex items-center justify-center gap-2 active:scale-[0.98]">
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* ---- STEP 2: Color ---- */}
        {step === "color" && (
          <div className="animate-in fade-in slide-in-from-bottom-3 duration-300 space-y-5">
            <div>
              <p className="text-white font-bold text-lg mb-1">Pick your color</p>
              <p className="text-white/35 text-sm">This becomes your avatar color across the app.</p>
            </div>

            {/* Preview avatar */}
            <div className="flex items-center gap-3 py-3">
              <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-black text-lg transition-all duration-200 shadow-lg" style={{ backgroundColor: color }}>
                {name.trim()[0]?.toUpperCase() || "?"}
              </div>
              <div>
                <p className="font-bold text-white text-sm">{name.trim()}</p>
                <p className="text-white/35 text-xs">@{username.trim()}</p>
              </div>
            </div>

            {/* Color grid */}
            <div className="grid grid-cols-6 gap-3">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className="relative w-full aspect-square rounded-full transition-all duration-150 active:scale-90"
                  style={{ backgroundColor: c, transform: color === c ? "scale(1.15)" : "scale(1)" }}
                >
                  {color === c && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Check className="w-4 h-4 text-white drop-shadow" strokeWidth={3} />
                    </div>
                  )}
                </button>
              ))}
            </div>

            <button onClick={handleColorNext}
              className="w-full py-4 rounded-xl font-black text-base text-white transition-colors flex items-center justify-center gap-2 active:scale-[0.98]"
              style={{ backgroundColor: color }}>
              This is my color <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ---- STEP 3: Welcome ---- */}
        {step === "welcome" && (
          <div className="animate-in fade-in slide-in-from-bottom-3 duration-300 space-y-6 text-center">
            <div>
              {/* Big avatar */}
              <div className="w-20 h-20 rounded-full flex items-center justify-center text-white font-black text-3xl mx-auto mb-4 shadow-xl" style={{ backgroundColor: color }}>
                {name.trim()[0]?.toUpperCase() || "?"}
              </div>
              <p className="text-white font-bold text-2xl">Ahlan, {name.trim().split(" ")[0]}!</p>
              <p className="text-amber-400/60 text-xl mt-1" style={{ fontFamily: "'Amiri', serif" }} dir="rtl">أهلاً وسهلاً</p>
            </div>

            <div className="bg-white/5 rounded-2xl px-5 py-4 text-left space-y-3 border border-white/8">
              {[
                { icon: "📖", text: "Read the Quran and share verses with friends" },
                { icon: "🔥", text: "Build streaks by sending Quran verses daily" },
                { icon: "✨", text: "Write personal reflections on verses you love" },
              ].map((item) => (
                <div key={item.text} className="flex items-start gap-3">
                  <span className="text-lg mt-0.5">{item.icon}</span>
                  <p className="text-white/60 text-sm leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>

            {localError && <p className="text-red-400 text-sm text-center">{localError}</p>}

            <button onClick={handleStart} disabled={isLoading}
              className="w-full py-4 rounded-xl font-black text-base text-white bg-emerald-700 hover:bg-emerald-600 transition-colors disabled:opacity-50 active:scale-[0.98]">
              {isLoading ? "Setting up your account..." : "Begin — بِسْمِ اللَّه"}
            </button>
          </div>
        )}

        {step === "identity" && (
          <p className="mt-5 text-xs text-center text-white/20">Same username = sign back in to your account</p>
        )}
      </div>
    </div>
  );
}
