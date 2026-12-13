import fs from "fs";
import path from "path";
import {
  DatabaseSchema,
  OpenSpace,
  StoredUser,
  Subscription,
  Transaction,
} from "@/lib/types";
import { toUsd } from "@/lib/plansData";
import { SEED_SIGNALS } from "@/lib/seedData";
import { SEED_RESOURCES, SEED_SLOTS, SEED_SPACES } from "@/lib/spacesData";

export type { DatabaseSchema, StoredUser };

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "commonground.json");

declare global {
  var __cgDbQueue: Promise<void> | undefined;
}

function createInitialDb(): DatabaseSchema {
  return {
    spaces: SEED_SPACES,
    resources: SEED_RESOURCES,
    slots: SEED_SLOTS,
    bookings: [],
    signals: SEED_SIGNALS,
    users: [],
    checkins: [],
    subscriptions: [],
    transactions: [],
  };
}

function backfillSpace(space: Partial<OpenSpace>): {
  space: OpenSpace;
  changed: boolean;
} {
  const seedMatch = SEED_SPACES.find((s) => s.id === space.id);
  let changed = false;

  const coordinates = space.coordinates ?? seedMatch?.coordinates ?? {
    lat: 18.5204,
    lng: 73.8567,
  };
  if (!space.coordinates) changed = true;

  const country = space.country ?? seedMatch?.country;
  if (space.country === undefined && country !== undefined) changed = true;

  const capacity =
    typeof space.capacity === "number" && space.capacity > 0
      ? space.capacity
      : seedMatch?.capacity ?? 150;
  if (typeof space.capacity !== "number" || space.capacity <= 0) changed = true;

  const rawOcc =
    typeof space.currentOccupancy === "number" && space.currentOccupancy >= 0
      ? space.currentOccupancy
      : seedMatch?.currentOccupancy ?? 0;
  const currentOccupancy = Math.min(capacity, Math.max(0, rawOcc));
  if (
    typeof space.currentOccupancy !== "number" ||
    currentOccupancy !== space.currentOccupancy
  ) {
    changed = true;
  }

  const occupancyUpdatedAt =
    space.occupancyUpdatedAt ||
    seedMatch?.occupancyUpdatedAt ||
    new Date().toISOString();
  if (!space.occupancyUpdatedAt) changed = true;

  const pricing = space.pricing ??
    seedMatch?.pricing ?? {
      currency: "INR",
      baseSlotPrice: 0,
      dayPassPrice: 0,
      isFreeEntry: space.accessType === "Open Access",
    };
  if (!space.pricing) changed = true;

  const listingStatus = space.listingStatus ?? "active";
  if (!space.listingStatus) changed = true;

  return {
    space: {
      ...(seedMatch ?? {}),
      ...(space as OpenSpace),
      country,
      coordinates,
      capacity,
      currentOccupancy,
      occupancyUpdatedAt,
      pricing,
      listingStatus,
    },
    changed,
  };
}

function migrateDb(raw: Partial<DatabaseSchema> | null | undefined): {
  db: DatabaseSchema;
  changed: boolean;
} {
  if (!raw || typeof raw !== "object") {
    return { db: createInitialDb(), changed: true };
  }

  let changed = false;

  const rawSpaces = Array.isArray(raw.spaces) ? raw.spaces : [];
  if (!Array.isArray(raw.spaces)) changed = true;

  const spaces: OpenSpace[] = rawSpaces.map((s) => {
    const res = backfillSpace(s);
    if (res.changed) changed = true;
    return res.space;
  });

  const existingSpaceIds = new Set(spaces.map((s) => s.id));
  for (const seedSpace of SEED_SPACES) {
    if (!existingSpaceIds.has(seedSpace.id)) {
      spaces.push(seedSpace);
      existingSpaceIds.add(seedSpace.id);
      changed = true;
    }
  }

  const resources = Array.isArray(raw.resources) ? [...raw.resources] : [];
  if (!Array.isArray(raw.resources)) changed = true;
  const existingResourceIds = new Set(resources.map((r) => r.id));
  for (const seedRes of SEED_RESOURCES) {
    if (!existingResourceIds.has(seedRes.id)) {
      resources.push(seedRes);
      existingResourceIds.add(seedRes.id);
      changed = true;
    }
  }

  const slots = Array.isArray(raw.slots) ? [...raw.slots] : [];
  if (!Array.isArray(raw.slots)) changed = true;
  const existingSlotIds = new Set(slots.map((sl) => sl.id));
  for (const seedSlot of SEED_SLOTS) {
    if (!existingSlotIds.has(seedSlot.id)) {
      slots.push(seedSlot);
      existingSlotIds.add(seedSlot.id);
      changed = true;
    }
  }

  const bookings = Array.isArray(raw.bookings) ? raw.bookings : [];
  if (!Array.isArray(raw.bookings)) changed = true;

  const signals = Array.isArray(raw.signals) ? raw.signals : SEED_SIGNALS;
  if (!Array.isArray(raw.signals)) changed = true;

  const users = Array.isArray(raw.users) ? raw.users : [];
  if (!Array.isArray(raw.users)) changed = true;

  const checkins = Array.isArray(raw.checkins) ? raw.checkins : [];
  if (!Array.isArray(raw.checkins)) changed = true;

  const subscriptions: Subscription[] = Array.isArray(raw.subscriptions)
    ? raw.subscriptions.map((sub) => {
        if (typeof sub.remainingDayPasses !== "number") {
          changed = true;
          return { ...sub, remainingDayPasses: 0 };
        }
        return sub;
      })
    : [];
  if (!Array.isArray(raw.subscriptions)) changed = true;

  const transactions: Transaction[] = Array.isArray(raw.transactions)
    ? raw.transactions.map((tx) => {
        if (
          typeof tx.amountUsd !== "number" ||
          typeof tx.platformFeeUsd !== "number" ||
          typeof tx.netOperatorAmountUsd !== "number"
        ) {
          changed = true;
          const currency = tx.currency || "USD";
          return {
            ...tx,
            amountUsd:
              typeof tx.amountUsd === "number"
                ? tx.amountUsd
                : toUsd(tx.amount ?? 0, currency),
            platformFeeUsd:
              typeof tx.platformFeeUsd === "number"
                ? tx.platformFeeUsd
                : toUsd(tx.platformFee ?? 0, currency),
            netOperatorAmountUsd:
              typeof tx.netOperatorAmountUsd === "number"
                ? tx.netOperatorAmountUsd
                : toUsd(tx.netOperatorAmount ?? 0, currency),
          };
        }
        return tx;
      })
    : [];
  if (!Array.isArray(raw.transactions)) changed = true;

  return {
    db: {
      spaces,
      resources,
      slots,
      bookings,
      signals,
      users,
      checkins,
      subscriptions,
      transactions,
    },
    changed,
  };
}

export function writeDb(data: DatabaseSchema): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const uniqueSuffix = `${process.pid}.${Date.now()}.${Math.random()
    .toString(36)
    .slice(2, 10)}`;
  const tmpFile = `${DB_FILE}.${uniqueSuffix}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}

export function readDb(): DatabaseSchema {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initial = createInitialDb();
      writeDb(initial);
      return initial;
    }
    const rawText = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(rawText) as Partial<DatabaseSchema>;
    const { db, changed } = migrateDb(parsed);
    if (changed) {
      writeDb(db);
    }
    return db;
  } catch {
    const initial = createInitialDb();
    try {
      writeDb(initial);
    } catch {
      // Ignore write failures in read fallback
    }
    return initial;
  }
}

export async function mutateDb<T>(
  fn: (db: DatabaseSchema) => Promise<T> | T
): Promise<T> {
  const prevQueue = globalThis.__cgDbQueue ?? Promise.resolve();
  let release!: () => void;
  const nextQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  globalThis.__cgDbQueue = prevQueue.then(
    () => nextQueue,
    () => nextQueue
  );

  await prevQueue.catch(() => undefined);

  try {
    const db = readDb();
    const result = await fn(db);
    writeDb(db);
    return result;
  } finally {
    release();
  }
}
