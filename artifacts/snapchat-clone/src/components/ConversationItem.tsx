import { cn, formatRelativeTime } from "@/lib/utils";
import type { Conversation, Message } from "@/lib/store";
import Avatar from "./Avatar";
import { useApp } from "@/lib/context";
import { Camera, Image, Mic } from "lucide-react";

interface ConversationItemProps {
  conversation: Conversation;
  isActive?: boolean;
  onClick: () => void;
}

function getMessagePreview(msg: Message, isMe: boolean): React.ReactNode {
  const prefix = isMe ? <span className="text-muted-foreground">Me · </span> : null;
  if (msg.type === "text") {
    return <>{prefix}<span className="truncate">{msg.content}</span></>;
  }
  if (msg.type === "image") {
    return (
      <>{prefix}<Image className="inline w-3 h-3 mr-1" /><span>Photo</span></>
    );
  }
  if (msg.type === "voice") {
    return (
      <>{prefix}<Mic className="inline w-3 h-3 mr-1" /><span>Voice Note</span></>
    );
  }
  if (msg.type === "snap") {
    if (msg.status === "delivered") {
      return <>{prefix}<Camera className="inline w-3 h-3 mr-1 text-[#FF4F4F]" /><span className="text-[#FF4F4F]">Delivered</span></>;
    }
    if (msg.status === "opened") {
      return <>{prefix}<Camera className="inline w-3 h-3 mr-1 text-muted-foreground" /><span>Opened</span></>;
    }
    return <>{prefix}<Camera className="inline w-3 h-3 mr-1" /><span>Snap</span></>;
  }
  return null;
}

function StatusIcon({ conv, hasUnread }: { conv: Conversation; hasUnread: boolean }) {
  if (conv.unread && hasUnread) {
    return (
      <div className="w-4 h-4 rounded-sm bg-[#0EABF4] flex-shrink-0" />
    );
  }
  if (conv.lastMessage?.status === "delivered" && conv.lastMessage.senderId) {
    return (
      <div className="w-4 h-4 flex-shrink-0">
        <svg viewBox="0 0 16 16" fill="none" className="w-full h-full">
          <polygon points="2,8 8,14 14,2" fill="#FF4F4F" />
        </svg>
      </div>
    );
  }
  if (conv.lastMessage?.status === "opened") {
    return (
      <div className="w-4 h-4 flex-shrink-0">
        <svg viewBox="0 0 16 16" fill="none" className="w-full h-full">
          <polygon points="2,8 8,14 14,2" stroke="#FF4F4F" strokeWidth="1.5" fill="none" />
        </svg>
      </div>
    );
  }
  if (conv.lastMessage?.status === "screenshot") {
    return (
      <div className="w-4 h-4 flex-shrink-0">
        <svg viewBox="0 0 16 16" fill="none" className="w-full h-full">
          <rect x="2" y="2" width="12" height="12" rx="1" fill="#888" />
        </svg>
      </div>
    );
  }
  return null;
}

export default function ConversationItem({ conversation, isActive, onClick }: ConversationItemProps) {
  const { state, getConversationName, getOtherParticipant, getUser } = useApp();
  const me = state.currentUser;
  const name = getConversationName(conversation);
  const otherUser = getOtherParticipant(conversation);
  const lastMsg = conversation.lastMessage;
  const isMe = lastMsg?.senderId === me?.id;
  const isTyping = (conversation.typing?.length ?? 0) > 0;

  const timeStr = conversation.lastActivity
    ? formatRelativeTime(conversation.lastActivity)
    : "";

  const hasUnread = conversation.unread;

  // For group, get first 3 participant avatars (excluding me)
  const groupParticipants = conversation.isGroup
    ? conversation.participantIds
        .filter((id) => id !== me?.id)
        .slice(0, 3)
        .map((id) => getUser(id))
        .filter(Boolean)
    : [];

  return (
    <div
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-accent/50 select-none",
        isActive && "bg-accent"
      )}
    >
      {/* Avatar */}
      <div className="relative flex-shrink-0">
        {conversation.isGroup ? (
          <div className="w-12 h-12 rounded-full overflow-hidden relative bg-muted">
            {groupParticipants.length > 0 && (
              <div className="w-full h-full grid grid-cols-2 gap-0.5 p-0.5">
                {groupParticipants.slice(0, 4).map((u, i) => (
                  <Avatar key={i} user={u ?? undefined} size="xs" />
                ))}
              </div>
            )}
          </div>
        ) : (
          <Avatar user={otherUser} size="md" showOnline />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className={cn("font-semibold text-sm truncate", hasUnread && "font-bold")}>
            {name}
          </span>
          {conversation.streak > 0 && (
            <span className="text-xs flex-shrink-0">
              <span className="streak-fire">🔥</span>
              <span className="text-muted-foreground font-medium ml-0.5">{conversation.streak}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          {isTyping ? (
            <span className="text-[#0EABF4] font-medium flex items-center gap-1">
              <span className="inline-flex gap-0.5">
                <span className="w-1 h-1 bg-[#0EABF4] rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-1 h-1 bg-[#0EABF4] rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-1 h-1 bg-[#0EABF4] rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </span>
              Typing...
            </span>
          ) : (
            <>
              {lastMsg ? (
                <span className="flex items-center gap-1 truncate">
                  {hasUnread ? (
                    <span className="text-foreground font-semibold">New {conversation.isGroup ? "Chat" : "Snap"}</span>
                  ) : (
                    getMessagePreview(lastMsg, isMe)
                  )}
                </span>
              ) : (
                <span>Say hi!</span>
              )}
              {timeStr && <span className="flex-shrink-0 text-muted-foreground/70"> · {timeStr}</span>}
            </>
          )}
        </div>
      </div>

      {/* Status icon */}
      <StatusIcon conv={conversation} hasUnread={hasUnread} />
    </div>
  );
}
