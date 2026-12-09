const supabaseClient = window.supabaseClient;

let currentUser = null;
let currentProfile = null;
let currentRecords = [];

// Categorized BIR RDO Codes
const RDO_GROUPS = {
  "Davao Region & Mindanao": [
    "097 - Gingoog City",
    "098 - Cagayan de Oro City",
    "099 - Malaybalay, Bukidnon",
    "100 - Ozamis City",
    "101 - Iligan City",
    "102 - Marawi City",
    "103 - Butuan City",
    "104 - Bayugan, Agusan del Sur",
    "105 - Surigao City",
    "106 - Tandag, Surigao del Sur",
    "107 - Cotabato City",
    "108 - Kidapawan, North Cotabato",
    "109 - Tacurong, Sultan Kudarat",
    "110 - General Santos City",
    "111 - Koronadal, South Cotabato",
    "112 - Tagum, Davao del Norte",
    "113A - West Davao City",
    "113B - East Davao City",
    "114 - Mati, Davao Oriental",
    "115 - Digos, Davao del Sur",
    "132 - South Davao City"
  ],
  "National Capital Region (NCR)": [
    "024 - Valenzuela City",
    "025A - Plaridel, Bulacan",
    "027 - Caloocan City",
    "028 - Novaliches",
    "029 - Tondo - San Nicolas",
    "030 - Binondo",
    "031 - Sta. Cruz",
    "032 - Quiapo-Sampaloc-San Miguel-Sta. Mesa",
    "033 - Intramuros-Ermita-Malate",
    "034 - Paco-Pandacan-Sta. Ana-San Andres",
    "038 - North Quezon City",
    "039 - South Quezon City",
    "040 - Cubao",
    "041 - Mandaluyong City",
    "042 - San Juan",
    "043 - Pasig",
    "044 - Taguig - Pateros",
    "045 - Marikina",
    "046 - Cainta - Taytay",
    "047 - East Makati",
    "048 - West Makati",
    "049 - North Makati",
    "050 - South Makati",
    "051 - Pasay City",
    "052 - Parañaque",
    "053A - Las Piñas City",
    "053B - Muntinlupa City"
  ],
  "Luzon (Outside NCR)": [
    "001 - Laoag City, Ilocos Norte",
    "002 - Vigan, Ilocos Sur",
    "004 - Calasiao, West Pangasinan",
    "008 - Baguio City",
    "021A - North Pampanga",
    "021B - South Pampanga",
    "054A - Trece Martires City, East Cavite",
    "054B - Kawit, West Cavite",
    "056 - Calamba, Laguna",
    "057 - Biñan, Laguna",
    "058 - Batangas City",
    "065 - Naga City"
  ],
  "Visayas": [
    "074 - Iloilo City",
    "077 - Bacolod City",
    "079 - Dumaguete City",
    "080 - Mandaue City",
    "081 - Cebu City North",
    "082 - Cebu City South",
    "083 - Talisay, Cebu",
    "084 - Tagbilaran City, Bohol",
    "088 - Tacloban City"
  ]
};

// ==================== INITIALIZATION ====================
document.addEventListener("DOMContentLoaded", () => {
  populateRdoDropdowns();
  setupTinAndZipInputs();
  setupNavigationAndTabs();
  setDefaultDate();
  bindForms();
  init2550QGuide();
  initAuthListener();
});

function populateRdoDropdowns() {
  document.querySelectorAll(".rdo-select").forEach((select) => {
    Object.entries(RDO_GROUPS).forEach(([region, list]) => {
      const optgroup = document.createElement("optgroup");
      optgroup.label = region;
      list.forEach((item) => {
        const code = item.split(" - ")[0];
        const option = document.createElement("option");
        option.value = code;
        option.textContent = item;
        optgroup.appendChild(option);
      });
      select.appendChild(optgroup);
    });
  });
}

function setupTinAndZipInputs() {
  document.querySelectorAll(".tin-group").forEach((group) => {
    const inputs = Array.from(group.querySelectorAll("input"));

    inputs.forEach((input, idx) => {
      input.addEventListener("input", () => {
        input.value = input.value.replace(/\D/g, "");
        if (input.value.length === input.maxLength && idx < inputs.length - 1) {
          inputs[idx + 1].focus();
        }
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && input.value === "" && idx > 0) {
          inputs[idx - 1].focus();
        }
      });

      // Allow pasting a full TIN like "123-456-789-00000" or "12345678900000"
      input.addEventListener("paste", (e) => {
        const pasted = (e.clipboardData || window.clipboardData).getData("text");
        const digits = pasted.replace(/\D/g, "");
        if (digits.length >= 9) {
          e.preventDefault();
          inputs[0].value = digits.slice(0, 3);
          inputs[1].value = digits.slice(3, 6);
          inputs[2].value = digits.slice(6, 9);
          inputs[3].value = digits.slice(9, 14);
          inputs[3].focus();
        }
      });
    });
  });

  ["signup-zip", "profile-zip"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", () => {
        el.value = el.value.replace(/\D/g, "");
      });
    }
  });
}

function getCombinedTin(prefix) {
  const p1 = document.getElementById(`${prefix}-tin-1`).value.trim();
  const p2 = document.getElementById(`${prefix}-tin-2`).value.trim();
  const p3 = document.getElementById(`${prefix}-tin-3`).value.trim();
  const p4 = document.getElementById(`${prefix}-tin-4`).value.trim();

  if (p1.length !== 3 || p2.length !== 3 || p3.length !== 3 || p4.length < 3) {
    return null;
  }
  return `${p1}-${p2}-${p3}-${p4.padStart(5, "0")}`;
}

function setTinInputs(prefix, tinString) {
  const parts = (tinString || "").split("-");
  for (let i = 1; i <= 4; i++) {
    const el = document.getElementById(`${prefix}-tin-${i}`);
    if (el) el.value = parts[i - 1] || "";
  }
}

function setStatus(elementId, message, isError = false, isSuccess = false) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = message;
  el.style.color = isError ? "#f87171" : isSuccess ? "#4ade80" : "#94a3b8";
}

function setDefaultDate() {
  const dateInput = document.getElementById("record-date");
  if (dateInput) dateInput.valueAsDate = new Date();
}

// ==================== NAVIGATION & TABS ====================
function setupNavigationAndTabs() {
  document.querySelectorAll("[data-auth-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.authTab;
      document.querySelectorAll("[data-auth-tab]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("signin-form").classList.toggle("hidden", target !== "signin");
      document.getElementById("signup-form").classList.toggle("hidden", target !== "signup");
    });
  });

  document.querySelectorAll("[data-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const page = btn.dataset.page;
      document.querySelectorAll("[data-page]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("dashboard-page").classList.toggle("hidden", page !== "dashboard");
      document.getElementById("guide2550q-page").classList.toggle("hidden", page !== "guide2550q");
      document.getElementById("profile-page").classList.toggle("hidden", page !== "profile");
      if (page === "guide2550q") render2550QGuide();
    });
  });

  document.getElementById("tax-regime").addEventListener("change", (e) => {
    document.getElementById("custom-rate-wrapper").classList.toggle("hidden", e.target.value !== "custom");
    updateDashboardStats();
  });

  document.getElementById("custom-rate").addEventListener("input", updateDashboardStats);
  document.getElementById("export-csv-btn").addEventListener("click", exportCsvLedger);

  document.getElementById("logout-btn").addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
  });
}

// ==================== AUTH STATE ====================
function initAuthListener() {
  supabaseClient.auth.onAuthStateChange(async (_event, session) => {
    if (session?.user) {
      currentUser = session.user;
      document.getElementById("auth-view").classList.add("hidden");
      document.getElementById("app-view").classList.remove("hidden");
      await Promise.all([loadProfileInfo(), loadRecords()]);
    } else {
      currentUser = null;
      currentProfile = null;
      currentRecords = [];
      document.getElementById("app-view").classList.add("hidden");
      document.getElementById("auth-view").classList.remove("hidden");
    }
  });
}

// ==================== FORM HANDLERS ====================
function bindForms() {
  // Sign In
  document.getElementById("signin-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    setStatus("signin-status", "Signing in...");

    const email = document.getElementById("signin-email").value.trim();
    const password = document.getElementById("signin-password").value;

    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      setStatus("signin-status", error.message, true);
    } else {
      setStatus("signin-status", "");
      e.target.reset();
    }
  });

  // Sign Up
  document.getElementById("signup-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const tin = getCombinedTin("signup");
    if (!tin) {
      setStatus("signup-status", "Enter a valid TIN (3-3-3-3 to 5 digits).", true);
      return;
    }

    const zip = document.getElementById("signup-zip").value.trim();
    if (zip.length !== 4) {
      setStatus("signup-status", "Zip Code must be 4 digits.", true);
      return;
    }

    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;

    const profileMetadata = {
      tin,
      rdo_code: document.getElementById("signup-rdo").value,
      taxpayer_name: document.getElementById("signup-name").value.trim(),
      registered_address: document.getElementById("signup-address").value.trim(),
      zip_code: zip,
      telephone_number: document.getElementById("signup-tel").value.trim()
    };

    setStatus("signup-status", "Creating account...");

    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: { data: profileMetadata }
    });

    if (error) {
      setStatus("signup-status", error.message, true);
      return;
    }

    if (data.session) {
      setStatus("signup-status", "Account created! Redirecting...", false, true);
    } else {
      setStatus("signup-status", "Account created! Check your email to confirm before signing in.", false, true);
    }
    e.target.reset();
  });

  // Profile Update
  document.getElementById("profile-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    const tin = getCombinedTin("profile");
    if (!tin) {
      setStatus("profile-status", "Enter a valid TIN (3-3-3-3 to 5 digits).", true);
      return;
    }

    const zip = document.getElementById("profile-zip").value.trim();
    if (zip.length !== 4) {
      setStatus("profile-status", "Zip Code must be 4 digits.", true);
      return;
    }

    setStatus("profile-status", "Saving profile...");

    const payload = {
      id: currentUser.id,
      tin,
      rdo_code: document.getElementById("profile-rdo").value,
      taxpayer_name: document.getElementById("profile-name").value.trim(),
      registered_address: document.getElementById("profile-address").value.trim(),
      zip_code: zip,
      telephone_number: document.getElementById("profile-tel").value.trim(),
      email: document.getElementById("profile-email").value.trim(),
      updated_at: new Date().toISOString()
    };

    const { error } = await supabaseClient.from("profiles").upsert(payload);

    if (error) {
      setStatus("profile-status", `Update failed: ${error.message}`, true);
    } else {
      currentProfile = payload;
      updateNavBadge();
      render2550QGuide();
      setStatus("profile-status", "Profile updated successfully!", false, true);
    }
  });

  // Add Record
  document.getElementById("record-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    setStatus("record-status", "Saving record...");

    const newRecord = {
      user_id: currentUser.id,
      record_date: document.getElementById("record-date").value,
      type: document.getElementById("record-type").value,
      description: document.getElementById("record-desc").value.trim(),
      amount: parseFloat(document.getElementById("record-amount").value)
    };

    const { error } = await supabaseClient.from("records").insert(newRecord);
    if (error) {
      setStatus("record-status", error.message, true);
    } else {
      setStatus("record-status", "Record added.", false, true);
      document.getElementById("record-desc").value = "";
      document.getElementById("record-amount").value = "";
      await loadRecords();
    }
  });
}

// ==================== PROFILE DATA ====================
async function loadProfileInfo() {
  if (!currentUser) return;

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("tin, rdo_code, taxpayer_name, registered_address, zip_code, telephone_number, email")
    .eq("id", currentUser.id)
    .maybeSingle();

  if (error) {
    console.error("Error loading profile:", error.message);
    return;
  }

  currentProfile = data || {
    tin: "",
    rdo_code: "",
    taxpayer_name: "",
    registered_address: "",
    zip_code: "",
    telephone_number: "",
    email: currentUser.email
  };

  setTinInputs("profile", currentProfile.tin);
  document.getElementById("profile-rdo").value = currentProfile.rdo_code || "";
  document.getElementById("profile-name").value = currentProfile.taxpayer_name || "";
  document.getElementById("profile-address").value = currentProfile.registered_address || "";
  document.getElementById("profile-zip").value = currentProfile.zip_code || "";
  document.getElementById("profile-tel").value = currentProfile.telephone_number || "";
  document.getElementById("profile-email").value = currentProfile.email || currentUser.email;

  updateNavBadge();
  render2550QGuide();
}

function updateNavBadge() {
  const badge = document.getElementById("nav-taxpayer-badge");
  if (!badge) return;
  const name = currentProfile?.taxpayer_name || currentUser?.email || "";
  const rdo = currentProfile?.rdo_code ? ` • RDO ${currentProfile.rdo_code}` : "";
  badge.textContent = `${name}${rdo}`;
}

// ==================== RECORDS & TAX ENGINE ====================
async function loadRecords() {
  if (!currentUser) return;

  const { data, error } = await supabaseClient
    .from("records")
    .select("*")
    .eq("user_id", currentUser.id)
    .order("record_date", { ascending: false });

  if (error) {
    console.error("Error loading records:", error.message);
    return;
  }

  currentRecords = data || [];
  renderRecords();
  updateDashboardStats();
  render2550QGuide();
}

async function deleteRecord(id) {
  const { error } = await supabaseClient.from("records").delete().eq("id", id);
  if (!error) await loadRecords();
}

function renderRecords() {
  const tbody = document.getElementById("records-tbody");
  if (!currentRecords.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-row">No records yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = currentRecords
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.record_date)}</td>
        <td><span class="badge ${r.type}">${escapeHtml(r.type)}</span></td>
        <td>${escapeHtml(r.description)}</td>
        <td class="right">${formatPHP(Number(r.amount))}</td>
        <td class="center">
          <button type="button" class="btn-delete" onclick="deleteRecord('${r.id}')">Delete</button>
        </td>
      </tr>`
    )
    .join("");
}

function updateDashboardStats() {
  const totalSales = currentRecords
    .filter((r) => r.type === "sale")
    .reduce((sum, r) => sum + Number(r.amount), 0);

  const totalExpenses = currentRecords
    .filter((r) => r.type === "expense")
    .reduce((sum, r) => sum + Number(r.amount), 0);

  const netIncome = totalSales - totalExpenses;
  const regime = document.getElementById("tax-regime").value;

  let taxDue = 0;
  if (regime === "flat8") {
    taxDue = Math.max(0, totalSales - 250000) * 0.08;
  } else if (regime === "percentage3") {
    taxDue = totalSales * 0.03;
  } else if (regime === "graduated") {
    taxDue = computeGraduatedTax(Math.max(0, netIncome));
  } else if (regime === "custom") {
    const rate = parseFloat(document.getElementById("custom-rate").value) || 0;
    taxDue = Math.max(0, netIncome) * (rate / 100);
  }

  document.getElementById("stat-sales").textContent = formatPHP(totalSales);
  document.getElementById("stat-expenses").textContent = formatPHP(totalExpenses);
  document.getElementById("stat-net").textContent = formatPHP(netIncome);
  document.getElementById("stat-tax").textContent = formatPHP(taxDue);
}

// Philippine TRAIN Law Graduated Income Tax Table (2023 onwards)
function computeGraduatedTax(taxable) {
  if (taxable <= 250000) return 0;
  if (taxable <= 400000) return (taxable - 250000) * 0.15;
  if (taxable <= 800000) return 22500 + (taxable - 400000) * 0.20;
  if (taxable <= 2000000) return 102500 + (taxable - 800000) * 0.25;
  if (taxable <= 8000000) return 402500 + (taxable - 2000000) * 0.30;
  return 2202500 + (taxable - 8000000) * 0.35;
}

function exportCsvLedger() {
  const rows = [
    ["Taxpayer Name", currentProfile?.taxpayer_name || ""],
    ["TIN", currentProfile?.tin || ""],
    ["RDO Code", currentProfile?.rdo_code || ""],
    ["Registered Address", currentProfile?.registered_address || ""],
    [],
    ["Date", "Type", "Description", "Amount"]
  ];

  currentRecords.forEach((r) => {
    rows.push([r.record_date, r.type, r.description, Number(r.amount).toFixed(2)]);
  });

  const csvContent = rows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `TaxFlow_Ledger_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

// ==================== BIR FORM 2550Q GUIDE & PRINT SHEET ENGINE ====================
function init2550QGuide() {
  const now = new Date();
  const yearEl = document.getElementById("q-year");
  const quarterEl = document.getElementById("q-quarter");

  if (yearEl) yearEl.value = now.getFullYear();
  if (quarterEl) quarterEl.value = String(Math.floor(now.getMonth() / 3) + 1);

  ["q-year", "q-quarter", "q-vat-mode", "g-32-input", "g-33-input", "g-38b-input", "g-16-input"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("input", render2550QGuide);
  });

  // Toggle On-Screen Official BIR Form Preview
  const previewBtn = document.getElementById("toggle-bir-preview-btn");
  const birSheet = document.getElementById("bir-2550q-print-sheet");
  if (previewBtn && birSheet) {
    previewBtn.addEventListener("click", () => {
      const showing = birSheet.classList.toggle("preview-visible");
      previewBtn.textContent = showing ? "Hide BIR Preview" : "Preview BIR Form";
      if (showing) birSheet.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  document.querySelectorAll(".btn-copy").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = document.getElementById(btn.dataset.copy);
      if (!target) return;
      await navigator.clipboard.writeText(target.textContent.trim());
      const original = btn.textContent;
      btn.textContent = "Copied!";
      setTimeout(() => (btn.textContent = original), 1200);
    });
  });
}

function render2550QGuide() {
  const year = parseInt(document.getElementById("q-year")?.value, 10) || new Date().getFullYear();
  const quarter = parseInt(document.getElementById("q-quarter")?.value, 10) || 1;
  const vatMode = document.getElementById("q-vat-mode")?.value || "inclusive";

  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = startMonth + 2;

  const quarterLabels = ["", "1st Quarter (Jan–Mar)", "2nd Quarter (Apr–Jun)", "3rd Quarter (Jul–Sep)", "4th Quarter (Oct–Dec)"];
  const quarterRanges = [
    "",
    `01/01/${year} to 03/31/${year}`,
    `04/01/${year} to 06/30/${year}`,
    `07/01/${year} to 09/30/${year}`,
    `10/01/${year} to 12/31/${year}`
  ];

  // Interactive Guide Part I
  setText("g-period", `${year} — ${quarterLabels[quarter]}`);
  setText("g-tin", currentProfile?.tin || "Not set (Update Profile)");
  setText("g-rdo", currentProfile?.rdo_code || "Not set");
  setText("g-name", currentProfile?.taxpayer_name || "Not set");
  setText(
    "g-address",
    currentProfile?.registered_address
      ? `${currentProfile.registered_address} (${currentProfile.zip_code || "No Zip"})`
      : "Not set"
  );
  setText(
    "g-contact",
    [currentProfile?.telephone_number, currentProfile?.email || currentUser?.email].filter(Boolean).join(" | ") || "Not set"
  );

  // Filter records by selected Year & Quarter
  const quarterlyRecords = currentRecords.filter((r) => {
    if (!r.record_date) return false;
    const [y, m] = r.record_date.split("-").map(Number);
    return y === year && m >= startMonth && m <= endMonth;
  });

  const rawSales = quarterlyRecords
    .filter((r) => r.type === "sale")
    .reduce((sum, r) => sum + Number(r.amount), 0);

  const rawExpenses = quarterlyRecords
    .filter((r) => r.type === "expense")
    .reduce((sum, r) => sum + Number(r.amount), 0);

  const salesNet = vatMode === "inclusive" ? rawSales / 1.12 : rawSales;
  const outputVat = salesNet * 0.12;
  const zeroRated = parseFloat(document.getElementById("g-32-input")?.value) || 0;
  const exemptSales = parseFloat(document.getElementById("g-33-input")?.value) || 0;
  const totalSales = salesNet + zeroRated + exemptSales;

  const purchNet = vatMode === "inclusive" ? rawExpenses / 1.12 : rawExpenses;
  const currentInputVat = purchNet * 0.12;

  const prevCarryOver = parseFloat(document.getElementById("g-38b-input")?.value) || 0;
  const taxCredits = parseFloat(document.getElementById("g-16-input")?.value) || 0;

  const totalInputVat = prevCarryOver + currentInputVat;
  const netVatPayable = outputVat - totalInputVat;
  const finalPayable = netVatPayable - taxCredits;

  // Update Interactive Guide (plain 2-decimal for easy eBIRForms copy-paste)
  setText("g-31a", formatPlain(salesNet));
  setText("g-31b", formatPlain(outputVat));
  setText("g-37b", formatPlain(outputVat));
  setText("g-purch-net", formatPlain(purchNet));
  setText("g-purch-vat", formatPlain(currentInputVat));
  setText("g-60b", formatPlain(totalInputVat));
  setText("g-61", formatPlain(netVatPayable));
  setText("g-15", formatPlain(netVatPayable));
  setText("g-22", formatPlain(finalPayable));

  // ==================== UPDATE OFFICIAL BIR PRINT SHEET ====================
  setText("p-year-ended", `12 / ${year}`);
  setText("p-return-period", quarterRanges[quarter]);
  for (let q = 1; q <= 4; q++) {
    const box = document.getElementById(`p-q${q}`);
    if (box) {
      box.textContent = q === quarter ? "X" : "";
      box.classList.toggle("checked", q === quarter);
    }
  }

  setText("p-tin", currentProfile?.tin || "000-000-000-00000");
  setText("p-rdo", currentProfile?.rdo_code || "—");
  setText("p-name", currentProfile?.taxpayer_name || "—");
  setText("p-address", currentProfile?.registered_address || "—");
  setText("p-zip", currentProfile?.zip_code || "—");
  setText("p-tel", currentProfile?.telephone_number || "—");
  setText("p-email", currentProfile?.email || currentUser?.email || "—");

  setText("p-15", formatComma(netVatPayable));
  setText("p-16", formatComma(taxCredits));
  setText("p-17", formatComma(finalPayable));
  setText("p-22", formatComma(finalPayable));

  setText("p-31a", formatComma(salesNet));
  setText("p-31b", formatComma(outputVat));
  setText("p-32", formatComma(zeroRated));
  setText("p-33", formatComma(exemptSales));
  setText("p-34", formatComma(totalSales));
  setText("p-37b", formatComma(outputVat));

  setText("p-38b", formatComma(prevCarryOver));
  setText("p-purch-net", formatComma(purchNet));
  setText("p-purch-vat", formatComma(currentInputVat));
  setText("p-60b", formatComma(totalInputVat));
  setText("p-61", formatComma(netVatPayable));

  setText(
    "p-basis-note",
    vatMode === "inclusive"
      ? "Computation Basis: VAT-Inclusive (Total Invoice ÷ 1.12)"
      : "Computation Basis: VAT-Exclusive (Net Amount × 0.12)"
  );
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function formatPlain(num) {
  return Number(num || 0).toFixed(2);
}

function formatComma(num) {
  return Number(num || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatPHP(val) {
  return "₱" + formatComma(val);
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[m]);
}

window.deleteRecord = deleteRecord;
