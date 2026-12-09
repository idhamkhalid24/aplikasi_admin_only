// ============================================================================
// ROCKY HIJAB - AI KONSULTAN BISNIS (3 APLIKASI) & PENGATURAN SWITCHABLE API
// ============================================================================

const AI_OWNER_CACHE_KEY = "rocky_admin_ai_cache_v1";
const AI_CASH_SNAPSHOT_CACHE_KEY = "rocky_admin_ai_cash_snapshot_v1";

const DEFAULT_PROVIDER_PRESETS = [
  { id: "gemini", label: "Google Gemini", defaultModel: "gemini-3.5-flash-lite", envKey: "GEMINI_API_KEY", models: ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash", "gemini-4-hydrogen", "gemini-4-carbon"] },
  { id: "groq", label: "Groq (Cepat & Free Tier)", defaultModel: "llama-3.3-70b-versatile", envKey: "GROQ_API_KEY", models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"] },
  { id: "openrouter", label: "OpenRouter (Multi-Model)", defaultModel: "openrouter/free", envKey: "OPENROUTER_API_KEY", models: ["openrouter/free", "anthropic/claude-sonnet-4.5", "deepseek/deepseek-chat"] },
  { id: "openai", label: "OpenAI (ChatGPT)", defaultModel: "gpt-4o-mini", envKey: "OPENAI_API_KEY", models: ["gpt-4o-mini", "gpt-4.1-mini"] },
  { id: "deepseek", label: "DeepSeek", defaultModel: "deepseek-chat", envKey: "DEEPSEEK_API_KEY", models: ["deepseek-chat", "deepseek-reasoner"] },
  { id: "custom", label: "Custom OpenAI-Compatible", defaultModel: "gpt-4o-mini", envKey: "CUSTOM_AI_API_KEY", models: [] },
];

let ctx = null;

const aiUiState = {
  periodMode: "month", // "today" | "month"
  selectedMonth: "",
  includeToko: true,
  includeKas: true,
  includeStaff: true,
  busy: false,
  statusMsg: "",
  errorMsg: "",
  lastAnswer: "",
  lastMeta: null,
  lastSnapshotSummary: null,
  chatHistory: [],
  settingsLoaded: false,
  settingsLoading: false,
  settings: null,
  editingProfileId: "",
  testResult: null,
  liveModels: [],
  detectNote: "",
  snapshotCache: {},
  storeContext: null,
  storeContextMonth: "",
  storeContextAttemptedMonth: "",
  storeContextLoading: false,
};

function loadPersistedAiCache() {
  try {
    const raw = localStorage.getItem(AI_OWNER_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      aiUiState.lastAnswer = String(parsed.lastAnswer || "");
      aiUiState.lastMeta = parsed.lastMeta || null;
      aiUiState.lastSnapshotSummary = parsed.lastSnapshotSummary || null;
      aiUiState.chatHistory = Array.isArray(parsed.chatHistory) ? parsed.chatHistory.slice(-10) : [];
      aiUiState.periodMode = parsed.periodMode === "today" ? "today" : "month";
      if (parsed.selectedMonth) aiUiState.selectedMonth = String(parsed.selectedMonth);
    }
  } catch {}
  try {
    const rawCash = localStorage.getItem(AI_CASH_SNAPSHOT_CACHE_KEY);
    if (rawCash) {
      const parsedCash = JSON.parse(rawCash);
      if (parsedCash && typeof parsedCash === "object") aiUiState.snapshotCache = parsedCash;
    }
  } catch {}
}

function savePersistedAiCache() {
  try {
    localStorage.setItem(
      AI_OWNER_CACHE_KEY,
      JSON.stringify({
        lastAnswer: aiUiState.lastAnswer,
        lastMeta: aiUiState.lastMeta,
        lastSnapshotSummary: aiUiState.lastSnapshotSummary,
        chatHistory: aiUiState.chatHistory.slice(-10),
        periodMode: aiUiState.periodMode,
        selectedMonth: aiUiState.selectedMonth,
      })
    );
  } catch {}
}

function saveCashSnapshotCache() {
  try {
    const keys = Object.keys(aiUiState.snapshotCache || {}).slice(-4);
    const compact = {};
    keys.forEach((k) => {
      compact[k] = aiUiState.snapshotCache[k];
    });
    localStorage.setItem(AI_CASH_SNAPSHOT_CACHE_KEY, JSON.stringify(compact));
  } catch {}
}

function formatSimpleMarkdown(rawText) {
  const safe = ctx.esc(String(rawText || ""));
  const lines = safe.split(/\r?\n/);
  const html = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      html.push('<div style="height:6px"></div>');
      continue;
    }
    const inline = line
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/`([^`]+)`/g, '<code style="background:rgba(148,163,184,.18);padding:1px 5px;border-radius:5px;font-size:12px">$1</code>');

    if (/^#{1,3}\s+/.test(line)) {
      closeList();
      const headText = inline.replace(/^#{1,3}\s+/, "");
      html.push(`<div style="font-weight:850;font-size:14.5px;color:var(--primary);margin:10px 0 4px">${headText}</div>`);
      continue;
    }
    if (/^\d+\.\s+\*\*/.test(line) || /^\d+\)\s+/.test(line)) {
      closeList();
      html.push(`<div style="font-weight:750;margin:8px 0 3px;line-height:1.5">${inline}</div>`);
      continue;
    }
    if (/^[-*•]\s+/.test(line)) {
      if (!inList) {
        html.push('<ul style="margin:4px 0 6px 18px;padding:0;line-height:1.55">');
        inList = true;
      }
      html.push(`<li style="margin-bottom:4px">${inline.replace(/^[-*•]\s+/, "")}</li>`);
      continue;
    }
    closeList();
    html.push(`<div style="margin-bottom:4px;line-height:1.55">${inline}</div>`);
  }
  closeList();
  return html.join("");
}

function parseNoteItems(note) {
  const raw = String(note || "").trim();
  if (!raw || /kasir cepat|ppob|zidstore|paket akrab/i.test(raw)) return [];
  const items = [];
  const parts = raw.split(/[,;\n]+/);
  for (const part of parts) {
    const clean = part.replace(/\(.*?\)/g, "").trim();
    if (!clean || clean.length < 2) continue;
    const qtyMatch = clean.match(/^(.*?)\s*[x×*]\s*(\d+)$/i) || clean.match(/^(\d+)\s*[x×*]\s*(.*?)$/i);
    if (qtyMatch) {
      const isQtyFirst = /^\d+$/.test(qtyMatch[1]);
      const name = String(isQtyFirst ? qtyMatch[2] : qtyMatch[1]).trim();
      const qty = Math.max(1, Number(isQtyFirst ? qtyMatch[1] : qtyMatch[2]) || 1);
      if (name && !/^\d+$/.test(name)) items.push({ name, qty });
    } else if (!/^\d+$/.test(clean) && !/^rp\s*\d/i.test(clean)) {
      items.push({ name: clean.slice(0, 60), qty: 1 });
    }
  }
  return items;
}

function jakartaHourBucket(msVal) {
  try {
    const h = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        hour12: false,
      }).format(new Date(Number(msVal || 0) || Date.now()))
    );
    if (!Number.isFinite(h)) return "";
    const start = Math.floor(h / 2) * 2;
    const end = Math.min(24, start + 2);
    return `${String(start).padStart(2, "0")}:00-${String(end).padStart(2, "0")}:00`;
  } catch {
    return "";
  }
}

async function fetchMonthStoreDataForAi(mk) {
  const { state, monthKey, nextMonthStartKey, query, collection, db, where, limit, isDeleted, isTrialRecord, extractDateKey } = ctx;
  const currentMk = monthKey();
  if (mk === currentMk && state.monthlyLoaded) {
    return {
      source: "state_memory",
      tx: (state.tx || []).filter((t) => !isDeleted(t) && !isTrialRecord(t) && String(t.monthKey || String(t.dateKey || "").slice(0, 7)) === mk),
      att: (state.att || []).filter((a) => !isDeleted(a) && !isTrialRecord(a) && String(extractDateKey(a) || "").slice(0, 7) === mk),
      manual: (state.manual || []).filter((b) => !isDeleted(b) && !isTrialRecord(b) && String(b.monthKey || String(b.dateKey || "").slice(0, 7)) === mk),
      unlock: (state.unlockRequests || []).filter((r) => !isDeleted(r) && String(extractDateKey(r) || "").slice(0, 7) === mk),
    };
  }

  const cached = aiUiState.snapshotCache[`store_${mk}`];
  if (cached && Date.now() - Number(cached.fetchedAt || 0) < 10 * 60 * 1000) {
    return { source: "cache_10m", ...cached.data };
  }

  const monthStart = `${mk}-01`;
  const monthEndExcl = nextMonthStartKey(mk);
  const [txSnap, attSnap, manualSnap, unlockSnap] = await Promise.all([
    ctx.getDocs(query(collection(db, "transactions"), where("monthKey", "==", mk), limit(3800))),
    ctx.getDocs(query(collection(db, "attendance"), where("dateKey", ">=", monthStart), where("dateKey", "<", monthEndExcl), limit(600))),
    ctx.getDocs(query(collection(db, "manualBonuses"), where("monthKey", "==", mk), limit(600))),
    ctx.getDocs(query(collection(db, ctx.STAFF_UNLOCK_TABLE), where("requestKind", "==", "unlock"), limit(200))),
  ]);

  const clean = (snap, extraFilter) =>
    snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((r) => !isDeleted(r) && !isTrialRecord(r) && (!extraFilter || extraFilter(r)));

  const data = {
    tx: clean(txSnap),
    att: clean(attSnap),
    manual: clean(manualSnap),
    unlock: clean(unlockSnap, (r) => String(extractDateKey(r) || "").slice(0, 7) === mk),
  };
  aiUiState.snapshotCache[`store_${mk}`] = { fetchedAt: Date.now(), data };
  saveCashSnapshotCache();
  return { source: "supabase_month_on_demand", ...data };
}

async function fetchKasPribadiSnapshotForAi(periodMode, dk, mk, forceReload = false) {
  const cacheKey = `kas_${periodMode}_${periodMode === "today" ? dk : mk}`;
  const cached = aiUiState.snapshotCache[cacheKey];
  if (!forceReload && cached && Date.now() - Number(cached.fetchedAt || 0) < 10 * 60 * 1000) {
    return { source: "cache_10m", ...cached.data };
  }

  const { cashDb, CASH_FISIK_OWNER_ID, nextMonthStartKey } = ctx;
  const startDate = periodMode === "today" ? dk : `${mk}-01`;
  const endDateExcl = periodMode === "today" ? "" : nextMonthStartKey(mk);

  const runDateQuery = async (table, selectCols, dateCol = "date") => {
    try {
      let q = cashDb.from(table).select(selectCols).eq("owner_id", CASH_FISIK_OWNER_ID);
      if (periodMode === "today") {
        q = q.eq(dateCol, dk);
      } else {
        q = q.gte(dateCol, startDate).lt(dateCol, endDateExcl);
      }
      const { data, error } = await q.limit(1200);
      if (error) return { ok: false, rows: [], error: error.message };
      return { ok: true, rows: data || [] };
    } catch (e) {
      return { ok: false, rows: [], error: e?.message || "err" };
    }
  };

  const runSimpleQuery = async (table, selectCols, maxRows = 300) => {
    try {
      const { data, error } = await cashDb
        .from(table)
        .select(selectCols)
        .eq("owner_id", CASH_FISIK_OWNER_ID)
        .limit(maxRows);
      if (error) return { ok: false, rows: [], error: error.message };
      return { ok: true, rows: data || [] };
    } catch (e) {
      return { ok: false, rows: [], error: e?.message || "err" };
    }
  };

  const [txRes, incomeRes, auditRes, recRes, goldRes, emergRes, zakatRes] = await Promise.all([
    runDateQuery("transactions", "*", "date"),
    runDateQuery("manual_incomes", "*", "date"),
    runDateQuery(ctx.CASH_DRAWER_TABLE, "*", "date_key"),
    runSimpleQuery("receivables", "*", 200),
    runSimpleQuery("gold_purchases", "*", 200),
    runSimpleQuery("emergency_fund_entries", "*", 200),
    runSimpleQuery("zakat_history", "*", 100),
  ]);

  const data = {
    cashTx: txRes.rows,
    manualIncomes: incomeRes.rows,
    drawerAudits: auditRes.rows,
    receivables: recRes.rows,
    goldPurchases: goldRes.rows,
    emergencyFund: emergRes.rows,
    zakat: zakatRes.rows,
  };
  aiUiState.snapshotCache[cacheKey] = { fetchedAt: Date.now(), data };
  saveCashSnapshotCache();
  return { source: "supabase_kas_on_demand", ...data };
}

function summarizeKasData(kasData, periodMode, dk, mk) {
  const { OPS_PREFIX, CASHOUT_PREFIX, isAdminCashDrawerAdjustmentTx, cashOutType } = ctx;
  let opsTokoTotal = 0;
  const opsByDesc = {};
  let cashOutQris = 0;
  let cashOutTabungan = 0;
  let cashOutBonus = 0;
  let cashOutLain = 0;
  let pengeluaranPribadiTotal = 0;
  const pribadiByCat = {};
  let pemasukanKasLain = 0;

  for (const r of kasData.cashTx || []) {
    const desc = String(r.description || "").trim();
    const amt = Math.abs(Number(r.amount || 0));
    const type = String(r.type || "").toLowerCase();
    if (!amt || isAdminCashDrawerAdjustmentTx(r)) continue;

    if (type === "income") {
      pemasukanKasLain += amt;
      continue;
    }
    if (type === "expense" && desc.startsWith(OPS_PREFIX)) {
      opsTokoTotal += amt;
      const label = desc.slice(OPS_PREFIX.length).trim().slice(0, 45) || r.category_name || "Operasional";
      opsByDesc[label] = (opsByDesc[label] || 0) + amt;
      continue;
    }
    if (type === "expense" && desc.startsWith(CASHOUT_PREFIX)) {
      const coType = cashOutType(r);
      if (coType === "qris") cashOutQris += amt;
      else if (coType === "tabungan") cashOutTabungan += amt;
      else if (coType === "bonus") cashOutBonus += amt;
      else cashOutLain += amt;
      continue;
    }
    if (type === "expense") {
      pengeluaranPribadiTotal += amt;
      const cat = String(r.category_name || "").trim() || desc.slice(0, 35) || "Lainnya";
      pribadiByCat[cat] = (pribadiByCat[cat] || 0) + amt;
    }
  }

  let manualIncomeTotal = 0;
  for (const m of kasData.manualIncomes || []) {
    manualIncomeTotal += Math.abs(Number(m.amount || 0));
  }

  let selisihMinusTotal = 0;
  let selisihMinusCount = 0;
  let selisihPlusTotal = 0;
  const auditByStaff = {};
  for (const a of kasData.drawerAudits || []) {
    const diff = Math.round(Number(a.difference_amount ?? a.differenceAmount ?? 0));
    if (diff < 0) {
      selisihMinusTotal += Math.abs(diff);
      selisihMinusCount += 1;
      const uname = ctx.cleanUser(a.staff_username || a.staff_name || "tidak_tercatat") || "tidak_tercatat";
      auditByStaff[uname] = (auditByStaff[uname] || 0) + diff;
    } else if (diff > 0) {
      selisihPlusTotal += diff;
    }
  }

  const piutangAktif = (kasData.receivables || []).filter((r) => String(r.status || "").toLowerCase() !== "paid");
  const totalPiutangBelumLunas = piutangAktif.reduce((s, r) => {
    const rem = Math.max(0, Number(r.amount || 0) - Number(r.paid_amount || 0));
    return s + rem;
  }, 0);

  const filterMatchPeriod = (dStr) => (periodMode === "today" ? String(dStr || "").slice(0, 10) === dk : String(dStr || "").slice(0, 7) === mk);
  let emasGramTotal = 0;
  let emasBayarPeriode = 0;
  for (const g of kasData.goldPurchases || []) {
    const gram = Number(g.gram || 0);
    const isSell = String(g.entry_type || "").toLowerCase() === "sell";
    emasGramTotal += isSell ? -gram : gram;
    if (filterMatchPeriod(g.date) && !isSell) emasBayarPeriode += Number(g.total_payment || 0);
  }

  let danaDaruratSaldo = 0;
  let danaDaruratMasukPeriode = 0;
  for (const e of kasData.emergencyFund || []) {
    const amt = Number(e.amount || 0);
    const isOut = /withdraw|out|ambil|pakai/i.test(String(e.kind || ""));
    danaDaruratSaldo += isOut ? -Math.abs(amt) : Math.abs(amt);
    if (filterMatchPeriod(e.date) && !isOut) danaDaruratMasukPeriode += Math.abs(amt);
  }

  const zakatPeriode = (kasData.zakat || [])
    .filter((z) => filterMatchPeriod(z.date))
    .reduce((s, z) => s + Math.abs(Number(z.amount || 0)), 0);

  const topEntries = (obj, max = 8) =>
    Object.entries(obj)
      .sort((a, b) => b[1] - a[1])
      .slice(0, max)
      .map(([nama, nominal]) => ({ nama, nominal: Math.round(nominal) }));

  return {
    sumberData: kasData.source,
    keuangan_toko_kas_fisik: {
      operasional_toko_total: Math.round(opsTokoTotal),
      top_pos_operasional: topEntries(opsByDesc, 8),
      cashout_qris: Math.round(cashOutQris),
      cashout_tabungan: Math.round(cashOutTabungan),
      cashout_bonus_staff: Math.round(cashOutBonus),
      cashout_lain: Math.round(cashOutLain),
      audit_selisih_laci: {
        jumlah_kejadian_minus: selisihMinusCount,
        total_selisih_minus: Math.round(selisihMinusTotal),
        total_selisih_lebih: Math.round(selisihPlusTotal),
      },
    },
    keuangan_pribadi_owner: {
      pemasukan_manual_periode: Math.round(manualIncomeTotal + pemasukanKasLain),
      pengeluaran_pribadi_periode: Math.round(pengeluaranPribadiTotal),
      top_kategori_pribadi: topEntries(pribadiByCat, 8),
      piutang_belum_lunas_total: Math.round(totalPiutangBelumLunas),
      piutang_jumlah_orang: piutangAktif.length,
      tabungan_emas_total_gram: Number(emasGramTotal.toFixed(3)),
      belanja_emas_periode: Math.round(emasBayarPeriode),
      saldo_dana_darurat: Math.round(danaDaruratSaldo),
      setor_dana_darurat_periode: Math.round(danaDaruratMasukPeriode),
      zakat_periode: Math.round(zakatPeriode),
    },
    _auditByStaff: auditByStaff,
  };
}

async function buildAdminThreeAppSnapshot(forceReload = false) {
  const {
    state,
    dateKey,
    monthKey,
    todayTx,
    isDeleted,
    isTrialRecord,
    isAdminDigitalUnsettled,
    adminSettledTxAmount,
    txPaymentMethod,
    isAdminPpobTx,
    isAdminZidStoreTx,
    txBonusAmount,
    isBonusWithdrawalRow,
    bonusWithdrawalAmount,
    realActiveUsers,
    cleanUser,
    extractDateKey,
  } = ctx;

  const dk = dateKey();
  const mk = aiUiState.selectedMonth || monthKey();
  const periodMode = aiUiState.periodMode === "today" ? "today" : "month";

  let storeData;
  if (periodMode === "today") {
    storeData = {
      source: "state_today",
      tx: todayTx().filter((t) => !isDeleted(t) && !isTrialRecord(t)),
      att: (state.att || []).filter((a) => !isDeleted(a) && !isTrialRecord(a) && extractDateKey(a) === dk),
      manual: (state.manual || []).filter((b) => !isDeleted(b) && !isTrialRecord(b) && extractDateKey(b) === dk),
      unlock: (state.unlockRequests || []).filter((r) => !isDeleted(r) && extractDateKey(r) === dk),
    };
  } else {
    if (forceReload) delete aiUiState.snapshotCache[`store_${mk}`];
    storeData = await fetchMonthStoreDataForAi(mk);
  }

  let kasSummary = null;
  if (aiUiState.includeKas) {
    const kasRaw = await fetchKasPribadiSnapshotForAi(periodMode, dk, mk, forceReload);
    kasSummary = summarizeKasData(kasRaw, periodMode, dk, mk);
  }

  // Agregasi Toko & Produk
  const settledTx = (storeData.tx || []).filter((t) => !isAdminDigitalUnsettled(t));
  let totalOmzet = 0;
  let cashOmzet = 0;
  let qrisOmzet = 0;
  let ppobOmzet = 0;
  let ppobProfit = 0;
  let tokoOmzet = 0;
  let tokoTrxCount = 0;
  let ppobTrxCount = 0;
  const productCounts = {};
  const hourBuckets = {};
  const staffMap = {};

  const staffUsers = realActiveUsers().filter((u) => String(u.role || "").toLowerCase() !== "admin");
  for (const u of staffUsers) {
    const uname = cleanUser(u.username);
    staffMap[uname] = {
      username: uname,
      nama: u.name || uname,
      role: u.role || "staff",
      omzet: 0,
      trx: 0,
      cash: 0,
      qris: 0,
      bonusTrx: 0,
      bonusManual: 0,
      hadirHariSet: new Set(),
      unlockMintaIzin: 0,
      produkMap: {},
      selisihLaci: Number(kasSummary?._auditByStaff?.[uname] || 0),
    };
  }

  for (const t of settledTx) {
    const amt = adminSettledTxAmount(t);
    const isDigital = isAdminPpobTx(t) || isAdminZidStoreTx(t);
    const isQris = txPaymentMethod(t) === "qris_transfer" || t.isNonCashPayment === true;
    totalOmzet += amt;
    if (isQris) qrisOmzet += amt;
    else cashOmzet += amt;

    if (isDigital) {
      ppobTrxCount += 1;
      ppobOmzet += amt;
      const p = Number(t.profit ?? Math.max(0, amt - Number(t.price_modal || t.modal || 0)));
      if (Number.isFinite(p) && p > 0) ppobProfit += p;
    } else {
      tokoTrxCount += 1;
      tokoOmzet += amt;
    }

    const bucket = jakartaHourBucket(t.createdAtMs || t.updatedAtMs);
    if (bucket) {
      if (!hourBuckets[bucket]) hourBuckets[bucket] = { trx: 0, omzet: 0 };
      hourBuckets[bucket].trx += 1;
      hourBuckets[bucket].omzet += amt;
    }

    const parsedItems = parseNoteItems(t.note);
    for (const it of parsedItems) {
      const keyName = it.name;
      productCounts[keyName] = (productCounts[keyName] || 0) + it.qty;
    }

    const uname = cleanUser(t.user);
    if (uname && staffMap[uname]) {
      const s = staffMap[uname];
      s.omzet += amt;
      s.trx += 1;
      if (isQris) s.qris += amt;
      else s.cash += amt;
      s.bonusTrx += txBonusAmount(t);
      for (const it of parsedItems) {
        s.produkMap[it.name] = (s.produkMap[it.name] || 0) + it.qty;
      }
    }
  }

  for (const a of storeData.att || []) {
    const uname = cleanUser(a.user || a.username);
    const d = extractDateKey(a);
    if (uname && d && staffMap[uname]) staffMap[uname].hadirHariSet.add(d);
  }

  let totalBonusManual = 0;
  let totalBonusDiambil = 0;
  for (const b of storeData.manual || []) {
    if (isBonusWithdrawalRow(b)) {
      totalBonusDiambil += bonusWithdrawalAmount(b);
      continue;
    }
    const amt = Number(b.amount || 0);
    totalBonusManual += amt;
    const uname = cleanUser(b.user);
    if (uname && staffMap[uname]) staffMap[uname].bonusManual += amt;
  }

  for (const u of storeData.unlock || []) {
    const uname = cleanUser(u.user || u.username);
    if (uname && staffMap[uname]) staffMap[uname].unlockMintaIzin += 1;
  }

  const catalogNames = (state.adminProducts || []).map((p) => String(p.nama_produk || "").trim()).filter(Boolean);
  const soldLower = new Set(Object.keys(productCounts).map((n) => n.toLowerCase()));
  const unsoldProducts = catalogNames.filter((name) => {
    const low = name.toLowerCase();
    for (const s of soldLower) {
      if (s.includes(low) || low.includes(s)) return false;
    }
    return true;
  }).slice(0, 15);

  const topProducts = Object.entries(productCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([nama, qty]) => ({ nama, qty }));

  const slowProducts = Object.entries(productCounts)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 8)
    .map(([nama, qty]) => ({ nama, qty }));

  const polaJam = Object.entries(hourBuckets)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([jam, v]) => ({ jam, trx: v.trx, omzet: Math.round(v.omzet) }));

  const totalBonusSemua = Object.values(staffMap).reduce((s, r) => s + r.bonusTrx, 0) + totalBonusManual;

  const raporStaff = Object.values(staffMap)
    .map((s) => ({
      nama: s.nama,
      role: s.role,
      hadir_hari: s.hadirHariSet.size,
      transaksi: s.trx,
      omzet: Math.round(s.omzet),
      rata_rata_per_struk: s.trx ? Math.round(s.omzet / s.trx) : 0,
      cash: Math.round(s.cash),
      qris: Math.round(s.qris),
      total_bonus: Math.round(s.bonusTrx + s.bonusManual),
      minta_unlock_absen: s.unlockMintaIzin,
      selisih_laci: Math.round(s.selisihLaci),
      top_produk_dijual: Object.entries(s.produkMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([n, q]) => `${n} (${q})`),
    }))
    .sort((a, b) => b.omzet - a.omzet);

  const opsToko = kasSummary?.keuangan_toko_kas_fisik?.operasional_toko_total || 0;
  const selisihMinus = kasSummary?.keuangan_toko_kas_fisik?.audit_selisih_laci?.total_selisih_minus || 0;
  const estimasiBebanToko = Math.round(opsToko + totalBonusSemua + selisihMinus);

  const onlineOrders = (state.onlineOrders || []).filter((o) => {
    const dt = String(o.created_at || "").slice(0, 10);
    return periodMode === "today" ? dt === dk : dt.slice(0, 7) === mk;
  });

  const payload = {
    periode: periodMode === "today" ? `Hari ini (${dk})` : `Bulan ${mk}`,
    sumber_data_toko: storeData.source,
    ringkasan_toko: aiUiState.includeToko
      ? {
          total_omzet: Math.round(totalOmzet),
          jumlah_transaksi: settledTx.length,
          rata_rata_nilai_struk: settledTx.length ? Math.round(totalOmzet / settledTx.length) : 0,
          omzet_toko_hijab: Math.round(tokoOmzet),
          trx_toko_hijab: tokoTrxCount,
          omzet_digital_ppob_zidstore: Math.round(ppobOmzet),
          estimasi_profit_digital: Math.round(ppobProfit),
          trx_digital: ppobTrxCount,
          pembayaran_cash: Math.round(cashOmzet),
          pembayaran_qris_transfer: Math.round(qrisOmzet),
          online_orders_periode: onlineOrders.length,
          beban_bonus_dan_gaji_staff: Math.round(totalBonusSemua),
          bonus_sudah_diambil: Math.round(totalBonusDiambil),
          estimasi_total_biaya_operasional_plus_sdm: estimasiBebanToko,
          rasio_biaya_terhadap_omzet_persen: totalOmzet > 0 ? Number(((estimasiBebanToko / totalOmzet) * 100).toFixed(1)) : 0,
          top_produk_terjual: topProducts,
          produk_terjual_paling_sedikit: slowProducts,
          produk_katalog_belum_tercatat_terjual: unsoldProducts,
          pola_jam_transaksi: polaJam,
        }
      : { info: "Tidak disertakan oleh Owner" },
    kas_fisik_dan_kas_pribadi: kasSummary
      ? {
          sumberData: kasSummary.sumberData,
          keuangan_toko_kas_fisik: kasSummary.keuangan_toko_kas_fisik,
          keuangan_pribadi_owner: kasSummary.keuangan_pribadi_owner,
        }
      : { info: "Tidak disertakan oleh Owner" },
    evaluasi_tim_staff: aiUiState.includeStaff ? raporStaff : { info: "Tidak disertakan oleh Owner" },
  };

  return payload;
}

async function fetchStoreContextFromServer(force = false) {
  const monthKey = aiUiState.periodMode === "month"
    ? String(aiUiState.selectedMonth || ctx.monthKey()).slice(0, 7)
    : ctx.monthKey();
  if (aiUiState.storeContextLoading) return;
  if (!force && aiUiState.storeContextAttemptedMonth === monthKey) return;
  aiUiState.storeContextLoading = true;
  aiUiState.storeContextAttemptedMonth = monthKey;
  try {
    const res = await fetch(`${ctx.ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/ai-store-context`, {
      method: "POST",
      headers: ctx.adminAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ monthKey }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok) {
      aiUiState.storeContext = {
        todayKey: data.todayKey || ctx.dateKey(),
        weather: data.weather || null,
        holidays: data.holidays || null,
        bmkg: data.bmkg || null,
      };
      aiUiState.storeContextMonth = monthKey;
    }
  } catch {
  } finally {
    aiUiState.storeContextLoading = false;
    if (ctx.state.page === "aiAdvisor") ctx.render();
  }
}

function buildStoreContextStripHtml() {
  const sc = aiUiState.storeContext;
  if (!sc) {
    return aiUiState.storeContextLoading
      ? `<div class="meta" style="margin-top:8px;font-size:11px"><i class="fas fa-cloud-sun"></i> Memuat info cuaca toko, BMKG &amp; hari libur...</div>`
      : "";
  }
  const w = sc.weather;
  const h = sc.holidays;
  const b = sc.bmkg;
  const parts = [];

  if (b?.prakiraan?.terdekat || b?.prakiraan?.hari_ini) {
    const bp = b.prakiraan.terdekat || b.prakiraan.hari_ini;
    const besok = b.prakiraan.besok ? ` · Besok: ${b.prakiraan.besok.kondisi}` : "";
    parts.push(
      `<span class="chip" style="background:#005caa;color:#ffffff;border:1px solid #004b8d;text-transform:none;font-size:10.5px;font-weight:800"><i class="fas fa-cloud-sun"></i> BMKG ${ctx.esc(b.prakiraan.wilayah || "Cicurug")}: ${ctx.esc(bp.kondisi || "-")}${bp.suhu_c != null ? ` ${bp.suhu_c}°C` : ""}${ctx.esc(besok)}</span>`
    );
  }

  if (w?.saat_ini || w?.hari_ini) {
    const curKondisi = w.saat_ini?.kondisi || w.hari_ini?.kondisi || "-";
    const suhu = w.saat_ini?.suhu_c ?? w.hari_ini?.suhu_max_c;
    const hujan = w.hari_ini?.hujan_mm;
    const kemarin = w.kemarin ? ` · Kemarin ${w.kemarin.kondisi} (${w.kemarin.hujan_mm} mm)` : "";
    const heavy = Number(w.ringkasan_bulan_ini?.hari_hujan_deras || 0);
    const heavyText = heavy > 0 ? ` · ${heavy} hr hujan deras` : "";
    parts.push(
      `<span class="chip" style="background:rgba(14,165,233,.12);color:#0369a1;border:1px solid rgba(14,165,233,.25);text-transform:none;font-size:10.5px"><i class="fas fa-cloud-sun-rain"></i> Riwayat: ${ctx.esc(curKondisi)}${suhu != null ? ` ${suhu}°C` : ""}${hujan != null ? ` · Hujan ${hujan}mm` : ""}${ctx.esc(kemarin)}${ctx.esc(heavyText)}</span>`
    );
  }

  if (b?.gempa?.magnitude) {
    parts.push(
      `<span class="chip" style="background:rgba(245,158,11,.12);color:#b45309;border:1px solid rgba(245,158,11,.28);text-transform:none;font-size:10.5px"><i class="fas fa-wave-square"></i> Gempa BMKG: ${ctx.esc(b.gempa.magnitude)} SR · ${ctx.esc(b.gempa.wilayah || "")} (${ctx.esc(b.gempa.jam || "")})</span>`
    );
  }

  if (h) {
    if (h.hari_ini_libur) {
      parts.push(
        `<span class="chip" style="background:#dc2626;color:#ffffff;border:1px solid #b91c1c;text-transform:none;font-size:10.5px;font-weight:800"><i class="fas fa-calendar-day"></i> Libur Hari Ini: ${ctx.esc(h.hari_ini_libur.nama)}</span>`
      );
    } else if (Array.isArray(h.libur_bulan_ini) && h.libur_bulan_ini.length) {
      const listTxt = h.libur_bulan_ini.map((x) => `${x.tanggal.slice(8)}/${x.tanggal.slice(5, 7)} ${x.nama}`).slice(0, 3).join(", ");
      parts.push(
        `<span class="chip" style="background:#dc2626;color:#ffffff;border:1px solid #b91c1c;text-transform:none;font-size:10.5px;font-weight:800"><i class="fas fa-calendar-days"></i> Libur Bln Ini: ${ctx.esc(listTxt)}</span>`
      );
    } else if (Array.isArray(h.libur_terdekat) && h.libur_terdekat.length) {
      const nxt = h.libur_terdekat[0];
      parts.push(
        `<span class="chip" style="background:#dc2626;color:#ffffff;border:1px solid #b91c1c;text-transform:none;font-size:10.5px;font-weight:800"><i class="fas fa-calendar"></i> Libur Terdekat: ${ctx.esc(nxt.tanggal)} (${ctx.esc(nxt.nama)})</span>`
      );
    }
  }

  if (!parts.length) return "";
  return `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${parts.join("")}</div>`;
}

async function fetchAiSettingsFromServer(silent = true) {
  if (aiUiState.settingsLoading) return;
  aiUiState.settingsLoading = true;
  try {
    const res = await fetch(`${ctx.ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/ai-settings`, {
      method: "POST",
      headers: ctx.adminAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ action: "get" }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) throw new Error(data?.error || "Gagal memuat pengaturan AI");
    aiUiState.settings = data.settings;
    aiUiState.settingsLoaded = true;
    if (!aiUiState.editingProfileId && data.settings?.profiles?.length) {
      aiUiState.editingProfileId = data.settings.ownerProfileId || data.settings.profiles[0].id;
    }
  } catch (e) {
    if (!silent) ctx.toast(e.message || "Gagal memuat pengaturan AI", true);
  } finally {
    aiUiState.settingsLoading = false;
    if (ctx.state.page === "aiAdvisor") ctx.render();
  }
}

async function runOwnerAiAnalysis(question = "", forceReloadData = false) {
  if (aiUiState.busy) return;
  if (!aiUiState.selectedMonth) aiUiState.selectedMonth = ctx.monthKey();

  aiUiState.busy = true;
  aiUiState.errorMsg = "";
  aiUiState.statusMsg = forceReloadData ? "Menarik ulang data 3 aplikasi..." : "Menyiapkan ringkasan data 3 aplikasi...";
  ctx.render();

  try {
    const snapshot = await buildAdminThreeAppSnapshot(forceReloadData);
    aiUiState.lastSnapshotSummary = {
      periode: snapshot.periode,
      omzet: snapshot.ringkasan_toko?.total_omzet || 0,
      trx: snapshot.ringkasan_toko?.jumlah_transaksi || 0,
      ops: snapshot.kas_fisik_dan_kas_pribadi?.keuangan_toko_kas_fisik?.operasional_toko_total || 0,
      pribadi: snapshot.kas_fisik_dan_kas_pribadi?.keuangan_pribadi_owner?.pengeluaran_pribadi_periode || 0,
      staffCount: Array.isArray(snapshot.evaluasi_tim_staff) ? snapshot.evaluasi_tim_staff.length : 0,
    };

    aiUiState.statusMsg = "AI sedang menganalisa data bisnis kamu...";
    ctx.render();

    const cleanQ = String(question || "").trim();
    const res = await fetch(`${ctx.ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/ai-owner-analyze`, {
      method: "POST",
      headers: ctx.adminAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        snapshot,
        question: cleanQ,
        history: cleanQ ? aiUiState.chatHistory : [],
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || "Gagal mendapatkan analisa AI");
    }

    if (cleanQ) {
      aiUiState.chatHistory.push({ role: "user", content: cleanQ });
      aiUiState.chatHistory.push({ role: "assistant", content: data.answer });
      if (aiUiState.chatHistory.length > 10) aiUiState.chatHistory = aiUiState.chatHistory.slice(-10);
    } else {
      aiUiState.lastAnswer = data.answer;
      aiUiState.chatHistory = [];
    }

    aiUiState.lastMeta = {
      provider: data.provider,
      model: data.model,
      profileName: data.profileName,
      usedFallback: data.usedFallback,
      generatedAtMs: data.generatedAtMs || Date.now(),
    };
    if (data.storeContext) {
      aiUiState.storeContext = {
        todayKey: ctx.dateKey(),
        weather: data.storeContext.weather || null,
        holidays: data.storeContext.holidays || null,
        bmkg: data.storeContext.bmkg || null,
      };
      aiUiState.storeContextMonth = snapshot.periode?.bulan || ctx.monthKey();
      aiUiState.storeContextAttemptedMonth = aiUiState.storeContextMonth;
    }
    savePersistedAiCache();
  } catch (e) {
    aiUiState.errorMsg = e?.message || "Gagal memproses AI";
    ctx.toast(aiUiState.errorMsg, true);
  } finally {
    aiUiState.busy = false;
    aiUiState.statusMsg = "";
    ctx.render();
  }
}

function renderAiAdvisorPage() {
  if (!aiUiState.selectedMonth) aiUiState.selectedMonth = ctx.monthKey();
  if (!aiUiState.settingsLoaded && !aiUiState.settingsLoading) {
    fetchAiSettingsFromServer(true);
  }
  const activeMonth = aiUiState.periodMode === "month" ? aiUiState.selectedMonth : ctx.monthKey();
  if (!aiUiState.storeContextLoading && aiUiState.storeContextAttemptedMonth !== activeMonth) {
    fetchStoreContextFromServer(false);
  }

  const s = aiUiState.settings;
  const activeOwnerProfile = s?.profiles?.find((p) => p.id === s.ownerProfileId) || s?.profiles?.[0];
  const aiReady = Boolean(activeOwnerProfile?.ready);
  const activeBadge = activeOwnerProfile
    ? `<span class="chip ${aiReady ? "ok" : "warn"}">${ctx.esc(activeOwnerProfile.providerLabel)} • ${ctx.esc(activeOwnerProfile.model)}${aiReady ? "" : " (Key belum diisi)"}</span>`
    : `<span class="chip warn">Belum dimuat</span>`;

  const staffScopeText = !s
    ? ""
    : !s.staffEnabled
      ? "OFF"
      : s.staffAccessScope === "selected"
        ? `ON (${(s.allowedStaffUsernames || []).length} staff • ${s.staffDailyLimit}x/hr)`
        : `ON (Semua staff • ${s.staffDailyLimit}x/hr)`;
  const staffBadge = s
    ? `<span class="chip ${s.staffEnabled ? "ok" : "warn"}">AI Staff: ${ctx.esc(staffScopeText)}</span>`
    : "";

  const sum = aiUiState.lastSnapshotSummary;
  const meta = aiUiState.lastMeta;
  const timeText = meta?.generatedAtMs
    ? new Date(meta.generatedAtMs).toLocaleString("id-ID", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "short" })
    : "";

  const chatHtml = (aiUiState.chatHistory || []).length
    ? `<div class="card pad mb" style="border-radius:18px">
        <div class="row" style="justify-content:space-between;margin-bottom:8px">
          <div class="title" style="font-size:14px"><i class="fas fa-comments" style="color:var(--primary)"></i> Diskusi Lanjutan</div>
          <button class="btn" style="padding:4px 10px;font-size:11px;min-height:28px" onclick="clearOwnerAiChat()">Bersihkan Chat</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${aiUiState.chatHistory
            .map((m) =>
              m.role === "user"
                ? `<div style="align-self:flex-end;max-width:88%;background:var(--primary);color:#fff;padding:9px 12px;border-radius:14px 14px 4px 14px;font-size:12.5px;font-weight:600">${ctx.esc(m.content)}</div>`
                : `<div style="align-self:flex-start;width:100%;background:var(--surface-inset);border:1px solid var(--line);padding:11px 13px;border-radius:14px 14px 14px 4px;font-size:12.8px">${formatSimpleMarkdown(m.content)}</div>`
            )
            .join("")}
        </div>
      </div>`
    : "";

  const resultHtml = aiUiState.lastAnswer
    ? `<div class="card pad mb" style="border-radius:18px">
        <div class="row" style="justify-content:space-between;align-items:flex-start;margin-bottom:8px">
          <div>
            <div class="title" style="font-size:15px"><i class="fas fa-sparkles" style="color:var(--primary)"></i> Hasil Evaluasi AI (Berbasis Data)</div>
            <div class="meta">${meta ? `${ctx.esc(meta.profileName || meta.provider)} (${ctx.esc(meta.model)})${meta.usedFallback ? " • Cadangan" : ""} • ${timeText}` : ""}</div>
          </div>
          <button class="btn" style="padding:5px 10px;font-size:11px;min-height:30px" onclick="copyOwnerAiAnswer()"><i class="fas fa-copy"></i> Salin</button>
        </div>
        ${sum ? `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:10px;padding:8px;border-radius:12px;background:var(--surface-inset)">
          <div><div class="tiny">Omzet</div><div class="num" style="font-weight:800;font-size:12px">${ctx.rp(sum.omzet)}</div></div>
          <div><div class="tiny">Ops Toko</div><div class="num" style="font-weight:800;font-size:12px">${ctx.rp(sum.ops)}</div></div>
          <div><div class="tiny">Kas Pribadi</div><div class="num" style="font-weight:800;font-size:12px">${ctx.rp(sum.pribadi)}</div></div>
        </div>` : ""}
        <div style="font-size:13px">${formatSimpleMarkdown(aiUiState.lastAnswer)}</div>
      </div>`
    : `<div class="card pad mb" style="text-align:center;padding:24px 16px;border-radius:18px">
        <div style="width:48px;height:48px;border-radius:14px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;font-size:22px;margin:0 auto 10px"><i class="fas fa-robot"></i></div>
        <div class="title" style="margin-bottom:4px">Siap Evaluasi Toko &amp; Kas Pribadi</div>
        <div class="meta" style="max-width:320px;margin:0 auto">Klik tombol <b>Jalankan Evaluasi Lengkap</b> di atas untuk membaca ringkasan 3 aplikasi dan menyusun strategi menaikkan penjualan.</div>
      </div>`;

  const quickPrompts = [
    "Buat rencana naikkan omzet 20% minggu ini",
    "Mana pengeluaran paling boros di toko & kas pribadi?",
    "Buat pesan briefing pagi WA untuk tim staff",
    "Evaluasi produk yang paling macet & ide bundling",
  ];

  return `<div class="wrap">
    ${ctx.header("AI Konsultan", "Analisa 3 aplikasi berbasis data nyata")}
    <div class="card pad mb" style="border-radius:18px">
      <div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px">
        <div style="display:flex;flex-wrap:wrap;gap:6px">${activeBadge}${staffBadge}</div>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button class="btn" style="padding:6px 11px;font-size:11.5px;min-height:32px" onclick="openAiStaffAccessSheet()"><i class="fas fa-user-shield"></i> Izin AI Staff</button>
          <button class="btn" style="padding:6px 11px;font-size:11.5px;min-height:32px" onclick="openAiSettingsModal()"><i class="fas fa-sliders"></i> Ganti API &amp; Pengaturan</button>
        </div>
      </div>
      ${buildStoreContextStripHtml()}
      <div class="sep"></div>
      <div class="grid2 mb" style="gap:8px">
        <button class="btn ${aiUiState.periodMode === "today" ? "primary" : ""}" onclick="setAiPeriodMode('today')">Hari Ini (${ctx.dateKey().slice(5)})</button>
        <button class="btn ${aiUiState.periodMode === "month" ? "primary" : ""}" onclick="setAiPeriodMode('month')">Per Bulan</button>
      </div>
      ${aiUiState.periodMode === "month" ? `<div class="mb"><input type="month" class="input" value="${ctx.esc(aiUiState.selectedMonth)}" onchange="setAiSelectedMonth(this.value)"></div>` : ""}
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px;font-size:12px;font-weight:700">
        <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer"><input type="checkbox" ${aiUiState.includeToko ? "checked" : ""} onchange="toggleAiScope('includeToko',this.checked)"> Toko &amp; Produk</label>
        <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer"><input type="checkbox" ${aiUiState.includeKas ? "checked" : ""} onchange="toggleAiScope('includeKas',this.checked)"> Kas Pribadi</label>
        <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer"><input type="checkbox" ${aiUiState.includeStaff ? "checked" : ""} onchange="toggleAiScope('includeStaff',this.checked)"> Rapor Staff</label>
      </div>
      <div class="row" style="gap:8px">
        <button class="btn primary grow" ${aiUiState.busy ? "disabled" : ""} onclick="runOwnerAiAnalysis('',false)">
          <i class="fas ${aiUiState.busy ? "fa-circle-notch fa-spin" : "fa-wand-magic-sparkles"}"></i>
          ${aiUiState.busy ? "Menganalisa..." : "Jalankan Evaluasi Lengkap"}
        </button>
        <button class="btn" title="Tarik ulang data terbaru dari Supabase" ${aiUiState.busy ? "disabled" : ""} onclick="runOwnerAiAnalysis('',true)"><i class="fas fa-rotate"></i></button>
      </div>
      ${aiUiState.statusMsg ? `<div class="meta" style="margin-top:8px;color:var(--primary);font-weight:700"><i class="fas fa-spinner fa-spin"></i> ${ctx.esc(aiUiState.statusMsg)}</div>` : ""}
      ${aiUiState.errorMsg ? `<div class="meta" style="margin-top:8px;color:var(--danger);font-weight:700"><i class="fas fa-triangle-exclamation"></i> ${ctx.esc(aiUiState.errorMsg)}</div>` : ""}
    </div>

    ${resultHtml}
    ${chatHtml}

    <div class="card pad mb" style="border-radius:18px">
      <div class="title" style="font-size:13.5px;margin-bottom:8px"><i class="fas fa-paper-plane" style="color:var(--primary)"></i> Tanya Lanjutan Berdasarkan Data</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
        ${quickPrompts
          .map((q) => `<button type="button" class="btn" style="padding:5px 9px;font-size:11px;min-height:28px;border-radius:999px" ${aiUiState.busy ? "disabled" : ""} onclick="askOwnerQuickPrompt('${ctx.esc(q)}')">${ctx.esc(q)}</button>`)
          .join("")}
      </div>
      <div class="row" style="gap:8px;align-items:stretch">
        <input id="ownerAiChatInput" class="input" style="margin:0;flex:1" placeholder="Tanya strategi jualan, pos boros, atau staff..." onkeydown="if(event.key==='Enter'){event.preventDefault();submitOwnerAiQuestion();}">
        <button class="btn primary" ${aiUiState.busy ? "disabled" : ""} onclick="submitOwnerAiQuestion()"><i class="fas fa-paper-plane"></i></button>
      </div>
    </div>

    <button class="btn full" onclick="go('home')"><i class="fas fa-arrow-left"></i> Kembali ke Home</button>
  </div>`;
}

function detectAiProviderFromKey(rawKey) {
  const k = String(rawKey || "").trim();
  if (!k) return { provider: "", ambiguous: false };
  if (/^AIza[0-9A-Za-z_-]{10,}/.test(k)) return { provider: "gemini", ambiguous: false };
  if (/^gsk_[0-9A-Za-z_-]{10,}/.test(k)) return { provider: "groq", ambiguous: false };
  if (/^(sk-or-v1-|or-v1-)[0-9A-Za-z_-]{8,}/.test(k)) return { provider: "openrouter", ambiguous: false };
  if (/^sk-proj-[0-9A-Za-z_-]{10,}/.test(k)) return { provider: "openai", ambiguous: false };
  if (/^sk-[0-9A-Za-z_-]{12,}/.test(k)) return { provider: "", ambiguous: true };
  return { provider: "", ambiguous: false };
}

function renderAiModelChipsHtml(providerId, selectedModel) {
  const presetObj = DEFAULT_PROVIDER_PRESETS.find((x) => x.id === providerId) || DEFAULT_PROVIDER_PRESETS[0];
  const chipModels = [...new Set([...(presetObj.models || []), ...(aiUiState.liveModels || [])])].slice(0, 40);
  return `${chipModels
    .map(
      (m) =>
        `<button type="button" class="btn" style="padding:3px 8px;font-size:10.5px;min-height:24px;border-radius:999px;${
          selectedModel === m ? "background:var(--primary);color:#fff;border-color:var(--primary)" : ""
        }" onclick="pickAiModelSuggestion('${ctx.esc(m)}')">${ctx.esc(m)}</button>`
    )
    .join("")}<button type="button" class="btn" style="padding:3px 8px;font-size:10.5px;min-height:24px;border-radius:999px" onclick="fetchLiveAiModels()"><i class="fas fa-list"></i> Cek Model Live</button>`;
}

function buildAiSettingsModalBody() {
  const s = aiUiState.settings || {
    profiles: [{ id: "default_gemini", name: "Google Gemini (Default)", provider: "gemini", model: "gemini-3.5-flash-lite", ready: false }],
    ownerProfileId: "default_gemini",
    staffProfileId: "",
    fallbackProfileId: "",
    staffEnabled: true,
    staffMode: "hybrid",
    staffDailyLimit: 3,
    ownerDirective: "",
    envSecretStatus: {},
  };

  const profiles = s.profiles || [];
  const editing = profiles.find((p) => p.id === aiUiState.editingProfileId) || profiles[0];
  const presetObj = DEFAULT_PROVIDER_PRESETS.find((x) => x.id === editing?.provider) || DEFAULT_PROVIDER_PRESETS[0];
  const testRes = aiUiState.testResult;
  const keyStatusLabel = editing?.draftApiKey
    ? `Siap diuji/simpan: ${ctx.esc(editing.maskedKey || "Key baru terisi")}`
    : editing?.hasKvKey
      ? `Tersimpan di server${editing.maskedKey ? ": " + ctx.esc(editing.maskedKey) : ""}`
      : editing?.hasEnvKey
        ? `Pakai Secret Edge: ${ctx.esc(presetObj.envKey)}`
        : "Belum diisi";

  return `<div id="aiSettingsModalBody">
    <div class="card pad mb" style="box-shadow:none;background:var(--surface-inset)">
      <div class="tiny">Profil API AI Tersimpan</div>
      <div class="meta" style="margin:3px 0 8px">Tempel API Key (AIza / gsk_ / sk-or) — provider &amp; model bawaan otomatis menyesuaikan, atau pilih manual.</div>
      <div class="row" style="gap:6px;margin-bottom:8px">
        <select id="aiEditProfileSelect" class="input" style="margin:0;flex:1" onchange="selectEditingAiProfile(this.value)">
          ${profiles.map((p) => `<option value="${ctx.esc(p.id)}" ${p.id === editing?.id ? "selected" : ""}>${ctx.esc(p.name)} (${ctx.esc(p.provider)})${p.ready ? " ✓" : " !"}</option>`).join("")}
        </select>
        <button type="button" class="btn green" style="padding:8px 10px" onclick="addNewAiProfileDraft()"><i class="fas fa-plus"></i></button>
        ${profiles.length > 1 ? `<button type="button" class="btn red" style="padding:8px 10px" onclick="deleteEditingAiProfile()"><i class="fas fa-trash"></i></button>` : ""}
      </div>

      <label class="tiny">Nama Profil</label>
      <input id="aiProfName" class="input mb" value="${ctx.esc(editing?.name || "")}" placeholder="Contoh: Gemini Pro Utama">

      <div class="grid2 mb" style="gap:8px">
        <div>
          <label class="tiny">Provider</label>
          <select id="aiProfProvider" class="input" style="margin:0" onchange="onAiProviderPresetChanged(this.value)">
            ${DEFAULT_PROVIDER_PRESETS.map((pr) => `<option value="${pr.id}" ${pr.id === editing?.provider ? "selected" : ""}>${ctx.esc(pr.label)}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="tiny">Nama Model</label>
          <input id="aiProfModel" class="input" style="margin:0" value="${ctx.esc(editing?.model || presetObj.defaultModel)}" placeholder="${ctx.esc(presetObj.defaultModel)}">
        </div>
      </div>

      <div id="aiModelChipsWrap" style="display:flex;flex-wrap:wrap;gap:5px;margin:-2px 0 8px">
        ${renderAiModelChipsHtml(editing?.provider || "gemini", editing?.model || presetObj.defaultModel)}
      </div>

      <div id="aiProfBaseUrlWrap" style="${editing?.provider === "custom" ? "" : "display:none;"}margin-bottom:8px">
        <label class="tiny">Custom Base URL (OpenAI-Compatible)</label>
        <input id="aiProfBaseUrl" class="input" style="margin:0" value="${ctx.esc(editing?.baseUrl || "")}" placeholder="https://domain.com/v1/chat/completions">
      </div>

      <label class="tiny">API Key (${keyStatusLabel})</label>
      <input id="aiProfApiKey" type="password" class="input" style="margin:4px 0 6px" value="${ctx.esc(editing?.draftApiKey || "")}" oninput="onAiApiKeyChanged(this.value)" placeholder="${editing?.hasKvKey ? "Biarkan kosong jika tidak ingin mengganti key" : "Tempel API Key di sini (otomatis deteksi Gemini/Groq/OpenRouter)"}">
      <div id="aiKeyDetectNote" class="meta" style="margin:-2px 0 6px;color:var(--primary);font-weight:700;${aiUiState.detectNote ? "" : "display:none;"}">${ctx.esc(aiUiState.detectNote || "")}</div>
      <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px">
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;cursor:pointer">
          <input id="aiProfClearKey" type="checkbox" ${editing?.clearApiKey ? "checked" : ""}> <span>Hapus key di admin (pakai Secret Edge jika ada)</span>
        </label>
        <button type="button" class="btn amber" style="padding:6px 10px;font-size:11.5px;min-height:32px" onclick="testCurrentAiProfile()"><i class="fas fa-bolt"></i> Tes Koneksi</button>
      </div>
      ${testRes ? `<div class="meta" style="margin-top:8px;font-weight:700;color:${testRes.ok ? "var(--success)" : "var(--danger)"}">${ctx.esc(testRes.message)}</div>` : ""}
    </div>

    <div class="card pad mb" style="box-shadow:none">
      <div class="tiny" style="margin-bottom:6px">Routing API Aktif</div>
      <label class="tiny">AI Aktif untuk Owner (Admin Only)</label>
      <select id="aiOwnerProfileSelect" class="input mb">
        ${profiles.map((p) => `<option value="${ctx.esc(p.id)}" ${p.id === s.ownerProfileId ? "selected" : ""}>${ctx.esc(p.name)} (${ctx.esc(p.model)})</option>`).join("")}
      </select>

      <label class="tiny">AI Aktif untuk Aplikasi Staff</label>
      <select id="aiStaffProfileSelect" class="input mb">
        <option value="" ${!s.staffProfileId ? "selected" : ""}>Ikuti AI Owner</option>
        ${profiles.map((p) => `<option value="${ctx.esc(p.id)}" ${p.id === s.staffProfileId ? "selected" : ""}>${ctx.esc(p.name)} (${ctx.esc(p.model)})</option>`).join("")}
      </select>

      <label class="tiny">API Cadangan (Auto-Fallback jika Limit 429)</label>
      <select id="aiFallbackProfileSelect" class="input" style="margin:0">
        <option value="" ${!s.fallbackProfileId ? "selected" : ""}>Tidak pakai cadangan</option>
        ${profiles.map((p) => `<option value="${ctx.esc(p.id)}" ${p.id === s.fallbackProfileId ? "selected" : ""}>${ctx.esc(p.name)} (${ctx.esc(p.model)})</option>`).join("")}
      </select>
    </div>

    <div class="card pad mb" style="box-shadow:none">
      <div class="tiny" style="margin-bottom:6px">Kontrol AI di Aplikasi Staff</div>
      <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;margin-bottom:10px;cursor:pointer">
        <input id="aiStaffEnabledCheck" type="checkbox" ${s.staffEnabled !== false ? "checked" : ""}>
        <span>Aktifkan AI Coach di Aplikasi Kasir Staff</span>
      </label>
      <div class="grid2 mb" style="gap:8px">
        <div>
          <label class="tiny">Mode Evaluasi Staff</label>
          <select id="aiStaffModeSelect" class="input" style="margin:0">
            <option value="hybrid" ${s.staffMode !== "manual" ? "selected" : ""}>Hybrid (Auto Harian + Manual)</option>
            <option value="manual" ${s.staffMode === "manual" ? "selected" : ""}>Manual Saja</option>
          </select>
        </div>
        <div>
          <label class="tiny">Batas Tanya Manual/Hari</label>
          <input id="aiStaffLimitInput" type="number" min="1" max="30" class="input" style="margin:0" value="${Number(s.staffDailyLimit || 3)}">
        </div>
      </div>
      <label class="tiny">Arahan Fokus Bisnis untuk AI (Opsional)</label>
      <textarea id="aiOwnerDirectiveInput" class="input" rows="2" style="margin:0 0 8px;resize:vertical" placeholder="Contoh: Bulan ini fokus dorong produk gamis syari dan tingkatkan transaksi QRIS.">${ctx.esc(s.ownerDirective || "")}</textarea>
      <button type="button" class="btn full" style="font-size:12px" onclick="openAiStaffAccessSheet()"><i class="fas fa-user-shield"></i> Atur Staff yang Diizinkan (${s.staffAccessScope === "selected" ? `${(s.allowedStaffUsernames || []).length} dipilih` : "Semua Staff"})</button>
    </div>
  </div>`;
}

function getAllActiveStaffForAiAccess() {
  return (ctx.realActiveUsers ? ctx.realActiveUsers() : ctx.state.users || [])
    .filter((u) => String(u.role || "").toLowerCase() !== "admin")
    .sort((a, b) => String(a.name || a.username).localeCompare(String(b.name || b.username)));
}

function buildAiStaffAccessSheetBody() {
  const s = aiUiState.settings || { staffEnabled: true, staffAccessScope: "all", allowedStaffUsernames: [] };
  const isGlobalOn = s.staffEnabled !== false;
  const scope = s.staffAccessScope === "selected" ? "selected" : "all";
  const allowedSet = new Set((s.allowedStaffUsernames || []).map((u) => ctx.cleanUser(u)));
  const staffList = getAllActiveStaffForAiAccess();

  const rowsHtml = staffList.length
    ? staffList
        .map((u) => {
          const uname = ctx.cleanUser(u.username);
          const has = isGlobalOn && (scope === "all" || allowedSet.has(uname));
          return `<div style="display:flex;align-items:center;justify-content:space-between;background:var(--surface-inset);border:1.5px solid var(--line);border-radius:14px;padding:10px 12px;gap:10px;">
            <div style="min-width:0;flex:1">
              <div style="font-size:13px;font-weight:800;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                <span>${ctx.esc(u.name || uname)}</span>
                <span class="chip ${has ? "ok" : "warn"}" style="font-size:9.5px;padding:2px 6px">${has ? "AI ON" : "OFF"}</span>
              </div>
              <div class="meta">@${ctx.esc(uname)} &bull; ${ctx.esc(u.role || "staff")}</div>
            </div>
            <button type="button" class="btn ${has ? "red" : "primary"}" style="padding:6px 11px;font-size:11.5px;min-height:32px;white-space:nowrap" ${!isGlobalOn ? "disabled" : ""} onclick="toggleStaffAiPermission('${ctx.esc(uname)}')">
              <i class="fas ${has ? "fa-ban" : "fa-check"}"></i> ${has ? "Cabut" : "Izinkan"}
            </button>
          </div>`;
        })
        .join("")
    : `<div class="empty">Belum ada akun staff aktif.</div>`;

  return `<div id="aiStaffAccessSheetBody">
    <div class="card pad mb" style="box-shadow:none;background:var(--surface-inset)">
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800;cursor:pointer;margin-bottom:10px">
        <input type="checkbox" ${isGlobalOn ? "checked" : ""} onchange="toggleGlobalStaffAiEnabled(this.checked)">
        <span>Izinkan AI Coach di Aplikasi Staff</span>
      </label>
      <label class="tiny">Siapa yang Boleh Memakai AI?</label>
      <div class="grid2" style="gap:8px;margin-top:4px">
        <button type="button" class="btn ${scope === "all" ? "primary" : ""}" ${!isGlobalOn ? "disabled" : ""} onclick="setStaffAiAccessScope('all')">Semua Staff</button>
        <button type="button" class="btn ${scope === "selected" ? "primary" : ""}" ${!isGlobalOn ? "disabled" : ""} onclick="setStaffAiAccessScope('selected')">Pilih Staff Tertentu</button>
      </div>
      ${scope === "selected" ? `<div class="row" style="gap:6px;margin-top:8px">
        <button type="button" class="btn" style="padding:5px 10px;font-size:11px;min-height:28px" ${!isGlobalOn ? "disabled" : ""} onclick="selectAllStaffAiAccess(true)">Pilih Semua</button>
        <button type="button" class="btn" style="padding:5px 10px;font-size:11px;min-height:28px" ${!isGlobalOn ? "disabled" : ""} onclick="selectAllStaffAiAccess(false)">Kosongkan</button>
      </div>` : ""}
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;max-height:48vh;overflow-y:auto">${rowsHtml}</div>
  </div>`;
}

function rerenderAiStaffAccessSheetBody() {
  const host = document.getElementById("aiStaffAccessSheetBody");
  if (!host) return;
  const tmp = document.createElement("div");
  tmp.innerHTML = buildAiStaffAccessSheetBody();
  if (tmp.firstElementChild) host.replaceWith(tmp.firstElementChild);
}

function syncEditingDraftIntoState() {
  const s = aiUiState.settings;
  if (!s || !Array.isArray(s.profiles)) return;
  const idx = s.profiles.findIndex((p) => p.id === aiUiState.editingProfileId);
  if (idx < 0) return;

  const nameEl = document.getElementById("aiProfName");
  if (!nameEl) return;

  const provider = document.getElementById("aiProfProvider")?.value || s.profiles[idx].provider;
  const model = String(document.getElementById("aiProfModel")?.value || "").trim() || s.profiles[idx].model;
  const baseUrl = String(document.getElementById("aiProfBaseUrl")?.value || "").trim();
  const newApiKey = String(document.getElementById("aiProfApiKey")?.value || "").trim();
  const clearApiKey = Boolean(document.getElementById("aiProfClearKey")?.checked);

  const maskedPreview = newApiKey
    ? (newApiKey.length <= 8 ? "••••" + newApiKey.slice(-2) : newApiKey.slice(0, 4) + "••••" + newApiKey.slice(-4))
    : s.profiles[idx].maskedKey;

  s.profiles[idx] = {
    ...s.profiles[idx],
    name: String(nameEl.value || "").trim() || s.profiles[idx].name,
    provider,
    model,
    baseUrl,
    ...(newApiKey ? { apiKey: newApiKey, draftApiKey: newApiKey, maskedKey: maskedPreview, ready: true } : {}),
    clearApiKey,
  };
  s.ownerProfileId = document.getElementById("aiOwnerProfileSelect")?.value || s.ownerProfileId;
  s.staffProfileId = document.getElementById("aiStaffProfileSelect")?.value || "";
  s.fallbackProfileId = document.getElementById("aiFallbackProfileSelect")?.value || "";
  s.staffEnabled = Boolean(document.getElementById("aiStaffEnabledCheck")?.checked);
  s.staffMode = document.getElementById("aiStaffModeSelect")?.value || "hybrid";
  s.staffDailyLimit = Math.min(30, Math.max(1, Number(document.getElementById("aiStaffLimitInput")?.value || 3) || 3));
  s.ownerDirective = String(document.getElementById("aiOwnerDirectiveInput")?.value || "").trim();
}

function rerenderAiSettingsModalBody() {
  const host = document.getElementById("aiSettingsModalBody");
  if (!host) return;
  const tmp = document.createElement("div");
  tmp.innerHTML = buildAiSettingsModalBody();
  const next = tmp.firstElementChild;
  if (next) host.replaceWith(next);
}

export function initAiAdvisorModule(deps) {
  ctx = deps;
  loadPersistedAiCache();

  ctx.APP_PAGES.add("aiAdvisor");

  window.setAiPeriodMode = (mode) => {
    aiUiState.periodMode = mode === "today" ? "today" : "month";
    savePersistedAiCache();
    ctx.render();
  };
  window.setAiSelectedMonth = (val) => {
    aiUiState.selectedMonth = String(val || ctx.monthKey()).slice(0, 7);
    savePersistedAiCache();
    fetchStoreContextFromServer(true);
  };
  window.toggleAiScope = (field, checked) => {
    if (["includeToko", "includeKas", "includeStaff"].includes(field)) {
      aiUiState[field] = Boolean(checked);
    }
  };
  window.runOwnerAiAnalysis = (q = "", force = false) => runOwnerAiAnalysis(q, force);
  window.askOwnerQuickPrompt = (q) => runOwnerAiAnalysis(q, false);
  window.submitOwnerAiQuestion = () => {
    const inp = document.getElementById("ownerAiChatInput");
    const q = String(inp?.value || "").trim();
    if (!q) return ctx.toast("Ketik pertanyaan dulu", true);
    if (inp) inp.value = "";
    runOwnerAiAnalysis(q, false);
  };
  window.clearOwnerAiChat = () => {
    aiUiState.chatHistory = [];
    savePersistedAiCache();
    ctx.render();
  };
  window.copyOwnerAiAnswer = async () => {
    if (!aiUiState.lastAnswer) return;
    try {
      await navigator.clipboard.writeText(aiUiState.lastAnswer);
      ctx.toast("Hasil analisa disalin");
    } catch {
      ctx.toast("Gagal menyalin teks", true);
    }
  };

  window.openAiStaffAccessSheet = async () => {
    if (!aiUiState.settingsLoaded) {
      ctx.setBusy(true);
      await fetchAiSettingsFromServer(false);
      ctx.setBusy(false);
    }
    if (!aiUiState.settings) return;
    const footer = `<button class="btn primary full" onclick="saveAiStaffAccessFromSheet()"><i class="fas fa-floppy-disk"></i> Simpan Izin AI Staff</button>`;
    ctx.openDynamicSheet("aiStaffAccessModal", "Izin AI Coach Staff", "Atur staff mana saja yang boleh memakai AI Coach", buildAiStaffAccessSheetBody(), footer);
  };

  window.toggleGlobalStaffAiEnabled = (checked) => {
    if (!aiUiState.settings) return;
    aiUiState.settings.staffEnabled = Boolean(checked);
    rerenderAiStaffAccessSheetBody();
  };

  window.setStaffAiAccessScope = (scope) => {
    if (!aiUiState.settings) return;
    const next = scope === "selected" ? "selected" : "all";
    if (next === "selected" && aiUiState.settings.staffAccessScope !== "selected" && !(aiUiState.settings.allowedStaffUsernames || []).length) {
      aiUiState.settings.allowedStaffUsernames = getAllActiveStaffForAiAccess().map((u) => ctx.cleanUser(u.username)).filter(Boolean);
    }
    aiUiState.settings.staffAccessScope = next;
    rerenderAiStaffAccessSheetBody();
  };

  window.selectAllStaffAiAccess = (all) => {
    if (!aiUiState.settings) return;
    aiUiState.settings.staffAccessScope = "selected";
    aiUiState.settings.allowedStaffUsernames = all
      ? getAllActiveStaffForAiAccess().map((u) => ctx.cleanUser(u.username)).filter(Boolean)
      : [];
    rerenderAiStaffAccessSheetBody();
  };

  window.toggleStaffAiPermission = (username) => {
    if (!aiUiState.settings) return;
    const uname = ctx.cleanUser(username);
    if (!uname) return;
    if (aiUiState.settings.staffAccessScope !== "selected") {
      aiUiState.settings.staffAccessScope = "selected";
      aiUiState.settings.allowedStaffUsernames = getAllActiveStaffForAiAccess()
        .map((u) => ctx.cleanUser(u.username))
        .filter((u) => u && u !== uname);
    } else {
      const set = new Set((aiUiState.settings.allowedStaffUsernames || []).map((u) => ctx.cleanUser(u)));
      if (set.has(uname)) set.delete(uname);
      else set.add(uname);
      aiUiState.settings.allowedStaffUsernames = [...set];
    }
    rerenderAiStaffAccessSheetBody();
  };

  window.saveAiStaffAccessFromSheet = async () => {
    if (!aiUiState.settings) return;
    const pin = await ctx.askPin("Simpan izin AI Coach untuk Staff?\n\nMasukkan PIN admin:");
    if (!pin) return;
    ctx.setBusy(true);
    try {
      const res = await fetch(`${ctx.ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/ai-settings`, {
        method: "POST",
        headers: ctx.adminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "save",
          pin,
          settings: {
            staffEnabled: aiUiState.settings.staffEnabled !== false,
            staffAccessScope: aiUiState.settings.staffAccessScope === "selected" ? "selected" : "all",
            allowedStaffUsernames: aiUiState.settings.allowedStaffUsernames || [],
          },
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error || "Gagal menyimpan izin AI Staff");
      aiUiState.settings = data.settings;
      aiUiState.settingsLoaded = true;
      ctx.toast("Izin AI Staff berhasil disimpan");
      ctx.closeDynamicSheet("aiStaffAccessModal");
      if (ctx.state.page === "aiAdvisor") ctx.render();
    } catch (e) {
      ctx.toast(e.message || "Gagal menyimpan izin AI Staff", true);
    } finally {
      ctx.setBusy(false);
    }
  };

  window.openAiSettingsModal = async () => {
    aiUiState.testResult = null;
    aiUiState.detectNote = "";
    if (!aiUiState.settingsLoaded) {
      ctx.setBusy(true);
      await fetchAiSettingsFromServer(false);
      ctx.setBusy(false);
    }
    if (!aiUiState.settings) return;
    const footer = `<button class="btn primary full" onclick="saveAiSettingsFromModal()"><i class="fas fa-floppy-disk"></i> Simpan Pengaturan AI</button>`;
    ctx.openDynamicSheet("aiSettingsModal", "Pengaturan AI & Switch API", "Simpan di server Rocky Notif (wajib PIN Admin)", buildAiSettingsModalBody(), footer);
  };

  window.selectEditingAiProfile = (id) => {
    syncEditingDraftIntoState();
    aiUiState.editingProfileId = id;
    aiUiState.testResult = null;
    aiUiState.detectNote = "";
    aiUiState.liveModels = [];
    rerenderAiSettingsModalBody();
  };

  window.onAiProviderPresetChanged = (provider) => {
    const preset = DEFAULT_PROVIDER_PRESETS.find((p) => p.id === provider) || DEFAULT_PROVIDER_PRESETS[0];
    const modelEl = document.getElementById("aiProfModel");
    if (modelEl) modelEl.value = preset.defaultModel;
    const baseWrap = document.getElementById("aiProfBaseUrlWrap");
    if (baseWrap) baseWrap.style.display = provider === "custom" ? "block" : "none";
    aiUiState.liveModels = [];
    aiUiState.detectNote = "";
    syncEditingDraftIntoState();
    rerenderAiSettingsModalBody();
  };

  window.onAiApiKeyChanged = (rawVal) => {
    const val = String(rawVal || "").trim();
    const { provider: detected, ambiguous } = detectAiProviderFromKey(val);
    const prof = aiUiState.settings?.profiles?.find((p) => p.id === aiUiState.editingProfileId);
    if (prof) prof.draftApiKey = val;

    const provEl = document.getElementById("aiProfProvider");
    const modelEl = document.getElementById("aiProfModel");
    const baseWrap = document.getElementById("aiProfBaseUrlWrap");
    const chipsWrap = document.getElementById("aiModelChipsWrap");
    const noteEl = document.getElementById("aiKeyDetectNote");

    if (detected) {
      const preset = DEFAULT_PROVIDER_PRESETS.find((p) => p.id === detected);
      if (preset && provEl && provEl.value !== detected) {
        provEl.value = detected;
        if (modelEl) modelEl.value = preset.defaultModel;
        if (baseWrap) baseWrap.style.display = "none";
        aiUiState.liveModels = [];
        if (chipsWrap) chipsWrap.innerHTML = renderAiModelChipsHtml(detected, preset.defaultModel);
      }
      aiUiState.detectNote = preset
        ? `Terdeteksi API Key ${preset.label} — provider & model default (${preset.defaultModel}) otomatis dipilih.`
        : "";
    } else if (ambiguous) {
      const curProv = provEl?.value || prof?.provider || "";
      aiUiState.detectNote =
        curProv === "openai" || curProv === "deepseek" || curProv === "custom"
          ? ""
          : "Format key sk-... dipakai oleh OpenAI & DeepSeek — pilih salah satu di Provider.";
    } else {
      aiUiState.detectNote = "";
    }

    if (noteEl) {
      noteEl.textContent = aiUiState.detectNote;
      noteEl.style.display = aiUiState.detectNote ? "block" : "none";
    }
    syncEditingDraftIntoState();
  };

  window.pickAiModelSuggestion = (modelId) => {
    const modelEl = document.getElementById("aiProfModel");
    if (modelEl) modelEl.value = modelId;
    syncEditingDraftIntoState();
    rerenderAiSettingsModalBody();
  };

  window.fetchLiveAiModels = async () => {
    syncEditingDraftIntoState();
    const prof = aiUiState.settings?.profiles?.find((p) => p.id === aiUiState.editingProfileId);
    if (!prof) return;
    aiUiState.testResult = { ok: true, message: "Mengambil daftar model live dari " + prof.provider + "..." };
    rerenderAiSettingsModalBody();
    try {
      const res = await fetch(`${ctx.ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/ai-models`, {
        method: "POST",
        headers: ctx.adminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ profileId: prof.id, profile: prof }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error || "Gagal mengambil daftar model");
      aiUiState.liveModels = Array.isArray(data.models) ? data.models : [];
      aiUiState.testResult = {
        ok: true,
        message: aiUiState.liveModels.length
          ? `Ditemukan ${aiUiState.liveModels.length} model aktif — klik chip model di atas untuk memilih.`
          : "Daftar model kosong dari server.",
      };
    } catch (e) {
      aiUiState.testResult = { ok: false, message: e.message || "Gagal cek model live" };
    }
    rerenderAiSettingsModalBody();
  };

  window.addNewAiProfileDraft = () => {
    syncEditingDraftIntoState();
    const s = aiUiState.settings;
    if (!s) return;
    if (s.profiles.length >= 12) return ctx.toast("Maksimal 12 profil AI", true);
    const id = "prof_" + Date.now().toString(36);
    s.profiles.push({
      id,
      name: "Profil AI Baru " + (s.profiles.length + 1),
      provider: "groq",
      providerLabel: "Groq (Cepat & Free Tier)",
      model: "llama-3.3-70b-versatile",
      baseUrl: "",
      hasKvKey: false,
      hasEnvKey: Boolean(s.envSecretStatus?.groq),
      ready: Boolean(s.envSecretStatus?.groq),
    });
    aiUiState.editingProfileId = id;
    aiUiState.testResult = null;
    rerenderAiSettingsModalBody();
  };

  window.deleteEditingAiProfile = () => {
    syncEditingDraftIntoState();
    const s = aiUiState.settings;
    if (!s || s.profiles.length <= 1) return ctx.toast("Minimal harus ada 1 profil", true);
    s.profiles = s.profiles.filter((p) => p.id !== aiUiState.editingProfileId);
    aiUiState.editingProfileId = s.profiles[0].id;
    if (s.ownerProfileId && !s.profiles.some((p) => p.id === s.ownerProfileId)) s.ownerProfileId = s.profiles[0].id;
    if (s.staffProfileId && !s.profiles.some((p) => p.id === s.staffProfileId)) s.staffProfileId = "";
    if (s.fallbackProfileId && !s.profiles.some((p) => p.id === s.fallbackProfileId)) s.fallbackProfileId = "";
    aiUiState.testResult = null;
    rerenderAiSettingsModalBody();
  };

  window.testCurrentAiProfile = async () => {
    syncEditingDraftIntoState();
    const prof = aiUiState.settings?.profiles?.find((p) => p.id === aiUiState.editingProfileId);
    if (!prof) return;
    aiUiState.testResult = { ok: true, message: "Menguji koneksi ke " + prof.provider + "..." };
    rerenderAiSettingsModalBody();
    try {
      const res = await fetch(`${ctx.ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/ai-test`, {
        method: "POST",
        headers: ctx.adminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ profileId: prof.id, profile: prof }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error || "Tes gagal");
      aiUiState.testResult = {
        ok: true,
        message: `Sukses (${data.latencyMs}ms) • ${data.provider} (${data.model}) [${data.keySource}]`,
      };
    } catch (e) {
      aiUiState.testResult = { ok: false, message: e.message || "Tes koneksi gagal" };
    }
    rerenderAiSettingsModalBody();
  };

  window.saveAiSettingsFromModal = async () => {
    syncEditingDraftIntoState();
    const pin = await ctx.askPin("Simpan pengaturan API AI & Staff Coach?\n\nMasukkan PIN admin:");
    if (!pin) return;
    ctx.setBusy(true);
    try {
      const res = await fetch(`${ctx.ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/ai-settings`, {
        method: "POST",
        headers: ctx.adminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ action: "save", pin, settings: aiUiState.settings }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error || "Gagal menyimpan pengaturan AI");
      aiUiState.settings = data.settings;
      aiUiState.settingsLoaded = true;
      aiUiState.testResult = null;
      ctx.toast("Pengaturan AI tersimpan di server");
      ctx.closeDynamicSheet("aiSettingsModal");
      if (ctx.state.page === "aiAdvisor") ctx.render();
    } catch (e) {
      ctx.toast(e.message || "Gagal menyimpan pengaturan AI", true);
    } finally {
      ctx.setBusy(false);
    }
  };

  return { renderAiAdvisorPage };
}
