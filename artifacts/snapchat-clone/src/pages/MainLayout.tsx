import { useState, useEffect } from "react";
import { useApp } from "@/lib/context";
import ConversationItem from "@/components/ConversationItem";
import ChatView from "@/components/ChatView";
import NewChatModal from "@/components/NewChatModal";
import ProfileModal from "@/components/ProfileModal";
import Avatar from "@/components/Avatar";
import type { ApiConversation } from "@/lib/api";
import { Plus, Search, Ghost, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

export default function MainLayout() {
  const { session, currentUser, conversations, loadConversations } = useApp();
  const [selected, setSelected] = useState<ApiConversation | null>(null);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileView, setMobileView] = useState<"list" | "chat">("list");
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    await loadConversations();
    setLoading(false);
  }

  // Refresh every 30s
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
    // Update in list in case it was already open
    loadConversations();
  }

  function handleBack() {
    setMobileView("list");
    setSelected(null);
    loadConversations();
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#141414]">
      {/* Sidebar */}
      <div
        className={cn(
          "flex flex-col border-r border-white/8 bg-[#141414]",
          "w-full sm:w-72 flex-shrink-0",
          mobileView === "chat" ? "hidden sm:flex" : "flex"
        )}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/8">
          <button onClick={() => setShowProfile(true)} className="flex-shrink-0">
            <Avatar user={currentUser} size="sm" showOnline isOnline />
          </button>

          <div className="flex-1 flex justify-center">
            <svg viewBox="0 0 100 100" className="w-7 h-7 fill-white">
              <path d="M50 6C31.5 6 16.5 21 16.5 39.5c0 5.8 1.5 11.3 4.1 16.1L16 64.5c-1.5 2.7 0.5 6 3.5 5.8l3.2-0.2c0.8 3.2 3.5 8.8 10.5 11.2 0.7 0.3 1 1 0.8 1.7-0.5 1.5-1.8 2.2-3.2 3-1.5 0.8-3 2-3 4 0 3.2 3.5 4 6.2 4 1.8 0 4.5-0.5 7.5-0.8 2.5-0.3 5.3-0.5 8.5-0.5 3.2 0 6 0.2 8.5 0.5 3 0.3 5.7 0.8 7.5 0.8 2.7 0 6.2-0.8 6.2-4 0-2-1.5-3.2-3-4-1.4-0.8-2.7-1.5-3.2-3-0.2-0.7 0.1-1.4 0.8-1.7 7-2.4 9.7-8 10.5-11.2l3.2 0.2c3 0.2 5-3.1 3.5-5.8l-4.6-8.9C82.5 50.8 84 45.3 84 39.5 84 21 69 6 50 6z" />
            </svg>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={refresh}
              className={cn("p-1.5 rounded-full hover:bg-white/8 text-white/40 hover:text-white transition-colors", loading && "animate-spin")}
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setShowNewChat(true)}
              className="p-1.5 rounded-full bg-white/15 hover:bg-white/20 text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="px-3 py-2">
          <div className="flex items-center gap-2 bg-white/8 rounded-full px-3 py-2">
            <Search className="w-4 h-4 text-white/30 flex-shrink-0" />
            <input
              type="search"
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-white/30"
            />
          </div>
        </div>

        {/* Label */}
        <div className="px-4 py-1.5">
          <span className="text-[11px] font-bold text-white/30 uppercase tracking-widest">Chats</span>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 && (
            <div className="px-4 py-10 text-center text-white/25">
              {searchQuery ? (
                <p className="text-sm">No chats found</p>
              ) : (
                <>
                  <Ghost className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p className="text-sm font-medium">No chats yet</p>
                  <p className="text-xs mt-1 opacity-60">Press + to start chatting</p>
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

        {/* My username */}
        <div className="px-4 py-3 border-t border-white/8">
          <p className="text-xs text-white/30">
            @{session?.username} · Share your username to get chats
          </p>
        </div>
      </div>

      {/* Chat panel */}
      <div
        className={cn(
          "flex-1 flex flex-col bg-[#1a1a1a]",
          mobileView === "list" ? "hidden sm:flex" : "flex"
        )}
      >
        {selected ? (
          <ChatView conversation={selected} onBack={handleBack} />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-white/15 gap-4">
            <svg viewBox="0 0 100 100" className="w-20 h-20 opacity-10 fill-white">
              <path d="M50 6C31.5 6 16.5 21 16.5 39.5c0 5.8 1.5 11.3 4.1 16.1L16 64.5c-1.5 2.7 0.5 6 3.5 5.8l3.2-0.2c0.8 3.2 3.5 8.8 10.5 11.2 0.7 0.3 1 1 0.8 1.7-0.5 1.5-1.8 2.2-3.2 3-1.5 0.8-3 2-3 4 0 3.2 3.5 4 6.2 4 1.8 0 4.5-0.5 7.5-0.8 2.5-0.3 5.3-0.5 8.5-0.5 3.2 0 6 0.2 8.5 0.5 3 0.3 5.7 0.8 7.5 0.8 2.7 0 6.2-0.8 6.2-4 0-2-1.5-3.2-3-4-1.4-0.8-2.7-1.5-3.2-3-0.2-0.7 0.1-1.4 0.8-1.7 7-2.4 9.7-8 10.5-11.2l3.2 0.2c3 0.2 5-3.1 3.5-5.8l-4.6-8.9C82.5 50.8 84 45.3 84 39.5 84 21 69 6 50 6z" />
            </svg>
            <div className="text-center">
              <p className="font-semibold text-base opacity-40">Select a chat</p>
              <p className="text-sm opacity-20 mt-1">or press + to find someone</p>
            </div>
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
