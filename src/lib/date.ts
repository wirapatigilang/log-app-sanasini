const fmt = new Intl.DateTimeFormat("id-ID", {
  weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta",
});

/** "Selasa, 8 Des 2026" in WIB. */
export const todayWib = () => fmt.format(new Date());

const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }); // YYYY-MM-DD

/** Today's WIB date as YYYY-MM-DD. */
export const todayYmd = () => ymd.format(new Date());

/** "Sabtu, 12 Des 2026" for a YYYY-MM-DD date. */
export const dateLabel = (ymdDate: string) => fmt.format(new Date(`${ymdDate}T12:00:00+07:00`));

/** Start of today in WIB, as an ISO timestamp for queries. */
export const startOfTodayWib = () => new Date(`${ymd.format(new Date())}T00:00:00+07:00`).toISOString();

const hm = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/** "09.12" in WIB. */
export const timeWib = (iso: string) => hm.format(new Date(iso));

const short = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

/** "Opname terakhir hari ini 10.15 · Rina" / "kemarin" / "Sen, 30 Nov", or "Belum pernah opname". */
export function lastOpnameText(savedAt: string | null | undefined, nama: string | null | undefined) {
  if (!savedAt) return "Belum pernah opname";
  const day = ymd.format(new Date(savedAt));
  const when =
    day === ymd.format(new Date()) ? "hari ini"
    : day === ymd.format(new Date(Date.now() - 86_400_000)) ? "kemarin"
    : short.format(new Date(savedAt));
  return `Opname terakhir ${when} ${timeWib(savedAt)}${nama ? ` · ${nama}` : ""}`;
}
