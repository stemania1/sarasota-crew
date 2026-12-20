import { transaction, type Query } from "@/lib/db";
import { FormError, GuardError, guardWrite } from "@/lib/guard";
import type { Member } from "@/lib/queries";
import { viewerLabel, type VerifiedViewer } from "@/lib/viewer";

const STAFF_ROLES = new Set(["staff", "admin"]);
const BOARD_ROLES = new Set(["board", "staff", "admin"]);
const MEMBER_ROLES = new Set(["member", "parent", "coach", "board", "staff", "admin"]);

export type Access = {
  staff: boolean;
  member: boolean;
  board: boolean;
  row: Member | null;
};

const NONE: Access = { staff: false, member: false, board: false, row: null };

function asAccess(row: Member | null): Access {
  if (!row || row.status !== "active" || row.sample) return { staff: false, member: false, board: false, row };
  return {
    staff: STAFF_ROLES.has(row.role),
    member: MEMBER_ROLES.has(row.role),
    board: BOARD_ROLES.has(row.role),
    row,
  };
}

function countOf(rows: { n: number | string }[]): number {
  const value = Number(rows[0]?.n ?? 0);
  return Number.isFinite(value) ? value : 0;
}

async function linkByEmail(query: Query, viewer: VerifiedViewer): Promise<void> {
  const email = viewer.email.trim().toLowerCase();
  if (email === "") return;
  await query(
    `update members set viewer_sub = $1
     where sample = false
       and viewer_sub is null
       and email <> ''
       and lower(email) = $2
       and not exists (select 1 from members existing where existing.viewer_sub = $1)
       and id = (
         select id from members
         where sample = false and viewer_sub is null and email <> '' and lower(email) = $2
         order by id
         limit 1
       )`,
    [viewer.sub, email],
  );
}

async function loadRow(query: Query, sub: string): Promise<Member | null> {
  const rows = await query<Member>("select * from members where viewer_sub = $1", [sub]);
  return rows[0] ?? null;
}

function person(viewer: VerifiedViewer): boolean {
  return viewer.kind === "person" && viewer.sub !== "";
}

/** Read the directory row for this viewer. Does not grant a new role. */
export async function lookupAccess(viewer: VerifiedViewer): Promise<Access> {
  if (!person(viewer)) return NONE;
  return transaction(async (query) => {
    await linkByEmail(query, viewer);
    return asAccess(await loadRow(query, viewer.sub));
  });
}

/**
 * The first real person becomes the club admin. Later people get only the
 * directory role already stored for them, or the unlinked row that matches
 * their verified email.
 */
export async function claimClubSeat(viewer: VerifiedViewer): Promise<Access> {
  if (!person(viewer)) return NONE;
  return transaction(async (query) => {
    await query("select pg_advisory_xact_lock(884210)");
    await linkByEmail(query, viewer);
    let row = await loadRow(query, viewer.sub);
    const staffCount = countOf(
      await query<{ n: number }>(
        `select count(*)::int as n from members
         where viewer_sub is not null and sample = false and status = 'active' and role in ('staff', 'admin')`,
      ),
    );
    const linkedCount = countOf(
      await query<{ n: number }>(
        "select count(*)::int as n from members where viewer_sub is not null and sample = false",
      ),
    );
    const soleAccount = linkedCount === 0 || (linkedCount === 1 && row?.viewer_sub === viewer.sub);
    if (staffCount === 0 && soleAccount) {
      const saved = await query<Member>(
        `insert into members (viewer_sub, display_name, email, role, status, waiver_status, sample, last_visited)
         values ($1, $2, $3, 'admin', 'active', 'pending', false, now())
         on conflict (viewer_sub) do update
           set role = 'admin', status = 'active', last_visited = now()
         returning *`,
        [viewer.sub, viewerLabel(viewer), viewer.email],
      );
      row = saved[0] ?? row;
    } else if (row) {
      await query("update members set last_visited = now() where viewer_sub = $1", [viewer.sub]);
    }
    return asAccess(row);
  });
}

export async function requireStaff(): Promise<VerifiedViewer> {
  const viewer = await guardWrite();
  const access = await claimClubSeat(viewer);
  if (!access.staff) throw new GuardError("role");
  return viewer;
}

export async function requireBoard(): Promise<VerifiedViewer> {
  const viewer = await guardWrite();
  const access = await claimClubSeat(viewer);
  if (!access.board) throw new GuardError("role");
  return viewer;
}

const ROOM = {
  submission: { table: "submissions", column: "viewer_sub", day: 20, total: 3000 },
  registration: { table: "registrations", column: "viewer_sub", day: 6, total: 3000 },
  order: { table: "orders", column: "viewer_sub", day: 20, total: 3000 },
  donation: { table: "donations", column: "viewer_sub", day: 20, total: 3000 },
  document: { table: "documents", column: "uploaded_by", day: 25, total: 200 },
} as const;

export async function assertRoom(viewerSub: string, kind: keyof typeof ROOM): Promise<void> {
  const room = ROOM[kind];
  const day = await transaction(async (query) =>
    countOf(
      await query<{ n: number }>(
        `select count(*)::int as n from ${room.table} where ${room.column} = $1 and created_at > now() - interval '1 day'`,
        [viewerSub],
      ),
    ),
  );
  const total = await transaction(async (query) =>
    countOf(await query<{ n: number }>(`select count(*)::int as n from ${room.table}`)),
  );
  if (day >= room.day || total >= room.total) {
    throw new FormError("That list is full for now. Try again tomorrow, or ask the club to clear older entries.");
  }
}
