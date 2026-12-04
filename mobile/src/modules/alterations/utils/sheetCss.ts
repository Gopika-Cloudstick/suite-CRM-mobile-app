// The website's printed-document stylesheet (its .po classes), copied from the web build so the phone prints the same page.
export const SHEET_CSS = `.po {
 --po-accent: #8c1c2c;
 --po-ink: #1b1b1f;
 --po-muted: #6b7a90;
 --po-dark: #1f1b18;
 --po-panel: #f4f2ee;
 --po-total: #f5f1ec;
 --po-rule: #e4ded6;
 box-sizing: border-box;
 color: var(--po-ink);
 background: #ffffff;
 font-family: "Ubuntu", "Segoe UI", Arial, sans-serif;
 font-size: 11px;
 line-height: 1.5;
 -webkit-print-color-adjust: exact;
 print-color-adjust: exact;
}
.po *,
.po *::before,
.po *::after {
 box-sizing: border-box;
}
.po__head {
 display: flex;
 justify-content: space-between;
 align-items: flex-start;
 gap: 24px;
 padding-bottom: 14px;
 border-bottom: 2px solid var(--po-accent);
}
.po__logo {
 display: block;
 width: 52mm;
 height: auto;
}
.po__brand {
 font-size: 20px;
 font-weight: 700;
 color: var(--po-accent);
}
.po__doc {
 text-align: right;
}
.po__title {
 margin: 0 0 8px;
 font-size: 22px;
 font-weight: 700;
 letter-spacing: 0.28em;
 text-transform: uppercase;
 color: var(--po-ink);
}
.po__meta {
 display: flex;
 flex-direction: column;
 gap: 4px;
 color: var(--po-muted);
}
.po__meta b {
 margin-left: 8px;
 color: var(--po-ink);
}
.po__parties {
 display: grid;
 grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
 gap: 16px;
 margin-top: 16px;
 align-items: stretch;
}
.po__from {
 padding: 4px 0;
}
.po__panel {
 padding: 14px 16px;
 background: var(--po-panel);
 border-radius: 10px;
}
.po__label {
 margin: 0 0 8px;
 font-size: 8.5px;
 font-weight: 700;
 letter-spacing: 0.28em;
 text-transform: uppercase;
 color: var(--po-accent);
}
.po__name {
 margin: 0 0 4px;
 font-size: 13px;
 font-weight: 700;
}
.po__line {
 color: var(--po-muted);
 margin: 0 0 2px;
}
.po__kv {
 display: grid;
 grid-template-columns: 70px minmax(0, 1fr);
 gap: 3px 8px;
 margin-top: 8px;
 color: var(--po-muted);
}
.po__kv--tag dt {
 font-size: 8.5px;
 font-weight: 700;
 letter-spacing: 0.18em;
 text-transform: uppercase;
 padding-top: 2px;
}
.po__kv dd {
 margin: 0;
 color: var(--po-ink);
 overflow-wrap: anywhere;
}
.po__kv dt {
 margin: 0;
}
.po__kv--tag dd {
 font-weight: 700;
}
.po__table {
 width: 100%;
 margin-top: 22px;
 border-collapse: collapse;
}
.po__table thead th {
 padding: 9px 10px;
 background: var(--po-dark);
 color: #ffffff;
 font-size: 8.5px;
 font-weight: 700;
 letter-spacing: 0.2em;
 text-align: left;
 text-transform: uppercase;
}
.po__table tbody td {
 padding: 10px;
 border-bottom: 1px solid var(--po-rule);
 vertical-align: top;
}
.po__table tbody tr {
 break-inside: avoid;
}
.po__table thead {
 display: table-header-group;
}
.po__table .r {
 text-align: right;
 white-space: nowrap;
}
.po__table .c {
 text-align: center;
 width: 34px;
}
.po__table .photo {
 width: 56px;
 text-align: center;
}
.po__item {
 font-weight: 700;
}
.po__sub {
 color: var(--po-muted);
 font-size: 10px;
}
.po__photo {
 display: block;
 width: 38px;
 height: 38px;
 margin: 0 auto;
 object-fit: cover;
 border: 1px solid var(--po-rule);
 border-radius: 4px;
}
.po__photo--empty {
 background: var(--po-panel);
}
.po__table--fixed {
 table-layout: fixed;
}
.po__table--fixed td {
 white-space: pre-wrap;
 overflow-wrap: anywhere;
}
.po__totals {
 margin-top: 4px;
 margin-left: auto;
 width: 56%;
 break-inside: avoid;
}
.po__totals-row {
 display: flex;
 justify-content: space-between;
 padding: 8px 10px;
 border-bottom: 1px solid var(--po-rule);
 color: var(--po-muted);
}
.po__totals-row span:last-child {
 color: var(--po-ink);
}
.po__totals-row--strong {
 color: var(--po-ink);
 font-weight: 700;
}
.po__total {
 display: flex;
 justify-content: space-between;
 align-items: center;
 margin-top: 6px;
 padding: 12px 10px;
 background: var(--po-total);
 border-top: 1.5px solid var(--po-dark);
}
.po__total span:first-child {
 font-size: 9px;
 font-weight: 700;
 letter-spacing: 0.2em;
 text-transform: uppercase;
}
.po__total span:last-child {
 font-size: 20px;
 font-weight: 700;
}
.po__words {
 margin: 8px 0 0;
 text-align: right;
 font-size: 10px;
 color: var(--po-muted);
}
.po__words b {
 color: var(--po-ink);
}
.po__section {
 margin-top: 20px;
 break-inside: avoid;
}
.po__section p,
.po__section ol {
 margin: 0 0 3px;
}
.po__section ol {
 padding-left: 18px;
}
.po__pay {
 display: flex;
 justify-content: space-between;
 gap: 12px;
 padding: 3px 0;
 border-bottom: 1px dotted var(--po-rule);
}
.po__pay > span:first-child {
 min-width: 0;
 overflow-wrap: anywhere;
}
.po__pay > span:last-child {
 flex-shrink: 0;
}
.po__stamp {
 display: inline-block;
 padding: 3px 14px;
 border: 2px solid var(--po-accent);
 color: var(--po-accent);
 font-weight: 700;
 letter-spacing: 0.3em;
}
.po__sign {
 margin-top: 22px;
 break-inside: avoid;
}
.po__sign-line {
 width: 190px;
 margin-top: 52px;
 border-top: 1px solid var(--po-ink);
 padding-top: 4px;
}
.po__sign-line b {
 display: block;
}
.po__sign-line span {
 color: var(--po-muted);
}
.po__sign--two {
 display: flex;
 justify-content: space-between;
 gap: 24px;
}
.po__foot {
 display: flex;
 justify-content: space-between;
 margin-top: 26px;
 padding-top: 6px;
 border-top: 1px solid var(--po-rule);
 font-size: 9.5px;
 color: var(--po-muted);
}
.po__list th,
.po__list td {
 font-size: 9.5px;
}
.po__list tfoot td {
 padding: 8px 10px;
 background: var(--po-total);
 font-weight: 700;
 border-top: 1.5px solid var(--po-dark);
}
.po__table--fixed thead th:nth-child(1) {
 width: 24%;
}
.po__table--fixed thead th:nth-child(3) {
 width: 22%;
}
.po__table .po__garment {
 background: var(--po-panel);
 border-right: 1px solid var(--po-rule);
 white-space: normal;
}
.po__garment p {
 margin: 0 0 2px;
}`;
