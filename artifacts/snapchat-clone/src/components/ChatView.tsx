import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { ApiConversation, ApiReaction } from "@/lib/api";
import { api } from "@/lib/api";
import Avatar from "./Avatar";
import { useApp, type OptimisticMessage } from "@/lib/context";
import { parseVerseShare } from "@/lib/quran";
import QuranReader, { getLastPosition } from "./QuranReader";
import {
  ArrowLeft, Image as ImgIcon, Mic, Phone, Send, Smile, X,
  Play, Pause, BookOpen, AlertCircle, Reply, Heart,
} from "lucide-react";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";

const QUICK_REACTIONS = ["❤️", "🤲", "⭐", "🌟"];

// Detect messages that are emoji-only (no plain text)
function isEmojiOnly(str: string): boolean {
  const trimmed = str.trim();
  if (!trimmed || trimmed.length > 12) return false;
  const withoutEmoji = trimmed
    .replace(/\p{Emoji_Presentation}/gu, "")
    .replace(/\p{Emoji}\uFE0F/gu, "")
    .replace(/[\u200D\uFE0E\uFE0F]/gu, "")
    .replace(/\s/g, "");
  return withoutEmoji.length === 0;
}

function formatRelTime(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function base64ToUrl(b: string) {
  if (b.startsWith("data:") || b.startsWith("http") || b.startsWith("/")) return b;
  return `data:audio/webm;base64,${b}`;
}

// ---- Voice ----
function VoiceMessage({ msg, isMe }: { msg: OptimisticMessage; isMe: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!msg.content) return;
    const a = new Audio(base64ToUrl(msg.content));
    audioRef.current = a;
    a.onended = () => { setPlaying(false); setCurrentTime(0); };
    a.ontimeupdate = () => setCurrentTime(a.currentTime);
    return () => { a.pause(); audioRef.current = null; };
  }, [msg.content]);

  const dur = msg.audioDuration ?? 0;
  const progress = dur > 0 ? Math.min(currentTime / dur, 1) : 0;
  const toggle = () => {
    if (!audioRef.current) return;
    if (playing) { audioRef.current.pause(); setPlaying(false); }
    else { audioRef.current.play().catch(() => {}); setPlaying(true); }
  };
  return (
    <div className={cn("flex items-center gap-2.5 px-4 py-2.5 rounded-2xl min-w-[180px] max-w-[240px]", isMe ? "bg-white text-black rounded-br-sm" : "bg-white/10 text-white rounded-bl-sm")}>
      <button onClick={toggle} className={cn("w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0", isMe ? "bg-black/10" : "bg-white/15")}>
        {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 ml-0.5" />}
      </button>
      <div className="flex-1 flex items-center gap-0.5 h-5">
        {Array.from({ length: 20 }).map((_, i) => {
          const h = 3 + 12 * Math.abs(Math.sin(i * 0.75 + 0.5));
          return <div key={i} style={{ width: "2px", height: `${h}px`, borderRadius: 2, background: isMe ? (progress * 20 > i ? "#000" : "rgba(0,0,0,0.2)") : (progress * 20 > i ? "#fff" : "rgba(255,255,255,0.2)") }} />;
        })}
      </div>
      <span className={cn("text-xs", isMe ? "text-black/40" : "text-white/40")}>{dur > 0 ? `${dur}s` : ""}</span>
    </div>
  );
}

// ---- Verse Card ----
function VerseCard({ msg, isMe, onReadMore }: { msg: OptimisticMessage; isMe: boolean; onReadMore: () => void }) {
  const verse = parseVerseShare(msg.content);
  if (!verse) return null;
  return (
    <div className={cn("rounded-2xl overflow-hidden max-w-[300px] border", isMe ? "rounded-br-sm border-amber-500/20 bg-amber-950/20" : "rounded-bl-sm border-emerald-500/15 bg-emerald-950/15")}>
      <div className="px-4 pt-3 pb-2 border-b border-white/8 flex items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-[10px] text-white/40 uppercase tracking-widest">Quran · {verse.surah}:{verse.ayah}</p>
          <p className="font-bold text-sm text-white">{verse.surahNameEn}</p>
        </div>
        <p dir="rtl" className="text-base text-white/40 flex-shrink-0" style={{ fontFamily: "'Amiri', serif" }}>{verse.surahNameAr}</p>
      </div>
      <div className="px-4 py-4">
        <p dir="rtl" className="text-right text-white leading-loose" style={{ fontFamily: "'Amiri Quran', 'Amiri', serif", fontSize: "1.35rem", lineHeight: 2.2 }}>
          {verse.arabic}
        </p>
        {verse.translation && <p className="mt-2 text-white/45 text-xs leading-relaxed">{verse.translation}</p>}
      </div>
      <button onClick={onReadMore} className="w-full flex items-center justify-center gap-1.5 py-2 border-t border-white/8 text-xs text-white/30 hover:text-white/60 transition-colors">
        <BookOpen className="w-3 h-3" /> Read in Quran
      </button>
    </div>
  );
}

// ---- Reaction bar ----
function ReactionBar({ reactions, msgId, isMe, onToggle }: { reactions: ApiReaction[]; msgId: string; isMe: boolean; onToggle: (msgId: string, emoji: string) => void }) {
  if (reactions.length === 0) return null;
  const grouped: Record<string, number> = {};
  for (const r of reactions) {
    grouped[r.emoji] = (grouped[r.emoji] || 0) + 1;
  }
  return (
    <div className={cn("flex gap-1 flex-wrap mt-1", isMe ? "justify-end" : "justify-start")}>
      {Object.entries(grouped).map(([emoji, count]) => (
        <button key={emoji} onClick={() => onToggle(msgId, emoji)}
          className="flex items-center gap-0.5 bg-white/8 hover:bg-white/12 rounded-full px-2 py-0.5 text-xs transition-colors">
          <span>{emoji}</span>
          <span className="text-white/50 text-[10px]">{count}</span>
        </button>
      ))}
    </div>
  );
}

// ---- Message bubble ----
function MessageBubble({
  msg, isMe, senderName, senderColor, parentMsg,
  onRetry, onOpenQuran, onReply, onReact,
}: {
  msg: OptimisticMessage;
  isMe: boolean;
  senderName: string;
  senderColor?: string;
  parentMsg?: OptimisticMessage;
  onRetry: () => void;
  onOpenQuran: (surah: number, ayah: number) => void;
  onReply: (msg: OptimisticMessage) => void;
  onReact: (msgId: string, emoji: string) => void;
}) {
  const [showActions, setShowActions] = useState(false);
  const isSending = msg._localStatus === "sending";
  const isFailed = msg._localStatus === "failed";
  const emojiOnly = msg.type === "text" && isEmojiOnly(msg.content);

  return (
    <div
      className={cn("flex flex-col", isMe ? "items-end" : "items-start", isSending && "opacity-70")}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {!isMe && <span className="text-xs font-semibold mb-0.5 ml-1" style={{ color: senderColor || "#aaa" }}>{senderName}</span>}

      {/* Reply quote */}
      {parentMsg && (
        <div className={cn("mb-1 max-w-[260px] px-3 py-1.5 rounded-xl border-l-2 bg-white/4 text-xs text-white/40 truncate", isMe ? "border-white/30" : "border-white/20")}>
          {parentMsg.type === "verse" ? (() => { const v = parseVerseShare(parentMsg.content); return v ? `${v.surahNameEn} ${v.surah}:${v.ayah}` : "Verse"; })() : parentMsg.content}
        </div>
      )}

      {/* Bubble + floating actions */}
      <div className="relative">
        {/* Floating action bar — beside the bubble, never shifts layout */}
        {showActions && !isSending && !isFailed && (
          <div className={cn(
            "absolute top-1/2 -translate-y-1/2 flex items-center gap-0.5 bg-[#252525] rounded-full px-1.5 py-1 shadow-xl border border-white/10 z-20 whitespace-nowrap",
            isMe ? "right-full mr-2" : "left-full ml-2"
          )}>
            {QUICK_REACTIONS.map((e) => (
              <button key={e} onClick={() => onReact(msg.id, e)}
                className="text-base w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center transition-colors">
                {e}
              </button>
            ))}
            <div className="w-px h-4 bg-white/10 mx-0.5" />
            <button onClick={() => onReply(msg)} className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center transition-colors text-white/35 hover:text-white">
              <Reply className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Bubble content — width never affected by actions */}
        {msg.type === "verse" ? (
          <VerseCard msg={msg} isMe={isMe} onReadMore={() => {
            const v = parseVerseShare(msg.content);
            if (v) onOpenQuran(v.surah, v.ayah);
          }} />
        ) : msg.type === "image" ? (
          <div className="rounded-2xl overflow-hidden max-w-[240px] shadow-md">
            <img src={msg.content} alt="" className="w-full object-cover" loading="lazy" />
          </div>
        ) : msg.type === "voice" ? (
          <VoiceMessage msg={msg} isMe={isMe} />
        ) : emojiOnly ? (
          /* Emoji-only: big emoji, no bubble box */
          <div className="text-4xl leading-none select-none px-1 py-0.5">
            {msg.content}
          </div>
        ) : (
          /* Regular text bubble — w-fit ensures natural wrapping, max-w caps it */
          <div className={cn(
            "px-4 py-2.5 rounded-2xl w-fit text-sm leading-relaxed break-words",
            "max-w-[280px] sm:max-w-xs",
            isMe ? "bg-white text-black rounded-br-sm" : "bg-white/10 text-white rounded-bl-sm",
            isFailed && "ring-1 ring-red-500/50"
          )}>
            {msg.content}
          </div>
        )}
      </div>

      {/* Reactions */}
      {msg.reactions && msg.reactions.length > 0 && (
        <ReactionBar reactions={msg.reactions} msgId={msg.id} isMe={isMe} onToggle={onReact} />
      )}

      {/* Meta */}
      <div className="flex items-center gap-2 mt-0.5">
        <span className="text-[10px] text-white/25">{formatRelTime(msg.createdAt)}</span>
        {isSending && <span className="text-[10px] text-white/25">Sending...</span>}
        {isFailed && (
          <button onClick={onRetry} className="flex items-center gap-1 text-[10px] text-red-400 hover:text-red-300">
            <AlertCircle className="w-3 h-3" /> Failed · Retry
          </button>
        )}
      </div>
    </div>
  );
}

// ---- Main Chat View ----
interface Props {
  conversation: ApiConversation;
  onBack?: () => void;
}

export default function ChatView({ conversation, onBack }: Props) {
  const { session, messages, loadMessages, sendMessage, retrySend, typing, startTyping, stopTyping, onlineUsers, conversations } = useApp();
  const me = session!;
  const convMessages = messages[conversation.id] ?? [];

  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [showImages, setShowImages] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const [replyTo, setReplyTo] = useState<OptimisticMessage | null>(null);
  const [quranOpen, setQuranOpen] = useState<{ surah?: number; ayah?: number } | null>(null);
  const [reactTarget, setReactTarget] = useState<string | null>(null);
  // Local reactions state (merge from WS events)
  const [localReactions, setLocalReactions] = useState<Record<string, ApiReaction[]>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const textInputRef = useRef<HTMLTextAreaElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const other = conversation.members.find((m) => m.id !== me.userId);
  const isOtherOnline = other ? onlineUsers.has(other.id) : false;
  const convTyping = (typing[conversation.id] || []).filter((t) => t.userId !== me.userId);
  const convName = conversation.isGroup
    ? (conversation.name || conversation.members.filter((m) => m.id !== me.userId).map((m) => m.name.split(" ")[0]).join(", "))
    : (other?.name ?? "Unknown");

  useEffect(() => { loadMessages(conversation.id); }, [conversation.id]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [convMessages.length, convTyping.length]);

  function getReactions(msgId: string): ApiReaction[] {
    return localReactions[msgId] ?? (convMessages.find((m) => m.id === msgId)?.reactions ?? []);
  }

  async function toggleReaction(msgId: string, emoji: string) {
    if (!session || msgId.startsWith("local-")) return;
    const result = await api.reactions.toggle(msgId, session.userId, emoji).catch(() => null);
    if (result) setLocalReactions((prev) => ({ ...prev, [msgId]: result.reactions }));
  }

  async function handleSendText() {
    if (!text.trim()) return;
    const content = text.trim();
    setText("");
    stopTyping(conversation.id);
    await sendMessage(conversation.id, "text", content, undefined, replyTo?.id ?? undefined);
    setReplyTo(null);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendText(); }
    if (e.key === "Escape") setReplyTo(null);
  }

  function handleTextChange(e: React.ChangeEvent<HTMLInputElement>) {
    setText(e.target.value);
    startTyping(conversation.id);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => stopTyping(conversation.id), 3000);
  }

  function onEmojiSelect(emoji: { native: string }) {
    setText((p) => p + emoji.native);
    textInputRef.current?.focus();
    setShowEmoji(false);
  }

  function handleImageFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => { await sendMessage(conversation.id, "image", ev.target?.result as string); };
    reader.readAsDataURL(file);
    e.target.value = "";
    setShowImages(false);
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (blob.size < 100) { setIsRecording(false); setRecordDuration(0); return; }
        const dur = recordDuration;
        setIsRecording(false); setRecordDuration(0);

        // Convert blob to base64 then upload to server for a stable URL
        const reader = new FileReader();
        reader.onload = async (ev) => {
          const dataUrl = ev.target?.result as string;
          const [header, b64] = dataUrl.split(",");
          const mimeType = header.match(/:(.*?);/)?.[1] ?? "audio/webm";
          try {
            const res = await fetch("/api/voice/upload", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ data: b64, mimeType }),
            });
            if (!res.ok) throw new Error("Upload failed");
            const { url } = await res.json();
            await sendMessage(conversation.id, "voice", url, dur);
          } catch {
            // Fallback: store full data URL (works for sender, may not for recipient)
            await sendMessage(conversation.id, "voice", dataUrl, dur);
          }
        };
        reader.readAsDataURL(blob);
      };
      mr.start(100);
      mediaRecorderRef.current = mr;
      setIsRecording(true); setRecordDuration(0);
      let d = 0;
      recordTimerRef.current = setInterval(() => { d++; setRecordDuration(d); }, 1000);
    } catch { alert("Microphone access required."); }
  }

  function stopRecording() {
    if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    if (mediaRecorderRef.current?.state !== "inactive") mediaRecorderRef.current?.stop();
  }

  const stockImages = [
    "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=300&q=80",
    "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=300&q=80",
    "https://images.unsplash.com/photo-1470596090810-0a5f02c8a1b2?w=300&q=80",
    "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=300&q=80",
  ];

  if (quranOpen !== null) {
    return (
      <QuranReader onClose={() => setQuranOpen(null)} conversations={conversations} initialSurah={quranOpen.surah || 1} initialAyah={quranOpen.ayah} />
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#1a1a1a]">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-white/8 bg-[#141414]">
        {onBack && <button onClick={onBack} className="text-white/60 hover:text-white"><ArrowLeft className="w-5 h-5" /></button>}
        <Avatar user={other} size="md" />
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-sm text-white truncate">{convName}</h2>
          {convTyping.length > 0 ? <p className="text-xs text-emerald-400">{convTyping[0].userName.split(" ")[0]} is typing...</p>
            : isOtherOnline ? <p className="text-xs text-green-400">Online</p> : null}
        </div>
        {conversation.streak > 0 && <span className="flex items-center gap-1 text-sm"><span>🔥</span><span className="font-bold text-orange-400">{conversation.streak}</span></span>}
        <button onClick={() => setQuranOpen(getLastPosition())} className="p-2 rounded-full hover:bg-white/8 text-emerald-400/60 hover:text-emerald-400 transition-colors" title="Open Quran">
          <BookOpen className="w-4 h-4" />
        </button>
        <button className="p-2 rounded-full hover:bg-white/8 text-white/50"><Phone className="w-4 h-4" /></button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {convMessages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 text-white/15">
            <BookOpen className="w-7 h-7 mb-2" />
            <p className="text-sm">Share a verse or say hello</p>
          </div>
        )}
        {convMessages.map((msg) => {
          const isMe = msg.senderId === me.userId;
          const sender = conversation.members.find((m) => m.id === msg.senderId);
          const parentMsg = msg.parentMessageId ? convMessages.find((m) => m.id === msg.parentMessageId) : undefined;
          return (
            <MessageBubble
              key={msg._localId || msg.id}
              msg={{ ...msg, reactions: getReactions(msg.id) }}
              isMe={isMe}
              senderName={sender?.name?.split(" ")[0] ?? "?"}
              senderColor={sender?.colorTheme}
              parentMsg={parentMsg}
              onRetry={() => msg._localId && retrySend(conversation.id, msg._localId)}
              onOpenQuran={(surah, ayah) => setQuranOpen({ surah, ayah })}
              onReply={(m) => { setReplyTo(m); textInputRef.current?.focus(); }}
              onReact={toggleReaction}
            />
          );
        })}
        {convTyping.length > 0 && (
          <div className="flex"><div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-white/10 flex gap-1 items-end">
            {[0, 150, 300].map((d, i) => <span key={i} className="w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce" style={{ animationDelay: `${d}ms` }} />)}
          </div></div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Emoji picker */}
      {showEmoji && (
        <div className="border-t border-white/8 flex justify-center p-2 bg-[#1a1a1a]">
          <Picker data={data} onEmojiSelect={onEmojiSelect} theme="dark" previewPosition="none" skinTonePosition="none" perLine={8} maxFrequentRows={2} />
        </div>
      )}

      {/* Image picker */}
      {showImages && (
        <div className="border-t border-white/8 bg-[#1a1a1a] p-3">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs text-white/40">Choose photo</span>
            <button onClick={() => setShowImages(false)}><X className="w-4 h-4 text-white/40" /></button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {stockImages.map((url, i) => (
              <button key={i} onClick={() => { sendMessage(conversation.id, "image", url); setShowImages(false); }} className="aspect-square rounded-lg overflow-hidden hover:opacity-80">
                <img src={url} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
            <button onClick={() => { setShowImages(false); fileRef.current?.click(); }} className="aspect-square rounded-lg bg-white/8 flex items-center justify-center">
              <ImgIcon className="w-5 h-5 text-white/30" />
            </button>
          </div>
        </div>
      )}

      {/* Reply bar */}
      {replyTo && (
        <div className="flex items-center gap-3 px-4 py-2 border-t border-white/8 bg-[#141414]">
          <Reply className="w-3.5 h-3.5 text-white/30 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-white/40 font-medium">Replying to {replyTo.senderId === me.userId ? "yourself" : conversation.members.find((m) => m.id === replyTo.senderId)?.name?.split(" ")[0]}</p>
            <p className="text-xs text-white/30 truncate">
              {replyTo.type === "verse" ? (() => { const v = parseVerseShare(replyTo.content); return v ? `${v.surahNameEn} ${v.surah}:${v.ayah}` : "Verse"; })() : replyTo.content}
            </p>
          </div>
          <button onClick={() => setReplyTo(null)} className="text-white/30 hover:text-white"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Input bar */}
      <div className="px-3 py-3 border-t border-white/8 bg-[#141414] flex items-center gap-2">
        <button onClick={() => setQuranOpen(getLastPosition())} className="p-2 rounded-full hover:bg-white/8 transition-colors flex-shrink-0">
          <BookOpen className="w-5 h-5 text-emerald-400/70 hover:text-emerald-400" />
        </button>
        <div className="flex-1 flex items-center bg-white/8 rounded-full px-4 py-2.5 gap-2">
          <input ref={textInputRef} type="text" value={text} onChange={handleTextChange} onKeyDown={handleKeyDown}
            placeholder={replyTo ? "Reply..." : "Message..."}
            className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-white/30 min-w-0" />
          <button onClick={() => { setShowEmoji(!showEmoji); setShowImages(false); }} className="text-white/25 hover:text-white/60">
            <Smile className="w-4.5 h-4.5" />
          </button>
        </div>
        <button onClick={() => { setShowImages(!showImages); setShowEmoji(false); }} className="p-2 rounded-full hover:bg-white/8 text-white/35 flex-shrink-0">
          <ImgIcon className="w-5 h-5" />
        </button>
        {text.trim() ? (
          <button onClick={handleSendText} className="p-2.5 rounded-full bg-white text-black hover:bg-white/90 flex-shrink-0"><Send className="w-4 h-4" /></button>
        ) : (
          <button
            onPointerDown={(e) => { e.preventDefault(); startRecording(); }}
            onPointerUp={stopRecording}
            className={cn("p-2.5 rounded-full transition-all flex-shrink-0", isRecording ? "bg-red-500 text-white record-pulse" : "hover:bg-white/8 text-white/40")}
          >
            {isRecording ? <span className="text-xs font-bold w-5 text-center block">{recordDuration}s</span> : <Mic className="w-5 h-5" />}
          </button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageFile} />
    </div>
  );
}
