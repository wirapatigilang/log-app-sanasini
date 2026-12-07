const fmt = new Intl.DateTimeFormat("id-ID", {
  weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta",
});

/** "Selasa, 8 Des 2026" in WIB. */
export const todayWib = () => fmt.format(new Date());
