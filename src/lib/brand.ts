export const BRAND = {
  name: "Sarasota Crew",
  tagline: "Empowering Lives. One Rower At A Time.",
  topAddress: "4000 Sarasota Crew Way, Osprey, FL, United States",
  mailingAddress: "343 Palmetto Ave, Osprey, FL 34229",
  phone: "(+1) 941-961-3579",
  phoneHref: "tel:+19419613579",
  email: "teamAdmin@sarasotacrew.org",
  facebook: "https://www.facebook.com/sarasotaCrewInc/",
  twitter: "https://twitter.com/sarasotacrew",
  instagram: "https://www.instagram.com/sarasotacrew/",
  givingPartner: "https://givingpartnerchallenge.org/organizations/sarasota-crew-inc",
  consumer: "https://www.floridaconsumerhelp.com",
};

export function setting(map: Record<string, string>, key: string, fallback: string): string {
  const value = map[key];
  return value && value.trim() !== "" ? value : fallback;
}
