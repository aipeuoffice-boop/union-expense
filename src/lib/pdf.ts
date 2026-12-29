import { jsPDF } from "jspdf"
import autoTable, { type CellInput, type RowInput } from "jspdf-autotable"
import logoUrl from "../assets/aipeu-logo.png"
import { byCategory, type Names, type Period } from "./book"
import { showDate } from "./format"

const money = (n: number) => new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
const RED: [number, number, number] = [192, 22, 34]
const YELLOW: [number, number, number] = [255, 214, 51]
const GREY: [number, number, number] = [226, 232, 240]

async function loadLogo() {
  const img = new Image()
  img.src = logoUrl
  await img.decode()
  return img
}

async function start(title: string, orientation: "portrait" | "landscape") {
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation })
  const w = doc.internal.pageSize.getWidth()
  doc.setFillColor(...YELLOW).rect(0, 0, w, 62, "F")
  try { doc.addImage(await loadLogo(), "PNG", 24, 6, 33, 50) } catch { /* the report is still valid without the logo */ }
  doc.setTextColor(...RED).setFont("helvetica", "bold").setFontSize(orientation === "landscape" ? 18 : 15)
  doc.text("All India Postal Employees Union - Postman & MTS", w / 2 + 16, 28, { align: "center" })
  doc.setFontSize(11).text("Andhra Pradesh Circle, Srikalahasti", w / 2 + 16, 46, { align: "center" })
  doc.setTextColor(20).setFontSize(13).text(title, w / 2, 84, { align: "center" })
  return doc
}

function finish(doc: jsPDF) {
  const w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight()
  let y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 40
  if (y > h - 60) { doc.addPage(); y = 80 }
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(20).setDrawColor(120)
  doc.text("Prepared by:", 32, y).line(32, y + 26, 212, y + 26)
  doc.text("Approved by:", w - 212, y).line(w - 212, y + 26, w - 32, y + 26)
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i).setFontSize(8).setTextColor(90)
    doc.text(`Page ${i} of ${pages}. Made on ${new Date().toLocaleDateString("en-GB")}`, w / 2, h - 16, { align: "center" })
  }
  return doc
}

const r = (content: string): CellInput => ({ content, styles: { halign: "right" } })
const base = { theme: "grid" as const, margin: { left: 32, right: 32, bottom: 34 }, headStyles: { fillColor: RED, textColor: 255, lineColor: 80 }, styles: { fontSize: 8.5, cellPadding: 4, lineColor: 120, lineWidth: 0.5, textColor: 20 } }
const strong = { fontStyle: "bold" as const, fillColor: GREY }

/** Standard two-sided cash book: opening b/f on the left, closing c/d on the right, equal totals. */
export async function cashBookPdf(p: Period, names: Names, title: string) {
  const doc = await start(title, "landscape")
  const side = (e: Period["rows"][number]["entry"]): CellInput[] => [
    showDate(e.ts), (e.division_id && names.division.get(e.division_id)) || "",
    [(e.category_id && names.category.get(e.category_id)) || "", e.notes?.trim()].filter(Boolean).join(", "), r(money(e.amount)),
  ]
  const none = ["", "", "", ""]
  const bold = (cells: CellInput[]): RowInput => cells.map((c) => (typeof c === "object" && c && "content" in c ? { ...c, styles: { ...c.styles, ...strong } } : { content: String(c), styles: strong }))
  autoTable(doc, {
    ...base, startY: 98,
    head: [
      [{ content: "INCOME (Receipts)", colSpan: 4, styles: { halign: "center" } }, { content: "EXPENSE (Payments)", colSpan: 4, styles: { halign: "center" } }, ""],
      ["Date", "Division", "Particulars", r("Amount"), "Date", "Division", "Particulars", r("Amount"), r("Balance")],
    ],
    body: [
      bold([showDate(p.from), "", "Opening balance b/f", r(money(p.opening)), ...none, r(money(p.opening))]),
      ...p.rows.map(({ entry, balance }) => (entry.kind === "INCOMING" ? [...side(entry), ...none, r(money(balance))] : [...none, ...side(entry), r(money(balance))])),
      bold([...none, showDate(p.to), "", "Closing balance c/d", r(money(p.closing)), r(money(p.closing))]),
      bold(["", "", "Total", r(money(p.total)), "", "", "Total", r(money(p.total)), ""]),
    ],
    columnStyles: { 0: { cellWidth: 56 }, 3: { cellWidth: 66 }, 4: { cellWidth: 56 }, 7: { cellWidth: 66 }, 8: { cellWidth: 70 } },
  })
  return finish(doc)
}

/** Year-end receipts and payments account, by category. */
export async function yearPdf(p: Period, names: Names, title: string) {
  const doc = await start(title, "portrait")
  const c = byCategory(p, names)
  const n = Math.max(c.income.length, c.expense.length)
  const line = (a: string, x: number, b: string, y: number): RowInput => [{ content: a, styles: strong }, { content: money(x), styles: { ...strong, halign: "right" } }, { content: b, styles: strong }, { content: money(y), styles: { ...strong, halign: "right" } }]
  autoTable(doc, {
    ...base, startY: 98,
    head: [["Receipts", r("Amount"), "Payments", r("Amount")]],
    body: [
      [{ content: "Opening balance b/f", styles: strong }, { content: money(p.opening), styles: { ...strong, halign: "right" } }, "", ""],
      ...Array.from({ length: n }, (_, i): RowInput => [c.income[i]?.name ?? "", r(c.income[i] ? money(c.income[i].amount) : ""), c.expense[i]?.name ?? "", r(c.expense[i] ? money(c.expense[i].amount) : "")]),
      line("Total income", p.income, "Total expense", p.expense),
      ["", "", { content: "Closing balance c/d", styles: strong }, { content: money(p.closing), styles: { ...strong, halign: "right" } }],
      line("Total", p.total, "Total", p.total),
    ],
    columnStyles: { 1: { cellWidth: 90 }, 3: { cellWidth: 90 } },
  })
  return finish(doc)
}
