import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { SavedList } from "@/lib/types";

/**
 * Tiny JSON-file store in ./.data (free, no database needed on your laptop).
 * Only Google place_ids are stored, never names/phones/ratings, as Google's
 * terms require.
 *
 * On Vercel the project folder is read-only, so files go to /tmp instead.
 * /tmp is per server instance and gets wiped, so online, lists and "Last Seen"
 * don't stick. For that, swap this for a free Postgres (Neon/Supabase).
 */

const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", "graphx-data")
  : path.join(process.cwd(), ".data");

let queue: Promise<unknown> = Promise.resolve();

/** Run file updates one at a time so two requests can't overwrite each other. */
function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(path.join(DATA_DIR, file), "utf8")) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const target = path.join(DATA_DIR, file);
  const temp = `${target}.${randomUUID()}.tmp`;
  await fs.writeFile(temp, JSON.stringify(value, null, 2));
  await fs.rename(temp, target);
}

export function getLists(): Promise<SavedList[]> {
  return readJson<SavedList[]>("lists.json", []);
}

export class ListError extends Error {}

export function addToList(input: {
  listId?: string;
  name?: string;
  placeIds: string[];
}): Promise<{ list: SavedList; lists: SavedList[] }> {
  return serialized(async () => {
    const lists = await getLists();
    let list: SavedList | undefined;

    if (input.listId) {
      list = lists.find((l) => l.id === input.listId);
      if (!list) throw new ListError("That list no longer exists.");
    } else {
      const name = input.name?.trim();
      if (!name) throw new ListError("Give the new list a name.");
      list = lists.find((l) => l.name.toLowerCase() === name.toLowerCase());
      if (!list) {
        list = { id: randomUUID(), name, placeIds: [], createdAt: new Date().toISOString() };
        lists.push(list);
      }
    }

    list.placeIds = [...new Set([...list.placeIds, ...input.placeIds])];
    await writeJson("lists.json", lists);
    return { list, lists };
  });
}

/** The Maps Demo Key allows about this many calls per day. */
export const FREE_CALLS_PER_DAY = 100;

type Usage = { date: string; calls: number };
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Counts Google calls made through GraphX today (approximate "credits" used).
 * Never fails a search: if the count can't be saved, it is skipped.
 */
export function recordGoogleCalls(n: number): Promise<void> {
  if (n <= 0) return Promise.resolve();
  return serialized(async () => {
    const usage = await readJson<Usage>("usage.json", { date: today(), calls: 0 });
    const calls = (usage.date === today() ? usage.calls : 0) + n;
    await writeJson("usage.json", { date: today(), calls });
  }).catch((error: unknown) => console.warn("[store] usage not saved:", error));
}

export async function googleCallsToday(): Promise<number> {
  const usage = await readJson<Usage>("usage.json", { date: today(), calls: 0 });
  return usage.date === today() ? usage.calls : 0;
}

/**
 * Records that these place_ids were seen now and returns when each was seen
 * before (null = never). Powers the "Last Seen" column. Never fails a search:
 * if the file can't be written, every business just shows "Just now".
 */
export function markSeen(ids: string[]): Promise<Record<string, string | null>> {
  return serialized(async () => {
    const seen = await readJson<Record<string, string>>("seen.json", {});
    const now = new Date().toISOString();
    const previous: Record<string, string | null> = {};
    for (const id of ids) {
      previous[id] = seen[id] ?? null;
      seen[id] = now;
    }
    if (ids.length) await writeJson("seen.json", seen);
    return previous;
  }).catch((error: unknown) => {
    console.warn("[store] last-seen not saved:", error);
    return {};
  });
}
