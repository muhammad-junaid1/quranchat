import { useState, useEffect, useRef } from "react";
import { api, type ApiStory } from "@/lib/api";
import { useApp } from "@/lib/context";
import { parseVerseShare } from "@/lib/quran";
import { X, Plus, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  onAddStory: () => void;
  onReadVerse?: (surah: number, ayah: number) => void;
}

export default function Stories({ onAddStory, onReadVerse }: Props) {
  const { session } = useApp();
  const [stories, setStories] = useState<ApiStory[]>([]);
  const [viewing, setViewing] = useState<ApiStory | null>(null);
  const [viewingIdx, setViewingIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [allIdx, setAllIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!session) return;
    api.stories.list(session.userId).then(setStories).catch(() => {});
  }, [session?.userId]);

  function openStory(story: ApiStory, idx: number) {
    setViewing(story);
    setViewingIdx(0);
    setAllIdx(idx);
    setProgress(0);
    setPaused(false);
    if (session && story.stories[0]) {
      api.stories.view(story.stories[0].id, session.userId).catch(() => {});
    }
  }

  useEffect(() => {
    if (!viewing || paused) return;
    if (progressRef.current) clearInterval(progressRef.current);
    setProgress(0);
    let p = 0;
    progressRef.current = setInterval(() => {
      p += 2;
      setProgress(p);
      if (p >= 100) advanceStory();
    }, 100);
    return () => { if (progressRef.current) clearInterval(progressRef.current); };
  }, [viewing, viewingIdx, paused]);

  function advanceStory() {
    if (!viewing) return;
    if (viewingIdx < viewing.stories.length - 1) {
      setViewingIdx((i) => i + 1);
      setProgress(0);
    } else if (allIdx < stories.length - 1) {
      const next = stories[allIdx + 1];
      setViewing(next);
      setViewingIdx(0);
      setAllIdx((i) => i + 1);
      setProgress(0);
    } else {
      closeStory();
    }
  }

  function prevStory() {
    if (viewingIdx > 0) { setViewingIdx((i) => i - 1); setProgress(0); }
    else if (allIdx > 0) {
      const prev = stories[allIdx - 1];
      setViewing(prev);
      setViewingIdx(prev.stories.length - 1);
      setAllIdx((i) => i - 1);
      setProgress(0);
    }
  }

  function closeStory() {
    setViewing(null);
    setProgress(0);
    if (progressRef.current) clearInterval(progressRef.current);
    if (session) api.stories.list(session.userId).then(setStories).catch(() => {});
  }

  const currentStory = viewing?.stories[viewingIdx];
  const currentVerse = currentStory ? parseVerseShare(currentStory.content) : null;

  if (stories.length === 0) {
    return (
      <div className="flex items-center gap-3 px-4 py-3 border-b border-white/6">
        <button onClick={onAddStory} className="flex flex-col items-center gap-1 flex-shrink-0">
          <div className="w-12 h-12 rounded-full border-2 border-dashed border-white/20 flex items-center justify-center hover:border-white/40 transition-colors">
            <Plus className="w-5 h-5 text-white/30" />
          </div>
          <span className="text-[10px] text-white/30">Add</span>
        </button>
        <p className="text-xs text-white/20">Share a verse as your story</p>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-3 px-3 py-2.5 border-b border-white/6 overflow-x-auto no-scrollbar">
        <button onClick={onAddStory} className="flex flex-col items-center gap-1 flex-shrink-0">
          <div className="w-12 h-12 rounded-full border-2 border-dashed border-white/20 flex items-center justify-center hover:border-white/40 transition-colors bg-white/4">
            <Plus className="w-4 h-4 text-white/30" />
          </div>
          <span className="text-[10px] text-white/25">Your story</span>
        </button>

        {stories.map((s, idx) => {
          const allViewed = s.stories.every((st) => st.viewed);
          const initial = s.user?.name?.[0]?.toUpperCase() || "?";
          return (
            <button key={s.user?.id || idx} onClick={() => openStory(s, idx)} className="flex flex-col items-center gap-1 flex-shrink-0">
              <div className={cn("p-0.5 rounded-full", allViewed ? "bg-white/10" : "bg-gradient-to-tr from-amber-400 to-emerald-400")}>
                <div className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold text-white"
                  style={{ backgroundColor: s.user?.colorTheme || "#555" }}>
                  {initial}
                </div>
              </div>
              <span className="text-[10px] text-white/40 max-w-12 truncate">{s.user?.name?.split(" ")[0]}</span>
            </button>
          );
        })}
      </div>

      {/* Full-screen Story Viewer */}
      {viewing && currentStory && (
        <div className="fixed inset-0 z-[100] bg-[#060606] flex flex-col">
          {/* Progress bars */}
          <div className="flex gap-1 px-3 pt-3 pb-1 flex-shrink-0">
            {viewing.stories.map((_, i) => (
              <div key={i} className="flex-1 h-0.5 rounded-full bg-white/15 overflow-hidden">
                <div className="h-full bg-white rounded-full"
                  style={{ width: i < viewingIdx ? "100%" : i === viewingIdx ? `${progress}%` : "0%", transition: i === viewingIdx ? "none" : undefined }} />
              </div>
            ))}
          </div>

          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-2 flex-shrink-0">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
              style={{ backgroundColor: viewing.user?.colorTheme || "#555" }}>
              {viewing.user?.name?.[0]}
            </div>
            <div>
              <p className="text-sm font-semibold text-white">{viewing.user?.name}</p>
              <p className="text-[10px] text-white/40">@{viewing.user?.username}</p>
            </div>
            <button onClick={closeStory} className="ml-auto p-1.5 rounded-full hover:bg-white/10 text-white/50 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content + tap zones */}
          <div className="flex-1 flex flex-col items-center justify-center px-6 relative">
            {/* Tap left / right to navigate */}
            <div className="absolute inset-y-0 left-0 w-1/3 cursor-pointer z-10" onClick={prevStory} />
            <div className="absolute inset-y-0 right-0 w-2/3 cursor-pointer z-10" onClick={advanceStory} />

            {currentVerse ? (
              <div className="w-full max-w-lg text-center space-y-5 relative z-0">
                {/* Verse ref */}
                <div className="flex items-center justify-center gap-2">
                  <div className="h-px flex-1 bg-white/10" />
                  <p className="text-xs text-white/40 font-medium px-3">
                    {currentVerse.surahNameEn} · {currentVerse.surah}:{currentVerse.ayah}
                  </p>
                  <div className="h-px flex-1 bg-white/10" />
                </div>

                {/* Arabic */}
                <p dir="rtl" className="text-white text-center leading-loose"
                  style={{ fontFamily: "'Amiri Quran','Amiri',serif", fontSize: "clamp(1.3rem,4vw,1.9rem)", lineHeight: 2.5 }}>
                  {currentVerse.arabic}
                </p>

                {/* Translation */}
                {currentVerse.translation && (
                  <p className="text-white/45 text-sm leading-relaxed max-w-sm mx-auto">
                    {currentVerse.translation}
                  </p>
                )}

                <p className="text-white/18 text-xs" dir="rtl" style={{ fontFamily: "'Amiri',serif" }}>
                  {currentVerse.surahNameAr}
                </p>

                {/* Read in Quran button */}
                {onReadVerse && (
                  <div className="relative z-20 pt-2">
                    <button
                      onClick={() => {
                        closeStory();
                        onReadVerse(currentVerse.surah, currentVerse.ayah);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-700/70 hover:bg-emerald-600/80 border border-emerald-500/30 text-white text-sm font-semibold backdrop-blur-sm transition-colors"
                    >
                      <BookOpen className="w-4 h-4" />
                      Read in Quran
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-white text-center">{currentStory.content}</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
