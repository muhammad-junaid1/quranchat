import { useEffect, useRef, useState } from "react";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { Conversation, Message } from "@/lib/store";
import Avatar from "./Avatar";
import { useApp } from "@/lib/context";
import {
  ArrowLeft,
  Camera,
  Image as ImageIcon,
  Mic,
  MicOff,
  Phone,
  Send,
  Smile,
  Square,
  Video,
  X,
} from "lucide-react";

interface ChatViewProps {
  conversation: Conversation;
  onBack?: () => void;
}

interface VoiceRecorderState {
  isRecording: boolean;
  duration: number;
  mediaRecorder: MediaRecorder | null;
  chunks: Blob[];
}

function MessageBubble({ msg, isMe, senderName }: { msg: Message; isMe: boolean; senderName: string }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  function togglePlay() {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play();
      setPlaying(true);
    }
  }

  if (msg.type === "snap") {
    return (
      <div className={cn("flex items-start gap-2", isMe ? "flex-row-reverse" : "")}>
        <div
          className={cn(
            "flex items-center gap-2 px-4 py-3 rounded-2xl border-l-4 max-w-[220px]",
            isMe
              ? "border-[#FF4F4F] bg-[#FF4F4F]/5 text-[#FF4F4F]"
              : "border-[#FF4F4F] bg-[#FF4F4F]/5 text-[#FF4F4F]"
          )}
        >
          {msg.status === "delivered" ? (
            <>
              <svg viewBox="0 0 16 16" className="w-4 h-4 flex-shrink-0 fill-[#FF4F4F]">
                <polygon points="2,8 8,14 14,2" />
              </svg>
              <span className="text-sm font-semibold">Delivered</span>
            </>
          ) : (
            <>
              <svg viewBox="0 0 16 16" className="w-4 h-4 flex-shrink-0" fill="none">
                <polygon points="2,8 8,14 14,2" stroke="#FF4F4F" strokeWidth="1.5" />
              </svg>
              <span className="text-sm font-semibold text-muted-foreground">Opened</span>
            </>
          )}
        </div>
      </div>
    );
  }

  if (msg.type === "image") {
    return (
      <div className={cn("flex flex-col", isMe ? "items-end" : "items-start")}>
        {!isMe && <span className="text-xs font-semibold text-muted-foreground ml-1 mb-1">{senderName}</span>}
        <div className="rounded-2xl overflow-hidden max-w-[240px] shadow-sm">
          <img
            src={msg.content}
            alt="shared"
            className="w-full object-cover"
            loading="lazy"
          />
        </div>
        <span className="text-[10px] text-muted-foreground mt-1 mx-1">
          {formatRelativeTime(msg.timestamp)}
        </span>
      </div>
    );
  }

  if (msg.type === "voice") {
    return (
      <div className={cn("flex flex-col", isMe ? "items-end" : "items-start")}>
        {!isMe && <span className="text-xs font-semibold text-muted-foreground ml-1 mb-1">{senderName}</span>}
        <div
          className={cn(
            "flex items-center gap-3 px-4 py-2.5 rounded-full min-w-[160px] max-w-[240px]",
            isMe ? "bg-[#0EABF4] text-white" : "bg-secondary text-foreground"
          )}
        >
          <button
            onClick={togglePlay}
            className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-colors",
              isMe ? "bg-white/20 hover:bg-white/30" : "bg-foreground/10 hover:bg-foreground/20"
            )}
          >
            {playing ? (
              <Square className="w-3.5 h-3.5" />
            ) : (
              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 fill-current ml-0.5">
                <polygon points="3,2 14,8 3,14" />
              </svg>
            )}
          </button>
          <div className="flex-1 flex items-center gap-0.5 h-5">
            {playing ? (
              Array.from({ length: 20 }).map((_, i) => (
                <div
                  key={i}
                  className="audio-bar flex-1"
                  style={{
                    animationDelay: `${i * 40}ms`,
                    color: isMe ? "white" : "currentColor",
                    opacity: 0.6 + 0.4 * Math.sin(i * 0.8),
                  }}
                />
              ))
            ) : (
              Array.from({ length: 20 }).map((_, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-full"
                  style={{
                    height: `${4 + 12 * Math.abs(Math.sin(i * 0.8))}px`,
                    background: isMe ? "rgba(255,255,255,0.5)" : "currentColor",
                    opacity: 0.4,
                  }}
                />
              ))
            )}
          </div>
          <span className={cn("text-xs flex-shrink-0", isMe ? "text-white/80" : "text-muted-foreground")}>
            {msg.duration ? `${msg.duration}s` : "0:12"}
          </span>
        </div>
        <span className="text-[10px] text-muted-foreground mt-1 mx-1">
          {formatRelativeTime(msg.timestamp)}
        </span>
      </div>
    );
  }

  // text
  return (
    <div className={cn("flex flex-col", isMe ? "items-end" : "items-start")}>
      {!isMe && <span className="text-xs font-semibold text-muted-foreground ml-1 mb-0.5">{senderName}</span>}
      <div
        className={cn(
          "px-4 py-2 rounded-2xl max-w-[75%] text-sm leading-snug",
          isMe
            ? "bg-[#0EABF4] text-white rounded-br-sm"
            : "bg-secondary text-foreground rounded-bl-sm"
        )}
      >
        {msg.content}
      </div>
      <span className="text-[10px] text-muted-foreground mt-1 mx-1">
        {formatRelativeTime(msg.timestamp)}
      </span>
    </div>
  );
}

export default function ChatView({ conversation, onBack }: ChatViewProps) {
  const { state, sendMessage, getUser, getConversationName, getOtherParticipant, dispatch } =
    useApp();
  const me = state.currentUser!;
  const messages = state.messages[conversation.id] ?? [];
  const [text, setText] = useState("");
  const [showImagePicker, setShowImagePicker] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [voice, setVoice] = useState<VoiceRecorderState>({
    isRecording: false,
    duration: 0,
    mediaRecorder: null,
    chunks: [],
  });
  const voiceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const name = getConversationName(conversation);
  const otherUser = getOtherParticipant(conversation);
  const participants = conversation.participantIds
    .filter((id) => id !== me.id)
    .map((id) => getUser(id));

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, conversation.id]);

  useEffect(() => {
    dispatch({ type: "MARK_READ", conversationId: conversation.id });
  }, [conversation.id]);

  function handleSendText() {
    if (!text.trim()) return;
    sendMessage(conversation.id, "text", text.trim());
    setText("");
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  }

  function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      sendMessage(conversation.id, "image", dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const duration = voice.duration;
        sendMessage(conversation.id, "voice", "voice_message", duration);
        setVoice((v) => ({ ...v, isRecording: false, duration: 0, chunks: [], mediaRecorder: null }));
      };
      recorder.start();
      let dur = 0;
      voiceTimerRef.current = setInterval(() => {
        dur++;
        setVoice((v) => ({ ...v, duration: dur }));
      }, 1000);
      setVoice({ isRecording: true, duration: 0, mediaRecorder: recorder, chunks });
    } catch {
      alert("Microphone access is required to record voice messages.");
    }
  }

  function stopRecording() {
    if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
    voice.mediaRecorder?.stop();
  }

  const stockImages = [
    "https://images.unsplash.com/photo-1506748686214-e9df14d4d9d0?w=300&q=80",
    "https://images.unsplash.com/photo-1518717758536-85ae29035b6d?w=300&q=80",
    "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=300&q=80",
    "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=300&q=80",
    "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=300&q=80",
    "https://images.unsplash.com/photo-1470596090810-0a5f02c8a1b2?w=300&q=80",
    "https://images.unsplash.com/photo-1516912481808-3406841bd33c?w=300&q=80",
    "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=300&q=80",
  ];

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 z-10">
        {onBack && (
          <button onClick={onBack} className="text-foreground hover:text-primary transition-colors mr-1">
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div className="flex -space-x-2">
          {participants.slice(0, 3).map((u, i) => (
            <Avatar key={i} user={u ?? undefined} size="sm" showOnline className="ring-2 ring-background" />
          ))}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-sm truncate">{name}</h2>
          {conversation.typing && conversation.typing.length > 0 && (
            <p className="text-xs text-[#0EABF4] font-medium">Typing...</p>
          )}
          {otherUser?.isOnline && !conversation.typing?.length && (
            <p className="text-xs text-green-500 font-medium">Online</p>
          )}
        </div>
        {conversation.streak > 0 && (
          <span className="text-sm flex items-center gap-1">
            <span className="streak-fire">🔥</span>
            <span className="font-bold text-sm">{conversation.streak}</span>
          </span>
        )}
        <button className="p-2 rounded-full hover:bg-accent transition-colors">
          <Phone className="w-5 h-5" />
        </button>
        <button className="p-2 rounded-full hover:bg-accent transition-colors">
          <Video className="w-5 h-5" />
        </button>
      </div>

      {/* Participants row (for groups) */}
      {conversation.isGroup && (
        <div className="flex items-center gap-4 px-4 py-2 border-b overflow-x-auto">
          {participants.map((u, i) => (
            <div key={i} className="flex flex-col items-center gap-1 flex-shrink-0">
              <Avatar user={u ?? undefined} size="sm" showOnline />
              <span className="text-[10px] text-muted-foreground max-w-[48px] truncate">
                {u?.name?.split(" ")[0] ?? "?"}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
            <Camera className="w-8 h-8 mb-2 opacity-30" />
            <p className="text-sm">Say hi with a snap or message!</p>
          </div>
        )}
        {messages.map((msg) => {
          const isMe = msg.senderId === me.id;
          const sender = getUser(msg.senderId);
          const senderName = sender?.name?.split(" ")[0] ?? "?";
          return (
            <MessageBubble
              key={msg.id}
              msg={msg}
              isMe={isMe}
              senderName={senderName}
            />
          );
        })}
        {conversation.typing && conversation.typing.length > 0 && (
          <div className="flex items-start gap-2">
            <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-secondary text-foreground">
              <span className="inline-flex gap-1">
                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Image picker overlay */}
      {showImagePicker && (
        <div className="border-t bg-background p-3">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-muted-foreground">Choose a photo</span>
            <button onClick={() => setShowImagePicker(false)}>
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {stockImages.map((url, i) => (
              <button
                key={i}
                onClick={() => {
                  sendMessage(conversation.id, "image", url);
                  setShowImagePicker(false);
                }}
                className="aspect-square rounded-lg overflow-hidden hover:opacity-80 transition-opacity"
              >
                <img src={url} alt="" className="w-full h-full object-cover" loading="lazy" />
              </button>
            ))}
            <button
              onClick={() => { setShowImagePicker(false); fileInputRef.current?.click(); }}
              className="aspect-square rounded-lg bg-secondary flex items-center justify-center hover:bg-accent transition-colors"
            >
              <ImageIcon className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>
        </div>
      )}

      {/* Input bar */}
      <div className="px-3 py-3 border-t bg-background flex items-end gap-2">
        <button
          onClick={() => setShowImagePicker(!showImagePicker)}
          className="p-2 rounded-full hover:bg-accent transition-colors flex-shrink-0"
        >
          <Camera className="w-6 h-6 text-[#FFFC00]" style={{ filter: "drop-shadow(0 0 2px rgba(0,0,0,0.3))" }} />
        </button>

        <div className="flex-1 flex items-center bg-secondary rounded-full px-4 py-2.5 gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Send a chat"
            className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground min-w-0"
          />
          <button className="flex-shrink-0 text-muted-foreground hover:text-foreground transition-colors">
            <Smile className="w-5 h-5" />
          </button>
        </div>

        {text.trim() ? (
          <button
            onClick={handleSendText}
            className="p-2.5 rounded-full bg-[#0EABF4] text-white hover:bg-[#0EABF4]/90 transition-colors flex-shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        ) : (
          <button
            onMouseDown={startRecording}
            onMouseUp={stopRecording}
            onTouchStart={startRecording}
            onTouchEnd={stopRecording}
            className={cn(
              "p-2.5 rounded-full transition-all flex-shrink-0",
              voice.isRecording
                ? "bg-red-500 text-white record-pulse"
                : "hover:bg-accent text-muted-foreground"
            )}
          >
            {voice.isRecording ? (
              <span className="text-xs font-bold">{voice.duration}s</span>
            ) : (
              <Mic className="w-5 h-5" />
            )}
          </button>
        )}
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageSelect}
      />
    </div>
  );
}
