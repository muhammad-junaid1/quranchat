import { useState, useEffect, useRef } from "react";
import {
  getSurahList, getSurah,
  type Surah, type SurahWithEditions, type VerseShare,
} from "@/lib/quran";
import { api, type ApiReflection, type ApiFavorite } from "@/lib/api";
import { useApp } from "@/lib/context";
import { cn } from "@/lib/utils";
import type { ApiConversation } from "@/lib/api";
import {
  X, ChevronLeft, ChevronRight, Search, Share2, BookOpen,
  Loader2, Pencil, Heart, Globe, Lock, CheckCheck,
  MessageSquare, Bold, Italic, Underline, Quote,
  ImagePlus, ChevronDown, ChevronUp, Trash2,
  BookText, Send, Edit2,
} from "lucide-react";

// ── Progress ──────────────────────────────────────────────
const PROGRESS_KEY = "ayat_quran_progress";
function getVisited(): Set<number> {
  try { return new Set(JSON.parse(localStorage.getItem(PROGRESS_KEY) || "[]")); } catch { return new Set(); }
}
function markVisited(n: number) {
  const v = getVisited(); v.add(n);
  localStorage.setItem(PROGRESS_KEY, JSON.stringify([...v]));
}

// ── Reading position persistence ──────────────────────────
const LAST_POS_KEY = "ayat_last_position";
export function getLastPosition(): { surah: number; ayah?: number } {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_POS_KEY) || "{}");
    if (saved.surah && saved.surah >= 1 && saved.surah <= 114) return saved;
  } catch {}
  return { surah: 1 };
}
function savePosition(surah: number, ayah?: number) {
  localStorage.setItem(LAST_POS_KEY, JSON.stringify({ surah, ayah: ayah ?? undefined }));
}

function favKey(s: number, a: number) { return `${s}:${a}`; }

// ── Tafsir sources ────────────────────────────────────────
const TAFSIR_SOURCES = [
  { id: 93,  name: "Ibn Kathir", lang: "English" },
  { id: 131, name: "Clear Quran (Khattab)", lang: "English" },
  { id: 17,  name: "Maarif ul Quran", lang: "English" },
  { id: 169, name: "Ibn Kathir", lang: "Arabic" },
  { id: 168, name: "Al-Jalalayn", lang: "Arabic" },
];

async function fetchTafsirText(surah: number, ayah: number, sourceId: number): Promise<string> {
  const r = await fetch(`https://api.quran.com/api/v4/tafsirs/${sourceId}/by_ayah/${surah}:${ayah}`);
  if (!r.ok) return "Tafsir not available for this verse.";
  const data = await r.json();
  return data.tafsir?.text || "Tafsir not available for this verse.";
}

// ── Inline mushaf verse badge ─────────────────────────────
// Uses the Unicode Arabic End-of-Ayah character ۝ (U+06DD) as background rosette
function AyahBadge({ n }: { n: number }) {
  return (
    <span
      dir="ltr"
      aria-label={`Verse ${n}`}
      className="relative inline-block align-middle select-none"
      style={{ width: "1.9rem", height: "1.9rem", verticalAlign: "middle", flexShrink: 0 }}
    >
      <span
        aria-hidden
        style={{
          fontFamily: "'Amiri', 'Amiri Quran', serif",
          fontSize: "1.9rem",
          lineHeight: "1.9rem",
          color: "rgba(211, 159, 55, 0.55)",
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        ۝
      </span>
      <span
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: n > 99 ? "0.42rem" : "0.54rem",
          fontWeight: 700,
          color: "rgba(211, 159, 55, 0.9)",
          fontFamily: "'Inter', sans-serif",
          letterSpacing: "-0.01em",
          paddingTop: "0.08rem",
        }}
      >
        {n}
      </span>
    </span>
  );
}

// ── Rich text editor ──────────────────────────────────────
function RichEditor({
  html, onChange, placeholder, minHeight = 160,
}: { html: string; onChange: (v: string) => void; placeholder?: string; minHeight?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  function exec(cmd: string, val?: string) {
    ref.current?.focus();
    document.execCommand(cmd, false, val ?? undefined);
    if (ref.current) onChange(ref.current.innerHTML);
  }

  useEffect(() => {
    if (ref.current && ref.current.innerHTML === "" && html) {
      ref.current.innerHTML = html;
    }
  }, []);

  return (
    <div className="rounded-xl border border-white/10 overflow-hidden bg-white/4 focus-within:border-white/25 transition-colors">
      <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-white/8 bg-white/3">
        {[
          { icon: <Bold className="w-3.5 h-3.5" />, cmd: "bold", title: "Bold" },
          { icon: <Italic className="w-3.5 h-3.5" />, cmd: "italic", title: "Italic" },
          { icon: <Underline className="w-3.5 h-3.5" />, cmd: "underline", title: "Underline" },
          { icon: <Quote className="w-3.5 h-3.5" />, cmd: "formatBlock", title: "Block quote", val: "blockquote" },
        ].map((t) => (
          <button
            key={t.cmd}
            type="button"
            onMouseDown={(e) => { e.preventDefault(); exec(t.cmd, (t as { val?: string }).val); }}
            title={t.title}
            className="p-1.5 rounded text-white/35 hover:text-white hover:bg-white/8 transition-colors"
          >
            {t.icon}
          </button>
        ))}
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onInput={() => { if (ref.current) onChange(ref.current.innerHTML); }}
        className="overflow-y-auto px-3 py-3 text-sm text-white leading-relaxed outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-white/25"
        data-placeholder={placeholder || "Write…"}
        style={{ minHeight, maxHeight: 320, wordBreak: "break-word" }}
      />
    </div>
  );
}

// ── Reflection card ───────────────────────────────────────
type ReflectionRow = { reflection: ApiReflection; user: ApiReflection["user"] };

function ReflectionCard({
  r, isOwn, onEdit, onDelete, onShare,
}: {
  r: ReflectionRow;
  isOwn: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onShare: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const LIMIT = 200;
  const text = r.reflection.text;
  const isHtml = /<[a-z][\s\S]*>/i.test(text);
  const plainLen = isHtml ? text.replace(/<[^>]+>/g, "").length : text.length;

  return (
    <div className="flex gap-3 group">
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0 mt-0.5"
        style={{ backgroundColor: r.user?.colorTheme || "#555" }}
      >
        {(r.user?.name || "?")[0]}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <p className="text-xs font-bold text-white/70">{r.user?.name}</p>
          {r.reflection.isPublic && <Globe className="w-2.5 h-2.5 text-white/20" />}
          {isOwn && (
            <span className="ml-auto flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={onEdit} className="p-1 rounded text-white/25 hover:text-white/70 hover:bg-white/8 transition-colors"><Edit2 className="w-3 h-3" /></button>
              <button onClick={onShare} className="p-1 rounded text-white/25 hover:text-emerald-400 hover:bg-white/8 transition-colors"><Send className="w-3 h-3" /></button>
              <button onClick={onDelete} className="p-1 rounded text-white/25 hover:text-red-400 hover:bg-white/8 transition-colors"><Trash2 className="w-3 h-3" /></button>
            </span>
          )}
        </div>
        {isHtml ? (
          <div
            className={cn("prose-sm text-white/70 leading-relaxed", !expanded && plainLen > LIMIT && "line-clamp-5")}
            style={{ fontSize: "0.82rem" }}
            dangerouslySetInnerHTML={{ __html: text }}
          />
        ) : (
          <p className={cn("text-white/70 text-[0.82rem] leading-relaxed", !expanded && plainLen > LIMIT && "line-clamp-5")}>
            {text}
          </p>
        )}
        {plainLen > LIMIT && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="mt-1 flex items-center gap-1 text-[11px] text-emerald-400/60 hover:text-emerald-400 transition-colors"
          >
            {expanded ? <><ChevronUp className="w-3 h-3" />Show less</> : <><ChevronDown className="w-3 h-3" />Read more</>}
          </button>
        )}
        <p className="text-[10px] text-white/20 mt-1.5">
          {new Date(r.reflection.createdAt).toLocaleDateString()}
        </p>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
interface Props {
  onClose: () => void;
  conversations: ApiConversation[];
  initialSurah?: number;
  initialAyah?: number;
}

type DrawerMode = "reflections" | "tafsir" | null;

export default function QuranReader({ onClose, conversations, initialSurah = 1, initialAyah }: Props) {
  const { session, sendMessage } = useApp();
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [currentSurahNum, setCurrentSurahNum] = useState(initialSurah);
  const [surahData, setSurahData] = useState<SurahWithEditions | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSurahList, setShowSurahList] = useState(false);
  const [surahSearch, setSurahSearch] = useState("");
  const [showTranslation, setShowTranslation] = useState(true);

  // Favorites
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [favList, setFavList] = useState<ApiFavorite[]>([]);
  const [showFavorites, setShowFavorites] = useState(false);

  // Multi-share verse
  const [shareVerse, setShareVerse] = useState<{ surah: number; ayah: number } | null>(null);
  const [selectedConvIds, setSelectedConvIds] = useState<Set<string>>(new Set());
  const [sharing, setSharing] = useState(false);
  const [shareSuccess, setShareSuccess] = useState(false);

  // Story
  const [storySuccess, setStorySuccess] = useState<string | null>(null); // verse key that succeeded

  // Right drawer (reflections or tafsir)
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [drawerVerse, setDrawerVerse] = useState<{ surah: number; ayah: number } | null>(null);

  // Reflections drawer state
  const [drawerReflections, setDrawerReflections] = useState<ReflectionRow[]>([]);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerWriteHtml, setDrawerWriteHtml] = useState("");
  const [drawerWritePublic, setDrawerWritePublic] = useState(false);
  const [drawerWriteSaving, setDrawerWriteSaving] = useState(false);
  // Edit reflection
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingHtml, setEditingHtml] = useState("");
  const [editingPublic, setEditingPublic] = useState(false);
  const [editingSaving, setEditingSaving] = useState(false);
  // Share reflection to chat
  const [shareReflection, setShareReflection] = useState<ReflectionRow | null>(null);
  const [shareReflConvIds, setShareReflConvIds] = useState<Set<string>>(new Set());
  const [shareReflSending, setShareReflSending] = useState(false);
  const [shareReflSuccess, setShareReflSuccess] = useState(false);

  // Tafsir drawer state
  const [tafsirText, setTafsirText] = useState("");
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const [tafsirSourceId, setTafsirSourceId] = useState(93);

  const containerRef = useRef<HTMLDivElement>(null);
  const [visited] = useState(() => getVisited());

  // ── Load lists ───────────────────────────────────────────
  useEffect(() => { getSurahList().then(setSurahs).catch(() => {}); }, []);

  useEffect(() => {
    if (!session) return;
    api.favorites.list(session.userId).then((favs) => {
      setFavList(favs);
      setFavorites(new Set(favs.map((f) => favKey(f.surahNum, f.ayahNum))));
    }).catch(() => {});
  }, [session?.userId]);

  useEffect(() => {
    setLoading(true); setSurahData(null); setDrawerMode(null);
    getSurah(currentSurahNum).then((data) => {
      setSurahData(data);
      setLoading(false);
      markVisited(currentSurahNum);
      visited.add(currentSurahNum);
      if (initialAyah) {
        savePosition(currentSurahNum, initialAyah);
        setTimeout(() => document.getElementById(`ayah-${initialAyah}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 200);
      } else {
        savePosition(currentSurahNum);
        containerRef.current?.scrollTo({ top: 0 });
      }
    }).catch(() => setLoading(false));
  }, [currentSurahNum]);

  // ── Favorites ────────────────────────────────────────────
  async function toggleFavorite(surahNum: number, ayahNum: number) {
    if (!session || !surahData) return;
    const key = favKey(surahNum, ayahNum);
    if (favorites.has(key)) {
      setFavorites((p) => { const n = new Set(p); n.delete(key); return n; });
      setFavList((p) => p.filter((f) => !(f.surahNum === surahNum && f.ayahNum === ayahNum)));
      await api.favorites.remove(session.userId, surahNum, ayahNum).catch(() => {});
    } else {
      const arab = surahData.arabic.find((a) => a.numberInSurah === ayahNum);
      const trans = surahData.translation.find((a) => a.numberInSurah === ayahNum);
      setFavorites((p) => new Set([...p, key]));
      const fav = await api.favorites.add({
        userId: session.userId, surahNum, ayahNum,
        surahNameEn: surahData.surah.englishName,
        surahNameAr: surahData.surah.name,
        arabic: arab?.text || "", translation: trans?.text || "",
      }).catch(() => null);
      if (fav) setFavList((p) => [fav, ...p]);
    }
  }

  // ── Verse share ──────────────────────────────────────────
  async function doShareVerse() {
    if (!shareVerse || !surahData || !session || selectedConvIds.size === 0) return;
    setSharing(true);
    const arab = surahData.arabic.find((a) => a.numberInSurah === shareVerse.ayah);
    const trans = surahData.translation.find((a) => a.numberInSurah === shareVerse.ayah);
    const verse: VerseShare = {
      surah: shareVerse.surah, ayah: shareVerse.ayah,
      surahNameAr: surahData.surah.name, surahNameEn: surahData.surah.englishName,
      arabic: arab?.text || "", translation: trans?.text || "",
    };
    await Promise.all([...selectedConvIds].map((id) => sendMessage(id, "verse", JSON.stringify(verse)).catch(() => {})));
    setShareSuccess(true);
    setTimeout(() => { setShareVerse(null); setSelectedConvIds(new Set()); setSharing(false); setShareSuccess(false); }, 1400);
  }

  // ── Story ────────────────────────────────────────────────
  async function postStory(surahNum: number, ayahNum: number) {
    if (!session || !surahData) return;
    const arab = surahData.arabic.find((a) => a.numberInSurah === ayahNum);
    const trans = surahData.translation.find((a) => a.numberInSurah === ayahNum);
    const verse: VerseShare = {
      surah: surahNum, ayah: ayahNum,
      surahNameAr: surahData.surah.name, surahNameEn: surahData.surah.englishName,
      arabic: arab?.text || "", translation: trans?.text || "",
    };
    await api.stories.create(session.userId, JSON.stringify(verse)).catch(() => {});
    const key = favKey(surahNum, ayahNum);
    setStorySuccess(key);
    setTimeout(() => setStorySuccess(null), 2000);
  }

  // ── Reflections drawer ───────────────────────────────────
  async function loadReflections(surah: number, ayah: number) {
    if (!session) return;
    setDrawerLoading(true);
    const rows = await api.reflections.list(session.userId, surah, ayah).catch(() => []);
    setDrawerReflections(rows);
    setDrawerLoading(false);
  }

  function openReflectionsDrawer(surah: number, ayah: number) {
    setDrawerVerse({ surah, ayah });
    setDrawerMode("reflections");
    setDrawerWriteHtml(""); setDrawerWritePublic(false);
    setEditingId(null);
    loadReflections(surah, ayah);
  }

  async function postReflection() {
    if (!session || !drawerVerse || !drawerWriteHtml.replace(/<[^>]+>/g, "").trim()) return;
    setDrawerWriteSaving(true);
    await api.reflections.create({
      userId: session.userId,
      surahNum: drawerVerse.surah, ayahNum: drawerVerse.ayah,
      text: drawerWriteHtml, isPublic: drawerWritePublic,
    }).catch(() => {});
    setDrawerWriteSaving(false);
    setDrawerWriteHtml("");
    loadReflections(drawerVerse.surah, drawerVerse.ayah);
  }

  async function saveEdit(id: string) {
    if (!session || !editingHtml.replace(/<[^>]+>/g, "").trim()) return;
    setEditingSaving(true);
    await api.reflections.update(id, session.userId, { text: editingHtml, isPublic: editingPublic }).catch(() => {});
    setEditingSaving(false);
    setEditingId(null);
    if (drawerVerse) loadReflections(drawerVerse.surah, drawerVerse.ayah);
  }

  async function deleteReflection(id: string) {
    if (!session) return;
    await api.reflections.delete(id, session.userId).catch(() => {});
    if (drawerVerse) loadReflections(drawerVerse.surah, drawerVerse.ayah);
  }

  // Share a reflection as a message in a chat
  async function doShareReflection() {
    if (!shareReflection || !session || shareReflConvIds.size === 0) return;
    setShareReflSending(true);
    const r = shareReflection.reflection;
    const verse = surahData?.surah
      ? `— ${surahData.surah.englishName} ${r.surahNum}:${r.ayahNum}`
      : `— ${r.surahNum}:${r.ayahNum}`;
    const plainText = r.text.replace(/<[^>]+>/g, "").trim();
    const content = `Reflection on ${verse}:\n\n"${plainText}"`;
    await Promise.all([...shareReflConvIds].map((id) => sendMessage(id, "text", content).catch(() => {})));
    setShareReflSending(false);
    setShareReflSuccess(true);
    setTimeout(() => { setShareReflection(null); setShareReflConvIds(new Set()); setShareReflSuccess(false); }, 1400);
  }

  // ── Tafsir drawer ────────────────────────────────────────
  async function openTafsirDrawer(surah: number, ayah: number) {
    setDrawerVerse({ surah, ayah });
    setDrawerMode("tafsir");
    setTafsirText(""); setTafsirLoading(true);
    const text = await fetchTafsirText(surah, ayah, tafsirSourceId).catch(() => "Failed to load tafsir.");
    setTafsirText(text);
    setTafsirLoading(false);
  }

  async function changeTafsirSource(newId: number) {
    if (!drawerVerse) return;
    setTafsirSourceId(newId);
    setTafsirLoading(true);
    setTafsirText("");
    const text = await fetchTafsirText(drawerVerse.surah, drawerVerse.ayah, newId).catch(() => "Failed to load tafsir.");
    setTafsirText(text);
    setTafsirLoading(false);
  }

  // ── Surah filter ──────────────────────────────────────────
  const filteredSurahs = surahs.filter((s) => {
    const q = surahSearch.toLowerCase();
    return !q || s.englishName.toLowerCase().includes(q) || s.name.includes(q) || String(s.number).includes(q);
  });

  const showBismillahHeader = currentSurahNum !== 1 && currentSurahNum !== 9;
  const bismillah = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";
  const ayahsToShow = surahData?.arabic || [];

  return (
    <div className="fixed inset-0 z-50 bg-[#0d0d0d] flex flex-col">

      {/* TOP BAR */}
      <div className="flex-shrink-0 flex items-center gap-2 px-3 py-2.5 border-b border-white/8 bg-[#0d0d0d]">
        <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/8 text-white/40 hover:text-white transition-colors">
          <X className="w-5 h-5" />
        </button>
        <button onClick={() => setShowSurahList(true)} className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/6 hover:bg-white/10 transition-colors">
          <BookOpen className="w-3.5 h-3.5 text-white/40 flex-shrink-0" />
          <span className="font-semibold text-sm text-white truncate">{surahData?.surah.englishName ?? `Surah ${currentSurahNum}`}</span>
          <span className="text-white/25 text-[11px] flex-shrink-0">({currentSurahNum}/114)</span>
        </button>
        <button onClick={() => setShowTranslation((v) => !v)}
          className={cn("text-xs font-bold px-2.5 py-1.5 rounded-lg transition-colors flex-shrink-0", showTranslation ? "bg-white/12 text-white" : "text-white/25")}>
          EN
        </button>
        <button onClick={() => setShowFavorites(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-amber-400/70 hover:text-amber-400 hover:bg-amber-400/8 transition-colors text-xs font-bold whitespace-nowrap flex-shrink-0">
          <Heart className="w-3.5 h-3.5" /> Favourites
        </button>
      </div>

      {/* Progress bar */}
      <div className="flex-shrink-0 h-0.5 bg-white/5">
        <div className="h-full bg-emerald-500/50 transition-all duration-500" style={{ width: `${Math.max((currentSurahNum / 114) * 100, 1)}%` }} />
      </div>

      {/* MAIN AREA */}
      <div className="flex-1 flex overflow-hidden">

        {/* Verse scroll */}
        <div ref={containerRef} className="flex-1 overflow-y-auto">
          {surahData && (
            <div className="flex flex-col items-center pt-6 pb-5 border-b border-white/5 px-4">
              <p className="text-white/20 text-[10px] font-bold uppercase tracking-widest mb-1">
                {surahData.surah.revelationType} · {surahData.surah.numberOfAyahs} verses
              </p>
              <p className="font-bold text-base text-white">{surahData.surah.englishName}</p>
              <p className="text-white/35 text-xs">{surahData.surah.englishNameTranslation}</p>
              <p className="mt-3 text-xl text-white/40" dir="rtl" style={{ fontFamily: "'Amiri', serif" }}>{surahData.surah.name}</p>
              {showBismillahHeader && (
                <p className="mt-4 text-center" dir="rtl" style={{ fontFamily: "'Amiri Quran','Amiri',serif", fontSize: "1.35rem", color: "rgba(255,255,255,0.4)", lineHeight: 2.2 }}>
                  {bismillah}
                </p>
              )}
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center py-24">
              <Loader2 className="w-5 h-5 text-white/20 animate-spin" />
            </div>
          )}

          {surahData && (
            <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4">
              {ayahsToShow.map((arabicAyah) => {
                const transAyah = surahData.translation.find((t) => t.numberInSurah === arabicAyah.numberInSurah);
                const key = favKey(currentSurahNum, arabicAyah.numberInSurah);
                const isFav = favorites.has(key);
                const isDrawerOpen = drawerVerse?.surah === currentSurahNum && drawerVerse?.ayah === arabicAyah.numberInSurah;
                const isStoryDone = storySuccess === key;

                return (
                  <div id={`ayah-${arabicAyah.numberInSurah}`} key={arabicAyah.numberInSurah}
                    className={cn("py-7 border-b border-white/4 last:border-0", isDrawerOpen && "bg-white/2 -mx-4 px-4 sm:-mx-6 sm:px-6 rounded-xl")}>

                    {/* Arabic text + mushaf verse badge inline at end */}
                    <p dir="rtl" className="text-right text-white"
                      style={{ fontFamily: "'Amiri Quran','Amiri',serif", fontSize: "1.55rem", lineHeight: "2.7" }}>
                      {arabicAyah.text}
                      {" "}
                      <AyahBadge n={arabicAyah.numberInSurah} />
                    </p>

                    {/* Translation */}
                    {showTranslation && transAyah && (
                      <p className="mt-2.5 text-white/38 text-[0.82rem] leading-relaxed border-l-2 border-white/8 pl-3">
                        {transAyah.text}
                      </p>
                    )}

                    {/* Always-visible action bar */}
                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-center gap-0.5 flex-wrap">
                        {/* Share verse */}
                        <button
                          onClick={() => { setShareVerse({ surah: currentSurahNum, ayah: arabicAyah.numberInSurah }); setSelectedConvIds(new Set()); }}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-white/28 hover:text-white/70 hover:bg-white/5 transition-colors text-xs"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Share</span>
                        </button>
                        {/* Reflections */}
                        <button
                          onClick={() => openReflectionsDrawer(currentSurahNum, arabicAyah.numberInSurah)}
                          className={cn("flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors text-xs",
                            isDrawerOpen && drawerMode === "reflections" ? "text-emerald-400 bg-emerald-900/25" : "text-white/28 hover:text-emerald-400/70 hover:bg-white/5")}
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Reflections</span>
                        </button>
                        {/* Tafsir */}
                        <button
                          onClick={() => openTafsirDrawer(currentSurahNum, arabicAyah.numberInSurah)}
                          className={cn("flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors text-xs",
                            isDrawerOpen && drawerMode === "tafsir" ? "text-blue-400 bg-blue-900/25" : "text-white/28 hover:text-blue-400/70 hover:bg-white/5")}
                        >
                          <BookText className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Tafsir</span>
                        </button>
                        {/* Story */}
                        <button
                          onClick={() => postStory(currentSurahNum, arabicAyah.numberInSurah)}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-white/28 hover:text-purple-400/70 hover:bg-white/5 transition-colors text-xs"
                        >
                          {isStoryDone
                            ? <CheckCheck className="w-3.5 h-3.5 text-purple-400" />
                            : <ImagePlus className="w-3.5 h-3.5" />}
                          <span className="hidden sm:inline">{isStoryDone ? "Added!" : "Story"}</span>
                        </button>
                      </div>
                      {/* Favourite */}
                      <button
                        onClick={() => toggleFavorite(currentSurahNum, arabicAyah.numberInSurah)}
                        className={cn("p-1.5 rounded-lg transition-colors flex-shrink-0", isFav ? "text-amber-400" : "text-white/22 hover:text-amber-400/60")}
                      >
                        <Heart className={cn("w-4 h-4", isFav && "fill-amber-400")} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT DRAWER */}
        {drawerMode && drawerVerse && (
          <div className="flex-shrink-0 w-full sm:w-[420px] border-l border-white/8 bg-[#111] flex flex-col overflow-hidden">

            {/* Drawer header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/8 flex-shrink-0">
              <div>
                <p className="font-bold text-sm text-white">
                  {drawerMode === "reflections" ? "Reflections" : "Tafsir"}
                </p>
                {surahData && (
                  <p className="text-xs text-white/30">{surahData.surah.englishName} · {drawerVerse.surah}:{drawerVerse.ayah}</p>
                )}
              </div>
              <div className="flex items-center gap-1">
                {/* Mode switcher */}
                <button
                  onClick={() => drawerMode === "reflections" ? openTafsirDrawer(drawerVerse.surah, drawerVerse.ayah) : openReflectionsDrawer(drawerVerse.surah, drawerVerse.ayah)}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/8 transition-colors text-xs"
                >
                  {drawerMode === "reflections" ? <><BookText className="w-3.5 h-3.5" />Tafsir</> : <><MessageSquare className="w-3.5 h-3.5" />Reflections</>}
                </button>
                <button onClick={() => setDrawerMode(null)} className="p-1.5 text-white/30 hover:text-white rounded-full hover:bg-white/8">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* ── REFLECTIONS content ── */}
            {drawerMode === "reflections" && (
              <>
                {/* Write new reflection */}
                <div className="px-4 py-3 border-b border-white/8 flex-shrink-0">
                  <RichEditor
                    html={drawerWriteHtml}
                    onChange={setDrawerWriteHtml}
                    placeholder="Share your reflection on this verse…"
                    minHeight={180}
                  />
                  <div className="flex items-center justify-between mt-2.5">
                    <button
                      onClick={() => setDrawerWritePublic((v) => !v)}
                      className={cn("flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full transition-colors",
                        drawerWritePublic ? "bg-emerald-900/40 text-emerald-400 border border-emerald-700/30" : "bg-white/8 text-white/30")}
                    >
                      {drawerWritePublic ? <Globe className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                      {drawerWritePublic ? "Public" : "Private"}
                    </button>
                    <button
                      onClick={postReflection}
                      disabled={drawerWriteSaving || !drawerWriteHtml.replace(/<[^>]+>/g, "").trim()}
                      className="px-4 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 disabled:opacity-40 transition-colors"
                    >
                      {drawerWriteSaving ? "Posting…" : "Post"}
                    </button>
                  </div>
                </div>

                {/* Reflections list */}
                <div className="flex-1 overflow-y-auto px-4 py-3 space-y-5">
                  {drawerLoading && <div className="flex justify-center py-8"><Loader2 className="w-4 h-4 animate-spin text-white/20" /></div>}
                  {!drawerLoading && drawerReflections.length === 0 && (
                    <div className="text-center py-10">
                      <MessageSquare className="w-8 h-8 text-white/8 mx-auto mb-2" />
                      <p className="text-sm text-white/20">No reflections yet</p>
                      <p className="text-xs text-white/12 mt-1">Be the first to share yours above</p>
                    </div>
                  )}
                  {drawerReflections.map((r) => {
                    const isOwn = r.reflection.userId === session?.userId;
                    if (editingId === r.reflection.id) {
                      return (
                        <div key={r.reflection.id} className="space-y-2">
                          <RichEditor html={editingHtml} onChange={setEditingHtml} minHeight={100} />
                          <div className="flex items-center justify-between">
                            <button onClick={() => setEditingPublic((v) => !v)}
                              className={cn("flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full transition-colors",
                                editingPublic ? "bg-emerald-900/40 text-emerald-400 border border-emerald-700/30" : "bg-white/8 text-white/30")}>
                              {editingPublic ? <Globe className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                              {editingPublic ? "Public" : "Private"}
                            </button>
                            <div className="flex gap-1.5">
                              <button onClick={() => setEditingId(null)} className="px-3 py-1.5 rounded-full text-xs text-white/30 hover:text-white transition-colors">Cancel</button>
                              <button onClick={() => saveEdit(r.reflection.id)} disabled={editingSaving}
                                className="px-4 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 disabled:opacity-40 transition-colors">
                                {editingSaving ? "Saving…" : "Save"}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <ReflectionCard
                        key={r.reflection.id}
                        r={r}
                        isOwn={isOwn}
                        onEdit={() => { setEditingId(r.reflection.id); setEditingHtml(r.reflection.text); setEditingPublic(r.reflection.isPublic); }}
                        onDelete={() => deleteReflection(r.reflection.id)}
                        onShare={() => { setShareReflection(r); setShareReflConvIds(new Set()); }}
                      />
                    );
                  })}
                </div>
              </>
            )}

            {/* ── TAFSIR content ── */}
            {drawerMode === "tafsir" && (
              <>
                {/* Source selector */}
                <div className="px-4 py-2.5 border-b border-white/8 flex-shrink-0 overflow-x-auto no-scrollbar">
                  <div className="flex gap-1.5">
                    {TAFSIR_SOURCES.map((src) => (
                      <button
                        key={src.id}
                        onClick={() => changeTafsirSource(src.id)}
                        className={cn("flex-shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap",
                          tafsirSourceId === src.id
                            ? "bg-blue-900/50 text-blue-300 border border-blue-700/40"
                            : "bg-white/6 text-white/35 hover:bg-white/10 hover:text-white/70")}
                      >
                        {src.name}
                        <span className={cn("ml-1 text-[9px]", tafsirSourceId === src.id ? "text-blue-500" : "text-white/20")}>{src.lang}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tafsir text */}
                <div className="flex-1 overflow-y-auto px-4 py-4">
                  {tafsirLoading && <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-white/20" /></div>}
                  {!tafsirLoading && tafsirText && (
                    <div
                      className="tafsir-content text-white/65 leading-relaxed text-[0.83rem]"
                      dangerouslySetInnerHTML={{ __html: tafsirText }}
                    />
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom nav */}
      <div className="flex-shrink-0 flex items-center justify-between px-6 py-3 border-t border-white/8 bg-[#0d0d0d]">
        <button onClick={() => { if (currentSurahNum > 1) setCurrentSurahNum((n) => n - 1); }} disabled={currentSurahNum <= 1}
          className="flex items-center gap-1.5 text-sm font-semibold text-white/35 hover:text-white disabled:opacity-20 transition-colors">
          <ChevronLeft className="w-4 h-4" /> Prev
        </button>
        <span className="text-xs text-white/20">{currentSurahNum} / 114</span>
        <button onClick={() => { if (currentSurahNum < 114) setCurrentSurahNum((n) => n + 1); }} disabled={currentSurahNum >= 114}
          className="flex items-center gap-1.5 text-sm font-semibold text-white/35 hover:text-white disabled:opacity-20 transition-colors">
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* ══════════ OVERLAYS ══════════ */}

      {/* Surah list */}
      {showSurahList && (
        <div className="absolute inset-0 z-10 bg-[#0d0d0d] flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/8">
            <button onClick={() => { setShowSurahList(false); setSurahSearch(""); }} className="p-1.5 rounded-full hover:bg-white/8 text-white/40"><X className="w-4 h-4" /></button>
            <div className="flex-1 flex items-center gap-2 bg-white/8 rounded-full px-3 py-2">
              <Search className="w-4 h-4 text-white/30" />
              <input autoFocus type="text" placeholder="Search surah…" value={surahSearch}
                onChange={(e) => setSurahSearch(e.target.value)}
                className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-white/25" />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {filteredSurahs.map((s) => (
              <button key={s.number} onClick={() => { setCurrentSurahNum(s.number); setShowSurahList(false); setSurahSearch(""); }}
                className={cn("w-full flex items-center gap-4 px-5 py-3 hover:bg-white/5 transition-colors", currentSurahNum === s.number && "bg-white/8")}>
                <div className="w-8 h-8 rounded-full border border-amber-500/20 flex items-center justify-center flex-shrink-0">
                  <span className="text-[11px] text-amber-500/50 font-bold">{s.number}</span>
                </div>
                <div className="flex-1 text-left">
                  <p className="font-semibold text-sm text-white">{s.englishName}</p>
                  <p className="text-xs text-white/30">{s.englishNameTranslation} · {s.numberOfAyahs}v</p>
                </div>
                <p className="text-lg text-white/35" dir="rtl" style={{ fontFamily: "'Amiri',serif" }}>{s.name}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Verse share modal */}
      {shareVerse && (
        <div className="absolute inset-0 z-20 bg-black/80 flex items-end sm:items-center justify-center p-4">
          <div className="bg-[#1c1c1c] rounded-2xl w-full max-w-sm border border-white/8 shadow-2xl overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-white/8">
              <div>
                <p className="font-bold text-white text-sm">Share verse</p>
                <p className="text-xs text-white/35">{surahData?.surah.englishName} {shareVerse.surah}:{shareVerse.ayah}</p>
              </div>
              <button onClick={() => setShareVerse(null)} className="text-white/35 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            {shareSuccess ? (
              <div className="py-12 text-center"><CheckCheck className="w-8 h-8 text-emerald-400 mx-auto mb-2" /><p className="text-emerald-400 font-bold">Sent!</p></div>
            ) : (
              <>
                <div className="max-h-56 overflow-y-auto divide-y divide-white/5">
                  {conversations.length === 0 && <p className="text-white/25 text-sm text-center py-8">No conversations yet</p>}
                  {conversations.map((conv) => {
                    const other = conv.members.find((m) => m.id !== session?.userId);
                    const name = conv.isGroup ? (conv.name || conv.members.filter((m) => m.id !== session?.userId).map((m) => m.name.split(" ")[0]).join(", ")) : (other?.name ?? "");
                    const checked = selectedConvIds.has(conv.id);
                    return (
                      <button key={conv.id} onClick={() => setSelectedConvIds((p) => { const n = new Set(p); n.has(conv.id) ? n.delete(conv.id) : n.add(conv.id); return n; })}
                        className="w-full flex items-center gap-3 px-5 py-3 hover:bg-white/5 text-left transition-colors">
                        <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0" style={{ backgroundColor: other?.colorTheme || "#555" }}>{name[0]}</div>
                        <span className="font-medium text-sm text-white flex-1 truncate">{name}</span>
                        <div className={cn("w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all", checked ? "border-emerald-400 bg-emerald-400" : "border-white/20")}>
                          {checked && <div className="w-2 h-2 bg-white rounded-full" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="p-4 border-t border-white/8">
                  <button onClick={doShareVerse} disabled={sharing || selectedConvIds.size === 0}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm disabled:opacity-40 transition-colors">
                    {sharing ? "Sending…" : `Share to ${selectedConvIds.size || ""} ${selectedConvIds.size === 1 ? "chat" : "chats"}`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Share reflection to chat modal */}
      {shareReflection && (
        <div className="absolute inset-0 z-30 bg-black/80 flex items-end sm:items-center justify-center p-4">
          <div className="bg-[#1c1c1c] rounded-2xl w-full max-w-sm border border-white/8 shadow-2xl overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-white/8">
              <p className="font-bold text-white text-sm">Share Reflection</p>
              <button onClick={() => setShareReflection(null)} className="text-white/35 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            {shareReflSuccess ? (
              <div className="py-12 text-center"><CheckCheck className="w-8 h-8 text-emerald-400 mx-auto mb-2" /><p className="text-emerald-400 font-bold">Sent!</p></div>
            ) : (
              <>
                <div className="max-h-56 overflow-y-auto divide-y divide-white/5">
                  {conversations.length === 0 && <p className="text-white/25 text-sm text-center py-8">No conversations yet</p>}
                  {conversations.map((conv) => {
                    const other = conv.members.find((m) => m.id !== session?.userId);
                    const name = conv.isGroup ? (conv.name || conv.members.filter((m) => m.id !== session?.userId).map((m) => m.name.split(" ")[0]).join(", ")) : (other?.name ?? "");
                    const checked = shareReflConvIds.has(conv.id);
                    return (
                      <button key={conv.id} onClick={() => setShareReflConvIds((p) => { const n = new Set(p); n.has(conv.id) ? n.delete(conv.id) : n.add(conv.id); return n; })}
                        className="w-full flex items-center gap-3 px-5 py-3 hover:bg-white/5 text-left transition-colors">
                        <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0" style={{ backgroundColor: other?.colorTheme || "#555" }}>{name[0]}</div>
                        <span className="font-medium text-sm text-white flex-1 truncate">{name}</span>
                        <div className={cn("w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all", checked ? "border-emerald-400 bg-emerald-400" : "border-white/20")}>
                          {checked && <div className="w-2 h-2 bg-white rounded-full" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="p-4 border-t border-white/8">
                  <button onClick={doShareReflection} disabled={shareReflSending || shareReflConvIds.size === 0}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm disabled:opacity-40 transition-colors">
                    {shareReflSending ? "Sending…" : `Send to ${shareReflConvIds.size || ""} ${shareReflConvIds.size === 1 ? "chat" : "chats"}`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Favourites overlay */}
      {showFavorites && (
        <div className="absolute inset-0 z-10 bg-[#0d0d0d] flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/8">
            <button onClick={() => setShowFavorites(false)} className="p-1.5 rounded-full hover:bg-white/8 text-white/40"><X className="w-4 h-4" /></button>
            <h2 className="font-bold text-white text-base flex items-center gap-2"><Heart className="w-4 h-4 text-amber-400" /> Favourites</h2>
            <span className="text-white/20 text-sm ml-auto">{favList.length} verses</span>
          </div>
          <div className="flex-1 overflow-y-auto">
            {favList.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-white/15">
                <Heart className="w-10 h-10 mb-3" />
                <p className="text-sm">No favourites yet</p>
                <p className="text-xs mt-1 opacity-60">Tap ♥ on any verse</p>
              </div>
            ) : (
              <div className="max-w-2xl mx-auto divide-y divide-white/5">
                {favList.map((fav) => (
                  <button key={fav.id} onClick={() => { setCurrentSurahNum(fav.surahNum); setShowFavorites(false); setTimeout(() => document.getElementById(`ayah-${fav.ayahNum}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 300); }}
                    className="w-full text-left px-5 py-5 hover:bg-white/4 transition-colors">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-bold text-amber-400/70">{fav.surahNameEn} {fav.surahNum}:{fav.ayahNum}</span>
                      <span className="text-xs text-white/25" dir="rtl" style={{ fontFamily: "'Amiri',serif" }}>{fav.surahNameAr}</span>
                    </div>
                    <p dir="rtl" className="text-right text-white/60" style={{ fontFamily: "'Amiri Quran','Amiri',serif", fontSize: "1.2rem", lineHeight: 2.2 }}>
                      {fav.arabic}
                    </p>
                    {fav.translation && <p className="text-xs text-white/25 mt-2 leading-relaxed line-clamp-2">{fav.translation}</p>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
