import { readFileSync } from "node:fs";
import path from "node:path";
import parsed990s from "../../data/board-990s/parsed_990s.json";
import propublica from "../../data/board-990s/propublica_010733041.json";

export const FILING_YEARS = ["2023", "2024", "2025"] as const;
export type FilingYear = (typeof FILING_YEARS)[number];

const XML_FILES: Record<FilingYear, string> = {
  "2023": "FY2023_990_202412889349301406.xml",
  "2024": "FY2024_990_202403199349309610.xml",
  "2025": "FY2025_990_202621499349300417.xml",
};

type YearKey = "FY2023" | "FY2024" | "FY2025";
type MoneyPair = { boy?: number; eoy?: number };
type ExpenseSplit = { total?: number; prog?: number; mgmt?: number; fund?: number };
type NamedAmt = { desc?: string | null; amt?: number; total?: number };

type ParsedYear = {
  info: { tax_period_begin: string; tax_period_end: string; return_ts: string };
  part1: {
    cy_rev: number;
    cy_exp: number;
    cy_net: number;
    assets_eoy: number;
    liab_eoy: number;
    net_assets_eoy: number;
  };
  part8: {
    "1h_total_contrib": number;
    "2g_total_program": number;
    "3_invest_income": number;
    "7d_net_gain_sales": number;
    "8c_net_fundraising": number;
    "10c_net_inventory": number;
    "11e_total_other_rev": number;
    "12_total_rev": number;
    "11_other_rev_items"?: NamedAmt[];
  };
  part9: Record<string, ExpenseSplit | NamedAmt[] | undefined> & {
    "24_other_items"?: NamedAmt[];
    "25_total": ExpenseSplit;
  };
  part10: Record<string, MoneyPair | number | undefined> & {
    "16_total_assets": MoneyPair;
    "26_total_liab": MoneyPair;
    "27_na_without_restr": MoneyPair;
    "32_total_na": MoneyPair;
    "33_total_liab_na": MoneyPair;
  };
  part7: { name: string; title: string; hrs: string; comp: number; other_comp: number }[];
  sched_o: { ref: string; txt: string }[];
};

type PropublicaFiling = {
  tax_prd: number;
  tax_prd_yr: number;
  pdf_url: string | null;
  totrevenue: number;
  totfuncexpns: number;
  totassetsend: number;
  totliabend: number;
  totnetassetend: number;
};

const parsed = parsed990s as Record<YearKey, ParsedYear>;
const explorer = propublica as {
  organization: { ein: number; name: string };
  filings_with_data: PropublicaFiling[];
  filings_without_data: { tax_prd: number; tax_prd_yr: number; pdf_url: string | null }[];
};

function dataDir(): string {
  return path.join(process.cwd(), "data", "board-990s");
}

export function filingXmlPath(year: FilingYear): string {
  return path.join(dataDir(), XML_FILES[year]);
}

export function filingXmlFilename(year: FilingYear): string {
  return XML_FILES[year];
}

function xmlText(year: FilingYear): string {
  return readFileSync(filingXmlPath(year), "utf8");
}

function xmlGroupAmount(xml: string, tag: string, field: "EOYAmt" | "BOYAmt" | "TotalAmt"): number {
  const group = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  if (!group) return 0;
  const value = group[1].match(new RegExp(`<${field}>(-?\\d+)</${field}>`));
  return value ? Number(value[1]) : 0;
}

function yearKey(year: FilingYear): YearKey {
  return `FY${year}` as YearKey;
}

function eoy(pair: MoneyPair | number | undefined): number {
  if (typeof pair === "number") return pair;
  return pair?.eoy ?? 0;
}

function expenseTotal(year: ParsedYear, key: string): number {
  const value = year.part9[key];
  if (!value || Array.isArray(value)) return 0;
  return value.total ?? 0;
}

function namedExpense(year: ParsedYear, label: string): number {
  const items = year.part9["24_other_items"] ?? [];
  const match = items.find((item) => (item.desc ?? "").toUpperCase() === label);
  return match?.total ?? 0;
}

function scheduleOEquipment(year: ParsedYear): number {
  const note = year.sched_o.find((item) => item.ref.includes("LINE 24E"));
  if (!note) return 0;
  const match = note.txt.match(/EQUIPMENT MAINTENANCE\s+(-?[\d,]+)/i);
  if (!match) return 0;
  return Number(match[1].replaceAll(",", ""));
}

function equipmentMaintenance(year: ParsedYear): number {
  const listed = namedExpense(year, "EQUIPMENT MAINTENANCE");
  return listed !== 0 ? listed : scheduleOEquipment(year);
}

export type YearFigures = {
  year: FilingYear;
  periodBegin: string;
  periodEnd: string;
  filedAt: string;
  contributions: number;
  programRevenue: number;
  investmentIncome: number;
  assetSaleGain: number;
  otherRevenue: number;
  fundraisingNet: number;
  inventoryNet: number;
  miscOtherRevenue: number;
  totalRevenue: number;
  officerComp: number;
  otherSalaries: number;
  payrollTaxesBenefits: number;
  travel: number;
  depreciation: number;
  interest: number;
  occupancy: number;
  equipmentMaintenance: number;
  professionalFees: number;
  badDebt: number;
  otherExpenses: number;
  totalExpenses: number;
  programServices: number;
  managementGeneral: number;
  fundraising: number;
  netSurplus: number;
  cash: number;
  receivables: number;
  prepaid: number;
  inventories: number;
  landBuildingsEquipment: number;
  otherAssets: number;
  totalAssets: number;
  accountsPayable: number;
  deferredRevenue: number;
  mortgagesNotes: number;
  otherLiabilities: number;
  totalLiabilities: number;
  unrestrictedNetAssets: number;
  restrictedNetAssets: number;
  totalNetAssets: number;
  totalLiabNetAssets: number;
};

function figuresFor(year: FilingYear): YearFigures {
  const row = parsed[yearKey(year)];
  const xml = xmlText(year);
  const cash = eoy(row.part10["1_cash_non_int"]) + xmlGroupAmount(xml, "SavingsAndTempCashInvstGrp", "EOYAmt");
  const receivables = eoy(row.part10["3_pledges_rec"]) + xmlGroupAmount(xml, "AccountsReceivableGrp", "EOYAmt");
  const prepaid = xmlGroupAmount(xml, "PrepaidExpensesDefrdChargesGrp", "EOYAmt");
  const inventories = eoy(row.part10["8_inventories"]);
  const landBuildingsEquipment = eoy(row.part10["10c_lbe_net"]);
  const otherAssets = eoy(row.part10["15_other_assets"]);
  const mortgagesNotes = eoy(row.part10["23_secured_mortgages"]) + eoy(row.part10["24_unsecured_notes"]);
  const professionalFees =
    expenseTotal(row, "11b_fees_legal") +
    expenseTotal(row, "11c_fees_acct") +
    expenseTotal(row, "11d_fees_lobby") +
    expenseTotal(row, "11e_fees_prof_fundrsng") +
    expenseTotal(row, "11f_fees_invest_mgmt") +
    expenseTotal(row, "11g_fees_other");
  const payrollTaxesBenefits =
    expenseTotal(row, "8_pension") + expenseTotal(row, "9_other_emp_ben") + expenseTotal(row, "10_payroll_taxes");
  const officerComp = expenseTotal(row, "5_comp_officers");
  const otherSalaries = expenseTotal(row, "7_other_salaries");
  const travel = expenseTotal(row, "17_travel");
  const depreciation = expenseTotal(row, "22_depreciation");
  const interest = expenseTotal(row, "20_interest");
  const occupancy = expenseTotal(row, "16_occupancy");
  const equipment = equipmentMaintenance(row);
  const badDebt = namedExpense(row, "BAD DEBTS") + namedExpense(row, "BAD DEBT");
  const totalExpenses = row.part9["25_total"].total ?? row.part1.cy_exp;
  const allocated =
    officerComp +
    otherSalaries +
    payrollTaxesBenefits +
    travel +
    depreciation +
    interest +
    occupancy +
    equipment +
    professionalFees +
    badDebt;
  const otherRevenue =
    row.part8["8c_net_fundraising"] + row.part8["10c_net_inventory"] + row.part8["11e_total_other_rev"];
  const unrestricted = eoy(row.part10["27_na_without_restr"]);
  const totalNetAssets = eoy(row.part10["32_total_na"]);
  return {
    year,
    periodBegin: row.info.tax_period_begin,
    periodEnd: row.info.tax_period_end,
    filedAt: row.info.return_ts,
    contributions: row.part8["1h_total_contrib"],
    programRevenue: row.part8["2g_total_program"],
    investmentIncome: row.part8["3_invest_income"],
    assetSaleGain: row.part8["7d_net_gain_sales"],
    otherRevenue,
    fundraisingNet: row.part8["8c_net_fundraising"],
    inventoryNet: row.part8["10c_net_inventory"],
    miscOtherRevenue: row.part8["11e_total_other_rev"],
    totalRevenue: row.part8["12_total_rev"],
    officerComp,
    otherSalaries,
    payrollTaxesBenefits,
    travel,
    depreciation,
    interest,
    occupancy,
    equipmentMaintenance: equipment,
    professionalFees,
    badDebt,
    otherExpenses: totalExpenses - allocated,
    totalExpenses,
    programServices: row.part9["25_total"].prog ?? 0,
    managementGeneral: row.part9["25_total"].mgmt ?? 0,
    fundraising: row.part9["25_total"].fund ?? 0,
    netSurplus: row.part1.cy_net,
    cash,
    receivables,
    prepaid,
    inventories,
    landBuildingsEquipment,
    otherAssets,
    totalAssets: eoy(row.part10["16_total_assets"]),
    accountsPayable: eoy(row.part10["17_ap_accrued"]),
    deferredRevenue: eoy(row.part10["19_deferred_rev"]),
    mortgagesNotes,
    otherLiabilities: eoy(row.part10["25_other_liab"]),
    totalLiabilities: eoy(row.part10["26_total_liab"]),
    unrestrictedNetAssets: unrestricted,
    restrictedNetAssets: totalNetAssets - unrestricted,
    totalNetAssets,
    totalLiabNetAssets: eoy(row.part10["33_total_liab_na"]),
  };
}

export function loadYearFigures(): Record<FilingYear, YearFigures> {
  return {
    "2023": figuresFor("2023"),
    "2024": figuresFor("2024"),
    "2025": figuresFor("2025"),
  };
}

export type HistoryRow = {
  key: string;
  label: string;
  stub: boolean;
  revenue: number;
  expenses: number;
  net: number;
  assets: number;
  liabilities: number;
  netAssets: number;
  pdfUrl: string | null;
  source: string;
};

function historyLabel(taxPrd: number): { label: string; stub: boolean } {
  if (taxPrd === 202207) return { label: "July 2022 stub (202207)", stub: true };
  const year = Math.floor(taxPrd / 100);
  const month = taxPrd % 100;
  if (month === 6) return { label: `FY${year} (year ended June ${year})`, stub: false };
  if (month === 7) return { label: `FY${year} (year ended July ${year})`, stub: false };
  return { label: `Period ${taxPrd}`, stub: false };
}

export function loadHistory(): HistoryRow[] {
  const rows: HistoryRow[] = explorer.filings_with_data
    .filter((filing) => filing.tax_prd_yr >= 2012)
    .map((filing) => {
      const named = historyLabel(filing.tax_prd);
      return {
        key: String(filing.tax_prd),
        label: named.label,
        stub: named.stub,
        revenue: filing.totrevenue,
        expenses: filing.totfuncexpns,
        net: filing.totrevenue - filing.totfuncexpns,
        assets: filing.totassetsend,
        liabilities: filing.totliabend,
        netAssets: filing.totnetassetend,
        pdfUrl: filing.pdf_url,
        source: "ProPublica Nonprofit Explorer",
      };
    });
  const fy2025 = parsed.FY2025.part1;
  rows.push({
    key: "202507",
    label: "FY2025 (year ended July 2025)",
    stub: false,
    revenue: fy2025.cy_rev,
    expenses: fy2025.cy_exp,
    net: fy2025.cy_net,
    assets: fy2025.assets_eoy,
    liabilities: fy2025.liab_eoy,
    netAssets: fy2025.net_assets_eoy,
    pdfUrl: null,
    source: "IRS Form 990 e-file, filed May 29, 2026",
  });
  return rows.sort((a, b) => Number(b.key) - Number(a.key));
}

export function loadPdfLinks(): { label: string; href: string; year: number }[] {
  const withData = explorer.filings_with_data
    .filter((filing) => filing.pdf_url)
    .map((filing) => ({
      label: historyLabel(filing.tax_prd).label,
      href: filing.pdf_url as string,
      year: filing.tax_prd,
    }));
  const withoutData = explorer.filings_without_data
    .filter((filing) => filing.pdf_url)
    .map((filing) => ({
      label: `FY${filing.tax_prd_yr} (year ended June ${filing.tax_prd_yr})`,
      href: filing.pdf_url as string,
      year: filing.tax_prd,
    }));
  return [...withData, ...withoutData].sort((a, b) => b.year - a.year);
}

export function loadOfficers() {
  return parsed.FY2025.part7.map((person) => ({
    name: person.name,
    title: person.title,
    hours: person.hrs,
    compensation: person.comp,
    otherCompensation: person.other_comp,
    reportable: person.comp + person.other_comp,
  }));
}

export function loadOtherRevenueItems(year: FilingYear) {
  return (parsed[yearKey(year)].part8["11_other_rev_items"] ?? []).map((item, index) => ({
    label: item.desc?.trim() || `Part VIII line 11 item ${index + 1}`,
    amount: item.amt ?? 0,
  }));
}

export function organizationMeta() {
  return {
    name: "Sarasota Crew, Inc.",
    ein: "01-0733041",
    explorerName: explorer.organization.name,
  };
}

export function changeAmount(current: number, prior: number): number {
  return current - prior;
}

export function changePercent(current: number, prior: number): number | null {
  if (prior === 0) return null;
  return ((current - prior) / Math.abs(prior)) * 100;
}

export function liquidity(figures: YearFigures) {
  const currentAssets = figures.cash + figures.receivables + figures.prepaid + figures.inventories;
  const currentLiabilities = figures.accountsPayable + figures.deferredRevenue + figures.otherLiabilities;
  const cashExpenses = figures.totalExpenses - figures.depreciation;
  return {
    currentAssets,
    currentLiabilities,
    cashRatio: currentLiabilities === 0 ? null : figures.cash / currentLiabilities,
    workingCapital: currentAssets - currentLiabilities,
    daysCash: cashExpenses === 0 ? null : (figures.cash / cashExpenses) * 365,
    debtToNetAssets: figures.totalNetAssets === 0 ? null : figures.mortgagesNotes / figures.totalNetAssets,
  };
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

export function formatRatio(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}
