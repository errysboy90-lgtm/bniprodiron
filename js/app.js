/**
 * app.js — Controller SPA 13 Modul BNI PlantOps v2.4 PRO
 * Prinsip Instant UX: 0ms SPA Navigation, Optimistic UI + localStorage, SWR API
 */

var APP_STATE = {
  token: null,
  user: null,
  data: null,
  chartTren: null,
  currentReportMode: 'harian',
  lastReport: null
};

var NAMA_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

document.addEventListener('DOMContentLoaded', function() {
  if (window.lucide) lucide.createIcons();
  if (API.isDemoMode()) {
    var b = document.getElementById('demo-banner');
    if (b) b.classList.remove('hidden');
  }
  startClockWIB();
  initDefaultDates();
  API.keepWarm();
  loadPublicTelemetry();
  restoreSession();
});

function escapeHtml(str) {
  return String(str === null || str === undefined ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function showToast(msg) {
  var box = document.getElementById('toast-container');
  var el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(function() { el.remove(); }, 3500);
}

function startClockWIB() {
  function tick() {
    var str = new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour12: false });
    var el = document.getElementById('live-clock');
    if (el) el.textContent = str + ' WIB';
  }
  tick();
  setInterval(tick, 1000);
}

function initDefaultDates() {
  var today = new Date().toISOString().slice(0, 10);
  ['spk-tanggal', 'sj-tgl', 'rep-tanggal'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.value = today;
  });
  var blnSel = document.getElementById('dash-bulan');
  if (blnSel) {
    var curM = new Date().getMonth() + 1;
    blnSel.innerHTML = NAMA_BULAN.map(function(n, idx) {
      return '<option value="' + (idx + 1) + '"' + ((idx + 1) === curM ? ' selected' : '') + '>' + n + '</option>';
    }).join('') + '<option value="ALL">Semua Bulan</option>';
  }
}

function scrollToLogin() {
  var el = document.getElementById('lp-login-gate');
  if (el) el.scrollIntoView({ behavior: 'smooth' });
}

function togglePass(id) {
  var inp = document.getElementById(id);
  if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
}

function toggleTheme() {
  var root = document.documentElement;
  var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  localStorage.setItem('bni_theme', next);
}

function toggleSidebar(open) {
  document.getElementById('app-sidebar').classList.toggle('open', open);
  document.getElementById('mobile-backdrop').classList.toggle('hidden', !open);
}

/* ================= TELEMETRI & LOGIN (INLINE + WORKSTATION MODAL) ================= */

function loadPublicTelemetry() {
  API.call('publicTelemetry', {}, '', { swr: true, dedupe: true }).then(function(res) {
    var d = res.data;
    if (!d) return;
    document.getElementById('pub-active-spk').textContent = d.activeSpkCount;
    document.getElementById('pub-active-lines').textContent = d.activeLines;
    document.getElementById('pub-op-pct').textContent = d.operationalPct + '%';
    var c = document.getElementById('pub-gauge-circle');
    if (c) c.style.strokeDashoffset = 251.2 - (251.2 * (d.operationalPct / 100));
  }).catch(function() {});
}

function openWorkstationModal() {
  document.getElementById('modal-title').textContent = 'Gerbang Otorisasi Workstation (BNI CORE V4.8-OPS)';
  document.getElementById('modal-body').innerHTML =
    '<form onsubmit="handleLogin(event, \'modal\')" style="display:flex;flex-direction:column;gap:12px;">' +
    '<label style="font-size:12px;">Peran Sistem<select id="m-login-role" style="width:100%;margin-top:4px;">' +
    '<option value="Superadmin">Superadmin</option><option value="Admin">Admin (Terbatas)</option>' +
    '<option value="Operator Produksi">Operator Produksi</option><option value="Quality Control (QC)">Quality Control (QC)</option>' +
    '<option value="Logistik & Gudang">Logistik & Gudang</option></select></label>' +
    '<label style="font-size:12px;">Stasiun Kerja<select id="m-login-ws" style="width:100%;margin-top:4px;">' +
    '<option value="WS-MAIN-01">WS-MAIN-01</option><option value="WS-LINI-UNP">WS-LINI-UNP</option>' +
    '<option value="WS-LINI-BEUGEL">WS-LINI-BEUGEL</option><option value="WS-LINI-ARM-BRACE">WS-LINI-ARM-BRACE</option><option value="WS-LINI-KLEM">WS-LINI-KLEM</option>' +
    '<option value="WS-QC-LAB">WS-QC-LAB</option><option value="WS-GUDANG">WS-GUDANG</option></select></label>' +
    '<label style="font-size:12px;">NIK / Nama Pengguna<input type="text" id="m-login-nik" value="BNI-0001" placeholder="NIK atau Nama Lengkap" required style="width:100%;margin-top:4px;"></label>' +
    '<label style="font-size:12px;">Kata Sandi<div class="pass-wrap" style="margin-top:4px;"><input type="password" id="m-login-pass" placeholder="Masukkan kata sandi" required><button type="button" class="pass-eye-btn" onclick="togglePass(\'m-login-pass\')" aria-label="Lihat Sandi"><i data-lucide="eye"></i></button></div></label>' +
    '<div id="m-login-err" class="lp-login-error hidden"></div>' +
    '<button type="submit" class="btn-amber">Masuk ke Workspace</button></form>';
  document.getElementById('app-modal').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function handleLogin(e, mode) {
  e.preventDefault();
  var isModal = mode === 'modal';
  var roleEl = document.getElementById(isModal ? 'm-login-role' : 'login-role');
  var wsEl = document.getElementById(isModal ? 'm-login-ws' : 'login-ws');
  var payload = {
    role: roleEl ? roleEl.value : '',
    workstation: wsEl ? wsEl.value : 'WS-MAIN-01',
    nik: document.getElementById(isModal ? 'm-login-nik' : 'login-nik').value.trim(),
    password: document.getElementById(isModal ? 'm-login-pass' : 'login-pass').value
  };
  var errEl = document.getElementById(isModal ? 'm-login-err' : 'login-error');
  errEl.classList.add('hidden');

  API.call('login', payload, '').then(function(res) {
    APP_STATE.token = res.data.token;
    APP_STATE.user = res.data.user;
    localStorage.setItem('bni_plantops_sess', JSON.stringify({
      token: res.data.token,
      expiresAt: Date.now() + (6 * 3600 * 1000)
    }));
    if (res.data.bootstrap) {
      APP_STATE.data = res.data.bootstrap;
      localStorage.setItem('bni_bootstrap_cache', JSON.stringify(res.data.bootstrap));
    }
    closeModal();
    enterWorkspace(!!res.data.bootstrap);
  }).catch(function(err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  });
}

function restoreSession() {
  var savedTheme = localStorage.getItem('bni_theme');
  if (savedTheme) document.documentElement.setAttribute('data-theme', savedTheme);
  try {
    var raw = localStorage.getItem('bni_plantops_sess');
    if (!raw) return;
    var parsed = JSON.parse(raw);
    if (!parsed.token || Date.now() > parsed.expiresAt) {
      localStorage.removeItem('bni_plantops_sess');
      return;
    }
    APP_STATE.token = parsed.token;
    enterWorkspace();
  } catch (e) {
    localStorage.removeItem('bni_plantops_sess');
  }
}

var IDLE_TIMEOUT_MS = 15 * 60 * 1000;
var _idleTimer = null;
var _idleBound = false;

function resetIdleTimer() {
  if (!APP_STATE.token) return;
  clearTimeout(_idleTimer);
  _idleTimer = setTimeout(function() {
    if (APP_STATE.token) {
      handleLogout();
      showToast('Sesi berakhir otomatis karena tidak ada aktivitas selama 15 menit.');
    }
  }, IDLE_TIMEOUT_MS);
}

function startIdleWatcher() {
  if (!_idleBound) {
    ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'].forEach(function(evt) {
      document.addEventListener(evt, resetIdleTimer, { passive: true });
    });
    _idleBound = true;
  }
  resetIdleTimer();
}

function stopIdleWatcher() {
  clearTimeout(_idleTimer);
  _idleTimer = null;
}

function handleLogout() {
  stopIdleWatcher();
  localStorage.removeItem('bni_plantops_sess');
  localStorage.removeItem('bni_bootstrap_cache');
  API.clearSwr();
  APP_STATE.token = null;
  APP_STATE.user = null;
  document.getElementById('app-view').classList.add('hidden');
  document.getElementById('landing-view').classList.remove('hidden');
}

function enterWorkspace(skipNetwork) {
  document.getElementById('landing-view').classList.add('hidden');
  document.getElementById('app-view').classList.remove('hidden');
  startIdleWatcher();
  API.keepWarm();

  if (skipNetwork && APP_STATE.data) {
    applyRBACUI();
    renderAllModules();
    return;
  }

  // Instant UX: muat snapshot localStorage seketika (0ms), lalu sinkronisasi latar belakang
  var cached = localStorage.getItem('bni_bootstrap_cache');
  if (cached) {
    try {
      var parsed = JSON.parse(cached);
      APP_STATE.data = parsed;
      APP_STATE.user = parsed.user;
      applyRBACUI();
      renderAllModules();
    } catch (e) {}
  }
  refreshData(false);
}

function refreshData(force) {
  var fresh = API.consumeFreshBootstrap();
  if (fresh) {
    APP_STATE.data = fresh;
    APP_STATE.user = fresh.user;
    localStorage.setItem('bni_bootstrap_cache', JSON.stringify(fresh));
    applyRBACUI();
    renderAllModules();
    return;
  }
  if (force) API.clearSwr();
  API.call('bootstrap', {}, APP_STATE.token, { swr: !force, dedupe: true }).then(function(res) {
    APP_STATE.data = res.data;
    APP_STATE.user = res.data.user;
    localStorage.setItem('bni_bootstrap_cache', JSON.stringify(res.data));
    applyRBACUI();
    renderAllModules();
    if (force) showToast('Data tersinkronisasi (' + (res.ms || 0) + ' ms).');
  }).catch(function(err) {
    showToast(err.message);
    if (err.message.indexOf('Sesi') !== -1) handleLogout();
  });
}

function applyRBACUI() {
  var u = APP_STATE.user;
  if (!u) return;
  document.getElementById('sb-nama').textContent = u.nama;
  document.getElementById('sb-role').textContent = u.role;
  document.getElementById('sb-avatar').textContent = u.nama.substring(0, 2).toUpperCase();

  var isSuper = u.role === 'Superadmin';
  document.querySelectorAll('.superadmin-only').forEach(function(el) {
    el.classList.toggle('hidden', !isSuper);
  });
  document.querySelectorAll('.superadmin-only-opt').forEach(function(el) {
    el.disabled = !isSuper;
  });
  var navUser = document.getElementById('nav-pengguna');
  if (navUser) navUser.classList.toggle('hidden', !(isSuper || u.role === 'Admin'));

  // Terapkan menu dinamis dari gas-hak-akses-role (me.aksesMenu)
  if (!isSuper && u.aksesMenu) {
    document.querySelectorAll('.nav-item[data-tab]').forEach(function(btn) {
      var tab = btn.getAttribute('data-tab');
      if (u.aksesMenu[tab] !== undefined) {
        btn.classList.toggle('hidden', u.aksesMenu[tab] === 'tidak');
      }
    });
    var curActive = document.querySelector('.tab-panel.active');
    if (curActive) {
      var curId = curActive.id.replace('tab-', '');
      if (u.aksesMenu[curId] === 'tidak' && curId !== 'dashboard') switchTab('dashboard');
    }
  }
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-panel').forEach(function(p) { p.classList.remove('active'); });
  document.querySelectorAll('.nav-item').forEach(function(b) { b.classList.remove('active'); });
  var panel = document.getElementById('tab-' + tabId);
  var btn = document.querySelector('.nav-item[data-tab="' + tabId + '"]');
  if (panel) panel.classList.add('active');
  if (btn) {
    btn.classList.add('active');
    document.getElementById('header-title').textContent = btn.textContent.trim();
  }
  toggleSidebar(false);
  if (tabId === 'laporan') reloadCurrentReport();
  if (tabId === 'cetak-a4') renderA4Preview();
  if (tabId === 'studio' && window.StudioUI) StudioUI.init();
  if (tabId === 'akses' && window.AksesUI) AksesUI.init();
}

/* ================= RENDER SEMUA MODUL ================= */

function renderAllModules() {
  populateSelects();
  renderDashboard();
  renderSPKTable();
  renderBahanTable();
  renderPRTable();
  renderProdukTable();
  renderBomTable();
  renderSJTable();
  renderDocEngineModule();
  renderUsersAndAudit();
  renderPengaturanModule();
  renderSecretsStatus();
  if (document.getElementById('spk-items-container') && document.getElementById('spk-items-container').children.length === 0) addSpkItemRow();
  if (document.getElementById('sj-items-container') && document.getElementById('sj-items-container').children.length === 0) addSjItemRow();
  if (window.lucide) lucide.createIcons();
}

function populateSelects() {}

function renderDashboard() {
  var d = APP_STATE.data;
  if (!d) return;
  var thn = document.getElementById('dash-tahun').value;
  var bln = document.getElementById('dash-bulan').value;
  var lini = document.getElementById('dash-lini').value;

  var spkFiltered = d.spk.filter(function(s) {
    if (lini !== 'ALL' && s.Lini !== lini) return false;
    if (thn !== 'ALL' && String(s.Tanggal).indexOf(thn) !== 0) return false;
    if (bln !== 'ALL' && String(s.Tanggal).substring(5, 7) !== ('0' + bln).slice(-2)) return false;
    return true;
  });

  var aman = 0, kritis = 0;
  d.bahanBaku.forEach(function(b) { if (b.Status_ROP === 'Aman') aman++; else kritis++; });
  var berjalan = 0, selesai = 0;
  spkFiltered.forEach(function(s) { if (s.Status === 'Selesai QC') selesai++; else berjalan++; });

  document.getElementById('kpi-produk').textContent = d.masterProduk.length;
  document.getElementById('kpi-bahan').textContent = aman;
  document.getElementById('kpi-proses').textContent = berjalan;
  document.getElementById('kpi-selesai').textContent = selesai;
  document.getElementById('kpi-kritis').textContent = kritis;

  renderKapasitasGrid(thn, bln, lini);
  renderTrenChart(thn, lini);
  renderRopAlerts();

  document.getElementById('dash-spk-tbody').innerHTML = spkFiltered.slice(0, 5).map(function(s) {
    return '<tr><td class="mono">' + escapeHtml(s.Kode_SPK) + '</td><td>' + escapeHtml(s.Nama_Produk) +
      '</td><td>Lini ' + escapeHtml(s.Lini) + '</td><td class="mono">' + s.Qty_Target + ' ' + escapeHtml(s.Satuan) +
      '</td><td>' + statusBadge(s.Status) + '</td><td class="mono">' + escapeHtml(s.Tanggal) + '</td></tr>';
  }).join('') || '<tr><td colspan="6" class="muted">Belum ada data SPK pada filter ini.</td></tr>';
}

function renderKapasitasGrid(thn, bln, liniFilter) {
  var d = APP_STATE.data;
  var targetYear = thn === 'ALL' ? new Date().getFullYear() : Number(thn);
  var targetMonth = bln === 'ALL' ? (new Date().getMonth() + 1) : Number(bln);
  var lines = liniFilter === 'ALL' ? ['UNP', 'Beugel', 'Arm Brace', 'Klem'] : [liniFilter];

  document.getElementById('kapasitas-grid').innerHTML = lines.map(function(ln) {
    var kb = d.kapasitas.find(function(k) { return Number(k.Tahun) === targetYear && Number(k.Bulan_Index) === targetMonth && k.Lini === ln; });
    var kt = d.kapasitas.find(function(k) { return Number(k.Tahun) === targetYear && Number(k.Bulan_Index) === 0 && k.Lini === ln; });
    var rb = 0, rt = 0;
    d.spk.forEach(function(s) {
      if (s.Lini !== ln || s.Status !== 'Selesai QC') return;
      var t = String(s.Tanggal || '');
      if (t.indexOf(String(targetYear)) === 0) {
        rt += Number(s.Qty_Target) || 0;
        if (Number(t.substring(5, 7)) === targetMonth) rb += Number(s.Qty_Target) || 0;
      }
    });
    var tb = kb ? Number(kb.Kapasitas_Target) : 0, tt = kt ? Number(kt.Kapasitas_Target) : 0;
    var satB = (kb && kb.Satuan) ? kb.Satuan : 'Kg';
    var satT = (kt && kt.Satuan) ? kt.Satuan : 'Kg';
    var pb = tb > 0 ? Math.round((rb / tb) * 100) : 0, pt = tt > 0 ? Math.round((rt / tt) * 100) : 0;
    return '<div class="kap-card"><div class="kap-top"><strong>Lini ' + ln + '</strong><span class="mono">' + (NAMA_BULAN[targetMonth - 1] || '') + ' ' + targetYear + '</span></div>' +
      '<div class="muted">Bulanan: <strong class="mono">' + rb.toLocaleString('id-ID') + ' / ' + tb.toLocaleString('id-ID') + ' ' + escapeHtml(satB) + ' (' + pb + '%)</strong></div>' +
      '<div class="kap-bar-bg"><div class="kap-bar-fill ' + (pb > 95 ? 'overload' : 'optimal') + '" style="width:' + Math.min(100, pb) + '%"></div></div>' +
      '<div class="muted">Tahunan: <strong class="mono">' + rt.toLocaleString('id-ID') + ' / ' + tt.toLocaleString('id-ID') + ' ' + escapeHtml(satT) + ' (' + pt + '%)</strong></div>' +
      '<div class="kap-bar-bg"><div class="kap-bar-fill" style="width:' + Math.min(100, pt) + '%"></div></div></div>';
  }).join('');
}

function renderTrenChart(thn, lini) {
  var ctx = document.getElementById('chart-tren');
  if (!ctx || !window.Chart) return;
  var filtered = (APP_STATE.data.trenProduksi || []).filter(function(t) {
    if (thn !== 'ALL' && Number(t.Tahun) !== Number(thn)) return false;
    if (lini !== 'ALL' && t.Lini !== lini) return false;
    return true;
  });
  if (APP_STATE.chartTren) APP_STATE.chartTren.destroy();
  APP_STATE.chartTren = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: filtered.length ? filtered.map(function(t) { return t.Nama_Bulan + ' Lini ' + t.Lini; }) : ['Belum ada data'],
      datasets: [
        { label: 'Output Selesai', data: filtered.map(function(t) { return Number(t.Output_Selesai) || 0; }), backgroundColor: '#2DD4BF', borderRadius: 4 },
        { label: 'Dalam Proses', data: filtered.map(function(t) { return Number(t.Output_Proses) || 0; }), backgroundColor: '#E2B679', borderRadius: 4 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#CBD5E1' } } } }
  });
}

function renderRopAlerts() {
  var list = APP_STATE.data.bahanBaku.filter(function(b) { return b.Status_ROP !== 'Aman'; });
  document.getElementById('rop-alerts-list').innerHTML = list.length ? list.map(function(b) {
    return '<div class="alert-item"><div><strong>' + escapeHtml(b.Nama_Material) + '</strong><div class="muted mono">Stok: ' +
      b.Stok_Saat_Ini + ' / Min ROP: ' + b.Stok_Min_ROP + ' ' + escapeHtml(b.Satuan) + '</div></div>' +
      '<button class="btn-amber btn-sm" onclick="quickCreatePR(\'' + escapeHtml(b.Kode_Material) + '\')">+ Order PR</button></div>';
  }).join('') : '<div class="muted">Seluruh stok bahan baku berada di atas batas aman ROP.</div>';
}

function statusBadge(st) {
  if (['Selesai QC', 'Aman', 'Released', 'Diterima', 'Selesai', 'Aktif', 'TERBIT', 'BERHASIL'].indexOf(st) !== -1) return '<span class="badge badge-ok">' + escapeHtml(st) + '</span>';
  if (['Rework', 'Kritis', 'Dibatalkan', 'Nonaktif', 'DITOLAK', 'GAGAL'].indexOf(st) !== -1) return '<span class="badge badge-bad">' + escapeHtml(st) + '</span>';
  return '<span class="badge badge-warn">' + escapeHtml(st) + '</span>';
}

/* ================= SPK, AUDIT BOM MODAL, QC ================= */

function actionBtnsHtml(type, id) {
  var isSuper = APP_STATE.user && APP_STATE.user.role === 'Superadmin';
  return '<span style="display:inline-flex;gap:4px;vertical-align:middle;">' +
    '<button type="button" class="btn-icon-sm" title="Lihat" onclick="viewRecordModal(\'' + type + '\',\'' + escapeHtml(id) + '\')"><i data-lucide="eye"></i></button>' +
    '<button type="button" class="btn-icon-sm" title="Edit" onclick="editRecordModal(\'' + type + '\',\'' + escapeHtml(id) + '\')"><i data-lucide="pencil"></i></button>' +
    (isSuper ? '<button type="button" class="btn-icon-sm" style="color:#FCA5A5;" title="Hapus" onclick="deleteRecord(\'' + type + '\',\'' + escapeHtml(id) + '\')"><i data-lucide="trash-2"></i></button>' : '') +
    '</span>';
}

function findRecordByType(type, id) {
  var d = APP_STATE.data;
  var map = {
    spk: [d.spk, 'ID_SPK', 'Perintah Produksi (SPK)', ['Pelanggan', 'Qty_Target', 'Satuan', 'Lini', 'Status', 'Catatan_QC']],
    bahan: [d.bahanBaku, 'ID_Material', 'Bahan Baku', ['Nama_Material', 'Lokasi_Rak', 'Stok_Saat_Ini', 'Stok_Min_ROP', 'Satuan', 'Supplier']],
    pr: [d.purchaseRequests, 'ID_PR', 'Purchase Request (PR)', ['Qty_Ajuan', 'Satuan', 'Supplier', 'Status_PR']],
    produk: [d.masterProduk, 'SKU', 'Master Produk', ['Nama_Produk', 'Kategori', 'Satuan', 'Berat_Netto_Kg', 'Harga_HPP', 'Status']],
    bom: [d.bomResep, 'Kode_BOM', 'BOM Resep', ['Basis_Output', 'Total_HPP', 'Status', 'Catatan_Prosedur']],
    sj: [d.suratJalan, 'No_SJ', 'Surat Jalan', ['Tujuan', 'Qty_Kirim', 'Satuan', 'Ekspedisi', 'No_Polisi', 'Status_Kirim']],
    doc: [d.deDokumen, 'id', 'Dokumen Surat', ['nomor', 'status']],
    pejabat: [d.dePejabat, 'id', 'Pejabat Penandatangan', ['nama', 'jabatan', 'nip', 'email']]
  };
  var cfg = map[type];
  if (!cfg) return null;
  var rec = (cfg[0] || []).find(function(r) { return String(r[cfg[1]]) === String(id); });
  return { rec: rec, key: cfg[1], title: cfg[2], editable: cfg[3] };
}

function viewRecordModal(type, id) {
  var info = findRecordByType(type, id);
  if (!info || !info.rec) return;
  document.getElementById('modal-title').textContent = 'Detail ' + info.title + ' — ' + id;
  document.getElementById('modal-body').innerHTML = '<div style="display:grid;gap:8px;font-size:13px;">' +
    Object.keys(info.rec).map(function(k) {
      return '<div><strong>' + escapeHtml(k) + ':</strong> <span class="mono">' + escapeHtml(info.rec[k]) + '</span></div>';
    }).join('') + '</div>';
  document.getElementById('app-modal').classList.remove('hidden');
}

function editRecordModal(type, id) {
  var info = findRecordByType(type, id);
  if (!info || !info.rec) return;
  document.getElementById('modal-title').textContent = 'Edit ' + info.title + ' — ' + id;
  document.getElementById('modal-body').innerHTML =
    '<form onsubmit="submitEditRecord(event,\'' + type + '\',\'' + escapeHtml(id) + '\')" style="display:flex;flex-direction:column;gap:10px;">' +
    info.editable.map(function(f) {
      return '<label style="font-size:12px;">' + escapeHtml(f) + '<input type="text" class="edit-rec-field" data-field="' + escapeHtml(f) + '" value="' + escapeHtml(info.rec[f] === undefined ? '' : info.rec[f]) + '" style="width:100%;margin-top:4px;"></label>';
    }).join('') +
    '<button type="submit" class="btn-amber">Simpan Perubahan</button></form>';
  document.getElementById('app-modal').classList.remove('hidden');
}

function submitEditRecord(e, type, id) {
  e.preventDefault();
  var fields = {};
  document.querySelectorAll('.edit-rec-field').forEach(function(el) { fields[el.dataset.field] = el.value; });
  API.call('updateRecord', { type: type, id: id, fields: fields }, APP_STATE.token).then(function() {
    closeModal();
    showToast('Data diperbarui.');
    refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

function deleteRecord(type, id) {
  if (!confirm('Hapus data ' + id + ' secara permanen?')) return;
  API.call('deleteRecord', { type: type, id: id }, APP_STATE.token).then(function() {
    showToast('Data dihapus.');
    refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

function renderSPKTable() {
  var f = document.getElementById('filter-spk-status').value;
  var rows = APP_STATE.data.spk.filter(function(s) { return f === 'ALL' || s.Status === f; });
  document.getElementById('spk-tbody').innerHTML = rows.map(function(s) {
    return '<tr><td class="mono">' + escapeHtml(s.Kode_SPK) + '</td><td>' + escapeHtml(s.Pelanggan) + '</td><td>' + escapeHtml(s.Nama_Produk) +
      '</td><td class="mono">' + s.Qty_Target + ' ' + escapeHtml(s.Satuan) + '</td><td>Lini ' + escapeHtml(s.Lini) + '</td><td>' + statusBadge(s.Status) +
      '</td><td>' + escapeHtml(s.Catatan_QC || '-') + '</td><td style="white-space:nowrap;">' +
      actionBtnsHtml('spk', s.ID_SPK) + ' ' +
      '<button class="btn-outline btn-sm" onclick="openAuditBomModal(\'' + escapeHtml(s.ID_SPK) + '\')">Audit BOM</button> ' +
      '<button class="btn-outline btn-sm" onclick="openQCModal(\'' + escapeHtml(s.ID_SPK) + '\')">Update/QC</button>' +
      '</td></tr>';
  }).join('');
}

function openAuditBomModal(idSpk) {
  var spk = APP_STATE.data.spk.find(function(s) { return s.ID_SPK === idSpk; });
  if (!spk) return;
  var bom = APP_STATE.data.bomResep.find(function(b) { return b.SKU === spk.SKU; });
  document.getElementById('modal-title').textContent = 'Audit Kebutuhan BOM — ' + spk.Kode_SPK;
  if (!bom) {
    document.getElementById('modal-body').innerHTML = '<p class="muted">Belum ada formula BOM terdaftar untuk SKU ' + escapeHtml(spk.SKU) + '.</p>';
  } else {
    var comps = [];
    try { comps = JSON.parse(bom.Komponen_JSON || '[]'); } catch (e) {}
    var factor = (Number(spk.Qty_Target) || 0) / (Number(bom.Basis_Output) || 100);
    var rowsHtml = comps.map(function(c) {
      var need = Math.round(c.qty * factor * 100) / 100;
      var mat = APP_STATE.data.bahanBaku.find(function(m) { return m.Kode_Material === c.kode_material; });
      var stok = mat ? Number(mat.Stok_Saat_Ini) : 0;
      var ok = stok >= need;
      return '<tr><td class="mono">' + escapeHtml(c.kode_material) + '</td><td class="mono">' + need + '</td><td class="mono">' + stok +
        '</td><td>' + statusBadge(ok ? 'Aman' : 'Kritis') + '</td></tr>';
    }).join('');
    document.getElementById('modal-body').innerHTML =
      '<p style="margin-bottom:10px;font-size:13px;">Produk: <strong>' + escapeHtml(spk.Nama_Produk) + '</strong> | Target: <strong class="mono">' + spk.Qty_Target + ' ' + escapeHtml(spk.Satuan) + '</strong></p>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Material</th><th>Kebutuhan</th><th>Stok Gudang</th><th>Status</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>';
  }
  document.getElementById('app-modal').classList.remove('hidden');
}

var SATUAN_OPTS_HTML = '<option value="Kg">Kg</option><option value="Ton">Ton</option><option value="Pcs">Pcs</option><option value="Zak">Zak</option><option value="Unit">Unit</option><option value="Btg">Btg</option><option value="Set">Set</option><option value="Buah">Buah</option>';

function addSpkItemRow() {
  var opts = (APP_STATE.data ? APP_STATE.data.masterProduk : []).map(function(p) {
    return '<option value="' + escapeHtml(p.SKU) + '">' + escapeHtml(p.SKU + ' - ' + p.Nama_Produk) + '</option>';
  }).join('');
  var row = document.createElement('div');
  row.className = 'bom-row spk-item-row';
  row.innerHTML = '<select class="spk-item-sku" required>' + opts + '</select>' +
    '<input type="number" class="spk-item-qty" placeholder="Qty Target" min="1" required>' +
    '<select class="spk-item-sat">' + SATUAN_OPTS_HTML + '</select>' +
    '<button type="button" class="btn-danger btn-sm" onclick="if(document.querySelectorAll(\'.spk-item-row\').length>1)this.parentElement.remove()">X</button>';
  document.getElementById('spk-items-container').appendChild(row);
}

function submitCreateSPK(e) {
  e.preventDefault();
  var items = [];
  document.querySelectorAll('.spk-item-row').forEach(function(r) {
    var sku = r.querySelector('.spk-item-sku').value;
    var prod = APP_STATE.data.masterProduk.find(function(p) { return p.SKU === sku; });
    items.push({
      SKU: sku,
      Nama_Produk: prod ? prod.Nama_Produk : sku,
      Qty_Target: Number(r.querySelector('.spk-item-qty').value) || 0,
      Satuan: r.querySelector('.spk-item-sat').value || 'Kg'
    });
  });
  var payload = {
    Pelanggan: document.getElementById('spk-pelanggan').value,
    Lini: document.getElementById('spk-lini').value,
    Tanggal: document.getElementById('spk-tanggal').value,
    items: items
  };
  API.call('createSPK', payload, APP_STATE.token).then(function(res) {
    showToast('SPK ' + res.data.kode + ' diterbitkan.');
    e.target.reset();
    document.getElementById('spk-items-container').innerHTML = '';
    addSpkItemRow();
    refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

function openQCModal(idSpk) {
  document.getElementById('modal-title').textContent = 'Perbarui Status / Verifikasi QC';
  document.getElementById('modal-body').innerHTML =
    '<form onsubmit="submitUpdateSPK(event,\'' + escapeHtml(idSpk) + '\')" class="form-grid">' +
    '<select id="qc-status"><option value="Proses">Proses</option><option value="Menunggu QC">Menunggu QC</option><option value="Selesai QC">Selesai QC</option><option value="Rework">Rework (Wajib Catatan)</option></select>' +
    '<input type="text" id="qc-catatan" placeholder="Catatan QC / Hasil Inspeksi">' +
    '<button type="submit" class="btn-amber">Simpan Status</button></form>';
  document.getElementById('app-modal').classList.remove('hidden');
}

function submitUpdateSPK(e, idSpk) {
  e.preventDefault();
  API.call('updateSPKStatus', {
    ID_SPK: idSpk, Status: document.getElementById('qc-status').value, Catatan_QC: document.getElementById('qc-catatan').value
  }, APP_STATE.token).then(function() {
    closeModal();
    showToast('Status SPK diperbarui.');
    refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

function handleDeleteSPK(idSpk) {
  if (!confirm('Hapus SPK ini secara permanen?')) return;
  API.call('deleteSPK', { ID_SPK: idSpk }, APP_STATE.token).then(function() {
    showToast('SPK dihapus.');
    refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

/* ================= BAHAN BAKU, PR, PRODUK, BOM, SURAT JALAN ================= */

function renderBahanTable() {
  document.getElementById('bahan-tbody').innerHTML = APP_STATE.data.bahanBaku.map(function(b) {
    return '<tr><td class="mono">' + escapeHtml(b.Kode_Material) + '</td><td>' + escapeHtml(b.Nama_Material) + '</td><td>' + escapeHtml(b.Lokasi_Rak) +
      '</td><td class="mono">' + b.Stok_Saat_Ini + ' ' + escapeHtml(b.Satuan) + '</td><td class="mono">' + b.Stok_Min_ROP +
      '</td><td>' + statusBadge(b.Status_ROP) + '</td><td>' + escapeHtml(b.Supplier) + '</td>' +
      '<td style="white-space:nowrap;">' + actionBtnsHtml('bahan', b.ID_Material) + ' <button class="btn-amber btn-sm" onclick="quickCreatePR(\'' + escapeHtml(b.Kode_Material) + '\')">+ Order PR</button></td></tr>';
  }).join('');
}

function submitCreateBahan(e) {
  e.preventDefault();
  API.call('createBahanBaku', {
    Kode_Material: document.getElementById('mat-kode').value, Nama_Material: document.getElementById('mat-nama').value,
    Kategori: document.getElementById('mat-kat').value, Lokasi_Rak: document.getElementById('mat-rak').value,
    Stok_Saat_Ini: document.getElementById('mat-stok').value, Stok_Min_ROP: document.getElementById('mat-rop').value,
    Satuan: document.getElementById('mat-satuan').value, Supplier: document.getElementById('mat-supplier').value
  }, APP_STATE.token).then(function() { showToast('Material ditambahkan.'); e.target.reset(); refreshData(true); });
}

function quickCreatePR(kodeMat) {
  var mat = APP_STATE.data.bahanBaku.find(function(b) { return b.Kode_Material === kodeMat; });
  if (!mat) return;
  var qty = prompt('Qty pengajuan PR (' + mat.Satuan + ') untuk ' + mat.Nama_Material + ':', String(Math.max(100, Number(mat.Stok_Min_ROP) * 2)));
  if (!qty) return;
  API.call('createPR', {
    Kode_Material: mat.Kode_Material, Nama_Material: mat.Nama_Material,
    Qty_Ajuan: Number(qty), Satuan: mat.Satuan, Supplier: mat.Supplier
  }, APP_STATE.token).then(function(res) { showToast('PR ' + res.data.kode + ' diajukan.'); refreshData(true); });
}

function renderPRTable() {
  document.getElementById('pr-tbody').innerHTML = APP_STATE.data.purchaseRequests.map(function(p) {
    return '<tr><td class="mono">' + escapeHtml(p.Kode_PR) + '</td><td>' + escapeHtml(p.Nama_Material) + '</td><td class="mono">' +
      p.Qty_Ajuan + ' ' + escapeHtml(p.Satuan) + '</td><td>' + escapeHtml(p.Supplier) + '</td><td>' + escapeHtml(p.Pemohon) +
      '</td><td>' + statusBadge(p.Status_PR) + '</td><td class="mono">' + escapeHtml(p.Tanggal_Ajuan) + '</td><td style="white-space:nowrap;">' +
      actionBtnsHtml('pr', p.ID_PR) + ' ' +
      (p.Status_PR !== 'Diterima' ? '<button class="btn-outline btn-sm" onclick="markPRReceived(\'' + escapeHtml(p.ID_PR) + '\')">Terima Barang</button>' : '') +
      '</td></tr>';
  }).join('');
}

function markPRReceived(idPr) {
  API.call('updatePRStatus', { ID_PR: idPr, Status_PR: 'Diterima' }, APP_STATE.token).then(function() {
    showToast('PR diterima & stok bahan baku bertambah.');
    refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

function getNextProductSKU() {
  var list = (APP_STATE.data && APP_STATE.data.masterProduk) ? APP_STATE.data.masterProduk : [];
  var maxNum = 0;
  list.forEach(function(p) {
    var m = String(p.SKU || '').match(/BNI-PROD-(\d+)/i);
    if (m && Number(m[1]) > maxNum) maxNum = Number(m[1]);
  });
  var next = maxNum > 0 ? maxNum + 1 : list.length + 1;
  return 'BNI-PROD-' + ('0' + next).slice(-2);
}

function renderProdukTable() {
  var skuInp = document.getElementById('prod-sku');
  if (skuInp && !skuInp.value) skuInp.value = getNextProductSKU();
  document.getElementById('produk-tbody').innerHTML = APP_STATE.data.masterProduk.map(function(p) {
    return '<tr><td class="mono">' + escapeHtml(p.SKU) + '</td><td>' + escapeHtml(p.Nama_Produk) + '</td><td>' + escapeHtml(p.Kategori) +
      '</td><td>' + escapeHtml(p.Satuan) + '</td><td class="mono">' + p.Berat_Netto_Kg + '</td><td class="mono">Rp ' +
      Number(p.Harga_HPP).toLocaleString('id-ID') + '</td><td>' + statusBadge(p.Status) + '</td><td style="white-space:nowrap;">' +
      actionBtnsHtml('produk', p.SKU) + '</td></tr>';
  }).join('');
}

function submitCreateProduk(e) {
  e.preventDefault();
  API.call('createMasterProduk', {
    SKU: document.getElementById('prod-sku').value, Nama_Produk: document.getElementById('prod-nama').value,
    Kategori: document.getElementById('prod-kat').value, Satuan: document.getElementById('prod-sat').value,
    Berat_Netto_Kg: document.getElementById('prod-netto').value, Harga_HPP: document.getElementById('prod-hpp').value
  }, APP_STATE.token).then(function() {
    showToast('Master produk ditambahkan.');
    e.target.reset();
    document.getElementById('prod-sku').value = '';
    refreshData(true);
  });
}

function renderBomTable() {
  var boms = APP_STATE.data.bomResep || [];
  var container = document.getElementById('bom-cards-list');
  if (container) {
    container.innerHTML = boms.map(function(b) {
      var comps = [];
      try { comps = JSON.parse(b.Komponen_JSON || '[]'); } catch (e) {}
      var ingHtml = comps.map(function(c) {
        var mat = (APP_STATE.data.bahanBaku || []).find(function(m) { return m.Kode_Material === c.kode_material; });
        var nm = mat ? mat.Nama_Material : (c.nama_material || c.kode_material);
        var sat = mat ? mat.Satuan : (c.satuan || 'Kg');
        return '<div class="bom-ing-row"><span class="mono">' + escapeHtml(c.kode_material) + ' • ' + escapeHtml(nm) + '</span>' +
          '<strong class="mono" style="color:var(--amber-400);">' + c.qty + ' ' + escapeHtml(sat) + '</strong></div>';
      }).join('') || '<div class="muted">Belum ada komponen bahan.</div>';

      return '<div class="bom-recipe-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">' +
          '<div>' +
            '<div class="mono" style="font-size:11px;color:var(--cyan-400);">#' + escapeHtml(b.Kode_BOM) + ' • ' + escapeHtml(b.SKU) + ' ' + statusBadge(b.Status === 'Released' ? 'TERKUNCI (RILIS)' : b.Status) + '</div>' +
            '<h3 style="font-size:18px;margin-top:4px;">' + escapeHtml(b.Nama_Produk) + '</h3>' +
            '<div class="muted">Basis Output: <strong style="color:var(--text-main);">' + b.Basis_Output + ' ' + escapeHtml(b.Satuan_Output) + '</strong></div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:12px;">' +
            '<div style="text-align:right;"><div style="font-size:10px;color:var(--text-muted);letter-spacing:.05em;">EST. HPP FORMULA</div><strong class="mono" style="font-size:18px;color:var(--emerald-500);">Rp ' + Number(b.Total_HPP).toLocaleString('id-ID') + '</strong></div>' +
            '<span style="display:inline-flex;gap:4px;">' +
              '<button type="button" class="btn-icon-sm" title="Lihat" onclick="viewRecordModal(\'bom\',\'' + escapeHtml(b.Kode_BOM) + '\')"><i data-lucide="eye"></i></button>' +
              '<button type="button" class="btn-icon-sm" title="Edit" onclick="openBomBuilderModal(\'' + escapeHtml(b.Kode_BOM) + '\')"><i data-lucide="pencil"></i></button>' +
              (APP_STATE.user && APP_STATE.user.role === 'Superadmin' ? '<button type="button" class="btn-icon-sm" style="color:#FCA5A5;" title="Hapus" onclick="deleteRecord(\'bom\',\'' + escapeHtml(b.Kode_BOM) + '\')"><i data-lucide="trash-2"></i></button>' : '') +
            '</span>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:6px;">' + ingHtml + '</div>' +
      '</div>';
    }).join('') || '<div class="card muted">Belum ada formula BOM terdaftar. Klik <b>+ Buat Resep BOM Baru</b>.</div>';
  }

  var simSel = document.getElementById('sim-bom-select');
  if (simSel) {
    simSel.innerHTML = boms.map(function(b) {
      return '<option value="' + escapeHtml(b.Kode_BOM) + '">#' + escapeHtml(b.Kode_BOM) + ' • ' + escapeHtml(b.Nama_Produk) + ' (' + escapeHtml(b.Satuan_Output) + ')</option>';
    }).join('');
    runBomSimulator();
  }
}

function runBomSimulator() {
  var sel = document.getElementById('sim-bom-select');
  var volEl = document.getElementById('sim-bom-vol');
  var box = document.getElementById('sim-bom-result');
  if (!sel || !box) return;
  var bom = (APP_STATE.data.bomResep || []).find(function(b) { return b.Kode_BOM === sel.value; });
  if (!bom) { box.innerHTML = '<span class="muted">Pilih resep untuk simulasi.</span>'; return; }

  var vol = Number(volEl.value) || 0;
  var basis = Number(bom.Basis_Output) || 1;
  var factor = vol / basis;
  var comps = [];
  try { comps = JSON.parse(bom.Komponen_JSON || '[]'); } catch (e) {}
  var estList = comps.map(function(c) {
    var mat = (APP_STATE.data.bahanBaku || []).find(function(m) { return m.Kode_Material === c.kode_material; });
    var nm = mat ? mat.Nama_Material : c.kode_material;
    var sat = mat ? mat.Satuan : (c.satuan || 'Kg');
    return escapeHtml(nm) + ': ' + (Math.round(c.qty * factor * 100) / 100) + ' ' + escapeHtml(sat);
  }).join(' | ');
  var totalCogs = Math.round((Number(bom.Total_HPP) || 0) * vol);

  box.innerHTML =
    '<div style="display:flex;justify-content:space-between;gap:8px;"><span class="muted">Estimasi Bahan:</span><strong class="mono" style="text-align:right;">' + (estList || '-') + '</strong></div>' +
    '<div style="display:flex;justify-content:space-between;"><span class="muted">Satuan Output:</span><strong class="mono" style="color:var(--amber-400);">' + vol + ' ' + escapeHtml(bom.Satuan_Output) + '</strong></div>' +
    '<hr style="border-color:var(--border-subtle);">' +
    '<div style="display:flex;justify-content:space-between;"><span class="muted">Total COGS Batch:</span><strong class="mono" style="color:var(--emerald-500);font-size:15px;">Rp ' + totalCogs.toLocaleString('id-ID') + '</strong></div>';
}

function openBomBuilderModal(kodeBom) {
  var bom = kodeBom ? (APP_STATE.data.bomResep || []).find(function(b) { return b.Kode_BOM === kodeBom; }) : null;
  var prods = APP_STATE.data.masterProduk || [];
  var prodOpts = prods.map(function(p) {
    return '<option value="' + escapeHtml(p.SKU) + '"' + (bom && bom.SKU === p.SKU ? ' selected' : '') + '>' + escapeHtml(p.SKU + ' | ' + p.Nama_Produk + ' (' + p.Satuan + ')') + '</option>';
  }).join('');
  var isSuper = APP_STATE.user && APP_STATE.user.role === 'Superadmin';

  document.querySelector('#app-modal .modal-box').classList.add('modal-wide');
  document.getElementById('modal-title').innerHTML =
    '<div style="display:flex;flex-direction:column;gap:4px;">' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;"><span class="badge badge-info">FORMULA SPECIFICATION - REV 3.2</span><span class="badge badge-warn">DB_BNI-PRO ATOMIC LOCK</span><span class="badge badge-ok">#' + escapeHtml(bom ? bom.Kode_BOM : 'BOM-BARU') + '</span></div>' +
    '<span>' + (bom ? 'Edit Resep BOM & Formula Komposisi' : 'Buat Resep BOM & Formula Komposisi Baru') + '</span></div>';

  document.getElementById('modal-body').innerHTML =
    '<form id="m-bom-form" style="display:flex;flex-direction:column;gap:14px;">' +
      '<div class="bom-modal-sec">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:var(--emerald-500);"><span>1. TARGET PRODUK JADI &amp; BASIS TAKARAN RESEP</span><span class="muted">KHUSUS OTORISASI ADMIN UTAMA</span></div>' +
        '<div class="grid-2-col">' +
          '<label style="font-size:11px;color:var(--text-muted);">PILIH FINISHED GOOD SKU TARGET RESEP<select id="m-bom-sku" onchange="updateBomModalCalc()" style="width:100%;margin-top:4px;">' + prodOpts + '</select></label>' +
          '<label style="font-size:11px;color:var(--text-muted);">BASIS OUTPUT RESEP (PER SATUAN JADI)<input type="number" id="m-bom-basis" value="' + (bom ? bom.Basis_Output : 1) + '" min="1" oninput="updateBomModalCalc()" style="width:100%;margin-top:4px;" class="mono"></label>' +
        '</div>' +
        '<div id="m-bom-sku-meta" class="muted"></div>' +
      '</div>' +
      '<div class="bom-modal-sec">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:var(--emerald-500);"><span>2. KOMPOSISI BAHAN BAKU &amp; FORMULA PEMAKAIAN</span><span id="m-bom-count" class="muted">TOTAL BAHAN: 0 MATERIAL TERDAFTAR</span></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>NO</th><th>KOMPONEN MATERIAL &amp; SPESIFIKASI</th><th>SATUAN</th><th>QTY PEMAKAIAN</th><th>RASIO (%)</th><th>HARGA SATUAN</th><th>AKSI</th></tr></thead><tbody id="m-bom-rows"></tbody></table></div>' +
        '<div><button type="button" class="btn-outline btn-sm" onclick="addModalBomRow()">+ TAMBAH BARIS BAHAN BAKU (BOM ITEM)</button></div>' +
      '</div>' +
      '<div class="bom-summary-grid">' +
        '<div class="bom-modal-sec"><div style="font-size:11px;font-weight:700;">AKUMULASI KOMPOSISI FORMULA</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;"><div class="kpi-card"><span>TOTAL PEMAKAIAN</span><strong id="m-bom-tot-qty" class="mono" style="font-size:16px;">0</strong></div><div class="kpi-card accent-teal"><span>AKUMULASI RASIO</span><strong id="m-bom-tot-pct" class="mono" style="font-size:16px;">0%</strong></div><div class="kpi-card"><span>VARIANSI TOLERANSI</span><strong class="mono" style="font-size:16px;">± 0.085%</strong></div></div></div>' +
        '<div class="bom-modal-sec"><div style="font-size:11px;font-weight:700;">ESTIMASI BIAYA HPP BAHAN</div><strong id="m-bom-tot-hpp" class="mono" style="font-size:24px;color:var(--amber-400);">Rp 0</strong><div id="m-bom-hpp-unit" class="muted mono">HPP / Output: Rp 0 / Output</div></div>' +
      '</div>' +
      '<input type="text" id="m-bom-catatan" value="' + escapeHtml(bom ? (bom.Catatan_Prosedur || '') : '') + '" placeholder="Catatan Prosedur Produksi / QC">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;border-top:1px solid var(--border-subtle);padding-top:12px;">' +
        '<span class="muted">Protokol QC-BOM: Tervalidasi &amp; tersimpan permanen di sheet BOM_Resep.</span>' +
        '<div style="display:flex;gap:8px;">' +
          '<button type="button" class="btn-outline" onclick="closeModal()">Batal</button>' +
          '<button type="button" class="btn-outline" onclick="submitModalBom(\'Draft\',\'' + escapeHtml(kodeBom || '') + '\')">Simpan Draft</button>' +
          (isSuper ? '<button type="button" class="btn-amber" onclick="submitModalBom(\'Released\',\'' + escapeHtml(kodeBom || '') + '\')">SIMPAN &amp; RILIS RESEP BOM</button>' : '') +
        '</div>' +
      '</div>' +
    '</form>';

  document.getElementById('app-modal').classList.remove('hidden');
  var existingComps = [];
  if (bom) { try { existingComps = JSON.parse(bom.Komponen_JSON || '[]'); } catch (e) {} }
  if (existingComps.length) existingComps.forEach(function(c) { addModalBomRow(c); });
  else addModalBomRow();
  updateBomModalCalc();
  if (window.lucide) lucide.createIcons();
}

function addModalBomRow(prefill) {
  var mats = APP_STATE.data.bahanBaku || [];
  var opts = mats.map(function(m) {
    return '<option value="' + escapeHtml(m.Kode_Material) + '"' + (prefill && prefill.kode_material === m.Kode_Material ? ' selected' : '') + '>' + escapeHtml(m.Kode_Material + ' • ' + m.Nama_Material) + '</option>';
  }).join('');
  var tr = document.createElement('tr');
  tr.className = 'm-bom-tr';
  tr.innerHTML = '<td class="mono m-bom-no">1</td>' +
    '<td><select class="m-bom-mat" onchange="updateBomModalCalc()">' + opts + '</select></td>' +
    '<td class="mono m-bom-sat">Kg</td>' +
    '<td><input type="number" class="m-bom-qty" step="0.01" min="0" value="' + (prefill ? prefill.qty : 1) + '" oninput="updateBomModalCalc()" style="width:90px;"></td>' +
    '<td class="mono m-bom-pct">0%</td>' +
    '<td><input type="number" class="m-bom-harga" min="0" value="' + (prefill ? prefill.harga_satuan : 15000) + '" oninput="updateBomModalCalc()" style="width:110px;"></td>' +
    '<td><button type="button" class="btn-danger btn-sm" onclick="this.closest(\'tr\').remove();updateBomModalCalc();">X</button></td>';
  document.getElementById('m-bom-rows').appendChild(tr);
  updateBomModalCalc();
}

function updateBomModalCalc() {
  var sku = document.getElementById('m-bom-sku') ? document.getElementById('m-bom-sku').value : '';
  var prod = (APP_STATE.data.masterProduk || []).find(function(p) { return p.SKU === sku; });
  var basis = Number(document.getElementById('m-bom-basis') ? document.getElementById('m-bom-basis').value : 1) || 1;
  var metaEl = document.getElementById('m-bom-sku-meta');
  if (metaEl && prod) {
    metaEl.innerHTML = 'Satuan Output: <strong>' + escapeHtml(prod.Satuan) + ' (' + prod.Berat_Netto_Kg + ' Kg)</strong> • Kategori: <strong>' + escapeHtml(prod.Kategori) + '</strong> • Takaran Basis: <strong>' + basis + ' ' + escapeHtml(prod.Satuan) + '</strong>';
  }
  var rows = document.querySelectorAll('.m-bom-tr');
  var totQty = 0, totCost = 0;
  rows.forEach(function(tr, idx) {
    tr.querySelector('.m-bom-no').textContent = idx + 1;
    var code = tr.querySelector('.m-bom-mat').value;
    var mat = (APP_STATE.data.bahanBaku || []).find(function(m) { return m.Kode_Material === code; });
    tr.querySelector('.m-bom-sat').textContent = mat ? mat.Satuan : 'Kg';
    var q = Number(tr.querySelector('.m-bom-qty').value) || 0;
    var h = Number(tr.querySelector('.m-bom-harga').value) || 0;
    totQty += q;
    totCost += (q * h);
  });
  rows.forEach(function(tr) {
    var q = Number(tr.querySelector('.m-bom-qty').value) || 0;
    var pct = totQty > 0 ? Math.round((q / totQty) * 1000) / 10 : 0;
    tr.querySelector('.m-bom-pct').textContent = pct + '%';
  });
  var hppUnit = Math.round(totCost / basis);
  var cntEl = document.getElementById('m-bom-count');
  if (cntEl) cntEl.textContent = 'TOTAL BAHAN: ' + rows.length + ' MATERIAL TERDAFTAR';
  if (document.getElementById('m-bom-tot-qty')) document.getElementById('m-bom-tot-qty').textContent = (Math.round(totQty * 100) / 100) + ' Unit';
  if (document.getElementById('m-bom-tot-pct')) document.getElementById('m-bom-tot-pct').textContent = (rows.length && totQty > 0 ? '100.0%' : '0.0%');
  if (document.getElementById('m-bom-tot-hpp')) document.getElementById('m-bom-tot-hpp').textContent = 'Rp ' + Math.round(totCost).toLocaleString('id-ID');
  if (document.getElementById('m-bom-hpp-unit')) document.getElementById('m-bom-hpp-unit').textContent = 'HPP / Output: Rp ' + hppUnit.toLocaleString('id-ID') + ' / ' + (prod ? prod.Satuan : 'Output');
}

function submitModalBom(status, kodeBom) {
  var sku = document.getElementById('m-bom-sku').value;
  var prod = (APP_STATE.data.masterProduk || []).find(function(p) { return p.SKU === sku; });
  var basis = Number(document.getElementById('m-bom-basis').value) || 1;
  var comps = [], totQty = 0, totCost = 0;
  document.querySelectorAll('.m-bom-tr').forEach(function(tr) {
    var q = Number(tr.querySelector('.m-bom-qty').value) || 0;
    var h = Number(tr.querySelector('.m-bom-harga').value) || 0;
    totQty += q; totCost += (q * h);
    comps.push({ kode_material: tr.querySelector('.m-bom-mat').value, qty: q, harga_satuan: h });
  });
  if (!comps.length) return showToast('Tambahkan minimal 1 komponen material.');
  API.call('saveBomRecipe', {
    Kode_BOM: kodeBom || ('BOM-' + sku + '-V1'),
    SKU: sku, Nama_Produk: prod ? prod.Nama_Produk : sku, Satuan_Output: prod ? prod.Satuan : 'Kg',
    Basis_Output: basis, Komponen_JSON: JSON.stringify(comps), Total_Qty_Komponen: Math.round(totQty * 100) / 100,
    Total_HPP: Math.round(totCost / basis), Status: status,
    Catatan_Prosedur: document.getElementById('m-bom-catatan').value
  }, APP_STATE.token).then(function(res) {
    closeModal();
    showToast('Resep BOM ' + res.data.kode + ' (' + status + ') disimpan.');
    refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

function addSjItemRow() {
  var opts = (APP_STATE.data ? APP_STATE.data.spk : []).map(function(s) {
    return '<option value="' + escapeHtml(s.Kode_SPK) + '">' + escapeHtml(s.Kode_SPK + ' (' + s.Pelanggan + ')') + '</option>';
  }).join('');
  var row = document.createElement('div');
  row.className = 'bom-row sj-item-row';
  row.innerHTML = '<select class="sj-item-spk" required>' + opts + '</select>' +
    '<input type="number" class="sj-item-qty" placeholder="Qty Kirim" min="1" required>' +
    '<select class="sj-item-sat">' + SATUAN_OPTS_HTML + '</select>' +
    '<button type="button" class="btn-danger btn-sm" onclick="if(document.querySelectorAll(\'.sj-item-row\').length>1)this.parentElement.remove()">X</button>';
  document.getElementById('sj-items-container').appendChild(row);
}

function submitCreateSJ(e) {
  e.preventDefault();
  var items = [];
  document.querySelectorAll('.sj-item-row').forEach(function(r) {
    items.push({
      Kode_SPK: r.querySelector('.sj-item-spk').value,
      Qty_Kirim: Number(r.querySelector('.sj-item-qty').value) || 0,
      Satuan: r.querySelector('.sj-item-sat').value || 'Kg'
    });
  });
  API.call('createSuratJalan', {
    Tujuan: document.getElementById('sj-tujuan').value,
    Ekspedisi: document.getElementById('sj-ekspedisi').value,
    No_Polisi: document.getElementById('sj-nopol').value,
    Tanggal_Kirim: document.getElementById('sj-tgl').value,
    items: items
  }, APP_STATE.token).then(function(res) {
    showToast('Surat Jalan ' + res.data.noSj + ' diterbitkan.');
    e.target.reset();
    document.getElementById('sj-items-container').innerHTML = '';
    addSjItemRow();
    refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

function renderSJTable() {
  document.getElementById('sj-tbody').innerHTML = APP_STATE.data.suratJalan.map(function(j) {
    return '<tr><td class="mono">' + escapeHtml(j.No_SJ) + '</td><td class="mono">' + escapeHtml(j.Kode_SPK) + '</td><td>' +
      escapeHtml(j.Pelanggan) + '</td><td>' + escapeHtml(j.Tujuan) + '</td><td class="mono">' + j.Qty_Kirim + ' ' + escapeHtml(j.Satuan) +
      '</td><td>' + escapeHtml(j.Ekspedisi + ' (' + j.No_Polisi + ')') + '</td><td class="mono">' + escapeHtml(j.Tanggal_Kirim) +
      '</td><td>' + statusBadge(j.Status_Kirim) + '</td><td style="white-space:nowrap;">' + actionBtnsHtml('sj', j.No_SJ) + '</td></tr>';
  }).join('');
}

/* ================= LAPORAN & CETAK A4 ================= */

function loadReport(mode, btnEl) {
  APP_STATE.currentReportMode = mode;
  document.querySelectorAll('.rep-btn').forEach(function(b) { b.classList.remove('active'); });
  if (btnEl) btnEl.classList.add('active');
  reloadCurrentReport();
}

function reloadCurrentReport() {
  var tgl = document.getElementById('rep-tanggal').value || new Date().toISOString().slice(0, 10);
  var lini = document.getElementById('rep-lini').value;
  API.call('getReport', { mode: APP_STATE.currentReportMode, tanggal: tgl, lini: lini }, APP_STATE.token).then(function(res) {
    var rep = res.data;
    APP_STATE.lastReport = rep;
    document.getElementById('report-summary-cards').innerHTML =
      '<div class="kpi-card"><span>Total SPK (' + escapeHtml(rep.mode.toUpperCase()) + ')</span><strong class="mono">' + rep.totalSpk + '</strong></div>' +
      '<div class="kpi-card accent-teal"><span>Output Selesai QC</span><strong class="mono">' + rep.totalSelesai.toLocaleString('id-ID') + ' Kg</strong></div>' +
      '<div class="kpi-card accent-amber"><span>Utilisasi Kapasitas</span><strong class="mono">' + rep.utilisasiPct + '%</strong></div>' +
      '<div class="kpi-card accent-red"><span>Kasus Rework / SJ</span><strong class="mono">' + rep.countRework + ' / ' + rep.totalSuratJalan + '</strong></div>';
    document.getElementById('report-tbody').innerHTML = rep.rows.map(function(r) {
      return '<tr><td class="mono">' + escapeHtml(r.Kode_SPK) + '</td><td>' + escapeHtml(r.Pelanggan) + '</td><td>' + escapeHtml(r.Nama_Produk) +
        '</td><td>Lini ' + escapeHtml(r.Lini) + '</td><td class="mono">' + r.Qty_Target + ' ' + escapeHtml(r.Satuan) +
        '</td><td>' + statusBadge(r.Status) + '</td><td class="mono">' + escapeHtml(r.Tanggal) + '</td></tr>';
    }).join('') || '<tr><td colspan="7" class="muted">Tidak ada data produksi untuk periode ini.</td></tr>';
  });
}

function sanitizeCsvCell(val) {
  var s = String(val === null || val === undefined ? '' : val);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function exportReportExcel() {
  if (!APP_STATE.lastReport || !APP_STATE.lastReport.rows.length) return showToast('Tidak ada data untuk diekspor.');
  var rowsHtml = APP_STATE.lastReport.rows.map(function(r) {
    return '<tr><td>' + escapeHtml(r.Kode_SPK) + '</td><td>' + escapeHtml(r.Pelanggan) + '</td><td>' + escapeHtml(r.Nama_Produk) +
      '</td><td>Lini ' + escapeHtml(r.Lini) + '</td><td>' + escapeHtml(r.Qty_Target) + '</td><td>' + escapeHtml(r.Satuan) +
      '</td><td>' + escapeHtml(r.Status) + '</td><td>' + escapeHtml(r.Tanggal) + '</td></tr>';
  }).join('');
  var html = '\uFEFF<html><head><meta charset="UTF-8"></head><body>' +
    '<h3>Laporan Produksi (' + escapeHtml(APP_STATE.currentReportMode.toUpperCase()) + ') — PT. Bagus Nusantara Indah</h3>' +
    '<table border="1"><thead><tr><th>Kode SPK</th><th>Pelanggan</th><th>Nama Produk</th><th>Lini</th><th>Qty Target</th><th>Satuan</th><th>Status</th><th>Tanggal</th></tr></thead>' +
    '<tbody>' + rowsHtml + '</tbody></table></body></html>';
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' }));
  a.download = 'Laporan_Produksi_' + APP_STATE.currentReportMode + '.xls';
  a.click();
}

function openKapasitasModal() {
  var curMonth = new Date().getMonth() + 1;
  document.getElementById('modal-title').textContent = 'Atur Target Kapasitas Produksi';
  document.getElementById('modal-body').innerHTML =
    '<form onsubmit="submitKapasitas(event)" class="form-grid">' +
    '<label style="font-size:12px;">Tahun<input type="number" id="kap-thn" value="2026" required style="width:100%;margin-top:4px;"></label>' +
    '<label style="font-size:12px;">Bulan<select id="kap-bln" style="width:100%;margin-top:4px;">' + NAMA_BULAN.map(function(n, i) { return '<option value="' + (i + 1) + '"' + ((i + 1) === curMonth ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
    '<label style="font-size:12px;">Lini<select id="kap-lini" style="width:100%;margin-top:4px;"><option value="UNP">Lini UNP</option><option value="Beugel">Lini Beugel</option><option value="Arm Brace">Lini Arm Brace</option><option value="Klem">Lini Klem</option></select></label>' +
    '<label style="font-size:12px;">Satuan<select id="kap-satuan" style="width:100%;margin-top:4px;"><option value="Kg">Kg</option><option value="Ton">Ton</option><option value="Pcs">Pcs</option><option value="Zak">Zak</option><option value="Unit">Unit</option><option value="Btg">Btg</option><option value="Set">Set</option><option value="Buah">Buah</option></select></label>' +
    '<label style="font-size:12px;">Target Bulanan<input type="number" id="kap-target-bulan" placeholder="Contoh: 45000" min="1" style="width:100%;margin-top:4px;"></label>' +
    '<label style="font-size:12px;">Target Tahunan<input type="number" id="kap-target-tahun" placeholder="Contoh: 540000" min="1" style="width:100%;margin-top:4px;"></label>' +
    '<div style="display:flex;align-items:flex-end;"><button type="submit" class="btn-amber" style="width:100%;">Simpan Kapasitas</button></div></form>';
  document.getElementById('app-modal').classList.remove('hidden');
}

function submitKapasitas(e) {
  e.preventDefault();
  var thn = document.getElementById('kap-thn').value;
  var bln = document.getElementById('kap-bln').value;
  var lini = document.getElementById('kap-lini').value;
  var satuan = document.getElementById('kap-satuan').value || 'Kg';
  var targetBulan = Number(document.getElementById('kap-target-bulan').value) || 0;
  var targetTahun = Number(document.getElementById('kap-target-tahun').value) || 0;

  if (targetBulan <= 0 && targetTahun <= 0) {
    return showToast('Isi minimal salah satu: Target Bulanan atau Target Tahunan.');
  }

  var tasks = [];
  if (targetBulan > 0) {
    tasks.push(API.call('saveKapasitas', { Tahun: thn, Bulan_Index: bln, Lini: lini, Satuan: satuan, Kapasitas_Target: targetBulan }, APP_STATE.token));
  }
  if (targetTahun > 0) {
    tasks.push(API.call('saveKapasitas', { Tahun: thn, Bulan_Index: 0, Lini: lini, Satuan: satuan, Kapasitas_Target: targetTahun }, APP_STATE.token));
  }

  Promise.all(tasks).then(function() {
    closeModal();
    showToast('Target kapasitas disimpan.');
    refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

function renderA4Preview() {
  var d = APP_STATE.data;
  if (!d) return;
  var rows = d.spk.slice(0, 10).map(function(s) {
    return '<tr><td>' + escapeHtml(s.Kode_SPK) + '</td><td>' + escapeHtml(s.Nama_Produk) + '</td><td>Lini ' + escapeHtml(s.Lini) +
      '</td><td>' + s.Qty_Target + ' ' + escapeHtml(s.Satuan) + '</td><td>' + escapeHtml(s.Status) + '</td></tr>';
  }).join('');
  document.getElementById('a4-dynamic-body').innerHTML =
    '<p><strong>Tanggal Cetak:</strong> ' + new Date().toLocaleDateString('id-ID') + ' | <strong>Dicetak Oleh:</strong> ' + escapeHtml(APP_STATE.user.nama) + '</p>' +
    '<table border="1" cellspacing="0" cellpadding="6" style="width:100%;margin-top:12px;font-size:12px;border-collapse:collapse;">' +
    '<thead><tr><th>Kode SPK</th><th>Produk</th><th>Lini</th><th>Qty Target</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table>';
}

/* ================= SURAT MENYURAT (GAS DOC ENGINE) ================= */

function renderDocEngineModule() {
  var d = APP_STATE.data;
  var sel = document.getElementById('de-tpl-select');
  if (sel) {
    sel.innerHTML = (d.deTemplates || []).map(function(t) {
      return '<option value="' + escapeHtml(t.id) + '">' + escapeHtml(t.kode + ' — ' + t.nama) + '</option>';
    }).join('') || '<option value="">Belum ada template</option>';
    renderDocDynamicFields();
  }
  var isSuper = APP_STATE.user.role === 'Superadmin';
  document.getElementById('de-doc-tbody').innerHTML = (d.deDokumen || []).map(function(doc) {
    var canSign = doc.status !== 'TERBIT';
    return '<tr><td class="mono">' + escapeHtml(doc.id) + '</td><td class="mono">' + escapeHtml(doc.nomor) + '</td><td>' + statusBadge(doc.status) +
      '</td><td class="mono">' + escapeHtml(doc.kodeVerifikasi || '-') + '</td><td class="mono">' + escapeHtml(doc.terbit || '-') + '</td><td style="white-space:nowrap;">' +
      actionBtnsHtml('doc', doc.id) + ' ' +
      (canSign ? '<button class="btn-amber btn-sm" onclick="openSignDocModal(\'' + escapeHtml(doc.id) + '\')">TTD (PIN)</button> ' : '') +
      (canSign && isSuper ? '<button class="btn-outline btn-sm" onclick="bypassSignDoc(\'' + escapeHtml(doc.id) + '\')">Bypass</button>' : '') +
      '</td></tr>';
  }).join('');
}

function renderDocDynamicFields() {
  var tplId = document.getElementById('de-tpl-select').value;
  var tpl = (APP_STATE.data.deTemplates || []).find(function(t) { return t.id === tplId; });
  var box = document.getElementById('de-dynamic-fields');
  if (!tpl) { box.innerHTML = ''; return; }
  var fields = [];
  try { fields = JSON.parse(tpl.bidang || '[]'); } catch (e) {}
  box.innerHTML = fields.map(function(f) {
    if (f.type === 'textarea') return '<textarea class="de-field" data-key="' + escapeHtml(f.key) + '" placeholder="' + escapeHtml(f.label) + '" required></textarea>';
    return '<input type="' + (f.type || 'text') + '" class="de-field" data-key="' + escapeHtml(f.key) + '" placeholder="' + escapeHtml(f.label) + '" required>';
  }).join('');
}

function submitCreateDoc(e) {
  e.preventDefault();
  var isian = {};
  document.querySelectorAll('.de-field').forEach(function(el) { isian[el.dataset.key] = el.value; });
  API.call('deCreateDokumen', { templateId: document.getElementById('de-tpl-select').value, dataIsian: isian }, APP_STATE.token).then(function(res) {
    showToast('Draf surat ' + res.data.id + ' dibuat.');
    e.target.reset();
    refreshData(true);
  });
}

function openSignDocModal(docId) {
  var opts = (APP_STATE.data.dePejabat || []).map(function(p) {
    return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.nama + ' (' + p.jabatan + ')') + '</option>';
  }).join('');
  document.getElementById('modal-title').textContent = 'Tanda Tangan Pejabat (PIN 6 Digit)';
  document.getElementById('modal-body').innerHTML =
    '<form onsubmit="submitSignDoc(event,\'' + escapeHtml(docId) + '\')" class="form-grid">' +
    '<select id="sign-pjb" required>' + opts + '</select>' +
    '<div class="pass-wrap"><input type="password" id="sign-pin" placeholder="PIN 6 Digit" maxlength="6" required><button type="button" class="pass-eye-btn" onclick="togglePass(\'sign-pin\')" aria-label="Lihat PIN"><i data-lucide="eye"></i></button></div>' +
    '<button type="submit" class="btn-amber">Tandatangani &amp; Terbitkan</button></form>';
  document.getElementById('app-modal').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function submitSignDoc(e, docId) {
  e.preventDefault();
  API.call('deSignDokumen', {
    dokumenId: docId, pejabatId: document.getElementById('sign-pjb').value, pin: document.getElementById('sign-pin').value
  }, APP_STATE.token).then(function(res) {
    closeModal();
    showToast('Dokumen TERBIT: ' + res.data.nomor);
    refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

function bypassSignDoc(docId) {
  var alasan = prompt('Masukkan alasan bypass Superadmin (wajib tercatat di Audit Log):');
  if (!alasan) return;
  API.call('deBypassDokumen', { dokumenId: docId, alasan: alasan }, APP_STATE.token).then(function(res) {
    showToast('Dokumen TERBIT via Bypass: ' + res.data.nomor);
    refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

function submitVerifyDoc(e) {
  e.preventDefault();
  API.call('verifyDoc', { kode: document.getElementById('de-verify-code').value.trim() }, '').then(function(res) {
    var v = res.data;
    document.getElementById('de-verify-result').innerHTML = v.valid
      ? '<span class="badge badge-ok">ASLI &amp; TERVERIFIKASI</span> Nomor: <strong class="mono">' + escapeHtml(v.nomor) + '</strong> (' + escapeHtml(v.terbit) + ')'
      : '<span class="badge badge-bad">TIDAK VALID</span> Kode verifikasi tidak ditemukan.';
  });
}

function submitAddPejabat(e) {
  e.preventDefault();
  API.call('deSavePejabat', {
    nama: document.getElementById('pjb-nama').value, jabatan: document.getElementById('pjb-jabatan').value,
    nip: document.getElementById('pjb-nip').value, email: document.getElementById('pjb-email').value, pin: document.getElementById('pjb-pin').value
  }, APP_STATE.token).then(function() { showToast('Pejabat ditambahkan.'); e.target.reset(); refreshData(true); });
}

function submitScanAndSaveTpl(e) {
  e.preventDefault();
  API.call('deSaveTemplate', {
    kode: document.getElementById('tpl-kode').value, nama: document.getElementById('tpl-nama').value,
    engine: document.getElementById('tpl-engine').value, fileId: document.getElementById('tpl-fileid').value
  }, APP_STATE.token).then(function(res) { showToast('Template dipindai & disimpan (' + res.data.bidang.length + ' field).'); e.target.reset(); refreshData(true); }).catch(function(err) { showToast(err.message); });
}

/* ================= PENGGUNA, RAHASIA SCRIPT PROPERTIES & MIGRASI ================= */

function renderUsersAndAudit() {
  var d = APP_STATE.data;
  var isSuper = APP_STATE.user && APP_STATE.user.role === 'Superadmin';
  document.getElementById('user-tbody').innerHTML = (d.pengguna || []).map(function(u) {
    return '<tr><td class="mono">' + escapeHtml(u.ID_Pengguna) + '</td><td>' +
      escapeHtml(u.Nama_Lengkap) + '</td><td>' + escapeHtml(u.Role) + '</td><td>' +
      statusBadge(u.Status) + '</td><td>' + (u.Is_Protected ? 'Dilindungi' : '-') + '</td>' +
      '<td style="white-space:nowrap;display:flex;gap:6px;">' +
      '<button type="button" class="btn-icon-sm" title="Lihat" onclick="viewUserModal(\'' + escapeHtml(u.ID_Pengguna) + '\')"><i data-lucide="eye"></i></button>' +
      (isSuper ? '<button type="button" class="btn-icon-sm" title="Edit" onclick="openUserModal(\'' + escapeHtml(u.ID_Pengguna) + '\')"><i data-lucide="pencil"></i></button>' : '') +
      (isSuper && !u.Is_Protected ? '<button type="button" class="btn-icon-sm" style="color:#FCA5A5;" title="Hapus" onclick="handleDeleteUser(\'' + escapeHtml(u.ID_Pengguna) + '\')"><i data-lucide="trash-2"></i></button>' : '') +
      '</td></tr>';
  }).join('') || '<tr><td colspan="6" class="muted">Belum ada pengguna terdaftar.</td></tr>';
  document.getElementById('audit-tbody').innerHTML = d.auditLog.map(function(a) {
    return '<tr><td class="mono">' + escapeHtml(a.Timestamp_WIB) + '</td><td class="mono">' + escapeHtml(a.Aktor) + '</td><td>' +
      escapeHtml(a.Aksi) + '</td><td>' + escapeHtml(a.Detail) + '</td><td>' + statusBadge(a.Status) + '</td></tr>';
  }).join('');
}

function viewUserModal(idUsr) {
  var u = (APP_STATE.data.pengguna || []).find(function(x) { return x.ID_Pengguna === idUsr; });
  if (!u) return;
  document.getElementById('modal-title').textContent = 'Detail Pengguna — ' + u.ID_Pengguna;
  document.getElementById('modal-body').innerHTML =
    '<div style="display:grid;gap:8px;font-size:13px;">' +
    '<div><strong>ID:</strong> <span class="mono">' + escapeHtml(u.ID_Pengguna) + '</span></div>' +
    '<div><strong>Nama Lengkap:</strong> ' + escapeHtml(u.Nama_Lengkap) + '</div>' +
    '<div><strong>Peran:</strong> ' + escapeHtml(u.Role) + '</div>' +
    '<div><strong>Status:</strong> ' + statusBadge(u.Status) + '</div>' +
    '<div><strong>Proteksi:</strong> ' + (u.Is_Protected ? 'Dilindungi' : 'Standar') + '</div></div>';
  document.getElementById('app-modal').classList.remove('hidden');
}

function openUserModal(idUsr) {
  var u = idUsr ? (APP_STATE.data.pengguna || []).find(function(x) { return x.ID_Pengguna === idUsr; }) : null;
  document.getElementById('modal-title').textContent = u ? ('Edit Pengguna — ' + u.ID_Pengguna) : 'Tambah Pengguna Baru';
  document.getElementById('modal-body').innerHTML =
    '<form onsubmit="submitSaveUser(event,\'' + escapeHtml(idUsr || '') + '\')" style="display:flex;flex-direction:column;gap:12px;">' +
    '<label style="font-size:12px;">Nama Lengkap<input type="text" id="m-usr-nama" value="' + escapeHtml(u ? u.Nama_Lengkap : '') + '" placeholder="Nama Lengkap" required style="width:100%;margin-top:4px;"></label>' +
    '<label style="font-size:12px;">Peran<select id="m-usr-role" style="width:100%;margin-top:4px;">' +
    ['Admin', 'Operator Produksi', 'Quality Control (QC)', 'Logistik & Gudang', 'Superadmin'].map(function(r) {
      return '<option value="' + r + '"' + (u && u.Role === r ? ' selected' : '') + '>' + r + '</option>';
    }).join('') + '</select></label>' +
    '<label style="font-size:12px;">Status<select id="m-usr-status" style="width:100%;margin-top:4px;">' +
    '<option value="Aktif"' + (!u || u.Status === 'Aktif' ? ' selected' : '') + '>Aktif</option>' +
    '<option value="Nonaktif"' + (u && u.Status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></label>' +
    '<label style="font-size:12px;">Kata Sandi ' + (u ? '(Kosongkan jika tidak diubah)' : '(Min. 6 karakter)') +
    '<div class="pass-wrap" style="margin-top:4px;"><input type="password" id="m-usr-pass" placeholder="Sandi (Min. 6 karakter)" minlength="6"' + (u ? '' : ' required') + '><button type="button" class="pass-eye-btn" onclick="togglePass(\'m-usr-pass\')" aria-label="Lihat Sandi"><i data-lucide="eye"></i></button></div></label>' +
    '<button type="submit" class="btn-amber">Simpan Akun</button></form>';
  document.getElementById('app-modal').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function submitSaveUser(e, idUsr) {
  e.preventDefault();
  API.call('saveUser', {
    ID_Pengguna: idUsr || '',
    Nama_Lengkap: document.getElementById('m-usr-nama').value,
    Role: document.getElementById('m-usr-role').value,
    Status: document.getElementById('m-usr-status').value,
    Password: document.getElementById('m-usr-pass').value
  }, APP_STATE.token).then(function() { closeModal(); showToast('Akun pengguna disimpan.'); refreshData(true); }).catch(function(err) { showToast(err.message); });
}

function handleDeleteUser(idUsr) {
  if (!confirm('Hapus akun pengguna ' + idUsr + ' secara permanen?')) return;
  API.call('deleteUser', { ID_Pengguna: idUsr }, APP_STATE.token).then(function() { showToast('Pengguna dihapus.'); refreshData(true); }).catch(function(err) { showToast(err.message); });
}

function confirmDeleteModuleData() {
  var mod = document.getElementById('hapus-modul-select').value;
  if (!mod) return showToast('Pilih modul yang akan dihapus datanya.');
  if (!confirm('PERINGATAN: Seluruh data pada modul "' + mod + '" akan dihapus permanen. Lanjutkan?')) return;
  API.call('deleteModuleData', { modul: mod }, APP_STATE.token).then(function() { showToast('Data modul ' + mod + ' berhasil dihapus.'); refreshData(true); }).catch(function(err) { showToast(err.message); });
}

function renderPengaturanModule() {
  var d = APP_STATE.data;
  if (!d) return;
  var map = {};
  (d.pengaturan || []).forEach(function(p) { map[p.Kunci] = p.Nilai; });

  var setVal = function(id, v) { var el = document.getElementById(id); if (el) el.value = v || ''; };
  setVal('set-inst-telp', map.INSTITUSI_TELP || '');
  setVal('set-inst-nama', map.INSTITUSI_NAMA || 'PT. Bagus Nusantara Indah');
  setVal('set-inst-email', map.INSTITUSI_EMAIL || map.EMAIL_NOTIFIKASI || '');
  setVal('set-inst-alamat', map.INSTITUSI_ALAMAT || '');

  var st = d.storageConfig || {};
  setVal('set-email', map.EMAIL_NOTIFIKASI || st.emailNotif || '');
  setVal('set-root-folder', st.rootFolderId || '');
  setVal('set-uploads-folder', st.uploadsFolderId || '');
  setVal('set-exports-folder', st.exportsFolderId || '');
  var ssEl = document.getElementById('set-ss-id');
  if (ssEl) ssEl.textContent = st.spreadsheetId || '-';

  var pjbBody = document.getElementById('pjb-settings-tbody');
  if (pjbBody) {
    pjbBody.innerHTML = (d.dePejabat || []).map(function(p) {
      return '<tr><td class="mono">' + escapeHtml(p.id) + '</td><td>' + escapeHtml(p.nama) + '</td><td>' + escapeHtml(p.jabatan) +
        '</td><td class="mono">' + escapeHtml(p.nip) + '</td><td>' + escapeHtml(p.email) + '</td><td>' + statusBadge(p.aktif === 'TRUE' || p.aktif === true ? 'Aktif' : 'Nonaktif') +
        '</td><td style="white-space:nowrap;">' + actionBtnsHtml('pejabat', p.id) + '</td></tr>';
    }).join('') || '<tr><td colspan="7" class="muted">Belum ada pejabat penandatangan.</td></tr>';
  }

  var savedBody = document.getElementById('saved-settings-tbody');
  if (savedBody) {
    savedBody.innerHTML = (d.pengaturan || []).map(function(p) {
      return '<tr><td class="mono">' + escapeHtml(p.Kunci) + '</td><td class="mono">' + escapeHtml(p.Nilai) + '</td><td>' + escapeHtml(p.Keterangan || '-') + '</td></tr>';
    }).join('') || '<tr><td colspan="3" class="muted">Belum ada pengaturan tersimpan.</td></tr>';
  }
}

function submitSaveCompany(e) {
  e.preventDefault();
  API.call('saveSettings', {
    INSTITUSI_TELP: document.getElementById('set-inst-telp').value,
    INSTITUSI_NAMA: document.getElementById('set-inst-nama').value,
    INSTITUSI_EMAIL: document.getElementById('set-inst-email').value,
    INSTITUSI_ALAMAT: document.getElementById('set-inst-alamat').value
  }, APP_STATE.token).then(function() { showToast('Data perusahaan disimpan.'); refreshData(true); }).catch(function(err) { showToast(err.message); });
}

function submitSaveStorage(e) {
  e.preventDefault();
  API.call('saveStorageConfig', {
    EMAIL_NOTIFIKASI: document.getElementById('set-email').value,
    ROOT_FOLDER_ID: document.getElementById('set-root-folder').value,
    UPLOADS_FOLDER: document.getElementById('set-uploads-folder').value,
    EXPORTS_FOLDER: document.getElementById('set-exports-folder').value
  }, APP_STATE.token).then(function() { showToast('Pengaturan penyimpanan disimpan.'); refreshData(true); }).catch(function(err) { showToast(err.message); });
}

function submitAddPejabatSettings(e) {
  e.preventDefault();
  API.call('deSavePejabat', {
    nama: document.getElementById('set-pjb-nama').value, jabatan: document.getElementById('set-pjb-jabatan').value,
    nip: document.getElementById('set-pjb-nip').value, email: document.getElementById('set-pjb-email').value, pin: document.getElementById('set-pjb-pin').value
  }, APP_STATE.token).then(function() { showToast('Pejabat penandatangan ditambahkan.'); e.target.reset(); refreshData(true); }).catch(function(err) { showToast(err.message); });
}

function renderSecretsStatus() {
  var st = APP_STATE.data.secretsStatus;
  var box = document.getElementById('secrets-status-box');
  if (!st || !box) return;
  box.innerHTML = Object.keys(st).map(function(k) {
    return '<span class="mono" style="margin-right:14px;">' + k + ': ' + (st[k].ada ? escapeHtml(st[k].masked) : '<em>belum diisi</em>') + '</span>';
  }).join('');
}

function submitSaveSecrets(e) {
  e.preventDefault();
  API.call('saveSecrets', {
    FONNTE_TOKEN: document.getElementById('sec-fonnte').value,
    WHATSAPP_SENDER: document.getElementById('sec-sender').value,
    WEBHOOK_SECRET: document.getElementById('sec-webhook').value,
    DOC_CENTER_URL: document.getElementById('sec-docurl').value
  }, APP_STATE.token).then(function(res) {
    APP_STATE.data.secretsStatus = res.data.secretsStatus;
    renderSecretsStatus();
    e.target.reset();
    showToast('Script Properties diperbarui aman.');
  });
}

function runMigrasi(dryRun) {
  var src = document.getElementById('mig-source-id').value.trim();
  if (!src) return showToast('Masukkan ID atau URL Spreadsheet sumber lama.');
  API.call(dryRun ? 'migrasiScan' : 'migrasiEksekusi', { sourceIdOrUrl: src }, APP_STATE.token).then(function(res) {
    var html = res.data.report.map(function(r) {
      return '<div><strong class="mono">' + escapeHtml(r.sheet) + '</strong>: +' + r.tambah + ' tambah, ~' + r.perbarui + ' perbarui, =' + r.lewati + ' lewati</div>';
    }).join('');
    document.getElementById('migrasi-result').innerHTML = '<strong>' + (dryRun ? 'Hasil Dry-Run (Simulasi):' : 'Migrasi Selesai:') + '</strong>' + html;
    if (!dryRun) refreshData(true);
  }).catch(function(err) { showToast(err.message); });
}

function closeModal() {
  var box = document.querySelector('#app-modal .modal-box');
  if (box) box.classList.remove('modal-wide');
  document.getElementById('app-modal').classList.add('hidden');
}
