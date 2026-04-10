// Quran API client using alquran.cloud
const BASE = "https://api.alquran.cloud/v1";

export interface Surah {
  number: number;
  name: string;           // Arabic name
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface Ayah {
  number: number;          // global ayah number
  numberInSurah: number;
  text: string;            // Arabic or translation text
  surah?: Surah;
  juz: number;
  page: number;
}

export interface SurahWithEditions {
  surah: Surah;
  arabic: Ayah[];
  translation: Ayah[];
}

export interface VerseShare {
  surah: number;
  ayah: number;
  surahNameAr: string;
  surahNameEn: string;
  arabic: string;
  translation: string;
}

// Cache
const surahCache = new Map<number, SurahWithEditions>();
let surahListCache: Surah[] | null = null;

export async function getSurahList(): Promise<Surah[]> {
  if (surahListCache) return surahListCache;
  const res = await fetch(`${BASE}/surah`);
  const json = await res.json();
  surahListCache = json.data as Surah[];
  return surahListCache;
}

export async function getSurah(n: number): Promise<SurahWithEditions> {
  if (surahCache.has(n)) return surahCache.get(n)!;

  const res = await fetch(`${BASE}/surah/${n}/editions/quran-uthmani,en.asad`);
  const json = await res.json();
  const [arabicData, transData] = json.data as [
    { ayahs: Ayah[]; englishName: string; name: string; englishNameTranslation: string; numberOfAyahs: number; number: number; revelationType: string },
    { ayahs: Ayah[] }
  ];

  const surah: Surah = {
    number: arabicData.number,
    name: arabicData.name,
    englishName: arabicData.englishName,
    englishNameTranslation: arabicData.englishNameTranslation,
    numberOfAyahs: arabicData.numberOfAyahs,
    revelationType: arabicData.revelationType,
  };

  const result: SurahWithEditions = {
    surah,
    arabic: arabicData.ayahs,
    translation: transData.ayahs,
  };

  surahCache.set(n, result);
  return result;
}

export function parseVerseShare(content: string): VerseShare | null {
  try {
    const v = JSON.parse(content);
    if (v && v.surah && v.ayah && v.arabic) return v as VerseShare;
    return null;
  } catch {
    return null;
  }
}
