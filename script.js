// Path to the CSV file relative to `index.html`.
// If you rename or move the CSV, update this one line.
const CSV_PATH = "./Table_Input.csv";

function setStatus(text, kind = "info") {
  const el = document.getElementById("status");
  el.textContent = text;
  el.classList.toggle("error", kind === "error");
}

function parseCsv(csvText) {
  // Parses CSV text into a 2D array:
  // [
  //   ["Index #", "Value"],   // header row
  //   ["A1", "41"],           // data rows
  //   ...
  // ]
  //
  // We implement a tiny parser here to avoid hardcoding data and avoid external libraries.
  // It supports quoted fields (including commas inside quotes).
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    // When not inside quotes, commas and newlines end the current field.
    if (!inQuotes && (ch === "," || ch === "\n" || ch === "\r")) {
      // Handle Windows line endings (\r\n).
      if (ch === "\r" && next === "\n") i++;
      row.push(field);
      field = "";
      if (ch === "\n" || ch === "\r") {
        if (row.length > 1 || row.some((v) => v.trim() !== "")) rows.push(row);
        row = [];
      }
      continue;
    }

    field += ch;
  }

  // Flush the last field + row (in case file doesn't end with a newline).
  row.push(field);
  if (row.length > 1 || row.some((v) => v.trim() !== "")) rows.push(row);

  // Some CSV exports include a UTF-8 BOM; remove it so the header matches exactly.
  if (rows[0] && rows[0][0]) rows[0][0] = rows[0][0].replace(/^\uFEFF/, "");
  return rows;
}

function buildTable1(rows) {
  // Takes the parsed CSV rows and builds Table 1 in the DOM.
  // Header row becomes <thead>; remaining rows become <tbody>.
  const table = document.getElementById("table1");
  const thead = table.querySelector("thead");
  const tbody = table.querySelector("tbody");
  thead.innerHTML = "";
  tbody.innerHTML = "";

  const header = rows[0];
  const headTr = document.createElement("tr");
  for (const col of header) {
    const th = document.createElement("th");
    th.textContent = col;
    headTr.appendChild(th);
  }
  thead.appendChild(headTr);

  for (let i = 1; i < rows.length; i++) {
    const tr = document.createElement("tr");
    const r = rows[i];
    for (let j = 0; j < header.length; j++) {
      const td = document.createElement("td");
      td.textContent = r[j] ?? "";
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
}

function toMap(rows) {
  // Converts CSV rows into a lookup map like:
  // Map { "A1" => 41, "A2" => 18, ... }
  //
  // This makes formulas like A5 + A20 simple and keeps Table 2 tied to the CSV values.
  const map = new Map();
  for (let i = 1; i < rows.length; i++) {
    const key = (rows[i][0] ?? "").trim();
    const raw = (rows[i][1] ?? "").trim();
    if (!key) continue;
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      throw new Error(`Non-numeric value for ${key}: "${raw}"`);
    }
    map.set(key, num);
  }
  return map;
}

function fmtNumber(n) {
  if (Number.isInteger(n)) return String(n);
  // Keep up to 6 decimals (for divisions), but avoid showing trailing zeros.
  return n.toFixed(6).replace(/\.?0+$/, "");
}

function computeTable2(map) {
  // Reads the specific "A" values needed for Table 2, computes the formulas,
  // then writes the results into the Table 2 cells.
  const A5 = map.get("A5");
  const A20 = map.get("A20");
  const A15 = map.get("A15");
  const A7 = map.get("A7");
  const A13 = map.get("A13");
  const A12 = map.get("A12");

  // If the CSV changes and a required key is missing, fail clearly.
  const required = { A5, A20, A15, A7, A13, A12 };
  for (const [k, v] of Object.entries(required)) {
    if (typeof v !== "number") throw new Error(`Missing required key: ${k}`);
  }

  // Table 2 formulas from the assessment:
  const alpha = A5 + A20;
  const beta = A15 / A7;
  const charlie = A13 * A12;

  document.getElementById("alpha").textContent = fmtNumber(alpha);
  document.getElementById("beta").textContent = fmtNumber(beta);
  document.getElementById("charlie").textContent = fmtNumber(charlie);
}

async function main() {
  try {
    setStatus("Loading…");
    // Fetch the CSV (this requires serving the folder via http://, not opening via file://).
    const res = await fetch(CSV_PATH, { cache: "no-store" });
    if (!res.ok) throw new Error(`Failed to fetch ${CSV_PATH} (${res.status})`);
    const csvText = await res.text();

    const rows = parseCsv(csvText);
    if (rows.length < 2) throw new Error("CSV has no data rows.");

    buildTable1(rows);
    const map = toMap(rows);
    computeTable2(map);

    setStatus(`Loaded ${rows.length - 1} rows.`);
  } catch (err) {
    console.error(err);
    // Show a friendly message on the page (console keeps the full error details).
    setStatus(err instanceof Error ? err.message : "Unknown error", "error");
  }
}

// Kick everything off.
main();

