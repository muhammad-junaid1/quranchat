import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { ApiConversation } from "@/lib/api";
import Avatar from "./Avatar";
import { useApp, type OptimisticMessage } from "@/lib/context";
import { parseVerseShare, type VerseShare } from "@/lib/quran";
import QuranReader from "./QuranReader";
import {
  ArrowLeft, Image as ImgIcon, Mic,
  Phone, Send, Smile, Video, X, Play, Pause,
  BookOpen, RefreshCw, AlertCircle,
} from "lucide-react";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";

function formatRelTime(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function base64ToUrl(b64: string): string {
  if (b64.startsWith("data:") || b64.startsWith("http")) return b64;
  return `data:audio/webm;base64,${b64}`;
}

// --- Voice Message ---
function VoiceMessage({ msg, isMe }: { msg: OptimisticMessage; isMe: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!msg.content || msg.content === "voice_message") return;
    const url = base64ToUrl(msg.content);
    audioRef.current = new Audio(url);
    audioRef.current.onended = () => { setPlaying(false); setCurrentTime(0); };
    audioRef.current.ontimeupdate = () => setCurrentTime(audioRef.current?.currentTime ?? 0);
    return () => { audioRef.current?.pause(); audioRef.current = null; };
  }, [msg.content]);

  function toggle() {
    if (!audioRef.current) return;
    if (playing) { audioRef.current.pause(); setPlaying(false); }
    else { audioRef.current.play(); setPlaying(true); }
  }

  const duration = msg.audioDuration ?? 0;
  const progress = duration > 0 ? Math.min(currentTime / duration, 1) : 0;

  return (
    <div className={cn(
      "flex items-center gap-2.5 px-4 py-2.5 rounded-2xl min-w-[180px] max-w-[260px]",
      isMe ? "bg-white text-black rounded-br-sm" : "bg-white/10 text-white rounded-bl-sm"
    )}>
      <button onClick={toggle} className={cn(
        "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0",
        isMe ? "bg-black/10 hover:bg-black/20" : "bg-white/15 hover:bg-white/25"
      )}>
        {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
      </button>
      <div className="flex-1 flex items-center gap-0.5 h-6">
        {Array.from({ length: 22 }).map((_, i) => {
          const h = 3 + 14 * Math.abs(Math.sin(i * 0.75 + 0.5));
          const filled = progress * 22 > i;
          return (
            <div key={i} style={{ width: "2.5px", height: `${h}px`, borderRadius: 2, transition: "background 0.1s",
              background: isMe ? (filled ? "#000" : "rgba(0,0,0,0.2)") : (filled ? "#fff" : "rgba(255,255,255,0.2)"),
              animation: playing ? `audioWave 0.8s ease-in-out infinite ${i * 35}ms` : "none",
              transformOrigin: "center",
            }} />
          );
        })}
      </div>
      <span className={cn("text-xs flex-shrink-0", isMe ? "text-black/50" : "text-white/50")}>
        {duration > 0 ? `${duration}s` : playing ? `${Math.round(currentTime)}s` : ""}
      </span>
    </div>
  );
}

// --- Verse Card ---
function VerseCard({ verse, isMe, onReadMore }: { verse: VerseShare; isMe: boolean; onReadMore: () => void }) {
  return (
    <div className={cn(
      "rounded-2xl overflow-hidden max-w-[300px] border",
      isMe ? "rounded-br-sm border-white/20 bg-white/5" : "rounded-bl-sm border-white/10 bg-white/5"
    )}>
      {/* Header */}
      <div className="px-4 pt-3 pb-2 border-b border-white/8 flex items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-xs text-white/60 uppercase tracking-widest">Quran</p>
          <p className="font-bold text-sm text-white">{verse.surahNameEn} · {verse.surah}:{verse.ayah}</p>
        </div>
        <p dir="rtl" className="text-base text-white/50 flex-shrink-0" style={{ fontFamily: "'Amiri', serif" }}>
          {verse.surahNameAr}
        </p>
      </div>

      {/* Arabic */}
      <div className="px-4 py-4">
        <p
          dir="rtl"
          className="text-right text-white leading-loose"
          style={{ fontFamily: "'Amiri Quran', 'Amiri', serif", fontSize: "1.35rem", lineHeight: 2.2 }}
        >
          {verse.arabic}
        </p>

        {verse.translation && (
          <p className="mt-3 text-white/50 text-xs leading-relaxed" style={{ fontFamily: "'Inter', sans-serif" }}>
            {verse.translation}
          </p>
        )}
      </div>

      {/* Footer */}
      <button
        onClick={onReadMore}
        className="w-full flex items-center justify-center gap-1.5 py-2.5 border-t border-white/8 text-xs text-white/40 hover:text-white/70 transition-colors"
      >
        <BookOpen className="w-3 h-3" />
        Read in Quran
      </button>
    </div>
  );
}

// --- Message Bubble ---
function MessageBubble({
  msg, isMe, senderName, senderColor, onRetry, onOpenQuran,
}: {
  msg: OptimisticMessage;
  isMe: boolean;
  senderName: string;
  senderColor?: string;
  onRetry: () => void;
  onOpenQuran: (surah: number, ayah: number) => void;
}) {
  const isSending = msg._localStatus === "sending";
  const isFailed = msg._localStatus === "failed";

  function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <div className={cn("flex flex-col", isMe ? "items-end" : "items-start", isSending && "opacity-70")}>
        {!isMe && <span className="text-xs font-semibold mb-0.5 ml-1" style={{ color: senderColor || "#aaa" }}>{senderName}</span>}
        {children}
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[10px] text-white/30">{formatRelTime(msg.createdAt)}</span>
          {isSending && <span className="text-[10px] text-white/30 flex items-center gap-1"><span className="w-1 h-1 bg-white/30 rounded-full animate-pulse inline-block" /> Sending</span>}
          {isFailed && (
            <button onClick={onRetry} className="flex items-center gap-1 text-[10px] text-red-400 hover:text-red-300">
              <AlertCircle className="w-3 h-3" />
              Failed · Tap to retry
            </button>
          )}
        </div>
      </div>
    );
  }

  if (msg.type === "verse") {
    const verse = parseVerseShare(msg.content);
    if (verse) {
      return (
        <Wrapper>
          <VerseCard verse={verse} isMe={isMe} onReadMore={() => onOpenQuran(verse.surah, verse.ayah)} />
        </Wrapper>
      );
    }
  }

  if (msg.type === "image") {
    return (
      <Wrapper>
        <div className="rounded-2xl overflow-hidden max-w-[240px] shadow-md">
          <img src={msg.content} alt="" className="w-full object-cover" loading="lazy" />
        </div>
      </Wrapper>
    );
  }

  if (msg.type === "voice") {
    return <Wrapper><VoiceMessage msg={msg} isMe={isMe} /></Wrapper>;
  }

  return (
    <Wrapper>
      <div className={cn(
        "px-4 py-2 rounded-2xl max-w-[75%] text-sm leading-relaxed break-words",
        isMe ? "bg-white text-black rounded-br-sm" : "bg-white/10 text-white rounded-bl-sm",
        isFailed && "ring-1 ring-red-500/50"
      )}>
        {msg.content}
      </div>
    </Wrapper>
  );
}

// --- Main Chat View ---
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
  const [quranOpen, setQuranOpen] = useState<{ surah?: number; ayah?: number } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const other = conversation.members.find((m) => m.id !== me.userId);
  const isOtherOnline = other ? onlineUsers.has(other.id) : false;
  const convTyping = (typing[conversation.id] || []).filter((t) => t.userId !== me.userId);
  const convName = conversation.isGroup
    ? (conversation.name || conversation.members.filter((m) => m.id !== me.userId).map((m) => m.name.split(" ")[0]).join(", "))
    : (other?.name ?? "Unknown");

  useEffect(() => { loadMessages(conversation.id); }, [conversation.id]);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [convMessages.length, convTyping.length]);

  function handleTextChange(e: React.ChangeEvent<HTMLInputElement>) {
    setText(e.target.value);
    startTyping(conversation.id);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => stopTyping(conversation.id), 3000);
  }

  async function handleSendText() {
    if (!text.trim()) return;
    const content = text.trim();
    setText("");
    stopTyping(conversation.id);
    await sendMessage(conversation.id, "text", content);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendText(); }
  }

  function onEmojiSelect(emoji: { native: string }) {
    setText((prev) => prev + emoji.native);
    textInputRef.current?.focus();
    setShowEmoji(false);
  }

  function handleImageFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      await sendMessage(conversation.id, "image", ev.target?.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
    setShowImages(false);
  }

  async function sendStockImage(url: string) {
    setShowImages(false);
    await sendMessage(conversation.id, "image", url);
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
        const reader = new FileReader();
        reader.onload = async (ev) => {
          const base64 = (ev.target?.result as string).split(",")[1];
          const dur = recordDuration;
          setIsRecording(false);
          setRecordDuration(0);
          await sendMessage(conversation.id, "voice", base64, dur);
        };
        reader.readAsDataURL(blob);
      };
      mr.start(100);
      mediaRecorderRef.current = mr;
      setIsRecording(true);
      setRecordDuration(0);
      let dur = 0;
      recordTimerRef.current = setInterval(() => { dur++; setRecordDuration(dur); }, 1000);
    } catch {
      alert("Microphone permission is required.");
    }
  }

  function stopRecording() {
    if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    if (mediaRecorderRef.current?.state !== "inactive") mediaRecorderRef.current?.stop();
  }

  const stockImages = [
    "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=300&q=80",
    "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=300&q=80",
    "https://images.unsplash.com/photo-1470596090810-0a5f02c8a1b2?w=300&q=80",
    "https://images.unsplash.com/photo-1516912481808-3406841bd33c?w=300&q=80",
    "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=300&q=80",
    "https://images.unsplash.com/photo-1518717758536-85ae29035b6d?w=300&q=80",
    "https://images.unsplash.com/photo-1506748686214-e9df14d4d9d0?w=300&q=80",
    "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=300&q=80",
  ];

  if (quranOpen !== null) {
    return (
      <QuranReader
        onClose={() => setQuranOpen(null)}
        conversations={conversations}
        initialSurah={quranOpen.surah || 1}
        initialAyah={quranOpen.ayah}
      />
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#1a1a1a]">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-white/8 bg-[#141414]">
        {onBack && (
          <button onClick={onBack} className="text-white/60 hover:text-white transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div className="flex -space-x-2">
          {conversation.isGroup
            ? conversation.members.filter((m) => m.id !== me.userId).slice(0, 3).map((m, i) => (
                <Avatar key={i} user={m} size="sm" className="ring-2 ring-[#141414]" />
              ))
            : <Avatar user={other} size="md" />
          }
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-sm text-white truncate">{convName}</h2>
          {convTyping.length > 0 ? (
            <p className="text-xs text-[#0EABF4]">{convTyping[0].userName.split(" ")[0]} is typing...</p>
          ) : isOtherOnline ? (
            <p className="text-xs text-green-400">Online</p>
          ) : null}
        </div>
        {conversation.streak > 0 && (
          <span className="flex items-center gap-1 text-sm">
            <span className="streak-glow">🔥</span>
            <span className="font-bold text-orange-400">{conversation.streak}</span>
          </span>
        )}
        <button
          onClick={() => setQuranOpen({})}
          className="p-2 rounded-full hover:bg-white/8 text-white/60 hover:text-white transition-colors"
          title="Open Quran"
        >
          <BookOpen className="w-4 h-4" />
        </button>
        <button className="p-2 rounded-full hover:bg-white/8 text-white/60 hover:text-white transition-colors">
          <Phone className="w-4 h-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {convMessages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 text-white/20">
            <BookOpen className="w-8 h-8 mb-2" />
            <p className="text-sm">Share a verse or send a message</p>
          </div>
        )}
        {convMessages.map((msg) => {
          const isMe = msg.senderId === me.userId;
          const sender = conversation.members.find((m) => m.id === msg.senderId);
          return (
            <MessageBubble
              key={msg._localId || msg.id}
              msg={msg}
              isMe={isMe}
              senderName={sender?.name?.split(" ")[0] ?? "?"}
              senderColor={sender?.colorTheme}
              onRetry={() => msg._localId && retrySend(conversation.id, msg._localId)}
              onOpenQuran={(surah, ayah) => setQuranOpen({ surah, ayah })}
            />
          );
        })}
        {convTyping.length > 0 && (
          <div className="flex items-start">
            <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-white/10">
              <span className="inline-flex gap-1 items-end">
                {[0, 150, 300].map((d, i) => (
                  <span key={i} className="w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce" style={{ animationDelay: `${d}ms` }} />
                ))}
              </span>
            </div>
          </div>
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
            <span className="text-xs font-semibold text-white/40">Choose a photo</span>
            <button onClick={() => setShowImages(false)}><X className="w-4 h-4 text-white/40" /></button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {stockImages.map((url, i) => (
              <button key={i} onClick={() => sendStockImage(url)} className="aspect-square rounded-lg overflow-hidden hover:opacity-80 transition-opacity">
                <img src={url} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
            <button onClick={() => { setShowImages(false); fileRef.current?.click(); }} className="aspect-square rounded-lg bg-white/8 flex items-center justify-center hover:bg-white/12 transition-colors">
              <ImgIcon className="w-5 h-5 text-white/40" />
            </button>
          </div>
        </div>
      )}

      {/* Input Bar */}
      <div className="px-3 py-3 border-t border-white/8 bg-[#141414] flex items-center gap-2">
        <button
          onClick={() => setQuranOpen({})}
          className="p-2 rounded-full hover:bg-white/8 transition-colors flex-shrink-0"
          title="Share a verse"
        >
          <BookOpen className="w-5 h-5 text-emerald-400/80 hover:text-emerald-400" />
        </button>

        <div className="flex-1 flex items-center bg-white/8 rounded-full px-4 py-2.5 gap-2">
          <input
            ref={textInputRef}
            type="text"
            value={text}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder="Message..."
            className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-white/30 min-w-0"
          />
          <button
            onClick={() => { setShowEmoji(!showEmoji); setShowImages(false); }}
            className="flex-shrink-0 text-white/30 hover:text-white/60 transition-colors"
          >
            <Smile className="w-5 h-5" />
          </button>
        </div>

        <button
          onClick={() => { setShowImages(!showImages); setShowEmoji(false); }}
          className="p-2 rounded-full hover:bg-white/8 transition-colors flex-shrink-0 text-white/40"
        >
          <ImgIcon className="w-5 h-5" />
        </button>

        {text.trim() ? (
          <button onClick={handleSendText} className="p-2.5 rounded-full bg-white text-black hover:bg-white/90 transition-colors flex-shrink-0">
            <Send className="w-4 h-4" />
          </button>
        ) : (
          <button
            onPointerDown={(e) => { e.preventDefault(); startRecording(); }}
            onPointerUp={stopRecording}
            className={cn(
              "p-2.5 rounded-full transition-all flex-shrink-0",
              isRecording ? "bg-red-500 text-white record-pulse" : "hover:bg-white/8 text-white/50"
            )}
          >
            {isRecording
              ? <span className="text-xs font-bold w-5 text-center block">{recordDuration}s</span>
              : <Mic className="w-5 h-5" />
            }
          </button>
        )}
      </div>

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageFile} />
    </div>
  );
}
