/**
 * Zero-dependency browser-side OOXML (.xlsx) generator for MacauPulse.
 * Builds valid Excel workbooks offline with clean header fills, borders,
 * wrapped text, custom column widths, and #E2EFDA highlight rows.
 */

const textEncoder = new TextEncoder();

// Standard IEEE 802.3 CRC-32 table
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildStoredZip(files) {
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = textEncoder.encode(file.name);
    const dataBytes = typeof file.content === "string" ? textEncoder.encode(file.content) : file.content;
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true);      // Store (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.length + size;
  }

  const centralSize = centralChunks.reduce((acc, c) => acc + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const chunk of [...localChunks, ...centralChunks, eocd]) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colLetter(colIndex) {
  let s = "";
  let n = colIndex + 1;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function sanitizeSheetName(name) {
  const cleaned = String(name || "Report")
    .replace(/[\\/?*[\]:]/g, "_")
    .trim()
    .slice(0, 31);
  return cleaned || "Report";
}

function formatLaunchDateExcel(isoDate) {
  const m = String(isoDate || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(isoDate || "");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const mon = months[Math.max(0, Math.min(11, Number(m[2]) - 1))];
  return `${m[3]} ${mon}'${m[1].slice(-2)}`;
}

/**
 * Style indices in xl/styles.xml:
 * 0: Default text (wrap, top-left)
 * 1: Title bold 13pt (#0F766E)
 * 2: Metadata label (10pt #4B5563)
 * 3: Table Header (bold white on #0F766E fill, thin border)
 * 4: Table Body (thin border, wrap, top-left)
 * 5: Highlight Row (#E2EFDA light green fill, bold, thin border)
 * 6: Key Label cell (#F3F4F6 fill, bold, thin border)
 */
const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="11"/><color rgb="FF111827"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FF0F766E"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF111827"/><name val="Calibri"/></font>
  </fonts>
  <fills count="5">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2EFDA"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF3F4F6"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD1D5DB"/></left>
      <right style="thin"><color rgb="FFD1D5DB"/></right>
      <top style="thin"><color rgb="FFD1D5DB"/></top>
      <bottom style="thin"><color rgb="FFD1D5DB"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="7">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;

function buildWorkbookBytes({ sheetName, colWidths, rows, merges = [] }) {
  const safeName = sanitizeSheetName(sheetName);
  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join("");

  const rowsXml = rows
    .map((rowObj, rIdx) => {
      const rNum = rIdx + 1;
      const htAttr = rowObj.height ? ` ht="${rowObj.height}" customHeight="1"` : "";
      const cellsXml = rowObj.cells
        .map((cell, cIdx) => {
          if (cell === null || cell === undefined) return "";
          const ref = `${colLetter(cIdx)}${rNum}`;
          const styleId = typeof cell === "object" ? (cell.s ?? 0) : 0;
          const val = typeof cell === "object" ? (cell.v ?? "") : cell;
          return `<c r="${ref}" t="inlineStr" s="${styleId}"><is><t xml:space="preserve">${escapeXml(val)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rNum}"${htAttr}>${cellsXml}</row>`;
    })
    .join("");

  const mergeXml = merges.length
    ? `<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>`
    : "";

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
  ${mergeXml}
</worksheet>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXml(safeName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return buildStoredZip([
    { name: "[Content_Types].xml", content: contentTypesXml },
    { name: "_rels/.rels", content: relsXml },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
    { name: "xl/styles.xml", content: STYLES_XML },
    { name: "xl/worksheets/sheet1.xml", content: sheetXml }
  ]);
}

function triggerDownload(bytes, filename) {
  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 800);
}

/**
 * Exports a single competitor intelligence card matching Macau telecom report conventions.
 */
export function exportSingleIntelXlsx(item, { briefingDate, personalNote = "" } = {}) {
  const companyCode = item.company_code || item.tag || "Intel";
  const companyName = item.company || item.tag || "Market Intel";
  const dateIso = item.launch_date || briefingDate || new Date().toISOString().slice(0, 10);
  const bullets = (item.highlights || item.takeaways || [])
    .map((b, i) => `${i + 1}. ${b}`)
    .join("\n");

  const headline = `${companyCode} - ${item.title}`;
  const rows = [
    { height: 28, cells: [{ v: headline, s: 1 }, { v: "", s: 1 }] },
    { height: 10, cells: [{ v: "", s: 0 }] },
    { height: 20, cells: [{ v: `Launch date : ${formatLaunchDateExcel(dateIso)}`, s: 2 }] },
    { height: 20, cells: [{ v: `Promotion channel: ${item.channel || item.source_name || "Official / Public News"}`, s: 2 }] },
    { height: 12, cells: [{ v: "", s: 0 }] },
    { height: 24, cells: [{ v: "欄位 Field", s: 3 }, { v: "內容 Detail", s: 3 }] },
    { height: 22, cells: [{ v: "Company / Operator", s: 6 }, { v: `${companyName} (${companyCode})`, s: 4 }] },
    { height: 22, cells: [{ v: "Category / Type", s: 6 }, { v: `${item.group || "Market"} · ${item.change_type || item.tag || "Update"}`, s: 4 }] },
    { height: 28, cells: [{ v: "Price / Offer (MOP)", s: 5 }, { v: item.price_mop || "N/A（見詳情）", s: 5 }] },
    { height: 34, cells: [{ v: "Change vs Previous (Diff)", s: 5 }, { v: item.diff_note || "首次收錄 / 詳見正文", s: 5 }] },
    { height: Math.max(66, (item.highlights || item.takeaways || []).length * 24), cells: [{ v: "Detail / Highlights", s: 6 }, { v: bullets, s: 4 }] },
    { height: 48, cells: [{ v: "Market Impact", s: 6 }, { v: item.impact || item.apply_to_work || "", s: 4 }] },
    { height: 24, cells: [{ v: "Source", s: 6 }, { v: `${item.source_name || ""} ${item.source_url || ""}`.trim(), s: 4 }] }
  ];

  if (personalNote.trim()) {
    rows.push({ height: 36, cells: [{ v: "Internal Remark", s: 6 }, { v: personalNote.trim(), s: 4 }] });
  }

  rows.push(
    { height: 14, cells: [{ v: "", s: 0 }] },
    { height: 22, cells: [{ v: "Source Screenshots (Paste FB / Website captures side-by-side below):", s: 2 }] }
  );

  const bytes = buildWorkbookBytes({
    sheetName: companyCode,
    colWidths: [26, 78],
    rows,
    merges: ["A1:B1", "A3:B3", "A4:B4"]
  });

  const safeSlug = companyCode.replace(/[^A-Za-z0-9_-]/g, "_");
  triggerDownload(bytes, `${dateIso}_${safeSlug}_MacauPulse_Update.xlsx`);
}

/**
 * Exports a batch list of selected / pending competitor items into a summary Excel workbook.
 */
export function exportBatchIntelXlsx(items, { briefingDate, notesMap = {}, statusMap = {}, label = "Daily_Update" } = {}) {
  const dateIso = briefingDate || new Date().toISOString().slice(0, 10);
  const rows = [
    {
      height: 28,
      cells: [{ v: `MacauPulse Competitor & ICT Intelligence Digest (${dateIso})`, s: 1 }]
    },
    {
      height: 20,
      cells: [{ v: `Generated: ${formatLaunchDateExcel(dateIso)} | Total Records: ${items.length}`, s: 2 }]
    },
    { height: 10, cells: [{ v: "", s: 0 }] },
    {
      height: 26,
      cells: [
        { v: "日期 Date", s: 3 },
        { v: "公司 / 機構", s: 3 },
        { v: "分組 Group", s: 3 },
        { v: "變動類型", s: 3 },
        { v: "標題 Headline", s: 3 },
        { v: "MOP 價格 / 優惠", s: 3 },
        { v: "新舊對比 Diff", s: 3 },
        { v: "重點摘要 Details", s: 3 },
        { v: "市場影響 Impact", s: 3 },
        { v: "來源連結 Source URL", s: 3 },
        { v: "個人備註 Remark", s: 3 }
      ]
    }
  ];

  for (const item of items) {
    const bullets = (item.highlights || item.takeaways || []).map((b, i) => `${i + 1}. ${b}`).join("\n");
    const isPlanAlert = item.change_type === "新Plan" || item.change_type === "方案改動";
    const rowStyle = isPlanAlert ? 5 : 4;
    const statusText = statusMap[item.id] ? `[${statusMap[item.id]}] ` : "";
    rows.push({
      height: Math.max(54, ((item.highlights || item.takeaways || []).length + 1) * 18),
      cells: [
        { v: item.launch_date || dateIso, s: rowStyle },
        { v: item.company || item.tag || "", s: rowStyle },
        { v: item.group || item.pillarLabel || "", s: rowStyle },
        { v: item.change_type || item.tag || "", s: rowStyle },
        { v: item.title || "", s: rowStyle },
        { v: item.price_mop || "", s: rowStyle },
        { v: item.diff_note || "", s: rowStyle },
        { v: bullets, s: 4 },
        { v: item.impact || item.apply_to_work || "", s: 4 },
        { v: item.source_url || "", s: 4 },
        { v: `${statusText}${notesMap[item.id] || ""}`.trim(), s: 4 }
      ]
    });
  }

  const bytes = buildWorkbookBytes({
    sheetName: "MacauPulse_Intel",
    colWidths: [13, 20, 14, 12, 34, 22, 30, 48, 36, 36, 26],
    rows,
    merges: ["A1:K1", "A2:K2"]
  });

  triggerDownload(bytes, `${dateIso}_MacauPulse_${label}.xlsx`);
}
