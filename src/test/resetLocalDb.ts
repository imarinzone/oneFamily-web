import { db } from "@/data/db";

/** Opens the test database (if needed) and empties every table between tests. */
export async function resetLocalDb(): Promise<void> {
  if (!db.isOpen()) await db.open();
  await Promise.all(db.tables.map((table) => table.clear()));
}
