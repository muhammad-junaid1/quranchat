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
} from "lucide-react";

// ---- Progress helpers (localStorage) ----
const PROGRESS_KEY = "ayat_quran_progress";
function getVisited(): Set<number> {
  try { return new Set(JSON.parse(localStorage.getItem(PROGRESS_KEY) || "[]")); } catch { return new Set(); }
}
function markVisited(n: number) {
  const v = getVisited(); v.add(n);
  localStorage.setItem(PROGRESS_KEY, JSON.stringify([...v]));
}

// ---- Favorites helpers ----
function favKey(surah: number, ayah: number) { return `${surah}:${ayah}`; }

interface Props {
  onClose: () => void;
  conversations: ApiConversation[];
  initialSurah?: number;
  initialAyah?: number;
}

export default function QuranReader({ onClose, conversations, initialSurah = 1, initialAyah }: Props) {
  const { session, sendMessage } = useApp();
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [currentSurahNum, setCurrentSurahNum] = useState(initialSurah);
  const [surahData, setSurahData] = useState<SurahWithEditions | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSurahList, setShowSurahList] = useState(false);
  const [surahSearch, setSurahSearch] = useState("");
  const [showTranslation, setShowTranslation] = useState(true);

  // Multi-share state
  const [shareVerse, setShareVerse] = useState<{ surah: number; ayah: number } | null>(null);
  const [selectedConvIds, setSelectedConvIds] = useState<Set<string>>(new Set());
  const [sharing, setSharing] = useState(false);
  const [shareSuccess, setShareSuccess] = useState(false);

  // Reflect state
  const [reflectVerse, setReflectVerse] = useState<{ surah: number; ayah: number } | null>(null);
  const [reflectText, setReflectText] = useState("");
  const [reflectPublic, setReflectPublic] = useState(false);
  const [reflectSaving, setReflectSaving] = useState(false);
  const [reflections, setReflections] = useState<{ reflection: ApiReflection; user: ApiReflection["user"] }[]>([]);
  const [reflectDone, setReflectDone] = useState(false);

  // Favorites
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [favList, setFavList] = useState<ApiFavorite[]>([]);
  const [showFavorites, setShowFavorites] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const [visited] = useState(() => getVisited());
  const progress = Math.round((visited.size / 114) * 100);

  // Load surah list
  useEffect(() => { getSurahList().then(setSurahs).catch(() => {}); }, []);

  // Load favorites
  useEffect(() => {
    if (!session) return;
    api.favorites.list(session.userId).then((favs) => {
      setFavList(favs);
      setFavorites(new Set(favs.map((f) => favKey(f.surahNum, f.ayahNum))));
    }).catch(() => {});
  }, [session?.userId]);

  // Load surah
  useEffect(() => {
    setLoading(true); setSurahData(null);
    getSurah(currentSurahNum).then((data) => {
      setSurahData(data);
      setLoading(false);
      markVisited(currentSurahNum);
      visited.add(currentSurahNum);
      if (initialAyah && containerRef.current) {
        setTimeout(() => {
          document.getElementById(`ayah-${initialAyah}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 150);
      } else {
        containerRef.current?.scrollTo({ top: 0 });
      }
    }).catch(() => setLoading(false));
  }, [currentSurahNum]);

  // Toggle favorite
  async function toggleFavorite(surahNum: number, ayahNum: number) {
    if (!session || !surahData) return;
    const key = favKey(surahNum, ayahNum);
    const isFav = favorites.has(key);
    if (isFav) {
      setFavorites((prev) => { const n = new Set(prev); n.delete(key); return n; });
      setFavList((prev) => prev.filter((f) => !(f.surahNum === surahNum && f.ayahNum === ayahNum)));
      await api.favorites.remove(session.userId, surahNum, ayahNum).catch(() => {});
    } else {
      const arabicAyah = surahData.arabic.find((a) => a.numberInSurah === ayahNum);
      const transAyah = surahData.translation.find((a) => a.numberInSurah === ayahNum);
      setFavorites((prev) => new Set([...prev, key]));
      const fav = await api.favorites.add({
        userId: session.userId,
        surahNum, ayahNum,
        surahNameEn: surahData.surah.englishName,
        surahNameAr: surahData.surah.name,
        arabic: arabicAyah?.text || "",
        translation: transAyah?.text || "",
      }).catch(() => null);
      if (fav) setFavList((prev) => [fav, ...prev]);
    }
  }

  // Share verse to selected conversations
  async function doShare() {
    if (!shareVerse || !surahData || !session || selectedConvIds.size === 0) return;
    setSharing(true);
    const arabicAyah = surahData.arabic.find((a) => a.numberInSurah === shareVerse.ayah);
    const transAyah = surahData.translation.find((a) => a.numberInSurah === shareVerse.ayah);
    const verse: VerseShare = {
      surah: shareVerse.surah,
      ayah: shareVerse.ayah,
      surahNameAr: surahData.surah.name,
      surahNameEn: surahData.surah.englishName,
      arabic: arabicAyah?.text || "",
      translation: transAyah?.text || "",
    };
    const content = JSON.stringify(verse);
    await Promise.all([...selectedConvIds].map((id) => sendMessage(id, "verse", content).catch(() => {})));
    setShareSuccess(true);
    setTimeout(() => { setShareVerse(null); setSelectedConvIds(new Set()); setSharing(false); setShareSuccess(false); }, 1500);
  }

  // Load reflections for verse
  async function openReflect(surahNum: number, ayahNum: number) {
    setReflectVerse({ surah: surahNum, ayah: ayahNum });
    setReflectText(""); setReflectPublic(false); setReflectDone(false);
    if (!session) return;
    const rows = await api.reflections.list(session.userId, surahNum, ayahNum).catch(() => []);
    setReflections(rows);
  }

  async function saveReflection() {
    if (!session || !reflectVerse || !reflectText.trim()) return;
    setReflectSaving(true);
    await api.reflections.create({
      userId: session.userId,
      surahNum: reflectVerse.surah,
      ayahNum: reflectVerse.ayah,
      text: reflectText.trim(),
      isPublic: reflectPublic,
    }).catch(() => {});
    setReflectSaving(false);
    setReflectDone(true);
    setReflectText("");
    // Refresh
    const rows = await api.reflections.list(session.userId, reflectVerse.surah, reflectVerse.ayah).catch(() => []);
    setReflections(rows);
  }

  const filteredSurahs = surahs.filter((s) => {
    const q = surahSearch.toLowerCase();
    return !q || s.englishName.toLowerCase().includes(q) || s.name.includes(q) || String(s.number).includes(q);
  });

  // Bismillah is shown as header for all surahs except 1 (where it's ayah 1) and 9 (Al-Tawba)
  const showBismillahHeader = currentSurahNum !== 1 && currentSurahNum !== 9;
  const bismillah = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";

  // For surah 1, all 7 verses are shown (verse 1 = bismillah)
  // For other surahs, all verses shown without the bismillah header repeated
  const ayahsToShow = surahData?.arabic || [];

  return (
    <div className="fixed inset-0 z-50 bg-[#0d0d0d] flex flex-col">
      {/* Top bar */}
      <div className="flex-shrink-0 flex items-center gap-2 px-4 py-3 border-b border-white/8 bg-[#0d0d0d]">
        <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/8 text-white/50 hover:text-white transition-colors">
          <X className="w-5 h-5" />
        </button>
        {/* Surah selector */}
        <button onClick={() => setShowSurahList(true)} className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/6 hover:bg-white/10 transition-colors text-left">
          <BookOpen className="w-3.5 h-3.5 text-white/40 flex-shrink-0" />
          <span className="font-semibold text-sm text-white truncate">
            {surahData?.surah.englishName ?? `Surah ${currentSurahNum}`}
          </span>
          <span className="text-white/25 text-xs flex-shrink-0">({currentSurahNum}/114)</span>
        </button>
        {/* Translation toggle */}
        <button
          onClick={() => setShowTranslation((v) => !v)}
          className={cn("text-xs font-bold px-2.5 py-1.5 rounded-lg transition-colors", showTranslation ? "bg-white/12 text-white" : "text-white/30")}
        >EN</button>
        {/* Favorites */}
        <button onClick={() => setShowFavorites(true)} className="p-1.5 rounded-full hover:bg-white/8 text-white/40 hover:text-amber-400 transition-colors">
          <Heart className="w-4 h-4" />
        </button>
      </div>

      {/* Progress bar */}
      <div className="flex-shrink-0 h-0.5 bg-white/5">
        <div className="h-full bg-amber-500/60 transition-all duration-500" style={{ width: `${Math.max((currentSurahNum / 114) * 100, 1)}%` }} />
      </div>

      {/* Surah name header */}
      {surahData && (
        <div className="flex-shrink-0 flex flex-col items-center pt-5 pb-4 border-b border-white/5 px-4">
          <p className="text-white/30 text-xs font-medium uppercase tracking-widest mb-1">
            {surahData.surah.revelationType} · {surahData.surah.numberOfAyahs} verses
          </p>
          <p className="font-bold text-base text-white">{surahData.surah.englishName}</p>
          <p className="text-white/40 text-xs">{surahData.surah.englishNameTranslation}</p>
          <p className="mt-3 text-xl text-white/50" dir="rtl" style={{ fontFamily: "'Amiri', serif" }}>
            {surahData.surah.name}
          </p>
          {showBismillahHeader && (
            <p className="mt-3 text-center" dir="rtl" style={{ fontFamily: "'Amiri Quran', 'Amiri', serif", fontSize: "1.4rem", color: "rgba(255,255,255,0.55)", lineHeight: 2.2 }}>
              {bismillah}
            </p>
          )}
        </div>
      )}

      {/* Verses */}
      <div ref={containerRef} className="flex-1 overflow-y-auto">
        {loading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 text-white/20 animate-spin" />
          </div>
        )}
        {surahData && (
          <div className="max-w-2xl mx-auto px-5 py-6 space-y-10">
            {ayahsToShow.map((arabicAyah) => {
              const transAyah = surahData.translation.find((t) => t.numberInSurah === arabicAyah.numberInSurah);
              const key = favKey(currentSurahNum, arabicAyah.numberInSurah);
              const isFav = favorites.has(key);
              return (
                <div id={`ayah-${arabicAyah.numberInSurah}`} key={arabicAyah.numberInSurah} className="group relative">
                  {/* Verse number */}
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-7 h-7 rounded-full border border-amber-500/25 flex items-center justify-center flex-shrink-0">
                      <span className="text-[11px] text-amber-500/60 font-bold">{arabicAyah.numberInSurah}</span>
                    </div>
                    <div className="h-px flex-1 bg-white/5" />
                  </div>
                  {/* Arabic */}
                  <p dir="rtl" className="text-right text-white" style={{ fontFamily: "'Amiri Quran', 'Amiri', serif", fontSize: "1.6rem", lineHeight: 2.5, letterSpacing: 0 }}>
                    {arabicAyah.text}
                  </p>
                  {/* Translation */}
                  {showTranslation && transAyah && (
                    <p className="mt-3 text-white/45 text-sm leading-relaxed" style={{ fontFamily: "'Inter', sans-serif" }}>
                      {transAyah.text}
                    </p>
                  )}
                  {/* Action buttons — visible on hover */}
                  <div className="mt-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {/* Share */}
                    <button
                      onClick={() => { setShareVerse({ surah: currentSurahNum, ayah: arabicAyah.numberInSurah }); setSelectedConvIds(new Set()); }}
                      className="p-1.5 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/5 transition-colors"
                      title="Share verse"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    {/* Reflect */}
                    <button
                      onClick={() => openReflect(currentSurahNum, arabicAyah.numberInSurah)}
                      className="p-1.5 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/5 transition-colors"
                      title="Add reflection"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {/* Favorite */}
                    <button
                      onClick={() => toggleFavorite(currentSurahNum, arabicAyah.numberInSurah)}
                      className={cn("p-1.5 rounded-lg transition-colors", isFav ? "text-amber-400" : "text-white/30 hover:text-amber-400/70 hover:bg-white/5")}
                      title={isFav ? "Remove bookmark" : "Bookmark verse"}
                    >
                      <Heart className={cn("w-3.5 h-3.5", isFav && "fill-amber-400")} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom nav */}
      <div className="flex-shrink-0 flex items-center justify-between px-6 py-3.5 border-t border-white/8 bg-[#0d0d0d]">
        <button onClick={() => { if (currentSurahNum > 1) setCurrentSurahNum((n) => n - 1); }} disabled={currentSurahNum <= 1}
          className="flex items-center gap-1.5 text-sm font-semibold text-white/50 hover:text-white disabled:opacity-20 transition-colors">
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>
        <span className="text-xs text-white/20">{currentSurahNum} / 114</span>
        <button onClick={() => { if (currentSurahNum < 114) setCurrentSurahNum((n) => n + 1); }} disabled={currentSurahNum >= 114}
          className="flex items-center gap-1.5 text-sm font-semibold text-white/50 hover:text-white disabled:opacity-20 transition-colors">
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* ========= Surah List Overlay ========= */}
      {showSurahList && (
        <div className="absolute inset-0 z-10 bg-[#0d0d0d] flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/8">
            <button onClick={() => { setShowSurahList(false); setSurahSearch(""); }} className="p-1.5 rounded-full hover:bg-white/8 text-white/50">
              <X className="w-4 h-4" />
            </button>
            <div className="flex-1 flex items-center gap-2 bg-white/8 rounded-full px-3 py-2">
              <Search className="w-4 h-4 text-white/30" />
              <input autoFocus type="text" placeholder="Search surah..." value={surahSearch}
                onChange={(e) => setSurahSearch(e.target.value)}
                className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-white/30" />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {filteredSurahs.map((s) => (
              <button key={s.number} onClick={() => { setCurrentSurahNum(s.number); setShowSurahList(false); setSurahSearch(""); }}
                className={cn("w-full flex items-center gap-4 px-5 py-3 hover:bg-white/5 transition-colors", currentSurahNum === s.number && "bg-white/8")}>
                <div className="w-8 h-8 rounded-full border border-amber-500/20 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs text-amber-500/50 font-bold">{s.number}</span>
                </div>
                <div className="flex-1 text-left">
                  <p className="font-semibold text-sm text-white">{s.englishName}</p>
                  <p className="text-xs text-white/30">{s.englishNameTranslation} · {s.numberOfAyahs}v</p>
                </div>
                <p className="text-lg text-white/40" style={{ fontFamily: "'Amiri', serif" }} dir="rtl">{s.name}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ========= Multi-Share Overlay ========= */}
      {shareVerse && (
        <div className="absolute inset-0 z-20 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="bg-[#1a1a1a] rounded-2xl w-full max-w-sm border border-white/8 shadow-2xl overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-white/8">
              <div>
                <p className="font-bold text-white text-sm">Share verse</p>
                <p className="text-xs text-white/40">{surahData?.surah.englishName} {shareVerse.surah}:{shareVerse.ayah}</p>
              </div>
              <button onClick={() => setShareVerse(null)} className="text-white/40 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            {shareSuccess ? (
              <div className="py-10 text-center">
                <CheckCheck className="w-8 h-8 text-green-400 mx-auto mb-2" />
                <p className="text-green-400 font-semibold">Shared!</p>
              </div>
            ) : (
              <>
                <div className="max-h-60 overflow-y-auto divide-y divide-white/5">
                  {conversations.length === 0 && (
                    <p className="text-white/30 text-sm text-center py-8">No conversations yet</p>
                  )}
                  {conversations.map((conv) => {
                    const other = conv.members.find((m) => m.id !== session?.userId);
                    const name = conv.isGroup ? (conv.name || conv.members.filter((m) => m.id !== session?.userId).map((m) => m.name.split(" ")[0]).join(", ")) : (other?.name ?? "");
                    const checked = selectedConvIds.has(conv.id);
                    return (
                      <button key={conv.id} onClick={() => {
                        setSelectedConvIds((prev) => {
                          const n = new Set(prev);
                          if (n.has(conv.id)) n.delete(conv.id); else n.add(conv.id);
                          return n;
                        });
                      }} className="w-full flex items-center gap-3 px-5 py-3 hover:bg-white/5 transition-colors text-left">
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
                  <button onClick={doShare} disabled={sharing || selectedConvIds.size === 0}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm disabled:opacity-40 transition-colors">
                    {sharing ? "Sharing..." : `Share to ${selectedConvIds.size > 0 ? selectedConvIds.size : ""} ${selectedConvIds.size === 1 ? "chat" : "chats"}`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ========= Reflect Overlay ========= */}
      {reflectVerse && (
        <div className="absolute inset-0 z-20 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="bg-[#1a1a1a] rounded-2xl w-full max-w-sm border border-white/8 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="flex justify-between items-center px-5 py-4 border-b border-white/8">
              <div>
                <p className="font-bold text-white text-sm">Reflection</p>
                <p className="text-xs text-white/40">{surahData?.surah.englishName} {reflectVerse.surah}:{reflectVerse.ayah}</p>
              </div>
              <button onClick={() => setReflectVerse(null)} className="text-white/40 hover:text-white"><X className="w-4 h-4" /></button>
            </div>

            <div className="overflow-y-auto flex-1">
              {/* Write new reflection */}
              <div className="p-4 border-b border-white/8">
                <textarea
                  value={reflectText}
                  onChange={(e) => setReflectText(e.target.value)}
                  placeholder="Write your reflection on this verse..."
                  rows={3}
                  className="w-full bg-white/6 rounded-xl p-3 text-sm text-white placeholder:text-white/30 outline-none resize-none border border-white/10 focus:border-white/25"
                />
                <div className="flex items-center justify-between mt-2">
                  <button onClick={() => setReflectPublic((v) => !v)}
                    className={cn("flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full transition-colors", reflectPublic ? "bg-emerald-900/50 text-emerald-400 border border-emerald-700/40" : "bg-white/8 text-white/40")}>
                    {reflectPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    {reflectPublic ? "Public" : "Private"}
                  </button>
                  <button onClick={saveReflection} disabled={!reflectText.trim() || reflectSaving}
                    className="px-4 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold disabled:opacity-40 hover:bg-emerald-500 transition-colors">
                    {reflectDone ? "Saved ✓" : reflectSaving ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
              {/* Community reflections */}
              {reflections.length > 0 && (
                <div className="px-4 py-3">
                  <p className="text-xs text-white/30 font-bold uppercase tracking-widest mb-3">Community Reflections</p>
                  <div className="space-y-4">
                    {reflections.map((r) => (
                      <div key={r.reflection.id} className="flex gap-3">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0" style={{ backgroundColor: r.user?.colorTheme || "#555" }}>
                          {(r.user?.name || "?")[0]}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-white/60">{r.user?.name}</p>
                          <p className="text-sm text-white/80 mt-0.5 leading-relaxed">{r.reflection.text}</p>
                          <p className="text-[10px] text-white/25 mt-1">{r.reflection.isPublic ? "Public" : "Private"}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========= Favorites Overlay ========= */}
      {showFavorites && (
        <div className="absolute inset-0 z-10 bg-[#0d0d0d] flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/8">
            <button onClick={() => setShowFavorites(false)} className="p-1.5 rounded-full hover:bg-white/8 text-white/50"><X className="w-4 h-4" /></button>
            <h2 className="font-bold text-white text-base">Bookmarked Verses</h2>
            <span className="text-white/30 text-sm ml-auto">{favList.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto">
            {favList.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-white/20">
                <Heart className="w-10 h-10 mb-3" />
                <p className="text-sm">No bookmarks yet</p>
                <p className="text-xs mt-1 opacity-60">Hover a verse and tap ♥</p>
              </div>
            ) : (
              <div className="max-w-2xl mx-auto divide-y divide-white/5">
                {favList.map((fav) => (
                  <button key={fav.id} onClick={() => { setCurrentSurahNum(fav.surahNum); setShowFavorites(false); setTimeout(() => document.getElementById(`ayah-${fav.ayahNum}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 300); }}
                    className="w-full text-left px-5 py-5 hover:bg-white/4 transition-colors">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-bold text-amber-400/70">{fav.surahNameEn} {fav.surahNum}:{fav.ayahNum}</span>
                      <span className="text-xs text-white/30" dir="rtl" style={{ fontFamily: "'Amiri', serif" }}>{fav.surahNameAr}</span>
                    </div>
                    <p dir="rtl" className="text-right text-white/70" style={{ fontFamily: "'Amiri Quran', 'Amiri', serif", fontSize: "1.2rem", lineHeight: 2.2 }}>
                      {fav.arabic}
                    </p>
                    {fav.translation && (
                      <p className="text-xs text-white/35 mt-2 leading-relaxed line-clamp-2">{fav.translation}</p>
                    )}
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
