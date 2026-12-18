import { one, sql } from "@/lib/db";

export type PageRow = {
  id: number;
  slug: string;
  title: string;
  section: string;
  summary: string;
  body: string;
  updated_at: string;
};

export type HeroSlide = {
  id: number;
  kicker: string;
  title: string;
  subtitle: string;
  theme: string;
  sort_order: number;
  active: boolean;
};

export type Person = {
  id: number;
  name: string;
  role_title: string;
  group_name: string;
  bio: string;
  sort_order: number;
  active: boolean;
};

export type DocCategory = { name: string; audience: string; sort_order: number };

export type DocumentRow = {
  id: number;
  title: string;
  category: string;
  description: string;
  visibility: string;
  filename: string;
  mime: string;
  content_text: string;
  file_base64: string | null;
  sort_order: number;
  created_at: string;
};

export type Plan = {
  id: number;
  slug: string;
  name: string;
  price_cents: number;
  interval_label: string;
  description: string;
  active: boolean;
  sort_order: number;
};

export type ClubEvent = {
  id: number;
  title: string;
  kind: string;
  squad: string;
  season: string;
  event_date: string;
  start_time: string;
  location: string;
  description: string;
  active: boolean;
};

export type Product = {
  id: number;
  slug: string;
  name: string;
  category: string;
  price_cents: number;
  inventory: number;
  description: string;
  active: boolean;
};

export type Fund = {
  id: number;
  slug: string;
  name: string;
  description: string;
  goal_cents: number;
  active: boolean;
};

export type Member = {
  id: number;
  viewer_sub: string | null;
  display_name: string;
  email: string;
  role: string;
  status: string;
  plan_name: string;
  waiver_status: string;
  timezone: string;
  language: string;
  dark_mode: boolean;
  sample: boolean;
  registered_at: string;
  last_visited: string | null;
};

export type Registration = {
  id: number;
  plan_slug: string;
  plan_name: string;
  viewer_sub: string | null;
  payload: string;
  waiver_safe_sport: boolean;
  waiver_hipaa: boolean;
  waiver_release: boolean;
  status: string;
  sample: boolean;
  created_at: string;
};

export type OrderRow = {
  id: number;
  product_id: number | null;
  product_name: string;
  quantity: number;
  buyer_name: string;
  buyer_email: string;
  status: string;
  sample: boolean;
  created_at: string;
};

export type Donation = {
  id: number;
  fund_slug: string;
  fund_name: string;
  amount_cents: number;
  donor_name: string;
  donor_email: string;
  note: string;
  sample: boolean;
  created_at: string;
};

export type Submission = {
  id: number;
  kind: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  program: string;
  read: boolean;
  sample: boolean;
  created_at: string;
};

export type AlumniYear = { year: number; summary: string };

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await sql<{ key: string; value: string }>("select key, value from settings");
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export async function getPage(slug: string): Promise<PageRow | null> {
  return one<PageRow>("select * from pages where slug = $1", [slug]);
}

export async function listPages(): Promise<PageRow[]> {
  return sql<PageRow>("select * from pages order by section, title");
}

export async function listHero(activeOnly = false): Promise<HeroSlide[]> {
  return sql<HeroSlide>(
    `select * from hero_slides ${activeOnly ? "where active" : ""} order by sort_order, id`,
  );
}

export async function listPeople(group?: string, activeOnly = false): Promise<Person[]> {
  if (group) {
    return sql<Person>(
      `select * from people where group_name = $1 ${activeOnly ? "and active" : ""} order by sort_order, id`,
      [group],
    );
  }
  return sql<Person>(`select * from people ${activeOnly ? "where active" : ""} order by group_name, sort_order, id`);
}

export async function listCategories(audience?: string): Promise<DocCategory[]> {
  if (audience) {
    return sql<DocCategory>("select * from doc_categories where audience = $1 order by sort_order, name", [audience]);
  }
  return sql<DocCategory>("select * from doc_categories order by sort_order, name");
}

export async function listDocuments(visibility?: string): Promise<DocumentRow[]> {
  if (visibility) {
    return sql<DocumentRow>("select * from documents where visibility = $1 order by sort_order, title", [visibility]);
  }
  return sql<DocumentRow>("select * from documents order by category, sort_order, title");
}

export async function getDocument(id: number): Promise<DocumentRow | null> {
  return one<DocumentRow>("select * from documents where id = $1", [id]);
}

export async function listPlans(activeOnly = false): Promise<Plan[]> {
  return sql<Plan>(`select * from plans ${activeOnly ? "where active" : ""} order by sort_order, id`);
}

export async function getPlan(slug: string): Promise<Plan | null> {
  return one<Plan>("select * from plans where slug = $1", [slug]);
}

export async function listEvents(activeOnly = false): Promise<ClubEvent[]> {
  return sql<ClubEvent>(
    `select * from events ${activeOnly ? "where active" : ""} order by event_date, start_time, squad, id`,
  );
}

export async function listProducts(category?: string, activeOnly = false): Promise<Product[]> {
  const filters: string[] = [];
  const params: unknown[] = [];
  if (category) {
    params.push(category);
    filters.push(`category = $${params.length}`);
  }
  if (activeOnly) filters.push("active");
  const where = filters.length ? `where ${filters.join(" and ")}` : "";
  return sql<Product>(`select * from products ${where} order by category, name`, params);
}

export async function getProduct(slug: string): Promise<Product | null> {
  return one<Product>("select * from products where slug = $1", [slug]);
}

export async function listFunds(activeOnly = false): Promise<Fund[]> {
  return sql<Fund>(`select * from funds ${activeOnly ? "where active" : ""} order by id`);
}

export async function getFund(slug: string): Promise<Fund | null> {
  return one<Fund>("select * from funds where slug = $1", [slug]);
}

export async function listMembers(): Promise<Member[]> {
  return sql<Member>("select * from members order by display_name");
}

export async function getMemberBySub(sub: string): Promise<Member | null> {
  return one<Member>("select * from members where viewer_sub = $1", [sub]);
}

export async function listRegistrations(): Promise<Registration[]> {
  return sql<Registration>("select * from registrations order by created_at desc");
}

export async function registrationsFor(sub: string): Promise<Registration[]> {
  return sql<Registration>("select * from registrations where viewer_sub = $1 order by created_at desc", [sub]);
}

export async function getRegistration(id: number): Promise<Registration | null> {
  return one<Registration>("select * from registrations where id = $1", [id]);
}

export async function listOrders(): Promise<OrderRow[]> {
  return sql<OrderRow>("select * from orders order by created_at desc");
}

export async function listDonations(): Promise<Donation[]> {
  return sql<Donation>("select * from donations order by created_at desc");
}

export async function listSubmissions(): Promise<Submission[]> {
  return sql<Submission>("select * from submissions order by created_at desc");
}

export async function listAlumni(): Promise<AlumniYear[]> {
  return sql<AlumniYear>("select * from alumni_years order by year desc");
}

export type Dashboard = {
  active_members: number;
  upcoming_events: number;
  unread_inbox: number;
  documents: number;
  open_orders: number;
  donation_cents: number;
  registrations: number;
};

export async function dashboard(): Promise<Dashboard> {
  const row = await one<Dashboard>(
    `select
      (select count(*)::int from members where status = 'active' and role in ('member', 'parent')) as active_members,
      (select count(*)::int from events where active and event_date >= to_char(current_date, 'YYYY-MM-DD')) as upcoming_events,
      (select count(*)::int from submissions where not read) as unread_inbox,
      (select count(*)::int from documents) as documents,
      (select count(*)::int from orders where status = 'requested') as open_orders,
      (select coalesce(sum(amount_cents), 0)::int from donations) as donation_cents,
      (select count(*)::int from registrations where status = 'submitted') as registrations`,
  );
  return (
    row ?? {
      active_members: 0,
      upcoming_events: 0,
      unread_inbox: 0,
      documents: 0,
      open_orders: 0,
      donation_cents: 0,
      registrations: 0,
    }
  );
}
