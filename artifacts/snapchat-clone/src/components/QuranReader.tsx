import { useState, useEffect, useRef, useCallback } from "react";
import {
  getSurahList,
  getSurah,
  type Surah,
  type SurahWithEditions,
  type VerseShare,
} from "@/lib/quran";
import { cn } from "@/lib/utils";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  Share2,
  BookOpen,
  Loader2,
  List,
} from "lucide-react";
import type { ApiConversation } from "@/lib/api";
import { useApp } from "@/lib/context";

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
  const [showShare, setShowShare] = useState<{ surah: number; ayah: number } | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareSuccess, setShareSuccess] = useState("");
  const [showTranslation, setShowTranslation] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  // Load surah list
  useEffect(() => {
    getSurahList().then(setSurahs).catch(() => {});
  }, []);

  // Load current surah
  useEffect(() => {
    setLoading(true);
    setSurahData(null);
    getSurah(currentSurahNum)
      .then((data) => {
        setSurahData(data);
        setLoading(false);
        // Scroll to initial ayah if specified
        if (initialAyah && containerRef.current) {
          setTimeout(() => {
            const el = document.getElementById(`ayah-${initialAyah}`);
            el?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 100);
        } else {
          containerRef.current?.scrollTo({ top: 0 });
        }
      })
      .catch(() => setLoading(false));
  }, [currentSurahNum]);

  function prevSurah() {
    if (currentSurahNum > 1) setCurrentSurahNum((n) => n - 1);
  }

  function nextSurah() {
    if (currentSurahNum < 114) setCurrentSurahNum((n) => n + 1);
  }

  const filteredSurahs = surahs.filter((s) => {
    const q = surahSearch.toLowerCase();
    return (
      !q ||
      s.englishName.toLowerCase().includes(q) ||
      s.name.includes(q) ||
      String(s.number).includes(q)
    );
  });

  async function shareVerse(convId: string) {
    if (!showShare || !surahData || !session) return;
    const { surah, ayah } = showShare;
    const arabicAyah = surahData.arabic.find((a) => a.numberInSurah === ayah);
    const transAyah = surahData.translation.find((a) => a.numberInSurah === ayah);
    if (!arabicAyah) return;

    setSharing(true);
    const verse: VerseShare = {
      surah,
      ayah,
      surahNameAr: surahData.surah.name,
      surahNameEn: surahData.surah.englishName,
      arabic: arabicAyah.text,
      translation: transAyah?.text || "",
    };

    try {
      await sendMessage(convId, "verse", JSON.stringify(verse));
      setShareSuccess("Shared!");
      setTimeout(() => {
        setShowShare(null);
        setShareSuccess("");
        setSharing(false);
      }, 1200);
    } catch {
      setSharing(false);
    }
  }

  const bismillah = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";

  return (
    <div className="fixed inset-0 z-50 bg-[#0d0d0d] flex flex-col">
      {/* Top bar */}
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 border-b border-white/8 bg-[#0d0d0d]">
        <button
          onClick={onClose}
          className="p-2 rounded-full hover:bg-white/8 text-white/60 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Surah selector */}
        <button
          onClick={() => setShowSurahList(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/8 hover:bg-white/12 transition-colors"
        >
          <BookOpen className="w-4 h-4 text-white/50" />
          <span className="font-semibold text-sm text-white">
            {surahData?.surah.englishName ?? `Surah ${currentSurahNum}`}
          </span>
          <span className="text-white/30 text-xs">
            ({currentSurahNum}/114)
          </span>
        </button>

        {/* Translation toggle */}
        <button
          onClick={() => setShowTranslation((v) => !v)}
          className={cn(
            "text-xs font-semibold px-3 py-1.5 rounded-full transition-colors",
            showTranslation ? "bg-white/15 text-white" : "text-white/30 hover:text-white"
          )}
        >
          EN
        </button>
      </div>

      {/* Surah name header */}
      {surahData && (
        <div className="flex-shrink-0 flex flex-col items-center py-6 border-b border-white/5">
          <p className="font-amiri text-3xl text-white mb-1">{surahData.surah.name}</p>
          <p className="text-white/50 text-sm font-medium tracking-wide">
            {surahData.surah.englishName} · {surahData.surah.englishNameTranslation}
          </p>
          <p className="text-white/25 text-xs mt-1">
            {surahData.surah.numberOfAyahs} verses · {surahData.surah.revelationType}
          </p>

          {/* Bismillah (except Surah 9 Al-Tawbah) */}
          {currentSurahNum !== 9 && (
            <p
              className="mt-5 text-2xl text-white/70 font-amiri"
              dir="rtl"
              style={{ fontFamily: "'Amiri Quran', 'Amiri', serif", lineHeight: 2.2 }}
            >
              {bismillah}
            </p>
          )}
        </div>
      )}

      {/* Verses */}
      <div ref={containerRef} className="flex-1 overflow-y-auto">
        {loading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-white/30 animate-spin" />
          </div>
        )}

        {surahData && (
          <div className="max-w-2xl mx-auto px-5 py-6 space-y-8">
            {surahData.arabic.map((arabicAyah) => {
              const transAyah = surahData.translation.find(
                (t) => t.numberInSurah === arabicAyah.numberInSurah
              );
              return (
                <div
                  id={`ayah-${arabicAyah.numberInSurah}`}
                  key={arabicAyah.numberInSurah}
                  className="group relative"
                >
                  {/* Ayah number badge */}
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs text-white/40 font-semibold">
                        {arabicAyah.numberInSurah}
                      </span>
                    </div>
                    <div className="h-px flex-1 bg-white/5" />
                  </div>

                  {/* Arabic text */}
                  <p
                    className="text-right text-white leading-loose mb-3"
                    dir="rtl"
                    style={{
                      fontFamily: "'Amiri Quran', 'Amiri', serif",
                      fontSize: "1.55rem",
                      lineHeight: 2.4,
                      letterSpacing: 0,
                    }}
                  >
                    {arabicAyah.text}
                  </p>

                  {/* Translation */}
                  {showTranslation && transAyah && (
                    <p
                      className="text-white/50 text-sm leading-relaxed mt-2"
                      style={{ fontFamily: "'Inter', sans-serif" }}
                    >
                      {transAyah.text}
                    </p>
                  )}

                  {/* Share button */}
                  <button
                    onClick={() =>
                      setShowShare({ surah: currentSurahNum, ayah: arabicAyah.numberInSurah })
                    }
                    className="mt-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5 text-xs text-white/40 hover:text-white/70 py-1"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share verse
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom navigation */}
      <div className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-t border-white/8 bg-[#0d0d0d]">
        <button
          onClick={prevSurah}
          disabled={currentSurahNum <= 1}
          className="flex items-center gap-2 text-sm font-semibold text-white/60 hover:text-white disabled:opacity-20 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </button>
        <span className="text-xs text-white/25 font-medium">
          {currentSurahNum} / 114
        </span>
        <button
          onClick={nextSurah}
          disabled={currentSurahNum >= 114}
          className="flex items-center gap-2 text-sm font-semibold text-white/60 hover:text-white disabled:opacity-20 transition-colors"
        >
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Surah list overlay */}
      {showSurahList && (
        <div className="absolute inset-0 z-10 bg-[#0d0d0d] flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/8">
            <button
              onClick={() => { setShowSurahList(false); setSurahSearch(""); }}
              className="p-1.5 rounded-full hover:bg-white/8 text-white/60 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex-1 flex items-center gap-2 bg-white/8 rounded-full px-3 py-2">
              <Search className="w-4 h-4 text-white/30 flex-shrink-0" />
              <input
                autoFocus
                type="text"
                placeholder="Search surah..."
                value={surahSearch}
                onChange={(e) => setSurahSearch(e.target.value)}
                className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-white/30"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {filteredSurahs.map((s) => (
              <button
                key={s.number}
                onClick={() => {
                  setCurrentSurahNum(s.number);
                  setShowSurahList(false);
                  setSurahSearch("");
                }}
                className={cn(
                  "w-full flex items-center gap-4 px-5 py-3 hover:bg-white/5 transition-colors",
                  currentSurahNum === s.number && "bg-white/8"
                )}
              >
                <div className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs text-white/50 font-bold">{s.number}</span>
                </div>
                <div className="flex-1 text-left">
                  <p className="font-semibold text-sm text-white">{s.englishName}</p>
                  <p className="text-xs text-white/30">{s.englishNameTranslation} · {s.numberOfAyahs} verses</p>
                </div>
                <p
                  className="text-lg text-white/50"
                  style={{ fontFamily: "'Amiri', serif" }}
                  dir="rtl"
                >
                  {s.name}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Share verse modal */}
      {showShare && (
        <div className="absolute inset-0 z-20 bg-black/70 flex items-end sm:items-center justify-center p-4">
          <div className="bg-[#1e1e1e] rounded-2xl w-full max-w-sm p-5 border border-white/8 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-white text-base">
                Share {surahData?.surah.englishName} {showShare.surah}:{showShare.ayah}
              </h3>
              <button onClick={() => setShowShare(null)} className="text-white/40 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {shareSuccess ? (
              <div className="py-8 text-center">
                <p className="text-green-400 font-semibold text-lg">{shareSuccess} ✓</p>
              </div>
            ) : conversations.length === 0 ? (
              <p className="text-white/40 text-sm text-center py-4">
                No conversations yet. Start a chat first.
              </p>
            ) : (
              <div className="space-y-1 max-h-60 overflow-y-auto">
                {conversations.map((conv) => {
                  const other = conv.members.find((m) => m.id !== session?.userId);
                  const name = conv.isGroup
                    ? (conv.name || conv.members.filter((m) => m.id !== session?.userId).map((m) => m.name.split(" ")[0]).join(", "))
                    : (other?.name ?? "Unknown");
                  return (
                    <button
                      key={conv.id}
                      onClick={() => shareVerse(conv.id)}
                      disabled={sharing}
                      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-white/5 transition-colors text-left disabled:opacity-50"
                    >
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                        style={{ backgroundColor: other?.colorTheme || "#555" }}
                      >
                        {name[0]}
                      </div>
                      <span className="font-medium text-sm text-white">{name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
