/**
 * api.js — Pure REST API Client (fetch) + SWR Cache + In-Flight Deduplication + Optimistic Demo Fallback
 * Mengikuti gas-pro-api, gas-instant-ux, dan gas-scale-turbo2
 */
(function() {
  var _inFlight = {};
  var _swrCache = {};
  var _freshBootstrap = null;
  var SWR_TTL_MS = 30000;
  var READ_ACTIONS = { publicTelemetry: 1, bootstrap: 1, getReport: 1, verifyDoc: 1, deListTemplates: 1, deListDokumen: 1, 'tpl.list': 1, 'doc.data': 1, 'file.get': 1, 'akses.get': 1 };
  var _lastAksesRefresh = 0;

  function isDemoMode() {
    var url = (window.APP_CONFIG && window.APP_CONFIG.GAS_URL) ? window.APP_CONFIG.GAS_URL.trim() : '';
    return !url || url.indexOf('https://script.google.com/') !== 0;
  }

  function keepWarm() {
    if (isDemoMode()) return;
    try {
      var last = Number(sessionStorage.getItem('bni_warm_ts') || '0');
      if (Date.now() - last < 240000) return;
      sessionStorage.setItem('bni_warm_ts', String(Date.now()));
      fetch(window.APP_CONFIG.GAS_URL + '?w=1', { mode: 'no-cors' }).catch(function() {});
    } catch (e) {}
  }

  function fetchWithRetry(bodyObj, isRead, attempt) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function() { if (ctrl) ctrl.abort(); }, 45000);
    return fetch(window.APP_CONFIG.GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(bodyObj),
      redirect: 'follow',
      signal: ctrl ? ctrl.signal : undefined
    })
    .then(function(r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function(json) {
      if (!json.success) {
        if (json.reason === 'AKSES_DIVISI' && Date.now() - _lastAksesRefresh > 15000) {
          _lastAksesRefresh = Date.now();
          if (window.refreshData) setTimeout(function() { window.refreshData(true); }, 100);
        }
        if (String(json.message || '').indexOf('sibuk') !== -1 && attempt < 2) {
          return new Promise(function(res) { setTimeout(res, 700 * (attempt + 1)); }).then(function() {
            return fetchWithRetry(bodyObj, isRead, attempt + 1);
          });
        }
        throw new Error(json.message || 'Permintaan gagal');
      }
      if (json.sesudah) _freshBootstrap = json.sesudah;
      return json;
    })
    .catch(function(err) {
      clearTimeout(timer);
      if (isRead && attempt < 2) {
        return new Promise(function(res) { setTimeout(res, 600 * (attempt + 1)); }).then(function() {
          return fetchWithRetry(bodyObj, isRead, attempt + 1);
        });
      }
      throw err;
    });
  }

  function callApi(action, data, token, opts) {
    opts = opts || {};
    var isRead = !!READ_ACTIONS[action];
    var cacheKey = action + ':' + JSON.stringify(data || {});

    if (opts.dedupe && _inFlight[cacheKey]) {
      return _inFlight[cacheKey];
    }

    if (opts.swr && _swrCache[cacheKey] && (Date.now() - _swrCache[cacheKey].ts < SWR_TTL_MS)) {
      return Promise.resolve(_swrCache[cacheKey].res);
    }

    var promise;
    if (isDemoMode()) {
      promise = demoDispatch(action, data, token);
    } else {
      var bodyObj = { action: action, token: token || '', data: data || {} };
      if (!isRead && token) bodyObj._sesudah = 'bootstrap';
      promise = fetchWithRetry(bodyObj, isRead, 0);
    }

    if (opts.dedupe) {
      _inFlight[cacheKey] = promise;
      promise.finally(function() { delete _inFlight[cacheKey]; });
    }
    if (opts.swr) {
      promise.then(function(res) { _swrCache[cacheKey] = { ts: Date.now(), res: res }; });
    }
    if (!isRead) _swrCache = {};
    return promise;
  }

  function consumeFreshBootstrap() {
    var b = _freshBootstrap;
    _freshBootstrap = null;
    return b;
  }

  function clearSwr() {
    _swrCache = {};
    _freshBootstrap = null;
  }

  /* ================= LOCAL DEMO FALLBACK (SAAT GAS_URL BELUM DIISI) ================= */
  var DEMO_KEY = 'bni_plantops_demo_db_v24';

  function getDemoDB() {
    var raw = localStorage.getItem(DEMO_KEY);
    if (raw) return JSON.parse(raw);
    var today = new Date().toISOString().slice(0, 10);
    var ym = today.slice(0, 7).replace('-', '');
    var y = Number(today.slice(0, 4));
    var m = Number(today.slice(5, 7));
    var db = {
      spk: [
        { ID_SPK: 'SPK-101', Kode_SPK: 'SPK-' + ym + '-001', Pelanggan: 'PT Astra Komponen', SKU: 'BNI-PP-01', Nama_Produk: 'Resin Komposit Grade A', Qty_Target: 18000, Satuan: 'Kg', Lini: 'UNP', Batch: 'B-2412A', Status: 'Selesai QC', Catatan_QC: 'Lolos uji tarik', Tanggal: today },
        { ID_SPK: 'SPK-102', Kode_SPK: 'SPK-' + ym + '-002', Pelanggan: 'PT Indopack Makmur', SKU: 'BNI-HD-02', Nama_Produk: 'Pellet HDPE High-Density', Qty_Target: 14500, Satuan: 'Kg', Lini: 'Beugel', Batch: 'B-2412B', Status: 'Selesai QC', Catatan_QC: 'Sesuai standar', Tanggal: today },
        { ID_SPK: 'SPK-103', Kode_SPK: 'SPK-' + ym + '-003', Pelanggan: 'PT Sinar Plastik', SKU: 'BNI-PP-01', Nama_Produk: 'Resin Komposit Grade A', Qty_Target: 12000, Satuan: 'Kg', Lini: 'UNP', Batch: 'B-2412C', Status: 'Proses', Catatan_QC: '', Tanggal: today },
        { ID_SPK: 'SPK-104', Kode_SPK: 'SPK-' + ym + '-004', Pelanggan: 'CV Poly Jaya', SKU: 'BNI-AD-03', Nama_Produk: 'Additive Stabilizer UV-90', Qty_Target: 6500, Satuan: 'Kg', Lini: 'Arm Brace', Batch: 'B-2412D', Status: 'Menunggu QC', Catatan_QC: '', Tanggal: today }
      ],
      kapasitas: [
        { ID_Kapasitas: 'KAP-' + y + '-B-UNP', Tahun: y, Bulan_Index: m, Lini: 'UNP', Kapasitas_Target: 45000, Satuan: 'Kg', Jam_Operasi_Efektif: 480 },
        { ID_Kapasitas: 'KAP-' + y + '-B-Beugel', Tahun: y, Bulan_Index: m, Lini: 'Beugel', Kapasitas_Target: 38000, Satuan: 'Kg', Jam_Operasi_Efektif: 460 },
        { ID_Kapasitas: 'KAP-' + y + '-B-Arm Brace', Tahun: y, Bulan_Index: m, Lini: 'Arm Brace', Kapasitas_Target: 32000, Satuan: 'Kg', Jam_Operasi_Efektif: 440 },
        { ID_Kapasitas: 'KAP-' + y + '-B-Klem', Tahun: y, Bulan_Index: m, Lini: 'Klem', Kapasitas_Target: 30000, Satuan: 'Kg', Jam_Operasi_Efektif: 440 },
        { ID_Kapasitas: 'KAP-' + y + '-T-UNP', Tahun: y, Bulan_Index: 0, Lini: 'UNP', Kapasitas_Target: 540000, Satuan: 'Kg', Jam_Operasi_Efektif: 5760 },
        { ID_Kapasitas: 'KAP-' + y + '-T-Beugel', Tahun: y, Bulan_Index: 0, Lini: 'Beugel', Kapasitas_Target: 456000, Satuan: 'Kg', Jam_Operasi_Efektif: 5520 },
        { ID_Kapasitas: 'KAP-' + y + '-T-Arm Brace', Tahun: y, Bulan_Index: 0, Lini: 'Arm Brace', Kapasitas_Target: 384000, Satuan: 'Kg', Jam_Operasi_Efektif: 5280 },
        { ID_Kapasitas: 'KAP-' + y + '-T-Klem', Tahun: y, Bulan_Index: 0, Lini: 'Klem', Kapasitas_Target: 360000, Satuan: 'Kg', Jam_Operasi_Efektif: 5280 }
      ],
      bahanBaku: [
        { ID_Material: 'MAT-001', Kode_Material: 'RM-POL-01', Nama_Material: 'Monomer Base M-100', Kategori: 'Bahan Utama', Lokasi_Rak: 'RAK-A1', Stok_Saat_Ini: 4200, Stok_Min_ROP: 1500, Satuan: 'Kg', Supplier: 'PT Petrokimia Nusantara', Status_ROP: 'Aman' },
        { ID_Material: 'MAT-002', Kode_Material: 'RM-CAT-02', Nama_Material: 'Katalis Reaksi K-40', Kategori: 'Aditif', Lokasi_Rak: 'RAK-B2', Stok_Saat_Ini: 180, Stok_Min_ROP: 250, Satuan: 'Kg', Supplier: 'CV Kimia Mandiri', Status_ROP: 'Menipis' },
        { ID_Material: 'MAT-003', Kode_Material: 'RM-STB-03', Nama_Material: 'Thermal Stabilizer S-9', Kategori: 'Aditif', Lokasi_Rak: 'RAK-B4', Stok_Saat_Ini: 65, Stok_Min_ROP: 200, Satuan: 'Kg', Supplier: 'PT Chemika Jaya', Status_ROP: 'Kritis' },
        { ID_Material: 'MAT-004', Kode_Material: 'RM-PKG-04', Nama_Material: 'Karung Kraft Laminasi 25Kg', Kategori: 'Kemasan', Lokasi_Rak: 'RAK-C1', Stok_Saat_Ini: 1850, Stok_Min_ROP: 500, Satuan: 'Pcs', Supplier: 'PT Kemas Prima', Status_ROP: 'Aman' }
      ],
      purchaseRequests: [
        { ID_PR: 'PR-101', Kode_PR: 'PR-' + ym + '-001', Kode_Material: 'RM-STB-03', Nama_Material: 'Thermal Stabilizer S-9', Qty_Ajuan: 500, Satuan: 'Kg', Supplier: 'PT Chemika Jaya', Pemohon: 'Rina Kusuma', Status_PR: 'Diajukan', Tanggal_Ajuan: today }
      ],
      masterProduk: [
        { SKU: 'BNI-PP-01', Nama_Produk: 'Resin Komposit Grade A', Kategori: 'Polimer Industri', Satuan: 'Kg', Berat_Netto_Kg: 25, Harga_HPP: 18500, Status: 'Aktif' },
        { SKU: 'BNI-HD-02', Nama_Produk: 'Pellet HDPE High-Density', Kategori: 'Polimer Industri', Satuan: 'Kg', Berat_Netto_Kg: 25, Harga_HPP: 16200, Status: 'Aktif' },
        { SKU: 'BNI-AD-03', Nama_Produk: 'Additive Stabilizer UV-90', Kategori: 'Aditif Kimia', Satuan: 'Kg', Berat_Netto_Kg: 20, Harga_HPP: 42000, Status: 'Aktif' }
      ],
      bomResep: [
        {
          Kode_BOM: 'BOM-BNI-PP-01-V1', SKU: 'BNI-PP-01', Nama_Produk: 'Resin Komposit Grade A', Satuan_Output: 'Kg', Basis_Output: 100,
          Komponen_JSON: JSON.stringify([
            { kode_material: 'RM-POL-01', qty: 85, harga_satuan: 14000 },
            { kode_material: 'RM-CAT-02', qty: 10, harga_satuan: 28000 },
            { kode_material: 'RM-STB-03', qty: 5, harga_satuan: 35000 }
          ]),
          Total_Qty_Komponen: 100, Total_HPP: 16450, Status: 'Released', Catatan_Prosedur: 'Mixing 145C 45 menit.'
        }
      ],
      suratJalan: [
        { No_SJ: 'SJ-' + ym + '-001', Kode_SPK: 'SPK-' + ym + '-001', Pelanggan: 'PT Astra Komponen', Tujuan: 'Kawasan Industri Cikarang', Qty_Kirim: 10000, Satuan: 'Kg', Ekspedisi: 'Armada BNI-01', No_Polisi: 'B 9281 KXA', Tanggal_Kirim: today, Status_Kirim: 'Terbit/Dikirim' }
      ],
      pengguna: [],
      auditLog: [
        { Timestamp_WIB: today + ' 07:00:00', Aktor: 'BNI-0001', Aksi: 'INIT_SYSTEM', Detail: 'Mode Demo Lokal aktif', Status: 'BERHASIL' }
      ],
      pengaturan: [
        { Kunci: 'INSTITUSI_NAMA', Nilai: 'PT. Bagus Nusantara Indah', Keterangan: 'Nama perusahaan' },
        { Kunci: 'INSTITUSI_KODE', Nilai: '#PLANT-BOGOR-01', Keterangan: 'ID Pabrik' },
        { Kunci: 'INSTITUSI_ALAMAT', Nilai: 'Kawasan Industri Bogor (#PLANT-BOGOR-01)', Keterangan: 'Alamat pabrik' },
        { Kunci: 'EMAIL_NOTIFIKASI', Nilai: 'admin@bni-plant.co.id', Keterangan: 'Email notifikasi' },
        { Kunci: 'AUTO_REFRESH_SEC', Nilai: '60', Keterangan: 'Interval sinkronisasi UI' }
      ],
      storageConfig: {
        spreadsheetId: 'DEMO-SHEET-ID',
        rootFolderId: 'DEMO-ROOT-FOLDER-ID',
        uploadsFolderId: 'DEMO-UPLOADS-ID',
        exportsFolderId: 'DEMO-EXPORTS-ID'
      },
      secretsStatus: {
        FONNTE_TOKEN: { ada: false, masked: '' },
        WHATSAPP_SENDER: { ada: false, masked: '' },
        WEBHOOK_SECRET: { ada: true, masked: 'whsc••••••9a1' },
        DOC_CENTER_URL: { ada: false, masked: '' },
        DOC_CENTER_HMAC_KEY: { ada: false, masked: '' }
      },
      deTemplates: [
        { id: 'TPL-001', kode: 'SPK-RESMI', nama: 'Surat Perintah Kerja Resmi', modul: 'PRODUKSI', engine: 'docs', fileId: 'DEMO-DOC-ID-01', bidang: JSON.stringify([{ key: 'PERIHAL', label: 'PERIHAL', type: 'text' }, { key: 'TUJUAN', label: 'TUJUAN', type: 'text' }, { key: 'ISI', label: 'ISI', type: 'textarea' }]), slotTtd: JSON.stringify(['1']), versi: 1, aktif: 'TRUE' }
      ],
      dePejabat: [
        { id: 'PJB-001', nama: 'Ir. Hendra Wijaya', jabatan: 'Plant Manager', nip: '19820411001', email: 'hendra@bni-plant.co.id', aktif: 'TRUE' }
      ],
      deDokumen: [
        { id: 'DOC-0001', templateId: 'TPL-001', versi: 1, nomor: '001/SPK-RESMI/BNI/XII/2026', status: 'TERBIT', dataIsian: '{"PERIHAL":"Instruksi Produksi Batch Des"}', kodeVerifikasi: 'BNI89X72KLMNOP45QRST', hashPdf: 'e3b0c44298fc1c149afbf4c8996fb924', terbit: today + ' 08:15:00', oleh: 'BNI-0001' }
      ]
    };
    localStorage.setItem(DEMO_KEY, JSON.stringify(db));
    return db;
  }

  function saveDemoDB(db) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(db));
  }

  function demoDispatch(action, data, token) {
    return new Promise(function(resolve, reject) {
      var db = getDemoDB();
      var today = new Date().toISOString().slice(0, 10);
      var ym = today.slice(0, 7).replace('-', '');

      if (action === 'publicTelemetry') {
        return resolve({ success: true, data: { plantId: '#PLANT-BOGOR-01', operationalPct: 92, activeLines: 3, activeSpkCount: db.spk.filter(function(s) { return s.Status !== 'Selesai QC'; }).length } });
      }
      if (action === 'login') {
        if (!data.nik || !data.password) return reject(new Error('NIK/Nama dan Kata Sandi wajib diisi.'));
        var q = String(data.nik).trim().toUpperCase();
        var reqRole = String(data.role || '').trim();
        var usr = db.pengguna.find(function(u) {
          var matchId = (String(u.NIK_Operator || '').toUpperCase() === q || String(u.Nama_Lengkap || '').toUpperCase() === q || String(u.ID_Pengguna || '').toUpperCase() === q);
          return matchId && (!reqRole || u.Role === reqRole);
        });
        if (usr && usr.Password && usr.Password !== data.password) {
          return reject(new Error('Kata Sandi tidak sesuai.'));
        }
        if (!usr) {
          var fallbackRole = reqRole || 'Superadmin';
          usr = { ID_Pengguna: 'USR-DEMO', NIK_Operator: q, Nama_Lengkap: q + ' (' + fallbackRole + ')', Role: fallbackRole, Shift: 'Shift 1' };
        }
        var sess = { id: usr.ID_Pengguna, nik: usr.NIK_Operator, nama: usr.Nama_Lengkap, role: usr.Role, shift: usr.Shift, ws: data.workstation || 'WS-MAIN-01', exp: Date.now() + 21600000 };
        var tok = btoa(JSON.stringify(sess)) + '.demosig';
        db.auditLog.unshift({ Timestamp_WIB: today + ' ' + new Date().toTimeString().slice(0, 8), Aktor: sess.nik, Aksi: 'LOGIN_DEMO', Detail: 'Login sebagai ' + sess.role, Status: 'BERHASIL' });
        saveDemoDB(db);
        return resolve({ success: true, data: { token: tok, user: sess } });
      }

      var user = null;
      try { user = JSON.parse(atob(String(token || '').split('.')[0])); } catch (e) {}
      if (!user) return reject(new Error('Sesi tidak valid. Silakan login kembali.'));

      if (action === 'bootstrap') {
        var namaBln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        var map = {};
        db.spk.forEach(function(r) {
          var thn = Number(r.Tanggal.slice(0, 4)), bln = Number(r.Tanggal.slice(5, 7)), k = thn + '_' + bln + '_' + r.Lini;
          if (!map[k]) map[k] = { Tahun: thn, Bulan_Index: bln, Nama_Bulan: namaBln[bln - 1], Lini: r.Lini, Output_Selesai: 0, Output_Proses: 0 };
          if (r.Status === 'Selesai QC') map[k].Output_Selesai += Number(r.Qty_Target);
          else map[k].Output_Proses += Number(r.Qty_Target);
        });
        return resolve({
          success: true,
          data: Object.assign({}, db, { user: user, plantId: '#PLANT-BOGOR-01', trenProduksi: Object.values(map) })
        });
      }

      if (action === 'getReport') {
        var rows = db.spk.filter(function(r) {
          if (data.lini && data.lini !== 'ALL' && r.Lini !== data.lini) return false;
          if (data.mode === 'harian') return r.Tanggal === data.tanggal;
          if (data.mode === 'bulanan') return r.Tanggal.slice(0, 7) === data.tanggal.slice(0, 7);
          if (data.mode === 'tahunan') return r.Tanggal.slice(0, 4) === data.tanggal.slice(0, 4);
          return true;
        });
        var sel = rows.reduce(function(a, b) { return a + (b.Status === 'Selesai QC' ? Number(b.Qty_Target) : 0); }, 0);
        return resolve({ success: true, data: { mode: data.mode, totalSpk: rows.length, totalSelesai: sel, utilisasiPct: Math.min(100, Math.round((sel / 115000) * 1000) / 10), countRework: rows.filter(function(x) { return x.Status === 'Rework'; }).length, totalSuratJalan: db.suratJalan.length, rows: rows } });
      }

      if (action === 'createSPK') {
        var kode = 'SPK-' + ym + '-' + ('00' + (db.spk.length + 1)).slice(-3);
        var items = Array.isArray(data.items) && data.items.length ? data.items : null;
        var sku = items ? items.map(function(x) { return x.SKU; }).join(', ') : data.SKU;
        var namaProd = items ? items.map(function(x) { return x.Nama_Produk + ' (' + x.Qty_Target + ' ' + x.Satuan + ')'; }).join('; ') : data.Nama_Produk;
        var qtyTot = items ? items.reduce(function(a, b) { return a + (Number(b.Qty_Target) || 0); }, 0) : Number(data.Qty_Target);
        var sat = items ? items[0].Satuan : (data.Satuan || 'Kg');
        db.spk.unshift({ ID_SPK: 'SPK-' + (101 + db.spk.length), Kode_SPK: kode, Pelanggan: data.Pelanggan, SKU: sku, Nama_Produk: namaProd, Qty_Target: qtyTot, Satuan: sat, Lini: data.Lini, Batch: items ? JSON.stringify(items) : '-', Status: 'Antrean', Catatan_QC: '', Tanggal: data.Tanggal || today });
        saveDemoDB(db);
        return resolve({ success: true, data: { kode: kode } });
      }
      if (action === 'updateSPKStatus') {
        var spk = db.spk.find(function(x) { return x.ID_SPK === data.ID_SPK; });
        if (spk) { spk.Status = data.Status; if (data.Catatan_QC !== undefined) spk.Catatan_QC = data.Catatan_QC; saveDemoDB(db); }
        return resolve({ success: true, data: {} });
      }
      if (action === 'deleteSPK') {
        db.spk = db.spk.filter(function(x) { return x.ID_SPK !== data.ID_SPK; });
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'saveKapasitas') {
        var kExist = db.kapasitas.find(function(k) { return Number(k.Tahun) === Number(data.Tahun) && Number(k.Bulan_Index) === Number(data.Bulan_Index) && k.Lini === data.Lini; });
        if (kExist) { kExist.Kapasitas_Target = Number(data.Kapasitas_Target); kExist.Satuan = data.Satuan || kExist.Satuan || 'Kg'; }
        else db.kapasitas.push({ ID_Kapasitas: 'KAP-' + data.Tahun + '-' + data.Lini, Tahun: Number(data.Tahun), Bulan_Index: Number(data.Bulan_Index), Lini: data.Lini, Kapasitas_Target: Number(data.Kapasitas_Target), Satuan: data.Satuan || 'Kg', Jam_Operasi_Efektif: 480 });
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'createBahanBaku') {
        var s = Number(data.Stok_Saat_Ini), r = Number(data.Stok_Min_ROP);
        db.bahanBaku.push({ ID_Material: 'MAT-' + ('00' + (db.bahanBaku.length + 1)).slice(-3), Kode_Material: data.Kode_Material, Nama_Material: data.Nama_Material, Kategori: data.Kategori, Lokasi_Rak: data.Lokasi_Rak, Stok_Saat_Ini: s, Stok_Min_ROP: r, Satuan: data.Satuan, Supplier: data.Supplier, Status_ROP: s <= r * 0.5 ? 'Kritis' : (s <= r ? 'Menipis' : 'Aman') });
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'createPR') {
        var prKode = 'PR-' + ym + '-' + ('00' + (db.purchaseRequests.length + 1)).slice(-3);
        db.purchaseRequests.unshift({ ID_PR: 'PR-' + (101 + db.purchaseRequests.length), Kode_PR: prKode, Kode_Material: data.Kode_Material, Nama_Material: data.Nama_Material, Qty_Ajuan: Number(data.Qty_Ajuan), Satuan: data.Satuan, Supplier: data.Supplier, Pemohon: user.nama, Status_PR: 'Diajukan', Tanggal_Ajuan: today });
        saveDemoDB(db);
        return resolve({ success: true, data: { kode: prKode } });
      }
      if (action === 'updatePRStatus') {
        var pr = db.purchaseRequests.find(function(x) { return x.ID_PR === data.ID_PR; });
        if (pr && pr.Status_PR !== 'Diterima' && data.Status_PR === 'Diterima') {
          var mat = db.bahanBaku.find(function(m) { return m.Kode_Material === pr.Kode_Material; });
          if (mat) { mat.Stok_Saat_Ini = Number(mat.Stok_Saat_Ini) + Number(pr.Qty_Ajuan); mat.Status_ROP = mat.Stok_Saat_Ini <= mat.Stok_Min_ROP ? 'Menipis' : 'Aman'; }
        }
        if (pr) pr.Status_PR = data.Status_PR;
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'createMasterProduk') {
        db.masterProduk.push({ SKU: data.SKU, Nama_Produk: data.Nama_Produk, Kategori: data.Kategori, Satuan: data.Satuan, Berat_Netto_Kg: Number(data.Berat_Netto_Kg), Harga_HPP: Number(data.Harga_HPP), Status: 'Aktif' });
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'saveBomRecipe') {
        var bKode = 'BOM-' + data.SKU + '-V1';
        var bEx = db.bomResep.find(function(b) { return b.Kode_BOM === bKode; });
        if (bEx) Object.assign(bEx, data, { Kode_BOM: bKode });
        else db.bomResep.push(Object.assign({}, data, { Kode_BOM: bKode }));
        saveDemoDB(db);
        return resolve({ success: true, data: { kode: bKode } });
      }
      if (action === 'createSuratJalan') {
        var sjNo = 'SJ-' + ym + '-' + ('00' + (db.suratJalan.length + 1)).slice(-3);
        var items = Array.isArray(data.items) && data.items.length ? data.items : [{ Kode_SPK: data.Kode_SPK, Qty_Kirim: data.Qty_Kirim, Satuan: data.Satuan }];
        var spkRef = db.spk.find(function(x) { return x.Kode_SPK === items[0].Kode_SPK; });
        var qtyTot = items.reduce(function(a, b) { return a + (Number(b.Qty_Kirim) || 0); }, 0);
        var spkCodes = items.map(function(x) { return x.Kode_SPK; }).join(', ');
        db.suratJalan.unshift({ No_SJ: sjNo, Kode_SPK: spkCodes, Pelanggan: spkRef ? spkRef.Pelanggan : '-', Tujuan: data.Tujuan, Qty_Kirim: qtyTot, Satuan: items[0].Satuan || (spkRef ? spkRef.Satuan : 'Kg'), Ekspedisi: data.Ekspedisi, No_Polisi: data.No_Polisi, Tanggal_Kirim: data.Tanggal_Kirim || today, Status_Kirim: 'Terbit/Dikirim' });
        saveDemoDB(db);
        return resolve({ success: true, data: { noSj: sjNo } });
      }
      if (action === 'updateRecord') {
        var recMap = { spk: ['spk', 'ID_SPK'], bahan: ['bahanBaku', 'ID_Material'], pr: ['purchaseRequests', 'ID_PR'], produk: ['masterProduk', 'SKU'], bom: ['bomResep', 'Kode_BOM'], sj: ['suratJalan', 'No_SJ'], doc: ['deDokumen', 'id'], pejabat: ['dePejabat', 'id'] };
        var rm = recMap[data.type];
        if (rm) {
          var row = db[rm[0]].find(function(r) { return String(r[rm[1]]) === String(data.id); });
          if (row) { Object.assign(row, data.fields || {}); saveDemoDB(db); }
        }
        return resolve({ success: true, data: {} });
      }
      if (action === 'deleteRecord') {
        var delMap = { spk: ['spk', 'ID_SPK'], bahan: ['bahanBaku', 'ID_Material'], pr: ['purchaseRequests', 'ID_PR'], produk: ['masterProduk', 'SKU'], bom: ['bomResep', 'Kode_BOM'], sj: ['suratJalan', 'No_SJ'], doc: ['deDokumen', 'id'], pejabat: ['dePejabat', 'id'] };
        var dm = delMap[data.type];
        if (dm) {
          db[dm[0]] = db[dm[0]].filter(function(r) { return String(r[dm[1]]) !== String(data.id); });
          saveDemoDB(db);
        }
        return resolve({ success: true, data: {} });
      }
      if (action === 'saveUser') {
        if (data.ID_Pengguna) {
          var ex = db.pengguna.find(function(u) { return u.ID_Pengguna === data.ID_Pengguna; });
          if (ex) { ex.Nama_Lengkap = data.Nama_Lengkap; ex.Role = data.Role; ex.Status = data.Status || 'Aktif'; if (data.Password) ex.Password = data.Password; }
        } else {
          db.pengguna.push({ ID_Pengguna: 'USR-' + ('00' + (db.pengguna.length + 1)).slice(-3), Nama_Lengkap: data.Nama_Lengkap, Role: data.Role, Password: data.Password || '', Status: data.Status || 'Aktif', Is_Protected: false });
        }
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'deleteUser') {
        db.pengguna = db.pengguna.filter(function(u) { return u.ID_Pengguna !== data.ID_Pengguna || u.Is_Protected; });
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'deleteModuleData') {
        var mMap = { SPK_Produksi: 'spk', Surat_Jalan: 'suratJalan', Bahan_Baku: 'bahanBaku', Purchase_Request: 'purchaseRequests', Master_Produk: 'masterProduk', BOM_Resep: 'bomResep', Kapasitas_Produksi: 'kapasitas', DE_Dokumen: 'deDokumen', Audit_Log: 'auditLog' };
        if (mMap[data.modul]) { db[mMap[data.modul]] = []; saveDemoDB(db); }
        return resolve({ success: true, data: {} });
      }
      if (action === 'saveSettings') {
        Object.keys(data).forEach(function(k) {
          var p = db.pengaturan.find(function(x) { return x.Kunci === k; });
          if (p) p.Nilai = data[k]; else db.pengaturan.push({ Kunci: k, Nilai: data[k], Keterangan: 'Pengaturan sistem' });
        });
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'saveStorageConfig') {
        if (data.EMAIL_NOTIFIKASI !== undefined) {
          var pe = db.pengaturan.find(function(x) { return x.Kunci === 'EMAIL_NOTIFIKASI'; });
          if (pe) pe.Nilai = data.EMAIL_NOTIFIKASI; else db.pengaturan.push({ Kunci: 'EMAIL_NOTIFIKASI', Nilai: data.EMAIL_NOTIFIKASI, Keterangan: 'Email notifikasi' });
        }
        db.storageConfig = Object.assign({}, db.storageConfig || {}, { rootFolderId: data.ROOT_FOLDER_ID, uploadsFolderId: data.UPLOADS_FOLDER, exportsFolderId: data.EXPORTS_FOLDER });
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'saveSecrets') {
        Object.keys(data).forEach(function(k) {
          if (data[k] === '__HAPUS__') db.secretsStatus[k] = { ada: false, masked: '' };
          else if (data[k]) db.secretsStatus[k] = { ada: true, masked: data[k].slice(0, 4) + '••••••' + data[k].slice(-3) };
        });
        saveDemoDB(db);
        return resolve({ success: true, data: { secretsStatus: db.secretsStatus } });
      }
      if (action === 'migrasiScan') {
        return resolve({ success: true, data: { dryRun: true, report: [{ sheet: 'Master_Produk', tambah: 2, perbarui: 1, lewati: 3 }, { sheet: 'Bahan_Baku', tambah: 1, perbarui: 0, lewati: 4 }] } });
      }
      if (action === 'deCreateDokumen') {
        var docId = 'DOC-' + ('000' + (db.deDokumen.length + 1)).slice(-4);
        db.deDokumen.unshift({ id: docId, templateId: data.templateId, versi: 1, nomor: 'DRAF', status: 'MENUNGGU_TTD', dataIsian: JSON.stringify(data.dataIsian || {}), kodeVerifikasi: '', terbit: '', oleh: user.nik });
        saveDemoDB(db);
        return resolve({ success: true, data: { id: docId } });
      }
      if (action === 'deSignDokumen' || action === 'deBypassDokumen') {
        var doc = db.deDokumen.find(function(d) { return d.id === data.dokumenId; });
        if (doc) {
          doc.status = 'TERBIT';
          doc.nomor = ('00' + db.deDokumen.length).slice(-3) + '/SPK-RESMI/BNI/XII/2026';
          doc.kodeVerifikasi = 'BNI' + Math.random().toString(36).substring(2, 12).toUpperCase();
          doc.terbit = today + ' ' + new Date().toTimeString().slice(0, 8);
          saveDemoDB(db);
        }
        return resolve({ success: true, data: { nomor: doc ? doc.nomor : '', kodeVerifikasi: doc ? doc.kodeVerifikasi : '' } });
      }
      if (action === 'verifyDoc') {
        var found = db.deDokumen.find(function(d) { return d.kodeVerifikasi === data.kode && d.status === 'TERBIT'; });
        return resolve({ success: true, data: found ? { valid: true, nomor: found.nomor, terbit: found.terbit, institusi: 'PT. Bagus Nusantara Indah (#PLANT-BOGOR-01)' } : { valid: false } });
      }
      if (action === 'tpl.list') {
        db.templatesDesain = db.templatesDesain || [];
        var tList = data.jenis ? db.templatesDesain.filter(function(t) { return t.Jenis === data.jenis; }) : db.templatesDesain;
        return resolve({ success: true, data: { templates: tList } });
      }
      if (action === 'tpl.save') {
        db.templatesDesain = db.templatesDesain || [];
        if (data.TemplateID) {
          var exT = db.templatesDesain.find(function(t) { return t.TemplateID === data.TemplateID; });
          if (exT) Object.assign(exT, data);
        } else {
          var tId = 'TPL-' + ('00' + (db.templatesDesain.length + 1)).slice(-3);
          var hasAct = db.templatesDesain.some(function(t) { return t.Jenis === data.Jenis && t.Aktif === 'TRUE'; });
          db.templatesDesain.push(Object.assign({}, data, { TemplateID: tId, Aktif: hasAct ? 'FALSE' : 'TRUE' }));
        }
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'tpl.setAktif') {
        db.templatesDesain = db.templatesDesain || [];
        var tgt = db.templatesDesain.find(function(t) { return t.TemplateID === data.TemplateID; });
        if (tgt) db.templatesDesain.forEach(function(t) { if (t.Jenis === tgt.Jenis) t.Aktif = (t.TemplateID === data.TemplateID) ? 'TRUE' : 'FALSE'; });
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'tpl.delete') {
        db.templatesDesain = (db.templatesDesain || []).filter(function(t) { return t.TemplateID !== data.TemplateID; });
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'doc.data') {
        db.templatesDesain = db.templatesDesain || [];
        var jenis = data.jenis || 'LABEL_PRODUK';
        var tpls = db.templatesDesain.filter(function(t) { return t.Jenis === jenis; });
        var aktif = data.TemplateID ? tpls.find(function(t) { return t.TemplateID === data.TemplateID; }) : (tpls.find(function(t) { return t.Aktif === 'TRUE'; }) || tpls[0] || null);
        var dRows = [];
        if (jenis === 'LABEL_PRODUK' || jenis === 'KARTU_SPK') {
          dRows = db.spk.map(function(s) { return { id: s.ID_SPK, kode_spk: s.Kode_SPK, pelanggan: s.Pelanggan, produk: s.Nama_Produk, qty: s.Qty_Target + ' ' + s.Satuan, lini: 'Lini ' + s.Lini, status: s.Status, tanggal: s.Tanggal, qr: s.Kode_SPK }; });
        } else if (jenis === 'SURAT_JALAN') {
          dRows = db.suratJalan.map(function(j) { return { id: j.No_SJ, no_sj: j.No_SJ, kode_spk: j.Kode_SPK, pelanggan: j.Pelanggan, tujuan: j.Tujuan, qty: j.Qty_Kirim + ' ' + j.Satuan, ekspedisi: j.Ekspedisi, nopol: j.No_Polisi, tanggal: j.Tanggal_Kirim, qr: j.No_SJ }; });
        } else if (jenis === 'ID_OPERATOR') {
          dRows = db.pengguna.map(function(u) { return { id: u.ID_Pengguna, nama: u.Nama_Lengkap, role: u.Role, qr: u.ID_Pengguna }; });
        }
        return resolve({ success: true, data: { jenis: jenis, template: aktif, templates: tpls, rows: dRows } });
      }
      if (action === 'file.upload') {
        db.demoFiles = db.demoFiles || {};
        var fId = 'DEMO-PNG-' + Date.now();
        db.demoFiles[fId] = 'data:' + (data.mime || 'image/png') + ';base64,' + String(data.base64 || '').replace(/^data:[^;]+;base64,/, '');
        saveDemoDB(db);
        return resolve({ success: true, data: { fileId: fId } });
      }
      if (action === 'file.get') {
        db.demoFiles = db.demoFiles || {};
        return resolve({ success: true, data: { dataUrl: db.demoFiles[data.fileId] || '' } });
      }
      if (action === 'akses.get') {
        var dRoles = ['Admin', 'Operator Produksi', 'Quality Control (QC)', 'Logistik & Gudang'];
        var dFitur = [
          { id: 'dashboard', label: 'Dashboard & Kapasitas', menu: ['dashboard'], ubah: true },
          { id: 'spk', label: 'Perintah Produksi (SPK) & QC', menu: ['spk'], ubah: true },
          { id: 'surat_jalan', label: 'Surat Jalan Armada', menu: ['surat-jalan'], ubah: true },
          { id: 'bahan_baku', label: 'Bahan Baku & Kontrol ROP', menu: ['bahan-baku'], ubah: true },
          { id: 'pr', label: 'Purchase Request (PR / PO)', menu: ['pr'], ubah: true },
          { id: 'produk', label: 'Master Produk Jadi (SKU)', menu: ['produk'], ubah: true },
          { id: 'bom', label: 'BOM Resep & Simulator HPP', menu: ['bom'], ubah: true },
          { id: 'laporan', label: 'Laporan Multi-Periode & Cetak A4', menu: ['laporan', 'cetak-a4'], ubah: false },
          { id: 'surat_resmi', label: 'Surat Menyurat (Doc Engine)', menu: ['surat-resmi'], ubah: true },
          { id: 'studio', label: 'Studio Dokumen Massal', menu: ['studio'], ubah: true },
          { id: 'pengguna', label: 'Pengguna & Audit Log', menu: ['pengguna'], ubah: false }
        ];
        var dAtur = {};
        dRoles.forEach(function(r) {
          var p = db.pengaturan.find(function(x) { return x.Kunci === 'AKSES_PERAN_' + r; });
          dAtur[r] = (p && p.Nilai) ? JSON.parse(p.Nilai) : null;
        });
        var dSubjek = dRoles.map(function(r) {
          var b = {};
          dFitur.forEach(function(f) { b[f.id] = r === 'Admin' ? (f.ubah ? 'crud' : 'baca') : (f.id === 'pengguna' ? 'tidak' : 'baca'); });
          return { id: r, nama: r, anggota: db.pengguna.filter(function(u) { return u.Role === r; }).length, peran: r, bawaan: b };
        });
        return resolve({ success: true, data: { mode: 'peran', kebal: ['Superadmin'], fitur: dFitur, subjek: dSubjek, atur: dAtur } });
      }
      if (action === 'akses.simpan') {
        Object.keys(data.atur || {}).forEach(function(r) {
          var key = 'AKSES_PERAN_' + r;
          var val = data.atur[r] ? JSON.stringify(data.atur[r]) : '';
          var p = db.pengaturan.find(function(x) { return x.Kunci === key; });
          if (p) p.Nilai = val; else db.pengaturan.push({ Kunci: key, Nilai: val, Keterangan: 'Hak akses khusus peran ' + r });
        });
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      if (action === 'resetDatabase') {
        db.spk = []; db.purchaseRequests = []; db.suratJalan = [];
        saveDemoDB(db);
        return resolve({ success: true, data: {} });
      }
      return resolve({ success: true, data: {} });
    });
  }

  window.API = { call: callApi, clearSwr: clearSwr, isDemoMode: isDemoMode, keepWarm: keepWarm, consumeFreshBootstrap: consumeFreshBootstrap };
})();
