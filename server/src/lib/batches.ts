export const BATCH_SIZE = 5000

// Reads a whole table by parts, in the order of its ids. Prisma looks for the
// related rows with a parameter for each id, and PostgreSQL accepts about 32,000
// in a query.
export const readInBatches = async <Row extends { id: number }>(
  // The rows with a higher id than this one, by id, and how many at most.
  readAfter: (id: number, take: number) => Promise<Row[]>,
  take = BATCH_SIZE,
): Promise<Row[]> => {
  const rows: Row[] = []
  let batch: Row[]
  do {
    batch = await readAfter(rows.at(-1)?.id ?? 0, take)
    // Without spreading them as arguments, which also have a limit.
    for (const row of batch) rows.push(row)
  } while (batch.length === take)
  return rows
}
