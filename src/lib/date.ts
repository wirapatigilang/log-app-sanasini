const fmt = new Intl.DateTimeFormat("id-ID", {
  weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta",
});

/** "Selasa, 8 Des 2026" in WIB. */
export const todayWib = () => fmt.format(new Date());

const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }); // YYYY-MM-DD

/** Start of today in WIB, as an ISO timestamp for queries. */
export const startOfTodayWib = () => new Date(`${ymd.format(new Date())}T00:00:00+07:00`).toISOString();

const hm = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/** "09.12" in WIB. */
export const timeWib = (iso: string) => hm.format(new Date(iso));
