import { cn } from "@/lib/utils";
import type { ApiConversation } from "@/lib/api";
import Avatar from "./Avatar";
import { useApp } from "@/lib/context";
import { Image as ImgIcon, Mic, BookOpen } from "lucide-react";
import { parseVerseShare } from "@/lib/quran";

interface Props {
  conversation: ApiConversation;
  isActive?: boolean;
  onClick: () => void;
}

function formatRelTime(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  if (hours < 24) return `${hours}h`;
  return `${days}d`;
}

export default function ConversationItem({ conversation, isActive, onClick }: Props) {
  const { session, typing, onlineUsers } = useApp();
  const me = session!;

  const other = conversation.members.find((m) => m.id !== me.userId);
  const name = conversation.isGroup
    ? (conversation.name || conversation.members.filter((m) => m.id !== me.userId).map((m) => m.name.split(" ")[0]).join(", "))
    : (other?.name ?? "Unknown");

  const lastMsg = conversation.lastMessage;
  const isMe = lastMsg?.senderId === me.userId;
  const typingUsers = (typing[conversation.id] || []).filter((t) => t.userId !== me.userId);
  const isTyping = typingUsers.length > 0;
  const otherOnline = other ? onlineUsers.has(other.id) : false;

  function msgPreview() {
    if (!lastMsg) return <span className="text-white/30">Say hi!</span>;
    const prefix = isMe ? "You: " : "";
    if (lastMsg.type === "text") return <>{prefix}{lastMsg.content}</>;
    if (lastMsg.type === "image") return <><ImgIcon className="inline w-3 h-3 mr-1" />{prefix}Photo</>;
    if (lastMsg.type === "voice") return <><Mic className="inline w-3 h-3 mr-1" />{prefix}Voice Note</>;
    if (lastMsg.type === "verse") {
      const v = parseVerseShare(lastMsg.content);
      if (v) return <><BookOpen className="inline w-3 h-3 mr-1 text-emerald-400" /><span className="text-emerald-400/80">{prefix}{v.surahNameEn} {v.surah}:{v.ayah}</span></>;
      return <><BookOpen className="inline w-3 h-3 mr-1 text-emerald-400" />{prefix}Verse</>;
    }
    return null;
  }

  const timeStr = conversation.lastActivity ? formatRelTime(conversation.lastActivity) : "";

  return (
    <div
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors select-none",
        isActive
          ? "bg-white/10"
          : "hover:bg-white/5"
      )}
    >
      {/* Avatar */}
      {conversation.isGroup ? (
        <div className="w-10 h-10 rounded-full bg-white/10 flex-shrink-0 relative grid grid-cols-2 gap-0 overflow-hidden">
          {conversation.members.filter((m) => m.id !== me.userId).slice(0, 4).map((m, i) => (
            <div key={i} className="w-full h-full flex items-center justify-center" style={{ backgroundColor: m.colorTheme + "33" }}>
              <span className="text-[8px] font-bold" style={{ color: m.colorTheme }}>{m.name[0]}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="relative flex-shrink-0">
          <Avatar user={other} size="md" />
          {otherOnline && (
            <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-[#141414]" />
          )}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className="font-semibold text-sm text-white truncate">{name}</span>
          {conversation.streak > 0 && (
            <span className="flex-shrink-0 text-xs flex items-center gap-0.5">
              <span className="streak-glow">🔥</span>
              <span className="text-orange-400 font-bold">{conversation.streak}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 text-xs text-white/40 truncate">
          {isTyping ? (
            <span className="text-[#0EABF4] font-medium flex items-center gap-1">
              <span className="inline-flex gap-0.5 items-end">
                <span className="w-1 h-1 bg-[#0EABF4] rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-1 h-1 bg-[#0EABF4] rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-1 h-1 bg-[#0EABF4] rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </span>
              {typingUsers[0].userName.split(" ")[0]} is typing
            </span>
          ) : (
            <span className="truncate">{msgPreview()}</span>
          )}
          {timeStr && !isTyping && <span className="flex-shrink-0 ml-1">· {timeStr}</span>}
        </div>
      </div>

      {/* Status icon */}
      {lastMsg?.status === "delivered" && lastMsg.senderId === me.userId && (
        <svg viewBox="0 0 16 16" className="w-4 h-4 flex-shrink-0 fill-red-400">
          <polygon points="2,8 8,14 14,2" />
        </svg>
      )}
    </div>
  );
}
