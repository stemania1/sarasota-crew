export type NavItem = {
  label: string;
  href: string;
  children?: NavItem[];
};

export const NAV: NavItem[] = [
  {
    label: "Home",
    href: "/",
    children: [
      {
        label: "Crew Store",
        href: "/store",
        children: [
          { label: "Accessories", href: "/store/accessories" },
          { label: "Clothing", href: "/store/clothing" },
        ],
      },
    ],
  },
  {
    label: "Join Us",
    href: "/join",
    children: [
      {
        label: "Youth Rowing",
        href: "/join/youth/high-school",
        children: [
          { label: "High School", href: "/join/youth/high-school" },
          { label: "Middle School", href: "/join/youth/middle-school" },
          { label: "Elementary — Osprey", href: "/join/youth/elementary-osprey" },
          { label: "Elementary — Nathan Benderson Park", href: "/join/youth/elementary-nbp" },
        ],
      },
      {
        label: "Adult Rowing",
        href: "/join/adult/masters",
        children: [
          { label: "Masters Rowing & Memberships", href: "/join/adult/masters" },
          { label: "Learn to Row", href: "/join/adult/learn-to-row" },
          { label: "Corporate Team Building", href: "/join/adult/corporate" },
          { label: "Erg Fitness", href: "/join/adult/erg" },
        ],
      },
      { label: "Alumni", href: "/join/alumni" },
      { label: "Gap Year / U23", href: "/join/gap-year" },
      {
        label: "Camps & Clinics",
        href: "/join/camps/summer",
        children: [
          { label: "Summer", href: "/join/camps/summer" },
          { label: "Winter", href: "/join/camps/winter" },
          { label: "High Performance", href: "/join/camps/high-performance" },
        ],
      },
      { label: "Guest Rowers", href: "/join/guest" },
    ],
  },
  {
    label: "About Us",
    href: "/about",
    children: [
      { label: "Who We Are", href: "/about" },
      { label: "Our Mission", href: "/about/mission" },
      {
        label: "Our Impact",
        href: "/about/impact",
        children: [
          { label: "Newtown Rowing Initiative", href: "/about/impact/newtown" },
          { label: "Alumni by year", href: "/about/impact/alumni" },
          { label: "Crew Facts", href: "/about/impact/facts" },
          { label: "College Scholarships", href: "/about/impact/scholarships" },
          { label: "Tuition Assistance", href: "/about/impact/tuition" },
          { label: "Recruiting Guide", href: "/about/impact/recruiting" },
          { label: "Graduating Classes", href: "/about/impact/classes" },
          { label: "Financials/Stewardship", href: "/about/financials" },
        ],
      },
      { label: "Coaches", href: "/about/coaches" },
      { label: "Staff", href: "/about/staff" },
      { label: "Board of Directors", href: "/about/board" },
    ],
  },
  {
    label: "Support Us",
    href: "/support",
    children: [
      {
        label: "Donate",
        href: "/support/donate",
        children: [
          { label: "General Fund", href: "/support/donate/general" },
          { label: "Equipment Fund", href: "/support/donate/equipment" },
          { label: "Giving Tuesday 2026", href: "/support/donate/giving-tuesday-2026" },
        ],
      },
      { label: "Ways of Giving", href: "/support/ways" },
      { label: "Companies & Foundations", href: "/support/companies" },
    ],
  },
  {
    label: "Events",
    href: "/events",
    children: [
      {
        label: "Regattas",
        href: "/events/regattas",
        children: [
          { label: "Fall 2026–27", href: "/events/regattas/fall" },
          { label: "Spring 2026–27", href: "/events/regattas/spring" },
        ],
      },
      { label: "Non-Regatta Events", href: "/events/other" },
      { label: "Events Calendar", href: "/events/calendar" },
    ],
  },
];

export function isCurrent(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
