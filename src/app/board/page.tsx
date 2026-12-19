import Link from "next/link";
import { redirect } from "next/navigation";
import { lookupAccess } from "@/lib/access";
import {
  changeAmount,
  changePercent,
  FILING_YEARS,
  formatPct,
  formatRatio,
  formatUsd,
  liquidity,
  loadHistory,
  loadOfficers,
  loadOtherRevenueItems,
  loadPdfLinks,
  loadYearFigures,
  organizationMeta,
  type FilingYear,
  type YearFigures,
} from "@/lib/board-finance";
import { Banner } from "@/components/chrome";
import { listDocuments } from "@/lib/queries";
import { currentViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Board portal" };

type Line = {
  label: string;
  key: keyof YearFigures;
  total?: boolean;
};

const REVENUE_LINES: Line[] = [
  { label: "Contributions & grants", key: "contributions" },
  { label: "Program service revenue", key: "programRevenue" },
  { label: "Investment income", key: "investmentIncome" },
  { label: "Net gain / (loss) on asset sales", key: "assetSaleGain" },
  { label: "Other revenue", key: "otherRevenue" },
  { label: "Total revenue", key: "totalRevenue", total: true },
];

const EXPENSE_LINES: Line[] = [
  { label: "Officer compensation", key: "officerComp" },
  { label: "Other salaries & wages", key: "otherSalaries" },
  { label: "Payroll taxes & benefits", key: "payrollTaxesBenefits" },
  { label: "Travel", key: "travel" },
  { label: "Depreciation", key: "depreciation" },
  { label: "Interest", key: "interest" },
  { label: "Occupancy", key: "occupancy" },
  { label: "Equipment / maintenance", key: "equipmentMaintenance" },
  { label: "Accounting, legal & professional fees", key: "professionalFees" },
  { label: "Bad debt", key: "badDebt" },
  { label: "Other expenses", key: "otherExpenses" },
  { label: "Total expenses", key: "totalExpenses", total: true },
];

const ACTIVITY_LINES: Line[] = [
  { label: "Net surplus / (deficit)", key: "netSurplus", total: true },
  { label: "Program services", key: "programServices" },
  { label: "Management & general", key: "managementGeneral" },
  { label: "Fundraising", key: "fundraising" },
];

const ASSET_LINES: Line[] = [
  { label: "Cash & savings", key: "cash" },
  { label: "Accounts / pledges receivable", key: "receivables" },
  { label: "Prepaid expenses", key: "prepaid" },
  { label: "Inventories", key: "inventories" },
  { label: "Land, buildings & equipment, net", key: "landBuildingsEquipment" },
  { label: "Other assets", key: "otherAssets" },
  { label: "Total assets", key: "totalAssets", total: true },
];

const LIABILITY_LINES: Line[] = [
  { label: "Accounts payable & accrued expenses", key: "accountsPayable" },
  { label: "Deferred revenue", key: "deferredRevenue" },
  { label: "Secured mortgages & notes payable", key: "mortgagesNotes" },
  { label: "Other liabilities", key: "otherLiabilities" },
  { label: "Total liabilities", key: "totalLiabilities", total: true },
];

const NET_ASSET_LINES: Line[] = [
  { label: "Unrestricted net assets", key: "unrestrictedNetAssets" },
  { label: "Restricted net assets", key: "restrictedNetAssets" },
  { label: "Total net assets", key: "totalNetAssets", total: true },
  { label: "Total liabilities & net assets", key: "totalLiabNetAssets", total: true },
];

function amount(figures: YearFigures, key: keyof YearFigures): number {
  const value = figures[key];
  return typeof value === "number" ? value : 0;
}

function CompareTable({
  caption,
  lines,
  years,
  trend,
}: {
  caption: string;
  lines: Line[];
  years: Record<FilingYear, YearFigures>;
  trend: boolean;
}) {
  return (
    <div className="board-table-wrap">
      <table className="board-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Line</th>
            {FILING_YEARS.map((year) => (
              <th key={year} scope="col">FY{year}</th>
            ))}
            <th scope="col">YoY $</th>
            <th scope="col">YoY %</th>
            {trend ? <th scope="col">FY23→FY25</th> : null}
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => {
            const fy23 = amount(years["2023"], line.key);
            const fy24 = amount(years["2024"], line.key);
            const fy25 = amount(years["2025"], line.key);
            return (
              <tr key={line.label} className={line.total ? "total" : undefined}>
                <th scope="row">{line.label}</th>
                <td>{formatUsd(fy23)}</td>
                <td>{formatUsd(fy24)}</td>
                <td>{formatUsd(fy25)}</td>
                <td>{formatUsd(changeAmount(fy25, fy24))}</td>
                <td>{formatPct(changePercent(fy25, fy24))}</td>
                {trend ? <td>{formatUsd(changeAmount(fy25, fy23))}</td> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Kpi({
  label,
  current,
  prior,
}: {
  label: string;
  current: number;
  prior: number;
}) {
  return (
    <div className="stat board-kpi">
      <span className="muted">{label}</span>
      <strong>{formatUsd(current)}</strong>
      <span>
        FY2024 {formatUsd(prior)} · {formatUsd(changeAmount(current, prior))} · {formatPct(changePercent(current, prior))}
      </span>
    </div>
  );
}

export default async function BoardPage() {
  const viewer = await currentViewer();
  if (!viewer.verified) redirect("/login?next=/board");
  const access = await lookupAccess(viewer);
  if (!access.board) {
    return (
      <>
        <Banner title="Board portal" crumbs={[{ href: "/", label: "Home" }, { label: "Board" }]} />
        <div className="site-wrap page-pad">
          <div className="card">
            <h2>Board access required</h2>
            <p>This portal is for directory roles board, staff, and admin. Sign in with a board account, or ask a club admin to add board access.</p>
            <p><Link href="/member/documents">Member documents</Link> · <Link href="/login?next=/board">Switch account</Link></p>
          </div>
        </div>
      </>
    );
  }

  const years = loadYearFigures();
  const fy25 = years["2025"];
  const fy24 = years["2024"];
  const history = loadHistory();
  const officers = loadOfficers();
  const pdfs = loadPdfLinks();
  const org = organizationMeta();
  const metrics = {
    "2023": liquidity(years["2023"]),
    "2024": liquidity(years["2024"]),
    "2025": liquidity(years["2025"]),
  };
  const boardDocs = await listDocuments("board");
  const clubDocs = [...(await listDocuments("member")), ...(await listDocuments("public"))];

  return (
    <>
      <Banner title="Board portal" accent="portal" crumbs={[{ href: "/", label: "Home" }, { label: "Board" }]} />
      <div className="site-wrap page-pad board-portal">
        <p className="lede">
          {org.name} · EIN {org.ein} · Fiscal year August 1 – July 31. The club switched from a July 1 – June 30 year in 2022 with a one-month stub return for July 2022 (tax period 202207).
        </p>
        <p className="muted">
          Figures below are taken from the IRS Form 990 e-file for FY2023, FY2024, and FY2025, plus ProPublica Nonprofit Explorer summaries for earlier years. FY2025 was filed May 29, 2026.
        </p>

        <h2 className="section-title">FY2025 snapshot</h2>
        <div className="stats board-kpis">
          <Kpi label="Total revenue" current={fy25.totalRevenue} prior={fy24.totalRevenue} />
          <Kpi label="Total expenses" current={fy25.totalExpenses} prior={fy24.totalExpenses} />
          <Kpi label="Net surplus / (deficit)" current={fy25.netSurplus} prior={fy24.netSurplus} />
          <Kpi label="Cash on hand" current={fy25.cash} prior={fy24.cash} />
          <Kpi label="Total debt / mortgages" current={fy25.mortgagesNotes} prior={fy24.mortgagesNotes} />
          <Kpi label="Unrestricted net assets" current={fy25.unrestrictedNetAssets} prior={fy24.unrestrictedNetAssets} />
        </div>

        <h2 className="section-title">Statement of activities</h2>
        <p className="muted">Revenue lines follow Form 990 Part VIII. Other revenue combines net fundraising, net inventory sales, and Part VIII line 11 so the statement foots to total revenue.</p>
        <CompareTable caption="Revenue, FY2023–FY2025" lines={REVENUE_LINES} years={years} trend />
        <ul className="board-notes">
          {FILING_YEARS.map((year) => (
            <li key={year}>
              FY{year} other revenue detail: fundraising {formatUsd(years[year].fundraisingNet)}, inventory {formatUsd(years[year].inventoryNet)}, miscellaneous {formatUsd(years[year].miscOtherRevenue)}
              {loadOtherRevenueItems(year).length > 0
                ? ` (${loadOtherRevenueItems(year).map((item) => `${item.label} ${formatUsd(item.amount)}`).join("; ")})`
                : ""}
              .
            </li>
          ))}
        </ul>
        <p className="muted">Expense lines follow Form 990 Part IX. Payroll taxes and benefits combine employee benefits and payroll taxes. Professional fees combine legal, accounting, and other professional fees. Equipment maintenance is the named Part IX or Schedule O amount. Other expenses is the remainder of total expenses after the listed lines.</p>
        <CompareTable caption="Functional expenses, FY2023–FY2025" lines={EXPENSE_LINES} years={years} trend />
        <CompareTable caption="Net result and functional allocation" lines={ACTIVITY_LINES} years={years} trend />

        <h2 className="section-title">Comparative balance sheet</h2>
        <p className="muted">End-of-year amounts from Form 990 Part X. Inventories are shown so the asset lines foot to total assets. Prepaid expenses are read from the e-file XML because they are part of the filed Part X totals.</p>
        <CompareTable caption="Assets, end of year" lines={ASSET_LINES} years={years} trend={false} />
        <CompareTable caption="Liabilities, end of year" lines={LIABILITY_LINES} years={years} trend={false} />
        <CompareTable caption="Net assets, end of year" lines={NET_ASSET_LINES} years={years} trend={false} />

        <h2 className="section-title">Liquidity and leverage</h2>
        <p className="muted">
          Cash ratio = cash ÷ current liabilities. Current liabilities are accounts payable, deferred revenue, and other liabilities; mortgages and notes stay in debt. Net working capital = cash + receivables + prepaid expenses + inventories − current liabilities. Days of cash on hand uses cash ÷ ((total expenses − depreciation) / 365). Debt-to-net-assets uses secured mortgages and notes payable ÷ total net assets.
        </p>
        <div className="board-table-wrap">
          <table className="board-table">
            <thead>
              <tr>
                <th scope="col">Metric</th>
                <th scope="col">FY2023</th>
                <th scope="col">FY2024</th>
                <th scope="col">FY2025</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Cash ratio</th>
                <td>{formatRatio(metrics["2023"].cashRatio)}</td>
                <td>{formatRatio(metrics["2024"].cashRatio)}</td>
                <td>{formatRatio(metrics["2025"].cashRatio)}</td>
              </tr>
              <tr>
                <th scope="row">Net working capital</th>
                <td>{formatUsd(metrics["2023"].workingCapital)}</td>
                <td>{formatUsd(metrics["2024"].workingCapital)}</td>
                <td>{formatUsd(metrics["2025"].workingCapital)}</td>
              </tr>
              <tr>
                <th scope="row">Days of cash on hand, ex-depreciation</th>
                <td>{formatRatio(metrics["2023"].daysCash, 1)}</td>
                <td>{formatRatio(metrics["2024"].daysCash, 1)}</td>
                <td>{formatRatio(metrics["2025"].daysCash, 1)}</td>
              </tr>
              <tr>
                <th scope="row">Debt-to-net-assets</th>
                <td>{formatRatio(metrics["2023"].debtToNetAssets)}</td>
                <td>{formatRatio(metrics["2024"].debtToNetAssets)}</td>
                <td>{formatRatio(metrics["2025"].debtToNetAssets)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2 className="section-title">Multi-year history, FY2012–FY2025</h2>
        <p className="muted">FY2012–FY2024 totals come from ProPublica Nonprofit Explorer. FY2025 comes from the filed Form 990. The July 2022 stub is a one-month return after the fiscal-year change.</p>
        <div className="board-table-wrap">
          <table className="board-table">
            <thead>
              <tr>
                <th scope="col">Fiscal year</th>
                <th scope="col">Revenue</th>
                <th scope="col">Expenses</th>
                <th scope="col">Net surplus / (deficit)</th>
                <th scope="col">Total assets</th>
                <th scope="col">Total liabilities</th>
                <th scope="col">Net assets</th>
                <th scope="col">Filing</th>
              </tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.key} className={row.stub ? "stub" : undefined}>
                  <th scope="row">{row.label}{row.stub ? " · 1-month stub" : ""}</th>
                  <td>{formatUsd(row.revenue)}</td>
                  <td>{formatUsd(row.expenses)}</td>
                  <td>{formatUsd(row.net)}</td>
                  <td>{formatUsd(row.assets)}</td>
                  <td>{formatUsd(row.liabilities)}</td>
                  <td>{formatUsd(row.netAssets)}</td>
                  <td>{row.pdfUrl ? <a href={row.pdfUrl} target="_blank" rel="noreferrer">ProPublica PDF</a> : row.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="section-title">Officers, directors, and governance</h2>
        <p className="muted">Part VII of the FY2025 Form 990. Reportable compensation is the amount filed for each listed person. Titles are shown as filed.</p>
        <div className="board-table-wrap">
          <table className="board-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Title</th>
                <th scope="col">Hours / week</th>
                <th scope="col">Reportable compensation</th>
                <th scope="col">Other compensation</th>
              </tr>
            </thead>
            <tbody>
              {officers.map((person) => (
                <tr key={`${person.name}-${person.title}`}>
                  <th scope="row">{person.name}</th>
                  <td>{person.title}</td>
                  <td>{person.hours}</td>
                  <td>{formatUsd(person.compensation)}</td>
                  <td>{formatUsd(person.otherCompensation)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="section-title">Form 990 filings</h2>
        <p>Authenticated XML downloads of the IRS e-file extracts used for this dashboard. Contact identifiers in the public repository copies are removed.</p>
        <div className="board-filings">
          {FILING_YEARS.map((year) => (
            <a key={year} className="btn-navy" href={`/api/board/filings/${year}`}>Download FY{year} XML</a>
          ))}
        </div>
        <h3>ProPublica Form 990 PDFs</h3>
        <ul className="board-pdfs">
          {pdfs.map((item) => (
            <li key={item.href}>
              <a href={item.href} target="_blank" rel="noreferrer">{item.label}</a>
            </li>
          ))}
        </ul>

        <h2 className="section-title">Board documents</h2>
        <p className="muted">Files with audience board. Admins can add or replace them in the staff portal.</p>
        {boardDocs.length === 0 ? <p>No board documents are posted yet.</p> : (
          <ul className="board-docs">
            {boardDocs.map((doc) => (
              <li key={doc.id}>
                <strong>{doc.title}</strong>
                <span className="muted"> · {doc.category}</span>
                <p>{doc.description}</p>
                <p>
                  <a className="btn-navy" href={`/api/documents/${doc.id}`}>Download</a>{" "}
                  <Link className="btn-lite" href={`/board/documents/${doc.id}`}>View</Link>
                </p>
              </li>
            ))}
          </ul>
        )}

        <h3>Club reference documents</h3>
        <p className="muted">Handbooks, waivers, and public stewardship files already in the club library.</p>
        <ul className="board-docs">
          {clubDocs.map((doc) => (
            <li key={doc.id}>
              <strong>{doc.title}</strong>
              <span className="muted"> · {doc.visibility} · {doc.category}</span>
              <p>{doc.description}</p>
              <p>
                <a className="btn-navy" href={`/api/documents/${doc.id}`}>Download</a>
                {doc.visibility === "member" ? <> · <Link href={`/member/documents/${doc.id}`}>View</Link></> : null}
                {doc.visibility === "public" ? <> · <Link href={`/documents/${doc.id}`}>View</Link></> : null}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
