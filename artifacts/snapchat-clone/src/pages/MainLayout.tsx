import { useState, useEffect } from "react";
import { useApp } from "@/lib/context";
import ConversationItem from "@/components/ConversationItem";
import ChatView from "@/components/ChatView";
import NewChatModal from "@/components/NewChatModal";
import ProfileModal from "@/components/ProfileModal";
import QuranReader from "@/components/QuranReader";
import Avatar from "@/components/Avatar";
import type { ApiConversation } from "@/lib/api";
import { Plus, Search, BookOpen, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

export default function MainLayout() {
  const { session, currentUser, conversations, loadConversations } = useApp();
  const [selected, setSelected] = useState<ApiConversation | null>(null);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showQuran, setShowQuran] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileView, setMobileView] = useState<"list" | "chat">("list");
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    await loadConversations();
    setLoading(false);
  }

  useEffect(() => {
    const timer = setInterval(() => loadConversations(), 30000);
    return () => clearInterval(timer);
  }, [loadConversations]);

  const sorted = [...conversations].sort(
    (a, b) => new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime()
  );

  const filtered = sorted.filter((conv) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    if (conv.isGroup && conv.name) return conv.name.toLowerCase().includes(q);
    const other = conv.members.find((m) => m.id !== session!.userId);
    return other && (other.name.toLowerCase().includes(q) || other.username.toLowerCase().includes(q));
  });

  function openConv(conv: ApiConversation) {
    setSelected(conv);
    setMobileView("chat");
    loadConversations();
  }

  function handleBack() {
    setMobileView("list");
    setSelected(null);
    loadConversations();
  }

  if (showQuran) {
    return (
      <QuranReader
        onClose={() => setShowQuran(false)}
        conversations={conversations}
      />
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#0d0d0d]">
      {/* Sidebar */}
      <div className={cn(
        "flex flex-col border-r border-white/8",
        "w-full sm:w-72 flex-shrink-0",
        "bg-[#141414]",
        mobileView === "chat" ? "hidden sm:flex" : "flex"
      )}>
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/8">
          <button onClick={() => setShowProfile(true)} className="flex-shrink-0">
            <Avatar user={currentUser} size="sm" showOnline isOnline />
          </button>

          {/* App name */}
          <div className="flex-1 flex items-center gap-2">
            <span
              className="text-lg text-white/60"
              style={{ fontFamily: "'Amiri', serif" }}
              dir="rtl"
            >
              آيات
            </span>
            <span className="font-black text-white text-base">Ayat</span>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={refresh}
              className={cn("p-1.5 rounded-full hover:bg-white/8 text-white/30 hover:text-white transition-colors", loading && "animate-spin")}
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setShowNewChat(true)}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/15 text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Open Quran button */}
        <button
          onClick={() => setShowQuran(true)}
          className="mx-3 mt-3 flex items-center gap-3 px-4 py-3 rounded-xl bg-emerald-900/30 hover:bg-emerald-900/50 border border-emerald-700/30 transition-colors"
        >
          <BookOpen className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <div className="text-left flex-1">
            <p className="text-sm font-semibold text-emerald-300">Read Quran</p>
            <p className="text-xs text-emerald-600">114 surahs · share verses</p>
          </div>
          <span
            className="text-lg text-emerald-600"
            style={{ fontFamily: "'Amiri', serif" }}
            dir="rtl"
          >
            قرآن
          </span>
        </button>

        {/* Search */}
        <div className="px-3 py-2 mt-1">
          <div className="flex items-center gap-2 bg-white/8 rounded-full px-3 py-2">
            <Search className="w-4 h-4 text-white/30 flex-shrink-0" />
            <input
              type="search"
              placeholder="Search chats"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-white/30"
            />
          </div>
        </div>

        {/* Label */}
        <div className="px-4 py-1.5">
          <span className="text-[11px] font-bold text-white/25 uppercase tracking-widest">Conversations</span>
        </div>

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 && (
            <div className="px-4 py-10 text-center text-white/20">
              {searchQuery ? (
                <p className="text-sm">No chats found</p>
              ) : (
                <>
                  <BookOpen className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p className="text-sm font-medium">No conversations yet</p>
                  <p className="text-xs mt-1 opacity-60">Press + to start</p>
                </>
              )}
            </div>
          )}
          {filtered.map((conv) => (
            <ConversationItem
              key={conv.id}
              conversation={conv}
              isActive={selected?.id === conv.id}
              onClick={() => openConv(conv)}
            />
          ))}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/8">
          <p className="text-xs text-white/25">@{session?.username} · 🔥 Streaks from shared verses</p>
        </div>
      </div>

      {/* Chat panel */}
      <div className={cn(
        "flex-1 flex flex-col bg-[#1a1a1a]",
        mobileView === "list" ? "hidden sm:flex" : "flex"
      )}>
        {selected ? (
          <ChatView conversation={selected} onBack={handleBack} />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-6">
            <div className="text-center">
              <div
                className="text-6xl text-white/10 mb-2"
                style={{ fontFamily: "'Amiri', serif" }}
                dir="rtl"
              >
                آيات
              </div>
              <p className="font-black text-2xl text-white/10">Ayat</p>
              <p className="text-white/20 text-sm mt-2">Select a conversation or read Quran</p>
            </div>
            <button
              onClick={() => setShowQuran(true)}
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-900/30 hover:bg-emerald-900/50 border border-emerald-700/30 transition-colors"
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span className="text-emerald-300 font-semibold text-sm">Open Quran Reader</span>
            </button>
          </div>
        )}
      </div>

      {showNewChat && (
        <NewChatModal
          onClose={() => setShowNewChat(false)}
          onOpen={(conv) => { openConv(conv); setShowNewChat(false); }}
        />
      )}
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
    </div>
  );
}
