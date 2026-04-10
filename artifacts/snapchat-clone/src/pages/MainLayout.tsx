import { useState } from "react";
import { useApp } from "@/lib/context";
import ConversationItem from "@/components/ConversationItem";
import ChatView from "@/components/ChatView";
import NewChatModal from "@/components/NewChatModal";
import ProfileModal from "@/components/ProfileModal";
import Avatar from "@/components/Avatar";
import type { Conversation } from "@/lib/store";
import { Plus, Search, Ghost } from "lucide-react";
import { cn } from "@/lib/utils";

export default function MainLayout() {
  const { state } = useApp();
  const me = state.currentUser!;
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileView, setMobileView] = useState<"list" | "chat">("list");

  const sortedConvs = [...state.conversations].sort(
    (a, b) => b.lastActivity - a.lastActivity
  );

  const filteredConvs = sortedConvs.filter((conv) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    if (conv.isGroup && conv.name) return conv.name.toLowerCase().includes(q);
    const other = conv.participantIds
      .filter((id) => id !== me.id)
      .map((id) => state.users.find((u) => u.id === id))
      .filter(Boolean);
    return other.some(
      (u) =>
        u!.name.toLowerCase().includes(q) ||
        u!.username.toLowerCase().includes(q)
    );
  });

  function openConversation(conv: Conversation) {
    setSelectedConv(conv);
    setMobileView("chat");
  }

  function handleBack() {
    setMobileView("list");
    setSelectedConv(null);
  }

  const unreadCount = state.conversations.filter((c) => c.unread).length;

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <div
        className={cn(
          "flex flex-col border-r bg-background",
          "w-full sm:w-72 flex-shrink-0",
          mobileView === "chat" && "hidden sm:flex",
          mobileView === "list" && "flex"
        )}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b">
          <button
            onClick={() => setShowProfile(true)}
            className="relative flex-shrink-0"
          >
            <Avatar user={me} size="sm" showOnline />
            <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-background rounded-full flex items-center justify-center">
              <div className="w-3 h-3 rounded-full bg-muted flex items-center justify-center">
                <span className="text-[6px]">⚙</span>
              </div>
            </div>
          </button>

          <div className="flex-1 flex items-center justify-center">
            <Ghost className="w-6 h-6 text-foreground" />
          </div>

          <button
            onClick={() => setShowNewChat(true)}
            className="flex-shrink-0 p-1.5 rounded-full bg-[#0EABF4] text-white hover:bg-[#0EABF4]/90 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="px-3 py-2">
          <div className="flex items-center gap-2 bg-secondary rounded-full px-3 py-2">
            <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <input
              type="search"
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
            />
          </div>
        </div>

        {/* Friends header */}
        <div className="px-4 py-1.5 flex items-center justify-between">
          <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Chats
          </span>
          {unreadCount > 0 && (
            <span className="text-xs font-bold text-[#0EABF4]">
              {unreadCount} new
            </span>
          )}
        </div>

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto">
          {filteredConvs.length === 0 && (
            <div className="px-4 py-8 text-center text-muted-foreground">
              {searchQuery ? (
                <p className="text-sm">No chats found</p>
              ) : (
                <div>
                  <Ghost className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p className="text-sm font-medium">No chats yet!</p>
                  <p className="text-xs mt-1">Start by adding a new chat</p>
                </div>
              )}
            </div>
          )}
          {filteredConvs.map((conv) => (
            <ConversationItem
              key={conv.id}
              conversation={conv}
              isActive={selectedConv?.id === conv.id}
              onClick={() => openConversation(conv)}
            />
          ))}
        </div>
      </div>

      {/* Chat panel */}
      <div
        className={cn(
          "flex-1 flex flex-col",
          mobileView === "list" && "hidden sm:flex",
          mobileView === "chat" && "flex"
        )}
      >
        {selectedConv ? (
          <ChatView
            conversation={selectedConv}
            onBack={handleBack}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-4">
            <div className="relative">
              <Ghost className="w-20 h-20 opacity-10" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-lg opacity-30">No chat selected</p>
              <p className="text-sm opacity-20">Choose a friend to start chatting</p>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {showNewChat && (
        <NewChatModal
          onClose={() => setShowNewChat(false)}
          onOpen={(id) => {
            const conv = state.conversations.find((c) => c.id === id);
            if (conv) openConversation(conv);
          }}
        />
      )}
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
    </div>
  );
}
