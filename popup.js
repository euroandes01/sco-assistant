import { renderReport, clearReport } from "./reportRenderer.js";

document.addEventListener("DOMContentLoaded", () => {
  const scoInput = document.getElementById("scoInput");
  const analyzeBtn = document.getElementById("analyzeBtn");
  const exportJsonBtn = document.getElementById("exportJsonBtn");
  const downloadReportBtn = document.getElementById("downloadReportBtn");
  const clearBtn = document.getElementById("clearBtn");
  const reportArea = document.getElementById("reportArea");
  const status = document.getElementById("status");
  const modeFree = document.getElementById("modeFree");
  const modePremium = document.getElementById("modePremium");

  function setStatus(s) { status.textContent = s; }

  function parseSCOBasic(text) {
    // lightweight parse: header + product blocks
    const paragraphs = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    const products = [];
    const productNames = ["AVIATION KEROSENE","JET FUEL","LNG","DIESEL","D6","LPG"];
    const regex = new RegExp(productNames.join("|"), "i");
    paragraphs.forEach(p => {
      const first = p.split("\n")[0];
      if (regex.test(first)) products.push({ title: first, raw: p });
    });
    const website = (text.match(/(https?:\/\/)?(www\.)?[a-zA-Z0-9-.]+\.[a-zA-Z]{2,}/i) || [null])[0] || null;
    const email = (text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i) || [null])[0] || null;
    return { raw: text, header: { website, email }, products, procedures: [] };
  }

  function parseSCOPremium(text) {
    // deeper parse: quantities, prices, commissions, payment terms, suspicious checks
    const parsed = parseSCOBasic(text);
    parsed.products = parsed.products.map(p => {
      const pq = {};
      pq.title = p.title;
      pq.raw = p.raw;
      pq.min = (p.raw.match(/Minimum Quantity:\s*([0-9.,\sA-Za-z]+)/i) || [null, null])[1];
      pq.max = (p.raw.match(/Maximum Quantity:\s*([0-9.,\sA-Za-z]+)/i) || [null, null])[1];
      pq.fob = (p.raw.match(/FOB Price:\s*\$?([0-9,.]+)/i) || [null, null])[1];
      pq.cif = (p.raw.match(/CIF Price:\s*\$?([0-9,.]+)/i) || [null, null])[1];
      pq.net = (p.raw.match(/Net\s*[:\/-]?\s*\$?([0-9,.]+)/i) || [null, null])[1];
      pq.gross = (p.raw.match(/Gross\s*[:\/-]?\s*\$?([0-9,.]+)/i) || [null, null])[1];
      pq.commission = (p.raw.match(/Commission:[\s\S]*?\$([0-9.,]+)/i) || [null, null])[1];
      return pq;
    });

    // quick suspicious checks
    parsed.suspicious = [];
    if (!parsed.header.email) parsed.suspicious.push("Missing company email");
    if (!parsed.header.website) parsed.suspicious.push("Missing website");
    if (text.match(/\bMT103\b/i) === null && text.match(/\bTT\b/i) === null) parsed.suspicious.push("No clear payment method (MT103/DLC/SBLC missing)");

    // detect free-vs-premium keywords (example)
    parsed.estimatedLegitimacy = parsed.suspicious.length > 0 ? "questionable" : "likely";

    return parsed;
  }

  analyzeBtn.addEventListener("click", () => {
    const text = scoInput.value.trim();
    if (!text) { alert("Paste SCO first!"); return; }
    setStatus("Analyzing...");
    let parsed;
    try {
      if (modePremium.checked) parsed = parseSCOPremium(text);
      else parsed = parseSCOBasic(text);

      chrome.storage.local.set({ lastParsed: parsed }, () => {});
      renderReport(reportArea, parsed, { premium: modePremium.checked });
      setStatus("Done");
    } catch (err) {
      console.error(err);
      alert("Parsing failed — check console.");
      setStatus("Error");
    }
  });

  exportJsonBtn.addEventListener("click", () => {
    chrome.storage.local.get(["lastParsed"], res => {
      const payload = res.lastParsed || {};
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "sco_parsed.json"; a.click();
      URL.revokeObjectURL(url);
    });
  });

  downloadReportBtn.addEventListener("click", () => {
    chrome.storage.local.get(["lastParsed"], res => {
      const payload = res.lastParsed || parseSCOBasic(scoInput.value || "");
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>SCO Report</title></head><body><pre>${escapeHtml(JSON.stringify(payload, null, 2))}</pre></body></html>`;
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "sco_report.html"; a.click();
      URL.revokeObjectURL(url);
    });
  });

  clearBtn.addEventListener("click", () => {
    scoInput.value = ""; clearReport(reportArea); setStatus("Ready");
  });

  function escapeHtml(s) { if (!s && s !== 0) return ""; return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
});
