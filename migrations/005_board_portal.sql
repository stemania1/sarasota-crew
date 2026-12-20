-- Board role and board-only documents. Role and visibility stay free text;
-- the app allow-lists board alongside the existing directory roles.

insert into doc_categories (name, audience, sort_order) values
('Board governance', 'board', 10),
('Board financial reference', 'board', 11)
on conflict (name) do update set audience = excluded.audience;

insert into documents (title, category, description, visibility, filename, mime, content_text, sort_order, created_at)
select * from (values
(
  'How to read the board Form 990 dashboard',
  'Board financial reference',
  'Where the FY2023–FY2025 tables come from, and how the July 2022 stub fits the fiscal-year change.',
  'board',
  'board-990-dashboard-guide.txt',
  'text/plain',
  $guide$
HOW TO READ THE BOARD FORM 990 DASHBOARD
Sarasota Crew, Inc. · EIN 01-0733041

The board portal posts comparable tables from the filed IRS Form 990 returns. It does not replace the return. Open the XML extract or the ProPublica PDF when a line needs the original schedule.

Fiscal year
- Through the year ended June 30, 2022, the club filed on a July 1 – June 30 year.
- In 2022 the club filed a one-month stub return for July 2022 (tax period 202207) and then moved to August 1 – July 31.
- FY2023 is the year ended July 31, 2023. FY2024 ended July 31, 2024. FY2025 ended July 31, 2025 and was filed May 29, 2026.

What the tables use
- Statement of activities: Form 990 Part VIII revenue and Part IX functional expenses.
- Balance sheet: Form 990 Part X, end of year.
- History before FY2025: ProPublica Nonprofit Explorer totals for EIN 01-0733041.
- Officers and directors: FY2025 Part VII, as filed.

Read the July 2022 stub as one month, not as a twelve-month year. Do not annualize it on this page.
$guide$,
  1,
  now() - interval '6 days'
),
(
  'Board review of Form 990',
  'Board governance',
  'The Form 990 Schedule O description of how the return is reviewed before filing.',
  'board',
  'board-form-990-review.txt',
  'text/plain',
  $review$
BOARD REVIEW OF FORM 990
Sarasota Crew, Inc.

The FY2023, FY2024, and FY2025 Form 990 Schedule O statements describe the same review path:

Form 990 is provided to the finance committee, and the board of directors reviews and discusses the return before it is filed.

Part VI of those returns also records that the organization has a conflict of interest policy, a whistleblower policy, and a document retention and destruction policy. The compensation process for the CEO is described as board deliberation and review of the contract before approval, with comparison data from similar nonprofit organizations.

Governing documents and financial statements are available through federal and state filings. Paper copies may be requested in writing from the administrative office.
$review$,
  2,
  now() - interval '5 days'
),
(
  'Conflict of interest disclosure',
  'Board governance',
  'The filed Schedule O statement of the board conflict-of-interest practice.',
  'board',
  'board-conflict-of-interest.txt',
  'text/plain',
  $coi$
CONFLICT OF INTEREST DISCLOSURE
Sarasota Crew, Inc.

The FY2023, FY2024, and FY2025 Form 990 Schedule O statements say:

The board of directors requires each member to disclose conflicts of interest with the membership. Each member has read and agreed to the terms of the organization's conflict of interest policy.

This note records the filed statement. The signed policy itself belongs in the uploaded board file when the secretary posts it.
$coi$,
  3,
  now() - interval '4 days'
)
) as seed(title, category, description, visibility, filename, mime, content_text, sort_order, created_at)
where not exists (
  select 1 from documents existing where existing.title = seed.title and existing.visibility = 'board'
);

insert into preview.doc_categories (name, audience, sort_order)
select name, audience, sort_order from doc_categories
where audience = 'board'
on conflict (name) do update set audience = excluded.audience;

insert into preview.documents (title, category, description, visibility, filename, mime, content_text, sort_order, created_at)
select title, category, description, visibility, filename, mime, content_text, sort_order, created_at
from documents
where visibility = 'board'
  and not exists (
    select 1 from preview.documents existing
    where existing.title = documents.title and existing.visibility = 'board'
  );
