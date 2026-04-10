import { useState } from "react";
import { useApp } from "@/lib/context";
import { generateAvatarColor, generateId } from "@/lib/utils";

export default function Onboarding() {
  const { dispatch } = useApp();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setError("Please enter your name"); return; }
    if (!username.trim()) { setError("Please enter a username"); return; }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      setError("Username can only contain letters, numbers, and underscores");
      return;
    }
    const user = {
      id: generateId(),
      name: name.trim(),
      username: username.toLowerCase().trim(),
      bitmoji: generateAvatarColor(username),
      isOnline: true,
    };
    dispatch({ type: "SET_USER", user });
  }

  return (
    <div className="min-h-screen bg-[#FFFC00] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">
        {/* Snapchat ghost logo */}
        <div className="flex justify-center mb-8">
          <svg
            viewBox="0 0 100 100"
            className="w-24 h-24"
            fill="white"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M50 6C31.5 6 16.5 21 16.5 39.5c0 5.8 1.5 11.3 4.1 16.1L16 64.5c-1.5 2.7 0.5 6 3.5 5.8l3.2-0.2c0.8 3.2 3.5 8.8 10.5 11.2 0.7 0.3 1 1 0.8 1.7-0.5 1.5-1.8 2.2-3.2 3-1.5 0.8-3 2-3 4 0 3.2 3.5 4 6.2 4 1.8 0 4.5-0.5 7.5-0.8 2.5-0.3 5.3-0.5 8.5-0.5 3.2 0 6 0.2 8.5 0.5 3 0.3 5.7 0.8 7.5 0.8 2.7 0 6.2-0.8 6.2-4 0-2-1.5-3.2-3-4-1.4-0.8-2.7-1.5-3.2-3-0.2-0.7 0.1-1.4 0.8-1.7 7-2.4 9.7-8 10.5-11.2l3.2 0.2c3 0.2 5-3.1 3.5-5.8l-4.6-8.9C82.5 50.8 84 45.3 84 39.5 84 21 69 6 50 6z" />
          </svg>
        </div>

        <h1 className="text-3xl font-black text-center text-black mb-2">
          Snapchat
        </h1>
        <p className="text-center text-black/60 text-sm mb-8">
          No account needed. Just jump right in.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              type="text"
              placeholder="Your Name"
              value={name}
              onChange={(e) => { setName(e.target.value); setError(""); }}
              className="w-full px-4 py-3.5 rounded-xl bg-white text-black placeholder:text-gray-400 font-medium text-base outline-none border-2 border-transparent focus:border-black/20 transition-all"
              autoFocus
              maxLength={40}
            />
          </div>
          <div>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-medium">
                @
              </span>
              <input
                type="text"
                placeholder="username"
                value={username}
                onChange={(e) => { setUsername(e.target.value.toLowerCase()); setError(""); }}
                className="w-full pl-8 pr-4 py-3.5 rounded-xl bg-white text-black placeholder:text-gray-400 font-medium text-base outline-none border-2 border-transparent focus:border-black/20 transition-all"
                maxLength={30}
              />
            </div>
          </div>

          {error && (
            <p className="text-red-600 text-sm text-center font-medium">{error}</p>
          )}

          <button
            type="submit"
            className="w-full py-4 rounded-xl bg-black text-[#FFFC00] font-black text-base tracking-wide hover:bg-gray-900 transition-colors active:scale-[0.98]"
          >
            Get Started
          </button>
        </form>

        <p className="mt-6 text-xs text-center text-black/40">
          Your data is stored locally on this device
        </p>
      </div>
    </div>
  );
}
