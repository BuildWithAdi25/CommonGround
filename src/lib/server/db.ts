import fs from "fs";
import path from "path";
import {
  AvailabilitySlot,
  Booking,
  CommunitySignal,
  OpenSpace,
  ReservableResource,
} from "@/lib/types";
import { SEED_SIGNALS } from "@/lib/seedData";
import { SEED_RESOURCES, SEED_SLOTS, SEED_SPACES } from "@/lib/spacesData";

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: "user" | "admin";
  createdAt: string;
}

export interface DatabaseSchema {
  spaces: OpenSpace[];
  resources: ReservableResource[];
  slots: AvailabilitySlot[];
  bookings: Booking[];
  signals: CommunitySignal[];
  users: StoredUser[];
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "commonground.json");

function createInitialDb(): DatabaseSchema {
  return {
    spaces: SEED_SPACES,
    resources: SEED_RESOURCES,
    slots: SEED_SLOTS,
    bookings: [],
    signals: SEED_SIGNALS,
    users: [],
  };
}

export function readDb(): DatabaseSchema {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const initial = createInitialDb();
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
      return initial;
    }
    const raw = fs.readFileSync(DB_FILE, "utf8");
    return JSON.parse(raw) as DatabaseSchema;
  } catch {
    return createInitialDb();
  }
}

export function writeDb(data: DatabaseSchema): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}
