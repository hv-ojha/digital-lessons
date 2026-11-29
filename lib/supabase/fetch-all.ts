const PAGE = 1000;

/** Supabase returns at most 1000 rows per request; this reads every page. `query` must have a stable order. */
export async function fetchAll<T>(
  query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await query(rows.length, rows.length + PAGE - 1);
    if (error || !data) throw new Error(`Database read failed: ${error?.message ?? 'no data'}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}
