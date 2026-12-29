/**
 * akses.js — Halaman Manajemen Hak Akses per Peran (gas-hak-akses-role)
 * Superadmin mencentang Lihat & Ubah per fitur untuk setiap peran.
 */
(function() {
  var AK = {
    data: null,
    subjekId: null,
    draft: {},
    dirty: false
  };

  function initAkses() {
    API.call('akses.get', {}, APP_STATE.token, { swr: true }).then(function(res) {
      AK.data = res.data;
      AK.draft = JSON.parse(JSON.stringify(res.data.atur || {}));
      if (!AK.subjekId && res.data.subjek.length) AK.subjekId = res.data.subjek[0].id;
      AK.dirty = false;
      renderAkses();
    }).catch(function(err) { showToast(err.message); });
  }

  function currentSubjek() {
    return (AK.data.subjek || []).find(function(s) { return s.id === AK.subjekId; });
  }

  function getLevelMap(subjekId) {
    if (AK.draft[subjekId]) return AK.draft[subjekId];
    var s = (AK.data.subjek || []).find(function(x) { return x.id === subjekId; });
    return s ? s.bawaan : {};
  }

  function renderAkses() {
    var box = document.getElementById('akses-root');
    if (!box || !AK.data) return;
    var sub = currentSubjek();
    if (!sub) return;
    var khusus = !!AK.draft[sub.id];
    var lvMap = getLevelMap(sub.id);

    var tabsHtml = AK.data.subjek.map(function(s) {
      var isAct = s.id === sub.id;
      var hasCustom = !!AK.draft[s.id];
      return '<button type="button" class="rep-btn' + (isAct ? ' active' : '') + '" onclick="AksesUI.pilihSubjek(\'' + escapeHtml(s.id) + '\')">' +
        escapeHtml(s.nama) + ' (' + s.anggota + ')' + (hasCustom ? ' • diatur' : '') + '</button>';
    }).join('');

    var rowsHtml = AK.data.fitur.map(function(f) {
      var lv = lvMap[f.id] || 'tidak';
      var lihat = lv !== 'tidak';
      var ubah = lv === 'crud';
      var baw = sub.bawaan[f.id] || 'tidak';
      return '<tr>' +
        '<td><strong>' + escapeHtml(f.label) + '</strong><div class="muted">Bawaan peran: <span class="mono">' + escapeHtml(baw) + '</span></div></td>' +
        '<td style="text-align:center;"><input type="checkbox" ' + (lihat ? 'checked ' : '') + (!khusus ? 'disabled ' : '') + 'onchange="AksesUI.setLihat(\'' + f.id + '\', this.checked)"></td>' +
        '<td style="text-align:center;">' + (f.ubah ? ('<input type="checkbox" ' + (ubah ? 'checked ' : '') + (!khusus ? 'disabled ' : '') + 'onchange="AksesUI.setUbah(\'' + f.id + '\', this.checked)">') : '<span class="muted">—</span>') + '</td>' +
        '<td>' + statusBadge(lv === 'crud' ? 'Aktif' : (lv === 'baca' ? 'Menipis' : 'Nonaktif')).replace('Aktif', 'Lihat & Ubah').replace('Menipis', 'Lihat Saja').replace('Nonaktif', 'Tidak Ada') + '</td>' +
      '</tr>';
    }).join('');

    var ringkasanHead = '<th>Fitur</th>' + AK.data.subjek.map(function(s) { return '<th>' + escapeHtml(s.nama) + '</th>'; }).join('');
    var ringkasanRows = AK.data.fitur.map(function(f) {
      return '<tr><td>' + escapeHtml(f.label) + '</td>' + AK.data.subjek.map(function(s) {
        var lv = getLevelMap(s.id)[f.id] || 'tidak';
        var sym = lv === 'crud' ? '✎ Ubah' : (lv === 'baca' ? '👁 Lihat' : '–');
        return '<td class="mono">' + sym + '</td>';
      }).join('') + '</tr>';
    }).join('');

    box.innerHTML =
      '<div class="card">' +
        '<div class="card-head"><div><h3>Hak Akses per Peran (Role)</h3><p class="muted">Peran kebal (selalu penuh): <strong>' + escapeHtml(AK.data.kebal.join(', ')) + '</strong></p></div>' +
        '<div class="report-tabs">' + tabsHtml + '</div></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;padding:10px 12px;background:var(--bg-elevated);border-radius:8px;">' +
          '<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;"><input type="checkbox" ' + (khusus ? 'checked ' : '') + 'onchange="AksesUI.toggleKhusus(this.checked)"> Diatur khusus untuk peran ' + escapeHtml(sub.nama) + '</label>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button type="button" class="btn-outline btn-sm" ' + (!khusus ? 'disabled ' : '') + 'onclick="AksesUI.preset(\'baca\')">Semua Lihat Saja</button>' +
            '<button type="button" class="btn-outline btn-sm" ' + (!khusus ? 'disabled ' : '') + 'onclick="AksesUI.preset(\'crud\')">Semua Lihat &amp; Ubah</button>' +
            '<button type="button" class="btn-outline btn-sm" ' + (!khusus ? 'disabled ' : '') + 'onclick="AksesUI.preset(\'tidak\')">Kosongkan</button>' +
            '<button type="button" class="btn-outline btn-sm" ' + (!khusus ? 'disabled ' : '') + 'onclick="AksesUI.preset(\'bawaan\')">Isi Bawaan</button>' +
          '</div>' +
        '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Fitur</th><th style="text-align:center;">Lihat</th><th style="text-align:center;">Ubah (CRUD)</th><th>Hasil</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' +
        '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px;">' +
          '<button type="button" class="btn-outline" onclick="AksesUI.init()">Batalkan</button>' +
          '<button type="button" class="btn-amber" onclick="AksesUI.simpan()">Simpan Hak Akses</button>' +
        '</div>' +
      '</div>' +
      '<div class="card"><div class="card-head"><h3>Ringkasan Semua Peran</h3></div><div class="table-wrap"><table class="data-table"><thead><tr>' + ringkasanHead + '</tr></thead><tbody>' + ringkasanRows + '</tbody></table></div></div>';
  }

  window.AksesUI = {
    init: initAkses,
    pilihSubjek: function(id) {
      if (AK.dirty && !confirm('Ada perubahan belum disimpan. Pindah peran tanpa menyimpan?')) return;
      AK.subjekId = id;
      AK.dirty = false;
      renderAkses();
    },
    toggleKhusus: function(on) {
      var sub = currentSubjek();
      if (!sub) return;
      AK.draft[sub.id] = on ? JSON.parse(JSON.stringify(sub.bawaan)) : null;
      AK.dirty = true;
      renderAkses();
    },
    setLihat: function(fid, checked) {
      if (!AK.draft[AK.subjekId]) return;
      AK.draft[AK.subjekId][fid] = checked ? (AK.draft[AK.subjekId][fid] === 'crud' ? 'crud' : 'baca') : 'tidak';
      AK.dirty = true;
      renderAkses();
    },
    setUbah: function(fid, checked) {
      if (!AK.draft[AK.subjekId]) return;
      AK.draft[AK.subjekId][fid] = checked ? 'crud' : 'baca';
      AK.dirty = true;
      renderAkses();
    },
    preset: function(mode) {
      var sub = currentSubjek();
      if (!sub || !AK.draft[sub.id]) return;
      AK.data.fitur.forEach(function(f) {
        if (mode === 'bawaan') AK.draft[sub.id][f.id] = sub.bawaan[f.id] || 'tidak';
        else if (mode === 'crud') AK.draft[sub.id][f.id] = f.ubah ? 'crud' : 'baca';
        else AK.draft[sub.id][f.id] = mode;
      });
      AK.dirty = true;
      renderAkses();
    },
    simpan: function() {
      API.call('akses.simpan', { atur: AK.draft }, APP_STATE.token).then(function() {
        AK.dirty = false;
        showToast('Hak akses peran berhasil disimpan.');
        initAkses();
      }).catch(function(err) { showToast(err.message); });
    }
  };
})();
