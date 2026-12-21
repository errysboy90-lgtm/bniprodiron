/**
 * docgen.js — Mesin Penggambar Kanvas & Ekspor PDF Massal (gas-studio-dokumen)
 * Semua proses render & PDF terjadi di browser agar cepat dan bebas batas waktu GAS.
 */
(function() {
  function f(key, x, y, w, h, size, opt) {
    return Object.assign({ key: key, x: x, y: y, w: w, h: h, size: size, color: '#112229', bold: false, align: 'left', font: 'sans', bg: '' }, opt || {});
  }

  var UK = {
    LABEL_PRODUK: [70, 35],
    SURAT_JALAN: [210, 148],
    KARTU_SPK: [210, 297],
    ID_OPERATOR: [54, 86]
  };

  var LEMBAR = {
    LABEL_PRODUK: { kolom: 3, baris: 8, gapX: 2, gapY: 2, garisPotong: true },
    ID_OPERATOR: { kolom: 3, baris: 3, gapX: 4, gapY: 4, garisPotong: true }
  };

  var KUNCI = {
    LABEL_PRODUK: [['kode_spk', 'Kode SPK'], ['pelanggan', 'Pelanggan'], ['produk', 'Nama Produk'], ['qty', 'Qty Target'], ['lini', 'Lini'], ['tanggal', 'Tanggal'], ['qr', 'QR Code']],
    SURAT_JALAN: [['no_sj', 'No. SJ'], ['kode_spk', 'Kode SPK'], ['pelanggan', 'Pelanggan'], ['tujuan', 'Tujuan'], ['qty', 'Qty Kirim'], ['ekspedisi', 'Armada'], ['nopol', 'No. Polisi'], ['tanggal', 'Tanggal'], ['qr', 'QR Code']],
    KARTU_SPK: [['kode_spk', 'Kode SPK'], ['pelanggan', 'Pelanggan'], ['produk', 'Produk'], ['qty', 'Qty Target'], ['lini', 'Lini'], ['status', 'Status'], ['tanggal', 'Tanggal'], ['qr', 'QR Code']],
    ID_OPERATOR: [['nama', 'Nama Operator'], ['role', 'Peran'], ['id', 'ID User'], ['qr', 'QR Code']]
  };

  var BAWAAN = {
    LABEL_PRODUK: [
      f('kode_spk', 5, 10, 62, 16, 11, { bold: true, color: '#0D2B36' }),
      f('produk', 5, 30, 62, 22, 11, { bold: true }),
      f('pelanggan', 5, 54, 62, 14, 9, { color: '#475569' }),
      f('qty', 5, 72, 36, 16, 10, { bold: true, color: '#0D2B36' }),
      f('lini', 43, 72, 24, 16, 9, { align: 'right' }),
      f('qr', 70, 14, 25, 70, 0, { shape: 'qr' })
    ],
    SURAT_JALAN: [
      f('static', 6, 6, 65, 10, 4.5, { bold: true, color: '#0D2B36', text: 'SURAT JALAN PENGIRIMAN — PT. BNI' }),
      f('no_sj', 6, 18, 55, 10, 5, { bold: true }),
      f('tanggal', 65, 18, 30, 8, 3.5, { align: 'right' }),
      f('pelanggan', 6, 32, 60, 8, 4, { bold: true }),
      f('tujuan', 6, 42, 65, 14, 3.5),
      f('kode_spk', 6, 60, 45, 8, 3.5),
      f('qty', 52, 60, 42, 8, 4, { bold: true, align: 'right' }),
      f('ekspedisi', 6, 72, 45, 8, 3.5),
      f('nopol', 52, 72, 42, 8, 3.5, { align: 'right' }),
      f('qr', 76, 30, 18, 28, 0, { shape: 'qr' })
    ],
    KARTU_SPK: [
      f('static', 8, 6, 84, 8, 3.2, { bold: true, color: '#0D2B36', text: 'KARTU PERINTAH PRODUKSI (SPK) — #PLANT-BOGOR-01' }),
      f('kode_spk', 8, 16, 60, 8, 3.6, { bold: true }),
      f('pelanggan', 8, 26, 65, 7, 2.8),
      f('produk', 8, 36, 84, 9, 3.2, { bold: true }),
      f('qty', 8, 48, 42, 7, 3, { bold: true }),
      f('lini', 52, 48, 40, 7, 3),
      f('status', 8, 58, 42, 7, 2.8),
      f('tanggal', 52, 58, 40, 7, 2.8),
      f('qr', 72, 14, 20, 15, 0, { shape: 'qr' })
    ],
    ID_OPERATOR: [
      f('static', 6, 8, 88, 10, 4.5, { bold: true, align: 'center', color: '#E2B679', text: 'BNI PLANTOPS' }),
      f('nama', 6, 28, 88, 14, 6, { bold: true, align: 'center', color: '#FFFFFF' }),
      f('role', 6, 44, 88, 10, 4.5, { align: 'center', color: '#2DD4BF' }),
      f('id', 6, 56, 88, 8, 4, { align: 'center', color: '#CBD5E1' }),
      f('qr', 30, 66, 40, 26, 0, { shape: 'qr' })
    ]
  };

  function latarBawaan(g, jenis, w, h) {
    if (jenis === 'ID_OPERATOR') {
      g.fillStyle = '#0D2B36'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#E2B679'; g.fillRect(0, h * 0.2, w, h * 0.015);
    } else {
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#0D2B36'; g.lineWidth = Math.max(2, w * 0.004);
      g.strokeRect(w * 0.015, h * 0.015, w * 0.97, h * 0.97);
    }
  }

  function drawQR(g, text, x, y, w, h) {
    var sz = Math.min(w, h);
    g.fillStyle = '#FFFFFF';
    g.fillRect(x, y, sz, sz);
    if (!window.qrcode || !text) return;
    var qr = window.qrcode(0, 'M');
    qr.addData(String(text));
    qr.make();
    var cnt = qr.getModuleCount();
    var cell = (sz * 0.88) / cnt;
    var ox = x + sz * 0.06, oy = y + sz * 0.06;
    g.fillStyle = '#091E26';
    for (var r = 0; r < cnt; r++) {
      for (var c = 0; c < cnt; c++) {
        if (qr.isDark(r, c)) g.fillRect(ox + c * cell, oy + r * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
  }

  function drawWrappedText(g, text, x, y, w, h, fld, canvasH) {
    var pxSize = Math.max(8, Math.round((fld.size / 100) * canvasH));
    var fontName = fld.font === 'serif' ? 'Georgia, serif' : 'Inter, sans-serif';
    var lines = [];
    for (var attempt = 0; attempt < 12; attempt++) {
      g.font = (fld.bold ? '700 ' : '400 ') + pxSize + 'px ' + fontName;
      var words = String(text || '').split(/\s+/);
      lines = [];
      var cur = '';
      words.forEach(function(word) {
        var test = cur ? (cur + ' ' + word) : word;
        if (g.measureText(test).width > w && cur) { lines.push(cur); cur = word; }
        else cur = test;
      });
      if (cur) lines.push(cur);
      if (lines.length * (pxSize * 1.2) <= h || pxSize <= 8) break;
      pxSize = Math.max(8, Math.floor(pxSize * 0.88));
    }
    g.fillStyle = fld.color || '#112229';
    g.textBaseline = 'top';
    g.textAlign = fld.align || 'left';
    var tx = fld.align === 'center' ? x + w / 2 : (fld.align === 'right' ? x + w : x);
    lines.forEach(function(ln, idx) {
      g.fillText(ln, tx, y + idx * (pxSize * 1.2));
    });
  }

  function gambar(tpl, data, opt) {
    opt = opt || {};
    var pxPerMm = opt.pxPerMm || 6;
    var W = Math.round(tpl.lebarMM * pxPerMm);
    var H = Math.round(tpl.tinggiMM * pxPerMm);
    var cv = opt.canvas || document.createElement('canvas');
    cv.width = W; cv.height = H;
    var g = cv.getContext('2d');

    if (tpl.imgObj) {
      g.drawImage(tpl.imgObj, 0, 0, W, H);
    } else {
      latarBawaan(g, tpl.jenis, W, H);
    }

    if (opt.tanpaTeks) return cv;
    (tpl.fields || []).forEach(function(fld) {
      var x = (fld.x / 100) * W, y = (fld.y / 100) * H;
      var w = (fld.w / 100) * W, h = (fld.h / 100) * H;
      if (fld.bg) { g.fillStyle = fld.bg; g.fillRect(x, y, w, h); }
      if (fld.shape === 'qr') {
        drawQR(g, data.qr || data.id || '', x, y, w, h);
        return;
      }
      var val = fld.key === 'static' ? (fld.text || '') : (data[fld.key] !== undefined ? data[fld.key] : '');
      drawWrappedText(g, val, x, y, w, h, fld, H);
    });
    return cv;
  }

  function loadImg(dataUrl) {
    return new Promise(function(resolve) {
      if (!dataUrl) return resolve(null);
      var img = new Image();
      img.onload = function() { resolve(img); };
      img.onerror = function() { resolve(null); };
      img.src = dataUrl;
    });
  }

  function siapkan(jenis, templateRec) {
    var uk = UK[jenis] || [210, 297];
    var fields = JSON.parse(JSON.stringify(BAWAAN[jenis] || []));
    var lebar = templateRec ? (Number(templateRec.LebarMM) || uk[0]) : uk[0];
    var tinggi = templateRec ? (Number(templateRec.TinggiMM) || uk[1]) : uk[1];
    if (templateRec && templateRec.LayoutJSON) {
      try {
        var parsed = typeof templateRec.LayoutJSON === 'string' ? JSON.parse(templateRec.LayoutJSON) : templateRec.LayoutJSON;
        if (parsed.fields && parsed.fields.length) fields = parsed.fields;
      } catch (e) {}
    }
    var fileId = templateRec && templateRec.FilePNG ? templateRec.FilePNG : '';
    var pImg = fileId
      ? API.call('file.get', { fileId: fileId }, APP_STATE.token, { swr: true }).then(function(r) { return loadImg(r.data.dataUrl); }).catch(function() { return null; })
      : Promise.resolve(null);

    return pImg.then(function(imgObj) {
      return { jenis: jenis, lebarMM: lebar, tinggiMM: tinggi, fields: fields, imgObj: imgObj, fileId: fileId, templateRec: templateRec };
    });
  }

  function pdf(tpl, rows, opt, onProg) {
    opt = opt || {};
    var jsPDF = window.jspdf && window.jspdf.jsPDF;
    if (!jsPDF) throw new Error('Library jsPDF belum termuat.');
    var lembar = LEMBAR[tpl.jenis];
    var cv = document.createElement('canvas');

    if (lembar) {
      var kol = opt.kolom || lembar.kolom, bar = opt.baris || lembar.baris;
      var gapX = opt.gapX != null ? opt.gapX : lembar.gapX;
      var gapY = opt.gapY != null ? opt.gapY : lembar.gapY;
      var doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      var totalW = kol * tpl.lebarMM + (kol - 1) * gapX;
      var totalH = bar * tpl.tinggiMM + (bar - 1) * gapY;
      var mLeft = ((210 - totalW) / 2) + (Number(opt.offsetX) || 0);
      var mTop = ((297 - totalH) / 2) + (Number(opt.offsetY) || 0);
      var perPage = kol * bar;

      rows.forEach(function(row, idx) {
        if (idx > 0 && idx % perPage === 0) doc.addPage();
        var pos = idx % perPage;
        var c = pos % kol, r = Math.floor(pos / kol);
        var x = mLeft + c * (tpl.lebarMM + gapX);
        var y = mTop + r * (tpl.tinggiMM + gapY);
        gambar(tpl, row, { pxPerMm: 10, canvas: cv });
        doc.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', x, y, tpl.lebarMM, tpl.tinggiMM);
        if (lembar.garisPotong) {
          doc.setDrawColor(200); doc.setLineWidth(0.15);
          doc.rect(x, y, tpl.lebarMM, tpl.tinggiMM);
        }
        if (onProg) onProg(idx + 1, rows.length);
      });
      return doc;
    }

    var orient = tpl.lebarMM >= tpl.tinggiMM ? 'landscape' : 'portrait';
    var doc1 = new jsPDF({ orientation: orient, unit: 'mm', format: [tpl.lebarMM, tpl.tinggiMM] });
    rows.forEach(function(row, idx) {
      if (idx > 0) doc1.addPage([tpl.lebarMM, tpl.tinggiMM], orient);
      gambar(tpl, row, { pxPerMm: 6.5, canvas: cv });
      doc1.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, tpl.lebarMM, tpl.tinggiMM);
      if (onProg) onProg(idx + 1, rows.length);
    });
    return doc1;
  }

  function ujiCetak(jenis, opt) {
    var jsPDF = window.jspdf && window.jspdf.jsPDF;
    if (!jsPDF) throw new Error('Library jsPDF belum termuat.');
    var uk = UK[jenis] || [70, 35];
    var lembar = LEMBAR[jenis] || { kolom: 3, baris: 8, gapX: 2, gapY: 2 };
    var doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var totalW = lembar.kolom * uk[0] + (lembar.kolom - 1) * lembar.gapX;
    var totalH = lembar.baris * uk[1] + (lembar.baris - 1) * lembar.gapY;
    var mLeft = ((210 - totalW) / 2) + (Number(opt && opt.offsetX) || 0);
    var mTop = ((297 - totalH) / 2) + (Number(opt && opt.offsetY) || 0);
    doc.setFontSize(8);
    for (var r = 0; r < lembar.baris; r++) {
      for (var c = 0; c < lembar.kolom; c++) {
        var x = mLeft + c * (uk[0] + lembar.gapX), y = mTop + r * (uk[1] + lembar.gapY);
        doc.rect(x, y, uk[0], uk[1]);
        doc.text(uk[0] + 'x' + uk[1] + 'mm #' + (r * lembar.kolom + c + 1), x + 2, y + 5);
      }
    }
    return doc;
  }

  window.DocGen = { UK: UK, LEMBAR: LEMBAR, KUNCI: KUNCI, BAWAAN: BAWAAN, gambar: gambar, siapkan: siapkan, pdf: pdf, ujiCetak: ujiCetak };
})();
