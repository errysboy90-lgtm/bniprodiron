/**
 * studio.js — Halaman Studio Dokumen Massal (gas-studio-dokumen)
 * Fitur: Editor Kanvas Seret/Ubah Ukuran, Unggah PNG Canva/Corel, & Panel Rentang + Lanjutkan
 */
(function() {
  var JENIS = [
    ['LABEL_PRODUK', 'Label Produk (70×35)', 'tag'],
    ['SURAT_JALAN', 'Surat Jalan (A5)', 'truck'],
    ['KARTU_SPK', 'Kartu SPK (A4)', 'clipboard'],
    ['ID_OPERATOR', 'ID Card Operator (54×86)', 'badge']
  ];

  var ST = {
    jenis: 'LABEL_PRODUK',
    tpl: null,
    templates: [],
    rows: [],
    sampleIdx: 0,
    selIdx: 0,
    prog: null
  };

  function perLembar(jenis) {
    var l = DocGen.LEMBAR[jenis];
    return l ? l.kolom * l.baris : 0;
  }

  function batchDefault(jenis) {
    var pl = perLembar(jenis);
    return pl ? Math.max(pl, Math.floor(50 / pl) * pl) : 50;
  }

  function progKey() {
    return 'genr:bni:' + ST.jenis;
  }

  function loadProg() {
    var total = ST.rows.length;
    var b = batchDefault(ST.jenis);
    try {
      var raw = localStorage.getItem(progKey());
      if (raw) {
        var o = JSON.parse(raw);
        if (o && o.total === total) return o;
      }
    } catch (e) {}
    return { dari: 1, sampai: Math.min(total, b), batch: b, selesai: 0, total: total };
  }

  function saveProg() {
    try { localStorage.setItem(progKey(), JSON.stringify(ST.prog)); } catch (e) {}
  }

  function initStudio() {
    renderJenisTabs();
    muatJenis(ST.jenis);
  }

  function renderJenisTabs() {
    var box = document.getElementById('st-jenis-tabs');
    if (!box) return;
    box.innerHTML = JENIS.map(function(j) {
      return '<button type="button" class="rep-btn' + (ST.jenis === j[0] ? ' active' : '') +
        '" onclick="StudioUI.pilihJenis(\'' + j[0] + '\')">' + j[1] + '</button>';
    }).join('');
  }

  function muatJenis(jenis, tplId) {
    ST.jenis = jenis;
    ST.sampleIdx = 0;
    ST.selIdx = 0;
    renderJenisTabs();
    API.call('doc.data', { jenis: jenis, TemplateID: tplId || '' }, APP_STATE.token, { swr: true }).then(function(res) {
      var d = res.data;
      ST.templates = d.templates || [];
      ST.rows = d.rows || [];
      ST.prog = loadProg();
      return DocGen.siapkan(jenis, d.template);
    }).then(function(tpl) {
      ST.tpl = tpl;
      renderTemplateList();
      renderKunciButtons();
      renderCanvas();
      renderProps();
      renderPanelRentang();
    }).catch(function(err) { showToast(err.message); });
  }

  function renderTemplateList() {
    var el = document.getElementById('st-tpl-list');
    if (!el) return;
    if (!ST.templates.length) {
      el.innerHTML = '<div class="muted">Memakai Desain Bawaan (siap cetak). Unggah PNG untuk memakai desain sendiri.</div>';
      return;
    }
    el.innerHTML = ST.templates.map(function(t) {
      var akt = String(t.Aktif) === 'TRUE';
      return '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 8px;background:var(--bg-elevated);border-radius:6px;">' +
        '<span style="font-size:12px;cursor:pointer;" onclick="StudioUI.pilihTpl(\'' + escapeHtml(t.TemplateID) + '\')">' +
        escapeHtml(t.Nama) + (akt ? ' <span class="badge badge-ok">Aktif</span>' : '') + '</span>' +
        '<span style="display:flex;gap:4px;">' +
          (!akt ? '<button type="button" class="btn-outline btn-sm" onclick="StudioUI.setAktif(\'' + escapeHtml(t.TemplateID) + '\')">Aktifkan</button>' : '') +
          '<button type="button" class="btn-danger btn-sm" onclick="StudioUI.hapusTpl(\'' + escapeHtml(t.TemplateID) + '\')">X</button>' +
        '</span></div>';
    }).join('');
  }

  function renderKunciButtons() {
    var el = document.getElementById('st-kunci-btns');
    if (!el) return;
    var list = DocGen.KUNCI[ST.jenis] || [];
    el.innerHTML = list.map(function(k) {
      return '<button type="button" class="btn-outline btn-sm" onclick="StudioUI.tambahKolom(\'' + k[0] + '\')">+ ' + k[1] + '</button>';
    }).join('') + '<button type="button" class="btn-outline btn-sm" onclick="StudioUI.tambahKolom(\'static\')">+ Teks Bebas</button>';
  }

  function renderCanvas() {
    var cv = document.getElementById('st-canvas');
    var overlay = document.getElementById('st-overlay');
    if (!cv || !ST.tpl) return;
    var row = ST.rows[ST.sampleIdx] || { id: 'CONTOH-01', kode_spk: 'SPK-202612-001', pelanggan: 'PT Contoh Pelanggan', produk: 'UNP 2000', qty: '100 Batang', lini: 'Lini UNP', status: 'Selesai QC', tanggal: '2026-12-21', no_sj: 'SJ-202612-001', tujuan: 'Kawasan Industri', ekspedisi: 'Armada BNI', nopol: 'B 9001 XX', nama: 'Budi Santoso', role: 'Operator', qr: 'BNI-PREVIEW' };

    DocGen.gambar(ST.tpl, row, { pxPerMm: 4, canvas: cv });
    document.getElementById('st-sample-label').textContent = 'Contoh ' + (ST.rows.length ? (ST.sampleIdx + 1) + '/' + ST.rows.length : 'Demo');

    overlay.innerHTML = '';
    (ST.tpl.fields || []).forEach(function(fld, idx) {
      var box = document.createElement('div');
      box.style.cssText = 'position:absolute;left:' + fld.x + '%;top:' + fld.y + '%;width:' + fld.w + '%;height:' + fld.h +
        '%;border:' + (idx === ST.selIdx ? '2px solid #E2B679' : '1px dashed rgba(239,68,68,0.75)') +
        ';background:' + (idx === ST.selIdx ? 'rgba(226,182,121,0.14)' : 'transparent') + ';cursor:move;box-sizing:border-box;';
      box.onpointerdown = function(e) {
        if (e.target.classList.contains('st-rz')) return;
        e.preventDefault();
        ST.selIdx = idx;
        renderProps();
        var rect = overlay.getBoundingClientRect();
        var sx = e.clientX, sy = e.clientY, ox = fld.x, oy = fld.y;
        function move(ev) {
          fld.x = Math.max(0, Math.min(100 - fld.w, Math.round((ox + ((ev.clientX - sx) / rect.width) * 100) * 10) / 10));
          fld.y = Math.max(0, Math.min(100 - fld.h, Math.round((oy + ((ev.clientY - sy) / rect.height) * 100) * 10) / 10));
          renderCanvas();
        }
        function up() { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); renderProps(); }
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      };

      var rz = document.createElement('div');
      rz.className = 'st-rz';
      rz.style.cssText = 'position:absolute;right:-4px;bottom:-4px;width:10px;height:10px;background:#E2B679;cursor:nwse-resize;border-radius:2px;';
      rz.onpointerdown = function(e) {
        e.preventDefault(); e.stopPropagation();
        var rect = overlay.getBoundingClientRect();
        var sx = e.clientX, sy = e.clientY, ow = fld.w, oh = fld.h;
        function move(ev) {
          fld.w = Math.max(5, Math.min(100 - fld.x, Math.round((ow + ((ev.clientX - sx) / rect.width) * 100) * 10) / 10));
          fld.h = Math.max(5, Math.min(100 - fld.y, Math.round((oh + ((ev.clientY - sy) / rect.height) * 100) * 10) / 10));
          renderCanvas();
        }
        function up() { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); renderProps(); }
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      };
      box.appendChild(rz);
      overlay.appendChild(box);
    });
  }

  function renderProps() {
    var box = document.getElementById('st-props');
    if (!box || !ST.tpl) return;
    var fld = (ST.tpl.fields || [])[ST.selIdx];
    if (!fld) { box.innerHTML = '<div class="muted">Klik kolom pada kanvas untuk mengatur properti.</div>'; return; }
    box.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:8px;font-size:12px;">' +
      '<strong>Kolom: <span class="mono">' + escapeHtml(fld.key) + '</span></strong>' +
      (fld.key === 'static' ? '<label>Teks Bebas<input type="text" value="' + escapeHtml(fld.text || '') + '" oninput="StudioUI.ubahProp(\'text\', this.value)" style="width:100%;margin-top:4px;"></label>' : '') +
      '<div class="form-grid">' +
        '<label>Ukuran (%)<input type="number" step="0.5" value="' + fld.size + '" oninput="StudioUI.ubahProp(\'size\', +this.value)" style="width:100%;"></label>' +
        '<label>Warna<input type="color" value="' + (fld.color || '#112229') + '" oninput="StudioUI.ubahProp(\'color\', this.value)" style="width:100%;height:38px;"></label>' +
        '<label>Rata<select onchange="StudioUI.ubahProp(\'align\', this.value)" style="width:100%;"><option value="left"' + (fld.align === 'left' ? ' selected' : '') + '>Kiri</option><option value="center"' + (fld.align === 'center' ? ' selected' : '') + '>Tengah</option><option value="right"' + (fld.align === 'right' ? ' selected' : '') + '>Kanan</option></select></label>' +
        '<label>Tebal<select onchange="StudioUI.ubahProp(\'bold\', this.value===\'1\')" style="width:100%;"><option value="0"' + (!fld.bold ? ' selected' : '') + '>Normal</option><option value="1"' + (fld.bold ? ' selected' : '') + '>Bold</option></select></label>' +
      '</div>' +
      '<button type="button" class="btn-danger btn-sm" onclick="StudioUI.hapusKolom()">Hapus Kolom Terpilih</button></div>';
  }

  function renderPanelRentang() {
    var box = document.getElementById('st-rentang-box');
    if (!box) return;
    var tot = ST.rows.length;
    var p = ST.prog;
    var pl = perLembar(ST.jenis);
    var pct = tot > 0 ? Math.min(100, Math.round((p.selesai / tot) * 100)) : 0;
    var nextStart = p.selesai < tot ? p.selesai + 1 : 1;
    var nextEnd = Math.min(tot, nextStart + p.batch - 1);

    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">' +
        '<strong>Rentang Data Cetak Massal</strong>' +
        '<span class="mono muted">' + tot + ' data tersedia' + (pl ? ' • ' + pl + ' per lembar A4' : '') + '</span>' +
      '</div>' +
      '<div class="form-grid" style="margin-bottom:10px;">' +
        '<label style="font-size:12px;">Dari no.<input type="number" id="st-dari" min="1" max="' + Math.max(1, tot) + '" value="' + p.dari + '" oninput="StudioUI.ubahRentang()" style="width:100%;margin-top:4px;"></label>' +
        '<label style="font-size:12px;">Sampai no.<input type="number" id="st-sampai" min="1" max="' + Math.max(1, tot) + '" value="' + p.sampai + '" oninput="StudioUI.ubahRentang()" style="width:100%;margin-top:4px;"></label>' +
        '<label style="font-size:12px;">Per batch<input type="number" id="st-batch" min="1" value="' + p.batch + '" oninput="StudioUI.ubahBatch(this.value)" style="width:100%;margin-top:4px;"></label>' +
      '</div>' +
      '<div class="kap-bar-bg"><div class="kap-bar-fill optimal" style="width:' + pct + '%"></div></div>' +
      '<div id="st-rentang-info" class="muted" style="margin-bottom:10px;">' +
        (p.selesai > 0 ? ('Terakhir dibuat: no. 1–' + p.selesai + ' dari ' + tot + ' • berikutnya no. ' + nextStart + '–' + nextEnd) : ('Siap cetak no. ' + p.dari + '–' + p.sampai + ' dari ' + tot)) +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
        '<button type="button" id="st-btn-gen" class="btn-amber" onclick="StudioUI.generateRentang()">' +
          (p.selesai > 0 && p.selesai < tot && p.dari === nextStart ? ('⏩ Lanjutkan · Generate PDF no. ' + nextStart + '–' + nextEnd) : ('Generate PDF no. ' + p.dari + '–' + p.sampai)) +
        '</button>' +
        '<button type="button" class="btn-outline" onclick="StudioUI.generateSemua()">Semua (1–' + tot + ')</button>' +
        (pl ? '<button type="button" class="btn-outline" onclick="StudioUI.ujiCetak()">Uji Cetak Garis A4</button>' : '') +
        '<button type="button" class="btn-outline" onclick="StudioUI.ulangDariAwal()">↺ Ulang dari awal</button>' +
      '</div>';
  }

  function refreshRentangLabels() {
    var tot = ST.rows.length, p = ST.prog;
    var btn = document.getElementById('st-btn-gen');
    if (btn) btn.textContent = 'Generate PDF no. ' + p.dari + '–' + p.sampai;
    var info = document.getElementById('st-rentang-info');
    if (info) info.textContent = 'Siap cetak no. ' + p.dari + '–' + p.sampai + ' dari ' + tot;
  }

  window.StudioUI = {
    init: initStudio,
    pilihJenis: function(j) { muatJenis(j); },
    pilihTpl: function(id) { muatJenis(ST.jenis, id); },
    setAktif: function(id) { API.call('tpl.setAktif', { TemplateID: id }, APP_STATE.token).then(function() { showToast('Template diaktifkan.'); muatJenis(ST.jenis, id); }); },
    hapusTpl: function(id) { if (confirm('Hapus template ini?')) API.call('tpl.delete', { TemplateID: id }, APP_STATE.token).then(function() { showToast('Template dihapus.'); muatJenis(ST.jenis); }); },
    gantiContoh: function(delta) {
      if (!ST.rows.length) return;
      ST.sampleIdx = (ST.sampleIdx + delta + ST.rows.length) % ST.rows.length;
      renderCanvas();
    },
    tambahKolom: function(key) {
      ST.tpl.fields.push({ key: key, x: 10, y: 10, w: key === 'qr' ? 20 : 40, h: key === 'qr' ? 25 : 12, size: 8, color: '#112229', bold: false, align: 'left', shape: key === 'qr' ? 'qr' : undefined, text: key === 'static' ? 'Teks Baru' : undefined });
      ST.selIdx = ST.tpl.fields.length - 1;
      renderCanvas(); renderProps();
    },
    hapusKolom: function() {
      ST.tpl.fields.splice(ST.selIdx, 1);
      ST.selIdx = Math.max(0, ST.selIdx - 1);
      renderCanvas(); renderProps();
    },
    ubahProp: function(k, v) {
      var fld = ST.tpl.fields[ST.selIdx];
      if (!fld) return;
      fld[k] = v;
      renderCanvas();
    },
    resetBawaan: function() {
      ST.tpl.fields = JSON.parse(JSON.stringify(DocGen.BAWAAN[ST.jenis] || []));
      ST.selIdx = 0;
      renderCanvas(); renderProps();
      showToast('Tata letak dikembalikan ke bawaan.');
    },
    simpanTemplate: function() {
      var nama = prompt('Nama Template Desain:', ST.tpl.templateRec ? ST.tpl.templateRec.Nama : ('Desain ' + ST.jenis));
      if (!nama) return;
      API.call('tpl.save', {
        TemplateID: ST.tpl.templateRec ? ST.tpl.templateRec.TemplateID : '',
        Jenis: ST.jenis, Nama: nama, LebarMM: ST.tpl.lebarMM, TinggiMM: ST.tpl.tinggiMM,
        FilePNG: ST.tpl.fileId || '', LayoutJSON: JSON.stringify({ fields: ST.tpl.fields })
      }, APP_STATE.token).then(function() { showToast('Template disimpan.'); muatJenis(ST.jenis); });
    },
    unggahPng: function(input) {
      var file = input.files && input.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function(ev) {
        var img = new Image();
        img.onload = function() {
          var scale = Math.min(1, 3200 / Math.max(img.width, img.height));
          var cv = document.createElement('canvas');
          cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          var b64 = cv.toDataURL('image/png');
          API.call('file.upload', { base64: b64, mime: 'image/png', nama: file.name }, APP_STATE.token).then(function(res) {
            ST.tpl.fileId = res.data.fileId;
            ST.tpl.imgObj = img;
            renderCanvas();
            showToast('PNG diunggah! Klik Simpan Template untuk menyimpan permanen.');
          });
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    },
    ubahRentang: function() {
      ST.prog.dari = Math.max(1, Number(document.getElementById('st-dari').value) || 1);
      ST.prog.sampai = Math.max(ST.prog.dari, Math.min(ST.rows.length, Number(document.getElementById('st-sampai').value) || 1));
      saveProg();
      refreshRentangLabels();
    },
    ubahBatch: function(val) {
      ST.prog.batch = Math.max(1, Number(val) || 50);
      saveProg();
    },
    generateRentang: function() {
      if (!ST.rows.length) return showToast('Belum ada data untuk dicetak.');
      var dari = ST.prog.dari, sampai = Math.min(ST.rows.length, ST.prog.sampai);
      var slice = ST.rows.slice(dari - 1, sampai);
      var doc = DocGen.pdf(ST.tpl, slice, {});
      var suffix = (dari === 1 && sampai === ST.rows.length) ? '' : (' (' + ('00' + dari).slice(-3) + '-' + ('00' + sampai).slice(-3) + ')');
      doc.save(ST.jenis + suffix + '.pdf');
      ST.prog.selesai = sampai;
      if (sampai < ST.rows.length) {
        ST.prog.dari = sampai + 1;
        ST.prog.sampai = Math.min(ST.rows.length, ST.prog.dari + ST.prog.batch - 1);
      }
      saveProg();
      setTimeout(renderPanelRentang, 50);
      showToast('PDF ' + slice.length + ' dokumen berhasil dibuat.');
    },
    generateSemua: function() {
      if (!ST.rows.length) return showToast('Belum ada data untuk dicetak.');
      var doc = DocGen.pdf(ST.tpl, ST.rows, {});
      doc.save(ST.jenis + '_SEMUA.pdf');
      ST.prog.selesai = ST.rows.length;
      saveProg();
      setTimeout(renderPanelRentang, 50);
      showToast('PDF seluruh ' + ST.rows.length + ' dokumen selesai.');
    },
    ujiCetak: function() {
      DocGen.ujiCetak(ST.jenis, {}).save('Uji_Cetak_' + ST.jenis + '.pdf');
    },
    ulangDariAwal: function() {
      localStorage.removeItem(progKey());
      ST.prog = loadProg();
      renderPanelRentang();
    }
  };
})();
