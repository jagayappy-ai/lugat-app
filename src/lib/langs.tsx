export const LANGS: { code: string; name: string; speech: string }[] = [
  { code: 'de', name: 'Nemis', speech: 'de-DE' },
  { code: 'en', name: 'Ingliz', speech: 'en-US' },
  { code: 'ru', name: 'Rus', speech: 'ru-RU' },
  { code: 'uz', name: "O'zbek", speech: 'uz-UZ' },
  { code: 'tr', name: 'Turk', speech: 'tr-TR' },
  { code: 'fr', name: 'Fransuz', speech: 'fr-FR' },
  { code: 'es', name: 'Ispan', speech: 'es-ES' },
  { code: 'it', name: 'Italyan', speech: 'it-IT' },
  { code: 'ko', name: 'Koreys', speech: 'ko-KR' },
  { code: 'ja', name: 'Yapon', speech: 'ja-JP' },
  { code: 'zh', name: 'Xitoy', speech: 'zh-CN' },
  { code: 'ar', name: 'Arab', speech: 'ar-SA' },
]
export const langName = (c: string) => LANGS.find((l) => l.code === c)?.name ?? c

const H = (cs: string[]) => cs.map((c, i) => <rect key={i} y={(i * 24) / cs.length} width="36" height={24 / cs.length + 0.2} fill={c} />)
const V = (cs: string[]) => cs.map((c, i) => <rect key={i} x={(i * 36) / cs.length} width={36 / cs.length + 0.2} height="24" fill={c} />)

const FLAGS: Record<string, React.ReactNode> = {
  de: H(['#000', '#dd0000', '#ffce00']),
  ru: H(['#fff', '#0039a6', '#d52b1e']),
  fr: V(['#002395', '#fff', '#ed2939']),
  it: V(['#009246', '#fff', '#ce2b37']),
  es: <><rect width="36" height="24" fill="#aa151b" /><rect y="6" width="36" height="12" fill="#f1bf00" /></>,
  uz: <><rect width="36" height="24" fill="#fff" /><rect width="36" height="8" fill="#0099b5" /><rect y="16" width="36" height="8" fill="#1eb53a" /><rect y="7.6" width="36" height=".8" fill="#ce1126" /><rect y="15.6" width="36" height=".8" fill="#ce1126" /></>,
  en: <><rect width="36" height="24" fill="#012169" /><path d="M0 0l36 24M36 0L0 24" stroke="#fff" strokeWidth="5" /><path d="M0 0l36 24M36 0L0 24" stroke="#c8102e" strokeWidth="2" /><path d="M18 0v24M0 12h36" stroke="#fff" strokeWidth="7" /><path d="M18 0v24M0 12h36" stroke="#c8102e" strokeWidth="4" /></>,
  tr: <><rect width="36" height="24" fill="#e30a17" /><circle cx="14" cy="12" r="6" fill="#fff" /><circle cx="15.5" cy="12" r="4.8" fill="#e30a17" /><circle cx="21.5" cy="12" r="1.8" fill="#fff" /></>,
  ja: <><rect width="36" height="24" fill="#fff" /><circle cx="18" cy="12" r="7" fill="#bc002d" /></>,
  ko: <><rect width="36" height="24" fill="#fff" /><circle cx="18" cy="12" r="6" fill="#cd2e3a" /><path d="M12 12a6 6 0 0 0 12 0a3 3 0 0 0-6 0a3 3 0 0 1-6 0" fill="#0047a0" /></>,
  zh: <><rect width="36" height="24" fill="#de2910" /><circle cx="9" cy="8" r="3.4" fill="#ffde00" /></>,
  ar: <><rect width="36" height="24" fill="#006c35" /><rect x="9" y="14" width="18" height="1.5" fill="#fff" /></>,
}

export function Flag({ code, size = 36 }: { code: string; size?: number }) {
  return (
    <span className="inline-block shrink-0 rounded-full overflow-hidden ring-1 ring-black/5" style={{ width: size, height: size }}>
      <svg viewBox="6 0 24 24" width={size} height={size} preserveAspectRatio="xMidYMid slice">{FLAGS[code] ?? <rect width="36" height="24" fill="#ddd" />}</svg>
    </span>
  )
}

export function speak(text: string, code: string) {
  if (!('speechSynthesis' in window)) return false
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = LANGS.find((l) => l.code === code)?.speech ?? code
  u.rate = 0.9
  speechSynthesis.speak(u)
  return true
}
