import { useState, useEffect, useRef, useCallback } from "react";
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
  MessageSquare, BookMarked, Bold, Italic, Underline,
  Quote, ImagePlus, ChevronDown, ChevronUp,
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

function favKey(s: number, a: number) { return `${s}:${a}`; }

// ── Inline verse-number badge (mushaf style) ──────────────
function AyahBadge({ n }: { n: number }) {
  return (
    <span
      dir="ltr"
      className="inline-flex items-center justify-center w-[1.6rem] h-[1.6rem] rounded-full border border-amber-400/40 text-amber-400/70 text-[0.62rem] font-bold mx-2 align-middle select-none flex-shrink-0"
      style={{ fontFamily: "'Amiri', serif", verticalAlign: "middle" }}
    >
      {n}
    </span>
  );
}

// ── Rich-text editor ──────────────────────────────────────
function RichEditor({
  html, onChange, placeholder,
}: { html: string; onChange: (v: string) => void; placeholder?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  function exec(cmd: string, val?: string) {
    ref.current?.focus();
    document.execCommand(cmd, false, val ?? undefined);
    if (ref.current) onChange(ref.current.innerHTML);
  }

  // Keep external html in sync only when empty (first mount)
  useEffect(() => {
    if (ref.current && ref.current.innerHTML === "" && html) {
      ref.current.innerHTML = html;
    }
  }, []);

  return (
    <div className="rounded-xl border border-white/10 overflow-hidden bg-white/5 focus-within:border-white/25 transition-colors">
      {/* Toolbar */}
      <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-white/8">
        {[
          { icon: <Bold className="w-3.5 h-3.5" />, cmd: "bold", title: "Bold" },
          { icon: <Italic className="w-3.5 h-3.5" />, cmd: "italic", title: "Italic" },
          { icon: <Underline className="w-3.5 h-3.5" />, cmd: "underline", title: "Underline" },
          { icon: <Quote className="w-3.5 h-3.5" />, cmd: "formatBlock", title: "Quote", val: "blockquote" },
        ].map((t) => (
          <button
            key={t.cmd}
            type="button"
            onMouseDown={(e) => { e.preventDefault(); exec(t.cmd, (t as { val?: string }).val); }}
            title={t.title}
            className="p-1.5 rounded text-white/40 hover:text-white hover:bg-white/8 transition-colors"
          >
            {t.icon}
          </button>
        ))}
      </div>
      {/* Editable area */}
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onInput={() => { if (ref.current) onChange(ref.current.innerHTML); }}
        className="min-h-[120px] max-h-64 overflow-y-auto px-3 py-3 text-sm text-white leading-relaxed outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-white/25"
        data-placeholder={placeholder || "Write your reflection…"}
        style={{ wordBreak: "break-word" }}
      />
    </div>
  );
}

// ── Reflection card with "Read more" ──────────────────────
function ReflectionCard({
  r,
}: { r: { reflection: ApiReflection; user: ApiReflection["user"] } }) {
  const [expanded, setExpanded] = useState(false);
  const LIMIT = 180;
  const text = r.reflection.text;
  const isHtml = /<[a-z][\s\S]*>/i.test(text);
  const plainLen = isHtml ? text.replace(/<[^>]+>/g, "").length : text.length;
  const needsTrunc = plainLen > LIMIT && !expanded;

  return (
    <div className="flex gap-3">
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
        style={{ backgroundColor: r.user?.colorTheme || "#555" }}
      >
        {(r.user?.name || "?")[0]}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <p className="text-xs font-bold text-white/70">{r.user?.name}</p>
          {r.reflection.isPublic && <Globe className="w-2.5 h-2.5 text-white/25" />}
        </div>
        {isHtml ? (
          <div
            className={cn("prose-sm text-white/75 leading-relaxed", needsTrunc && "line-clamp-4")}
            style={{ fontSize: "0.82rem" }}
            dangerouslySetInnerHTML={{ __html: expanded ? text : text }}
          />
        ) : (
          <p className={cn("text-white/75 leading-relaxed text-sm", needsTrunc && "line-clamp-4")}>
            {text}
          </p>
        )}
        {plainLen > LIMIT && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="mt-1 flex items-center gap-1 text-[11px] text-emerald-400/70 hover:text-emerald-400 transition-colors"
          >
            {expanded ? <><ChevronUp className="w-3 h-3" /> Show less</> : <><ChevronDown className="w-3 h-3" /> Read more</>}
          </button>
        )}
        <p className="text-[10px] text-white/20 mt-1">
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

export default function QuranReader({
  onClose, conversations, initialSurah = 1, initialAyah,
}: Props) {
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

  // Multi-share
  const [shareVerse, setShareVerse] = useState<{ surah: number; ayah: number } | null>(null);
  const [selectedConvIds, setSelectedConvIds] = useState<Set<string>>(new Set());
  const [sharing, setSharing] = useState(false);
  const [shareSuccess, setShareSuccess] = useState(false);

  // Story
  const [storyVerse, setStoryVerse] = useState<{ surah: number; ayah: number } | null>(null);
  const [storyPosting, setStoryPosting] = useState(false);
  const [storySuccess, setStorySuccess] = useState(false);

  // Reflection write
  const [reflectVerse, setReflectVerse] = useState<{ surah: number; ayah: number } | null>(null);
  const [reflectHtml, setReflectHtml] = useState("");
  const [reflectPublic, setReflectPublic] = useState(false);
  const [reflectSaving, setReflectSaving] = useState(false);
  const [reflectDone, setReflectDone] = useState(false);

  // Reflections drawer (right side)
  const [drawerVerse, setDrawerVerse] = useState<{ surah: number; ayah: number } | null>(null);
  const [drawerReflections, setDrawerReflections] = useState<{ reflection: ApiReflection; user: ApiReflection["user"] }[]>([]);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerWriteHtml, setDrawerWriteHtml] = useState("");
  const [drawerWritePublic, setDrawerWritePublic] = useState(false);
  const [drawerWriteSaving, setDrawerWriteSaving] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const [visited] = useState(() => getVisited());

  useEffect(() => { getSurahList().then(setSurahs).catch(() => {}); }, []);

  useEffect(() => {
    if (!session) return;
    api.favorites.list(session.userId).then((favs) => {
      setFavList(favs);
      setFavorites(new Set(favs.map((f) => favKey(f.surahNum, f.ayahNum))));
    }).catch(() => {});
  }, [session?.userId]);

  useEffect(() => {
    setLoading(true); setSurahData(null);
    getSurah(currentSurahNum).then((data) => {
      setSurahData(data);
      setLoading(false);
      markVisited(currentSurahNum);
      visited.add(currentSurahNum);
      if (initialAyah) {
        setTimeout(() => {
          document.getElementById(`ayah-${initialAyah}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 200);
      } else {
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
        arabic: arab?.text || "",
        translation: trans?.text || "",
      }).catch(() => null);
      if (fav) setFavList((p) => [fav, ...p]);
    }
  }

  // ── Multi-share ──────────────────────────────────────────
  async function doShare() {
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

  // ── Add to story ─────────────────────────────────────────
  async function postStory(surahNum: number, ayahNum: number) {
    if (!session || !surahData) return;
    setStoryVerse({ surah: surahNum, ayah: ayahNum });
    setStoryPosting(true);
    const arab = surahData.arabic.find((a) => a.numberInSurah === ayahNum);
    const trans = surahData.translation.find((a) => a.numberInSurah === ayahNum);
    const verse: VerseShare = {
      surah: surahNum, ayah: ayahNum,
      surahNameAr: surahData.surah.name, surahNameEn: surahData.surah.englishName,
      arabic: arab?.text || "", translation: trans?.text || "",
    };
    await api.stories.create(session.userId, JSON.stringify(verse)).catch(() => {});
    setStoryPosting(false);
    setStorySuccess(true);
    setTimeout(() => { setStoryVerse(null); setStorySuccess(false); }, 1800);
  }

  // ── Write reflection (modal) ──────────────────────────────
  async function saveReflection() {
    if (!session || !reflectVerse || !reflectHtml.replace(/<[^>]+>/g, "").trim()) return;
    setReflectSaving(true);
    await api.reflections.create({
      userId: session.userId,
      surahNum: reflectVerse.surah, ayahNum: reflectVerse.ayah,
      text: reflectHtml,
      isPublic: reflectPublic,
    }).catch(() => {});
    setReflectSaving(false);
    setReflectDone(true);
    setReflectHtml("");
    // If drawer is open for same verse, refresh
    if (drawerVerse?.surah === reflectVerse.surah && drawerVerse?.ayah === reflectVerse.ayah) {
      loadDrawerReflections(reflectVerse.surah, reflectVerse.ayah);
    }
    setTimeout(() => { setReflectVerse(null); setReflectDone(false); }, 800);
  }

  // ── Reflections drawer ───────────────────────────────────
  async function loadDrawerReflections(surah: number, ayah: number) {
    if (!session) return;
    setDrawerLoading(true);
    const rows = await api.reflections.list(session.userId, surah, ayah).catch(() => []);
    setDrawerReflections(rows);
    setDrawerLoading(false);
  }

  function openDrawer(surah: number, ayah: number) {
    setDrawerVerse({ surah, ayah });
    setDrawerWriteHtml(""); setDrawerWritePublic(false);
    loadDrawerReflections(surah, ayah);
  }

  async function saveDrawerReflection() {
    if (!session || !drawerVerse || !drawerWriteHtml.replace(/<[^>]+>/g, "").trim()) return;
    setDrawerWriteSaving(true);
    await api.reflections.create({
      userId: session.userId,
      surahNum: drawerVerse.surah, ayahNum: drawerVerse.ayah,
      text: drawerWriteHtml, isPublic: drawerWritePublic,
    }).catch(() => {});
    setDrawerWriteSaving(false);
    setDrawerWriteHtml("");
    loadDrawerReflections(drawerVerse.surah, drawerVerse.ayah);
  }

  // ── Surah filter ──────────────────────────────────────────
  const filteredSurahs = surahs.filter((s) => {
    const q = surahSearch.toLowerCase();
    return !q || s.englishName.toLowerCase().includes(q) || s.name.includes(q) || String(s.number).includes(q);
  });

  const showBismillahHeader = currentSurahNum !== 1 && currentSurahNum !== 9;
  const bismillah = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";
  const ayahsToShow = surahData?.arabic || [];

  // ── Drawer open? push content left on wide screens ────────
  const drawerOpen = drawerVerse !== null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0d0d0d] flex flex-col">

      {/* ── TOP BAR ────────────────────────────────────────── */}
      <div className="flex-shrink-0 flex items-center gap-2 px-3 py-2.5 border-b border-white/8 bg-[#0d0d0d]">
        <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/8 text-white/40 hover:text-white transition-colors">
          <X className="w-5 h-5" />
        </button>
        <button onClick={() => setShowSurahList(true)} className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/6 hover:bg-white/10 transition-colors">
          <BookOpen className="w-3.5 h-3.5 text-white/40 flex-shrink-0" />
          <span className="font-semibold text-sm text-white truncate">
            {surahData?.surah.englishName ?? `Surah ${currentSurahNum}`}
          </span>
          <span className="text-white/25 text-[11px]">({currentSurahNum}/114)</span>
        </button>
        <button
          onClick={() => setShowTranslation((v) => !v)}
          className={cn("text-xs font-bold px-2.5 py-1.5 rounded-lg transition-colors", showTranslation ? "bg-white/12 text-white" : "text-white/25")}
        >EN</button>
        {/* Favourites text button */}
        <button
          onClick={() => setShowFavorites(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-amber-400/70 hover:text-amber-400 hover:bg-amber-400/8 transition-colors text-xs font-bold whitespace-nowrap"
        >
          <Heart className="w-3.5 h-3.5" /> Favourites
        </button>
      </div>

      {/* ── PROGRESS ─────────────────────────────────────────── */}
      <div className="flex-shrink-0 h-0.5 bg-white/5">
        <div className="h-full bg-emerald-500/50 transition-all duration-500" style={{ width: `${Math.max((currentSurahNum / 114) * 100, 1)}%` }} />
      </div>

      {/* ── MAIN CONTENT AREA (with optional drawer) ─────────── */}
      <div className="flex-1 flex overflow-hidden">

        {/* ── VERSE SCROLL AREA ────────────────────────────────── */}
        <div ref={containerRef} className={cn("flex-1 overflow-y-auto transition-all duration-300")}>
          {/* Surah header */}
          {surahData && (
            <div className="flex flex-col items-center pt-6 pb-5 border-b border-white/5 px-4">
              <p className="text-white/25 text-[10px] font-bold uppercase tracking-widest mb-1">
                {surahData.surah.revelationType} · {surahData.surah.numberOfAyahs} verses
              </p>
              <p className="font-bold text-base text-white">{surahData.surah.englishName}</p>
              <p className="text-white/35 text-xs">{surahData.surah.englishNameTranslation}</p>
              <p className="mt-3 text-xl text-white/45" dir="rtl" style={{ fontFamily: "'Amiri', serif" }}>{surahData.surah.name}</p>
              {showBismillahHeader && (
                <p className="mt-4 text-center" dir="rtl" style={{ fontFamily: "'Amiri Quran','Amiri',serif", fontSize: "1.35rem", color: "rgba(255,255,255,0.45)", lineHeight: 2.2 }}>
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
            <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 space-y-0">
              {ayahsToShow.map((arabicAyah, idx) => {
                const transAyah = surahData.translation.find((t) => t.numberInSurah === arabicAyah.numberInSurah);
                const key = favKey(currentSurahNum, arabicAyah.numberInSurah);
                const isFav = favorites.has(key);
                const isStory = storyVerse?.surah === currentSurahNum && storyVerse?.ayah === arabicAyah.numberInSurah;

                return (
                  <div
                    id={`ayah-${arabicAyah.numberInSurah}`}
                    key={arabicAyah.numberInSurah}
                    className="py-7 border-b border-white/4 last:border-0"
                  >
                    {/* Arabic text + inline verse badge at end */}
                    <p
                      dir="rtl"
                      className="text-right text-white leading-[2.6]"
                      style={{ fontFamily: "'Amiri Quran','Amiri',serif", fontSize: "1.55rem" }}
                    >
                      {arabicAyah.text}
                      {" "}
                      <AyahBadge n={arabicAyah.numberInSurah} />
                    </p>

                    {/* Translation */}
                    {showTranslation && transAyah && (
                      <p className="mt-3 text-white/40 text-sm leading-relaxed border-l-2 border-white/10 pl-3">
                        {transAyah.text}
                      </p>
                    )}

                    {/* ── ALWAYS-VISIBLE ACTION BAR ───────────────────────── */}
                    <div className="mt-4 flex items-center justify-between">
                      {/* Left actions */}
                      <div className="flex items-center gap-0.5">
                        {/* Share */}
                        <button
                          onClick={() => { setShareVerse({ surah: currentSurahNum, ayah: arabicAyah.numberInSurah }); setSelectedConvIds(new Set()); }}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/5 transition-colors text-xs"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Share</span>
                        </button>
                        {/* Reflect */}
                        <button
                          onClick={() => { setReflectVerse({ surah: currentSurahNum, ayah: arabicAyah.numberInSurah }); setReflectHtml(""); setReflectPublic(false); setReflectDone(false); }}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/5 transition-colors text-xs"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Reflect</span>
                        </button>
                        {/* Public reflections */}
                        <button
                          onClick={() => openDrawer(currentSurahNum, arabicAyah.numberInSurah)}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-white/30 hover:text-emerald-400/70 hover:bg-white/5 transition-colors text-xs"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Reflections</span>
                        </button>
                        {/* Add to story */}
                        <button
                          onClick={() => postStory(currentSurahNum, arabicAyah.numberInSurah)}
                          disabled={storyPosting && isStory}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-white/30 hover:text-purple-400/70 hover:bg-white/5 transition-colors text-xs disabled:opacity-50"
                        >
                          {isStory && storySuccess
                            ? <CheckCheck className="w-3.5 h-3.5 text-purple-400" />
                            : <ImagePlus className="w-3.5 h-3.5" />}
                          <span className="hidden sm:inline">{isStory && storySuccess ? "Added!" : "Story"}</span>
                        </button>
                      </div>

                      {/* Right: favorite */}
                      <button
                        onClick={() => toggleFavorite(currentSurahNum, arabicAyah.numberInSurah)}
                        className={cn("p-1.5 rounded-lg transition-colors", isFav ? "text-amber-400" : "text-white/25 hover:text-amber-400/60")}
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

        {/* ── REFLECTIONS DRAWER (right side) ─────────────────── */}
        {drawerOpen && (
          <div className="flex-shrink-0 w-full sm:w-[340px] border-l border-white/8 bg-[#111] flex flex-col overflow-hidden">
            {/* Drawer header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/8">
              <div>
                <p className="font-bold text-sm text-white">Reflections</p>
                {drawerVerse && surahData && (
                  <p className="text-xs text-white/35">{surahData.surah.englishName} · {drawerVerse.surah}:{drawerVerse.ayah}</p>
                )}
              </div>
              <button onClick={() => setDrawerVerse(null)} className="p-1.5 text-white/30 hover:text-white rounded-full hover:bg-white/8">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Write reflection in drawer */}
            <div className="px-4 py-3 border-b border-white/8 flex-shrink-0">
              <RichEditor
                html={drawerWriteHtml}
                onChange={setDrawerWriteHtml}
                placeholder="Share your reflection on this verse…"
              />
              <div className="flex items-center justify-between mt-2">
                <button
                  onClick={() => setDrawerWritePublic((v) => !v)}
                  className={cn("flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full transition-colors", drawerWritePublic ? "bg-emerald-900/40 text-emerald-400 border border-emerald-700/30" : "bg-white/8 text-white/35")}
                >
                  {drawerWritePublic ? <Globe className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                  {drawerWritePublic ? "Public" : "Private"}
                </button>
                <button
                  onClick={saveDrawerReflection}
                  disabled={drawerWriteSaving || !drawerWriteHtml.replace(/<[^>]+>/g, "").trim()}
                  className="px-4 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 disabled:opacity-40 transition-colors"
                >
                  {drawerWriteSaving ? "Saving…" : "Post"}
                </button>
              </div>
            </div>

            {/* Community reflections list */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-5">
              {drawerLoading && (
                <div className="flex justify-center py-8"><Loader2 className="w-4 h-4 animate-spin text-white/20" /></div>
              )}
              {!drawerLoading && drawerReflections.length === 0 && (
                <div className="text-center py-10">
                  <MessageSquare className="w-8 h-8 text-white/10 mx-auto mb-2" />
                  <p className="text-sm text-white/20">No reflections yet.</p>
                  <p className="text-xs text-white/15 mt-1">Be the first to share yours.</p>
                </div>
              )}
              {drawerReflections.map((r) => (
                <ReflectionCard key={r.reflection.id} r={r} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── BOTTOM NAV ───────────────────────────────────────── */}
      <div className="flex-shrink-0 flex items-center justify-between px-6 py-3 border-t border-white/8 bg-[#0d0d0d]">
        <button onClick={() => { if (currentSurahNum > 1) setCurrentSurahNum((n) => n - 1); }} disabled={currentSurahNum <= 1}
          className="flex items-center gap-1.5 text-sm font-semibold text-white/40 hover:text-white disabled:opacity-20 transition-colors">
          <ChevronLeft className="w-4 h-4" /> Prev
        </button>
        <span className="text-xs text-white/20">{currentSurahNum} / 114</span>
        <button onClick={() => { if (currentSurahNum < 114) setCurrentSurahNum((n) => n + 1); }} disabled={currentSurahNum >= 114}
          className="flex items-center gap-1.5 text-sm font-semibold text-white/40 hover:text-white disabled:opacity-20 transition-colors">
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════
          OVERLAYS
      ══════════════════════════════════════════════════════ */}

      {/* ── Surah list ───────────────────────────────────────── */}
      {showSurahList && (
        <div className="absolute inset-0 z-10 bg-[#0d0d0d] flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/8">
            <button onClick={() => { setShowSurahList(false); setSurahSearch(""); }} className="p-1.5 rounded-full hover:bg-white/8 text-white/40">
              <X className="w-4 h-4" />
            </button>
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

      {/* ── Share overlay ────────────────────────────────────── */}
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
              <div className="py-12 text-center">
                <CheckCheck className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                <p className="text-emerald-400 font-bold">Sent!</p>
              </div>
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
                        className="w-full flex items-center gap-3 px-5 py-3 hover:bg-white/5 transition-colors text-left">
                        <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0" style={{ backgroundColor: other?.colorTheme || "#555" }}>{name[0]}</div>
                        <span className="font-medium text-sm text-white flex-1 truncate">{name}</span>
                        <div className={cn("w-5 h-5 rounded-full border-2 transition-all flex items-center justify-center", checked ? "border-emerald-400 bg-emerald-400" : "border-white/20")}>
                          {checked && <div className="w-2 h-2 bg-white rounded-full" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="p-4 border-t border-white/8">
                  <button onClick={doShare} disabled={sharing || selectedConvIds.size === 0}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm disabled:opacity-40 transition-colors">
                    {sharing ? "Sending…" : `Share to ${selectedConvIds.size || ""} ${selectedConvIds.size === 1 ? "chat" : "chats"}`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Reflect modal (full editor) ───────────────────────── */}
      {reflectVerse && (
        <div className="absolute inset-0 z-20 bg-black/80 flex items-end sm:items-center justify-center p-4">
          <div className="bg-[#1c1c1c] rounded-2xl w-full max-w-lg border border-white/8 shadow-2xl overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-white/8">
              <div>
                <p className="font-bold text-white text-sm">My Reflection</p>
                {surahData && <p className="text-xs text-white/35">{surahData.surah.englishName} · {reflectVerse.surah}:{reflectVerse.ayah}</p>}
              </div>
              <button onClick={() => setReflectVerse(null)} className="text-white/35 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4">
              {reflectDone ? (
                <div className="py-8 text-center">
                  <CheckCheck className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                  <p className="text-emerald-400 font-bold">Reflection saved</p>
                </div>
              ) : (
                <>
                  <RichEditor html={reflectHtml} onChange={setReflectHtml} placeholder="Write your reflection on this verse…" />
                  <div className="flex items-center justify-between mt-3">
                    <button onClick={() => setReflectPublic((v) => !v)}
                      className={cn("flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full transition-colors", reflectPublic ? "bg-emerald-900/40 text-emerald-400 border border-emerald-700/30" : "bg-white/8 text-white/40")}>
                      {reflectPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      {reflectPublic ? "Public" : "Private"}
                    </button>
                    <button onClick={saveReflection} disabled={reflectSaving || !reflectHtml.replace(/<[^>]+>/g, "").trim()}
                      className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold disabled:opacity-40 transition-colors">
                      {reflectSaving ? "Saving…" : "Save Reflection"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Favourites overlay ────────────────────────────────── */}
      {showFavorites && (
        <div className="absolute inset-0 z-10 bg-[#0d0d0d] flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/8">
            <button onClick={() => setShowFavorites(false)} className="p-1.5 rounded-full hover:bg-white/8 text-white/40"><X className="w-4 h-4" /></button>
            <h2 className="font-bold text-white text-base">Favourites</h2>
            <span className="text-white/25 text-sm ml-auto">{favList.length} verses</span>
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
                    <p dir="rtl" className="text-right text-white/65" style={{ fontFamily: "'Amiri Quran','Amiri',serif", fontSize: "1.2rem", lineHeight: 2.2 }}>
                      {fav.arabic}
                    </p>
                    {fav.translation && <p className="text-xs text-white/30 mt-2 leading-relaxed line-clamp-2">{fav.translation}</p>}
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
