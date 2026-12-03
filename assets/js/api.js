(() => {
  const base = window.NAHYEZ_CONFIG.API_BASE_URL.replace(/\/+$/, "");
  const TOKEN_KEY = "nahyez_penjualan_session";

  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set("Accept", "application/json");
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (token && options.auth !== false) headers.set("Authorization", `Bearer ${token}`);

    const controller = options.timeoutMs ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(() => controller.abort(), options.timeoutMs)
      : null;
    let response;
    try {
      response = await fetch(`${base}${path}`, {
        method: options.method || "GET",
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      });
    } catch (error) {
      if (error && error.name === "AbortError") {
        throw new Error("Waktu tunggu pengiriman laporan habis. Periksa status laporan sebelum mencoba kirim ulang.");
      }
      throw error;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
    let data;
    try { data = await response.json(); }
    catch { throw new Error("Respons server tidak dapat dibaca."); }
    if (!response.ok || data.success !== true) {
      const messages = {
        LOGIN_GAGAL: "Username atau password tidak sesuai.",
        QR_TIDAK_DITEMUKAN: "QR Token tidak ditemukan atau sudah tidak aktif.",
        QR_TIDAK_VALID: "Format QR Token tidak valid.",
        SESI_TIDAK_VALID_ATAU_KEDALUWARSA: "Sesi berakhir. Silakan masuk kembali.",
        LOGIN_KARYAWAN_GAGAL: "Login karyawan gagal. Coba kembali.",
        PERSIAPAN_HARIAN_WAJIB_DIISI: "Stok awal dan modal kembalian outlet harus disimpan Owner sebelum laporan dapat dikirim.",
        TARIF_BENSIN_OUTLET_BELUM_DIKONFIGURASI: "Tarif bensin outlet belum dikonfigurasi Owner.",
        TARIF_RUTE_BELUM_DIKONFIGURASI: "Tarif rute transfer belum dikonfigurasi Owner.",
        MAKSIMAL_DUA_TRANSFER_PER_HARI: "Maksimal dua transfer stok per outlet per hari.",
        LAPORAN_SUDAH_DIKIRIM: "Laporan ini sudah disubmit. Pengiriman kedua ditolak untuk mencegah data ganda.",
        STOK_TIDAK_CUKUP_BUBUR: "Stok bubur tidak mencukupi. Periksa stok awal dan pengambilan stok.",
        STOK_TIDAK_CUKUP_PUDING: "Stok puding tidak mencukupi. Periksa stok awal dan pengambilan stok.",
        STOK_TIDAK_CUKUP_NASITIM: "Stok nasi tim tidak mencukupi. Periksa stok awal dan pengambilan stok.",
        STOK_TIDAK_CUKUP_OATMEAL: "Stok oatmeal tidak mencukupi. Periksa stok awal dan pengambilan stok.",
        STOK_TIDAK_CUKUP_ABON: "Stok abon tidak mencukupi. Periksa stok awal dan pengambilan stok."
      };
      throw new Error(messages[data.error] || data.pesan || (data.detail ? `${data.error}: ${data.detail}` : data.error) || "Permintaan gagal.");
    }
    return data;
  }

  window.NahyezAPI = {
    loginOwner: (username, password) => request("/login-owner", {
      method: "POST", auth: false, body: { username, password }
    }),
    loginStaff: qrToken => request("/login-karyawan", {
      method: "POST", auth: false, body: { qrToken }
    }),
    getSession: () => request("/session"),
    getActiveOutlets: () => request("/api/outlet/aktif"),
    getDailyPreparation: outletId => request(`/api/persiapan-harian${outletId ? `?outletId=${encodeURIComponent(outletId)}` : ""}`),
    getCrewOpeningStock: () => request("/api/dashboard/stok-awal"),
    getOwnerDashboardAnalytics: (filters={}) => { const q=new URLSearchParams(filters); return request(`/api/dashboard/analytics${q.toString()?`?${q}`:""}`); },
    saveDailyPreparation: data => request("/api/persiapan-harian", { method: "POST", body: data }),
    getOutletFuelSettings: () => request("/api/pengaturan/bensin-outlet"),
    saveOutletFuelSettings: daftarTarif => request("/api/pengaturan/bensin-outlet", { method: "POST", body: { daftarTarif } }),
    getRouteFuelSettings: () => request("/api/pengaturan/rute"),
    getDailyFeeOutletSettings: () => request("/api/pengaturan/daily-fee-outlet"),
    saveDailyFeeOutletSettings: daftarPengaturan => request("/api/pengaturan/daily-fee-outlet", {method:"POST",body:{daftarPengaturan}}),
    getDebtResume: pelangganId => request(`/api/resume-piutang${pelangganId?`?pelangganId=${encodeURIComponent(pelangganId)}`:""}`),
    getCustomers: outletId => request(`/api/pelanggan${outletId ? `?outletId=${encodeURIComponent(outletId)}` : ""}`),
    saveRouteFuelSettings: daftarTarif => request("/api/pengaturan/rute", { method: "POST", body: { daftarTarif } }),
    getProductPrices: outletId => request(`/api/produk-harga${outletId ? `?outletId=${encodeURIComponent(outletId)}` : ""}`),
    getTransactionReference: outletId => request(`/api/transaksi/referensi${outletId ? `?outletId=${encodeURIComponent(outletId)}` : ""}`),
    getStockTransfers: () => request("/api/transfer-stok"),
    createStockTransfer: data => request("/api/transfer-stok", {method:"POST",body:data,timeoutMs:45000}),
    correctStockTransfer: data => request("/api/transfer-stok", {method:"POST",body:{...data,aksi:"koreksi"},timeoutMs:45000}),
    addTransactionCustomer: data => request("/api/transaksi/pelanggan", {method:"POST",body:data}),
    previewIntegratedReport: data => request("/api/laporan/harian/terpadu/preview", { method:"POST", body:data }),
    previewOwnerCorrection: data => request("/api/laporan/owner/correction/preview", { method:"POST", body:data, timeoutMs:30000 }),
    saveOwnerCorrection: data => request("/api/laporan/owner/correction/save", { method:"POST", body:data, timeoutMs:60000 }),
    // Beri waktu lebih panjang untuk proses simpan transaksi multi-sheet.
    submitIntegratedReport: data => request("/api/laporan/harian/terpadu/submit", {
      method:"POST", body:data, timeoutMs:60000
    }),
    getReportDetails: laporanId => request(`/api/laporan/harian/detail?laporanId=${encodeURIComponent(laporanId)}`),
    saveReportDetails: (laporanId, daftarProduk) => request("/api/laporan/harian/detail", {
      method: "POST", body: { laporanId, daftarProduk }, timeoutMs: 40000
    }),
    getTodayReport: outletId => request(`/api/laporan/harian/hari-ini?outletId=${encodeURIComponent(outletId)}`),
    getReportResume: filters => { const q=new URLSearchParams(filters||{}); return request(`/api/resume-laporan${q.toString()?`?${q}`:""}`); },
    approveReport: (laporanId, catatanPersetujuan="") => request("/api/laporan/approve", {method:"POST", body:{laporanId,catatanPersetujuan}, timeoutMs:30000}),
    createDailyReport: outletId => request("/api/laporan/harian", {
      method: "POST", body: { outletId }
    }),
    logout: () => request("/logout", { method: "POST" }),
    saveToken: token => sessionStorage.setItem(TOKEN_KEY, token),
    clearToken: () => sessionStorage.removeItem(TOKEN_KEY),
    hasToken: () => Boolean(sessionStorage.getItem(TOKEN_KEY))
  };
})();
