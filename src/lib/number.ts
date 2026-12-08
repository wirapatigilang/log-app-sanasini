const fmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

/** "1,5" — Indonesian decimal comma, at most 2 decimals. */
export const num = (n: number) => fmt.format(n);
