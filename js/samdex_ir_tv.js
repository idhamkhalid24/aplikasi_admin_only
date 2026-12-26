(function () {
  if (window.__SAMDEX_IR_TV_LOADED__) return;
  window.__SAMDEX_IR_TV_LOADED__ = true;

  var STORAGE_BRAND_KEY = "samdex_ir_tv_brand_v1";
  var STORAGE_CUSTOM_KEY = "samdex_ir_tv_custom_v1";

  function notify(msg, isErr) {
    if (typeof window.toast === "function") {
      try { window.toast(msg, !!isErr); return; } catch (e) {}
    }
    var el = document.getElementById("samdexIrStatusLine");
    if (el) {
      el.textContent = msg;
      el.style.color = isErr ? "#fca5a5" : "#86efac";
    }
  }

  function hasNativeIr() {
    try {
      return !!(window.SamdexIR && typeof window.SamdexIR.hasIrEmitter === "function" && window.SamdexIR.hasIrEmitter());
    } catch (e) {
      return false;
    }
  }

  function isBackLed() {
    try {
      return !!(window.SamdexIR && typeof window.SamdexIR.isBackIrEmitter === "function" && window.SamdexIR.isBackIrEmitter());
    } catch (e) {
      return false;
    }
  }

  function getIrBridge() {
    if (window.SamdexIR && typeof window.SamdexIR.transmitRaw === "function") return window.SamdexIR;
    return null;
  }

  function appendLsbBits(out, val, bitCount, oneMark, oneSpace, zeroMark, zeroSpace) {
    for (var i = 0; i < bitCount; i++) {
      if ((val >> i) & 1) {
        out.push(oneMark, oneSpace);
      } else {
        out.push(zeroMark, zeroSpace);
      }
    }
  }

  function repeatArray(arr, times) {
    var out = [];
    for (var t = 0; t < times; t++) {
      for (var i = 0; i < arr.length; i++) out.push(arr[i]);
    }
    return out;
  }

  function encodeNec(addr0, addr1, cmd0, cmd1, withRepeat) {
    var b0 = addr0 & 0xff;
    var b1 = (addr1 == null) ? ((~b0) & 0xff) : (addr1 & 0xff);
    var b2 = cmd0 & 0xff;
    var b3 = (cmd1 == null) ? ((~b2) & 0xff) : (cmd1 & 0xff);
    var p = [9000, 4500];
    var bytes = [b0, b1, b2, b3];
    for (var i = 0; i < bytes.length; i++) {
      appendLsbBits(p, bytes[i], 8, 560, 1690, 560, 560);
    }
    p.push(560, 40500);
    if (withRepeat !== false) {
      // Samakan dengan remote fisik Changhong LED32D2080T2 (1 frame + 1 pulsa repeat = 72 int)
      p.push(9000, 2250, 560, 40000);
    }
    return { freq: 38000, pattern: p };
  }

  function encodeSamsung32(addr, cmd) {
    var a = addr & 0xff;
    var c = cmd & 0xff;
    var p = [4500, 4500];
    var bytes = [a, a, c, (~c) & 0xff];
    for (var i = 0; i < bytes.length; i++) {
      appendLsbBits(p, bytes[i], 8, 560, 1690, 560, 560);
    }
    p.push(560, 45000);
    // Kirim 2 frame (otomatis di-chunk oleh SamdexIrBlaster jika >110 int)
    return { freq: 38000, pattern: p.concat(p) };
  }

  function encodeSonySirc(addr, cmd, bits) {
    var totalBits = bits || 12;
    var frame = [2400, 600];
    appendLsbBits(frame, cmd & 0x7f, 7, 1200, 600, 600, 600);
    appendLsbBits(frame, addr & ((1 << (totalBits - 7)) - 1), totalBits - 7, 1200, 600, 600, 600);
    var sum = 0;
    for (var i = 0; i < frame.length; i++) sum += frame[i];
    frame[frame.length - 1] += Math.max(10000, 45000 - sum);
    return { freq: 40000, pattern: repeatArray(frame, 3) };
  }

  function encodeKaseikyo(v0, v1, dev, sub, cmd) {
    var cs = (dev ^ sub ^ cmd) & 0xff;
    var bytes = [v0 & 0xff, v1 & 0xff, dev & 0xff, sub & 0xff, cmd & 0xff, cs];
    var p = [3500, 1700];
    for (var i = 0; i < bytes.length; i++) {
      appendLsbBits(p, bytes[i], 8, 490, 1255, 490, 385);
    }
    p.push(490, 50000);
    return { freq: 38000, pattern: p };
  }

  function encodeSpec(spec) {
    if (!spec) return null;
    if (spec.raw) return { freq: spec.freq || 38000, pattern: repeatArray(spec.raw, spec.repeat || 1) };
    if (spec.proto === "nec") return encodeNec(spec.a0, spec.a1, spec.c0, spec.c1, spec.withRepeat);
    if (spec.proto === "samsung32") return encodeSamsung32(spec.a, spec.c);
    if (spec.proto === "sirc") return encodeSonySirc(spec.a, spec.c, spec.bits || 12);
    if (spec.proto === "kaseikyo") return encodeKaseikyo(spec.v0, spec.v1, spec.dev, spec.sub, spec.c);
    return null;
  }

  function necCmdMap(a0, a1, cmds) {
    var out = {};
    for (var k in cmds) {
      if (Object.prototype.hasOwnProperty.call(cmds, k) && cmds[k] != null) {
        out[k] = { proto: "nec", a0: a0, a1: a1, c0: cmds[k], c1: null };
      }
    }
    return out;
  }

  // Raw frame Xiaomi Mi TV (Flipper-IRDB TVs/Xiaomi/Xiaomi_TV.ir, 24 int x 4 = 96 int)
  function miRaw(arr) {
    return { raw: arr, freq: 38000, repeat: 4 };
  }

  var TV_PROFILES = [
    {
      id: "changhong_32",
      name: "Changhong 32\" (LED32D2080T2 · 00DF:1C)",
      note: "Profil utama Changhong 32 inch (NEC 00DF:1C + repeat)",
      keys: necCmdMap(0x00, 0xDF, {
        power: 0x1C, mute: 0x08, input: 0x17,
        volUp: 0x4B, volDown: 0x4F, chUp: 0x09, chDown: 0x05,
        up: 0x1A, down: 0x48, left: 0x47, right: 0x07, ok: 0x06,
        menu: 0x18, back: 0x0A, home: 0x0A
      })
    },
    {
      id: "changhong_40bf_2",
      name: "Changhong LED / Smart (Kode 2 · 40BF:12)",
      note: "NEC 40BF:12 — cocok untuk banyak Changhong LED/Android TV",
      keys: necCmdMap(0x40, 0xBF, {
        power: 0x12, mute: 0x10, input: 0x14,
        volUp: 0x1A, volDown: 0x1E, chUp: 0x1B, chDown: 0x1F,
        up: 0x19, down: 0x1D, left: 0x42, right: 0x40, ok: 0x21,
        menu: 0x5B, back: 0x44, home: 0x45
      })
    },
    {
      id: "changhong_40bf_1",
      name: "Changhong LED (Kode 1 · 40BF alt)",
      note: "NEC 40BF:12 dengan mapping Vol/Ch alternatif",
      keys: necCmdMap(0x40, 0xBF, {
        power: 0x12, mute: 0x10, input: 0x14,
        volUp: 0x47, volDown: 0x46, chUp: 0x19, chDown: 0x1D,
        menu: 0x5B, ok: 0x0A, back: 0x44, home: 0x45
      })
    },
    {
      id: "xiaomi_mi",
      name: "Xiaomi Mi TV (4A / 4S / P1 / A2 · Mi IR)",
      note: "Sinyal resmi Mi TV (985us PPM · 4x burst 96 int)",
      keys: {
        power: miRaw([985,605,587,589,587,1470,587,1472,586,589,587,1471,586,589,586,1470,587,589,586,1472,586,1472,585,10765]),
        home: miRaw([987,605,587,1177,587,587,588,883,587,1177,586,589,587,589,587,1470,587,883,587,589,587,1471,586,12529]),
        menu: miRaw([987,606,586,1176,588,589,586,883,586,1177,587,589,587,589,587,883,586,588,587,1176,588,1177,586,13117]),
        ok: miRaw([987,606,586,1178,586,589,586,882,587,1176,588,589,586,589,587,1472,585,883,587,589,586,1471,586,12529]),
        up: miRaw([987,605,587,1177,587,588,587,882,587,1176,588,588,587,588,587,882,587,883,587,1177,586,1470,587,13998]),
        down: miRaw([988,606,586,1177,587,587,588,884,585,1176,588,589,586,588,587,883,586,1178,586,1176,588,589,586,13116]),
        left: miRaw([986,604,588,1177,587,589,586,883,586,1178,586,589,586,590,586,1177,587,1471,586,883,587,883,586,12528]),
        right: miRaw([989,605,587,1176,588,588,588,883,586,1176,588,589,587,589,587,1471,586,588,587,589,587,1176,587,13117]),
        back: miRaw([987,606,586,1177,587,589,586,882,587,1176,587,588,588,589,587,882,587,1471,587,1177,586,882,587,12528]),
        volUp: miRaw([988,605,587,1176,588,589,586,882,587,1178,585,588,588,589,587,1470,587,1175,589,588,587,590,586,13118]),
        volDown: miRaw([990,603,589,1175,589,587,588,882,587,1175,588,588,588,589,586,1470,587,1471,587,588,588,881,588,12528])
      }
    },
    {
      id: "xiaomi",
      name: "Xiaomi TV 4S Lama (NEC 3CC3:CC)",
      note: "Power NEC 3CC3:CC + navigasi 8679",
      keys: (function () {
        var o = necCmdMap(0x86, 0x79, {
          mute: 0xA1, input: 0x01, volUp: 0x0E, volDown: 0x0F,
          chUp: 0xAA, chDown: 0xAB, ok: 0x0D, back: 0x07, home: 0x08, menu: 0xA4
        });
        o.power = { proto: "nec", a0: 0x3C, a1: 0xC3, c0: 0xCC, c1: 0x33 };
        return o;
      })()
    },
    {
      id: "lg",
      name: "LG TV (NEC 04FB:08)",
      note: "Semua TV LG LED / Smart webOS",
      keys: necCmdMap(0x04, 0xFB, {
        power: 0x08, mute: 0x09, input: 0x0B,
        volUp: 0x02, volDown: 0x03, chUp: 0x00, chDown: 0x01,
        up: 0x40, down: 0x41, left: 0x07, right: 0x06, ok: 0x44,
        menu: 0x43, back: 0x28, home: 0x7C
      })
    },
    {
      id: "samsung",
      name: "Samsung TV (Samsung32 07:02)",
      note: "Samsung LED / Smart TV",
      keys: (function () {
        var m = { power: 0x02, mute: 0x0F, input: 0x01, volUp: 0x07, volDown: 0x0B, chUp: 0x12, chDown: 0x10, up: 0x60, down: 0x61, left: 0x65, right: 0x62, ok: 0x68, menu: 0x1A, back: 0x2D };
        var out = {};
        for (var k in m) out[k] = { proto: "samsung32", a: 0x07, c: m[k] };
        return out;
      })()
    },
    {
      id: "tcl",
      name: "TCL TV (EAC7:17)",
      note: "TCL LED / Android TV",
      keys: necCmdMap(0xEA, 0xC7, {
        power: 0x17, volUp: 0x0F, volDown: 0x10,
        up: 0x19, down: 0x33, left: 0x1E, right: 0x2D, ok: 0x2A,
        home: 0x03
      })
    },
    {
      id: "sharp",
      name: "Sharp Aquos (007F:0A)",
      note: "Sharp Aquos (NEC 007F)",
      keys: necCmdMap(0x00, 0x7F, {
        power: 0x0A, mute: 0x50, input: 0x53,
        volUp: 0x1E, volDown: 0x5F, chUp: 0x1F, chDown: 0x5C,
        up: 0x5E, down: 0x56, left: 0x5B, right: 0x58, ok: 0x5A,
        menu: 0x57
      })
    },
    {
      id: "hisense",
      name: "Hisense TV (00BF:0D)",
      note: "Hisense LED / VIDAA Smart TV",
      keys: necCmdMap(0x00, 0xBF, {
        power: 0x0D, mute: 0x0E, input: 0x12,
        volUp: 0x44, volDown: 0x43, chUp: 0x4A, chDown: 0x4B,
        up: 0x16, down: 0x17, left: 0x19, right: 0x18, ok: 0x15,
        menu: 0x14, back: 0x48, home: 0x20
      })
    },
    {
      id: "toshiba",
      name: "Toshiba TV (40BF:12)",
      note: "Toshiba CT-8560 / REGZA",
      keys: necCmdMap(0x40, 0xBF, {
        power: 0x12, mute: 0x10, input: 0x14,
        volUp: 0x1A, volDown: 0x1E, chUp: 0x1B, chDown: 0x1F,
        up: 0x19, down: 0x1D, left: 0x42, right: 0x40, ok: 0x21,
        back: 0x64, menu: 0x5B
      })
    },
    {
      id: "sony",
      name: "Sony Bravia (SIRC 40kHz)",
      note: "Sony LED / Bravia Android TV",
      keys: {
        power: { proto: "sirc", a: 1, c: 0x15 },
        volUp: { proto: "sirc", a: 1, c: 0x12 },
        volDown: { proto: "sirc", a: 1, c: 0x13 },
        mute: { proto: "sirc", a: 1, c: 0x14 },
        input: { proto: "sirc", a: 1, c: 0x25 },
        home: { proto: "sirc", a: 1, c: 0x60 },
        ok: { proto: "sirc", a: 1, c: 0x65 },
        up: { proto: "sirc", a: 1, c: 0x74 },
        down: { proto: "sirc", a: 1, c: 0x75 },
        left: { proto: "sirc", a: 1, c: 0x34 },
        right: { proto: "sirc", a: 1, c: 0x33 },
        back: { proto: "sirc", a: 0x97, c: 0x23, bits: 15 }
      }
    },
    {
      id: "panasonic",
      name: "Panasonic Viera (Kaseikyo)",
      note: "Panasonic Viera Series",
      keys: (function () {
        var m = { power: 0x3D, mute: 0x32, volUp: 0x20, volDown: 0x21, chUp: 0x34, chDown: 0x35 };
        var out = {};
        for (var k in m) out[k] = { proto: "kaseikyo", v0: 0x02, v1: 0x20, dev: 0x80, sub: 0x00, c: m[k] };
        return out;
      })()
    },
    {
      id: "oem_00ff_10",
      name: "Universal / Polytron / Changhong OEM A (00FF:10)",
      note: "Board China / Polytron umum (NEC 00FF:10)",
      keys: necCmdMap(0x00, 0xFF, { power: 0x10, mute: 0x11, input: 0x14, volUp: 0x1A, volDown: 0x1E, chUp: 0x1B, chDown: 0x1F, ok: 0x0D })
    },
    {
      id: "oem_00ff_02",
      name: "Universal / Polytron / Changhong OEM B (00FF:02)",
      note: "Alternatif board China / TV LED (NEC 00FF:02)",
      keys: necCmdMap(0x00, 0xFF, { power: 0x02, mute: 0x09, input: 0x0B, volUp: 0x0E, volDown: 0x0F, chUp: 0x0C, chDown: 0x0D, ok: 0x10 })
    },
    {
      id: "oem_00ff_12",
      name: "Universal / China LED C (00FF:12)",
      note: "Board China umum (NEC 00FF:12)",
      keys: necCmdMap(0x00, 0xFF, { power: 0x12, mute: 0x10, input: 0x14, volUp: 0x1A, volDown: 0x1E, chUp: 0x1B, chDown: 0x1F, ok: 0x0D })
    },
    {
      id: "oem_00ff_45",
      name: "Universal / China LED D (00FF:45)",
      note: "Board China mini/monitor (NEC 00FF:45)",
      keys: necCmdMap(0x00, 0xFF, { power: 0x45, mute: 0x47, input: 0x46, volUp: 0x15, volDown: 0x07, chUp: 0x43, chDown: 0x44, ok: 0x40 })
    },
    {
      id: "oem_00ff_0d",
      name: "Universal / China LED E (00FF:0D)",
      note: "Board OEM Asia (NEC 00FF:0D)",
      keys: necCmdMap(0x00, 0xFF, { power: 0x0D, mute: 0x0E, input: 0x12, volUp: 0x1A, volDown: 0x1E, chUp: 0x1B, chDown: 0x1F, ok: 0x15 })
    },
    {
      id: "oem_08f7_12",
      name: "Universal / Coocaa / Skyworth A (08F7:12)",
      note: "Board OEM Asia (NEC 08F7:12)",
      keys: necCmdMap(0x08, 0xF7, { power: 0x12, mute: 0x10, input: 0x14, volUp: 0x1A, volDown: 0x1E, chUp: 0x1B, chDown: 0x1F, ok: 0x0D })
    },
    {
      id: "oem_02fd_12",
      name: "Universal / Coocaa / OEM B (02FD:12)",
      note: "Board OEM Asia (NEC 02FD:12)",
      keys: necCmdMap(0x02, 0xFD, { power: 0x12, mute: 0x10, input: 0x14, volUp: 0x1A, volDown: 0x1E, chUp: 0x1B, chDown: 0x1F, ok: 0x0D })
    },
    {
      id: "oem_807f_12",
      name: "Universal / OEM China F (807F:12)",
      note: "Board OEM Asia (NEC 807F:12)",
      keys: necCmdMap(0x80, 0x7F, { power: 0x12, mute: 0x10, input: 0x14, volUp: 0x1A, volDown: 0x1E, chUp: 0x1B, chDown: 0x1F, ok: 0x0D })
    },
    {
      id: "oem_20df_10",
      name: "Universal / LG-OEM / Coocaa (20DF:10)",
      note: "Varian 20DF:10 (LG/Coocaa OEM)",
      keys: necCmdMap(0x20, 0xDF, { power: 0x10, mute: 0x90, input: 0xD0, volUp: 0x40, volDown: 0xC0, chUp: 0x00, chDown: 0x80, ok: 0x22 })
    }
  ];

  var scanTimer = null;
  var scanIdx = 0;
  var activeScanProfileId = "";

  function getSelectedBrandId() {
    try {
      var saved = localStorage.getItem(STORAGE_BRAND_KEY);
      if (saved && TV_PROFILES.some(function (p) { return p.id === saved; })) return saved;
    } catch (e) {}
    return TV_PROFILES[0].id;
  }

  function getProfileById(id) {
    for (var i = 0; i < TV_PROFILES.length; i++) {
      if (TV_PROFILES[i].id === id) return TV_PROFILES[i];
    }
    return TV_PROFILES[0];
  }

  function getSelectedProfile() {
    var sel = document.getElementById("samdexIrBrandSelect");
    return getProfileById(sel ? sel.value : getSelectedBrandId());
  }

  function sendEncoded(encoded, label) {
    if (!encoded || !encoded.pattern || !encoded.pattern.length) {
      notify("Tombol tidak tersedia di profil ini", true);
      return false;
    }
    var bridge = getIrBridge();
    if (!bridge || !hasNativeIr()) {
      notify("HP ini tidak memiliki sensor IR Blaster (pakai HP ber-IR)", true);
      return false;
    }
    try {
      var rawRes = bridge.transmitRaw(encoded.freq || 38000, encoded.pattern.join(","));
      var res = rawRes ? JSON.parse(rawRes) : { ok: false };
      if (res && res.ok) {
        var st = document.getElementById("samdexIrStatusLine");
        if (st) {
          st.textContent = "Terkirim: " + label + " (" + (res.freq || 38000) + " Hz)";
          st.style.color = "#86efac";
        }
        return true;
      }
      notify((res && res.error) ? res.error : "Gagal memancarkan IR", true);
      return false;
    } catch (e) {
      notify("Error IR: " + (e.message || e), true);
      return false;
    }
  }

  function sendKey(keyName, niceLabel) {
    var prof = getSelectedProfile();
    var spec = prof.keys[keyName];
    if (!spec) {
      notify("Tombol " + (niceLabel || keyName) + " belum dipetakan di " + prof.name, true);
      return;
    }
    sendEncoded(encodeSpec(spec), prof.name.split("(")[0].trim() + " · " + (niceLabel || keyName));
  }

  function stopAutoScan(saveFound) {
    if (scanTimer) {
      clearTimeout(scanTimer);
      scanTimer = null;
    }
    var scanBtn = document.getElementById("samdexIrScanBtn");
    var saveBtn = document.getElementById("samdexIrSaveScanBtn");
    if (scanBtn) {
      scanBtn.textContent = "🔍 Scan Power";
      scanBtn.style.background = "#1d4ed8";
    }
    if (saveBtn) saveBtn.style.display = "none";
    if (saveFound && activeScanProfileId) {
      try { localStorage.setItem(STORAGE_BRAND_KEY, activeScanProfileId); } catch (e) {}
      var sel = document.getElementById("samdexIrBrandSelect");
      if (sel) sel.value = activeScanProfileId;
      updateBrandMeta();
      notify("Profil tersimpan: " + getProfileById(activeScanProfileId).name);
    }
  }

  function stepAutoScan() {
    if (!scanTimer) return;
    if (scanIdx >= TV_PROFILES.length) {
      stopAutoScan(false);
      notify("Scan selesai — pastikan kamera/ujung IR HP menghadap sensor TV", true);
      return;
    }
    var p = TV_PROFILES[scanIdx];
    activeScanProfileId = p.id;
    var saveBtn = document.getElementById("samdexIrSaveScanBtn");
    if (saveBtn) {
      saveBtn.style.display = "block";
      saveBtn.textContent = "✓ TV Respon! Pakai: " + p.name.split("(")[0].trim();
    }
    var st = document.getElementById("samdexIrStatusLine");
    if (st) {
      st.textContent = "Scan [" + (scanIdx + 1) + "/" + TV_PROFILES.length + "]: " + p.name;
      st.style.color = "#fde047";
    }
    if (p.keys && p.keys.power) {
      sendEncoded(encodeSpec(p.keys.power), "[" + (scanIdx + 1) + "/" + TV_PROFILES.length + "] " + p.name);
    }
    scanIdx++;
    scanTimer = setTimeout(stepAutoScan, 1250);
  }

  function toggleAutoScan() {
    if (scanTimer) {
      stopAutoScan(false);
      return;
    }
    if (!hasNativeIr()) {
      notify("HP ini tidak memiliki sensor IR Blaster", true);
      return;
    }
    scanIdx = 0;
    var scanBtn = document.getElementById("samdexIrScanBtn");
    if (scanBtn) {
      scanBtn.textContent = "⏹ Stop Scan";
      scanBtn.style.background = "#dc2626";
    }
    scanTimer = setTimeout(stepAutoScan, 50);
  }

  function parseHexByte(s, fallback) {
    var clean = String(s || "").trim().replace(/^0x/i, "");
    if (!clean) return fallback;
    var n = parseInt(clean, 16);
    return isNaN(n) ? fallback : n;
  }

  function sendCustomNec(saveOnly) {
    var addrRaw = String((document.getElementById("samdexIrCustomAddr") || {}).value || "").trim().replace(/^0x/i, "");
    var cmdRaw = String((document.getElementById("samdexIrCustomCmd") || {}).value || "").trim().replace(/^0x/i, "");
    var prontoRaw = String((document.getElementById("samdexIrCustomPronto") || {}).value || "").trim();

    if (prontoRaw) {
      try { localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify({ pronto: prontoRaw })); } catch (e) {}
      if (saveOnly) return notify("Pronto Hex disimpan");
      var bridge = getIrBridge();
      if (!bridge || !hasNativeIr()) return notify("HP ini tidak memiliki sensor IR Blaster", true);
      try {
        var r = JSON.parse(bridge.transmitProntoHex(prontoRaw));
        if (r && r.ok) notify("Terkirim Pronto Hex (" + r.freq + " Hz)");
        else notify((r && r.error) || "Pronto Hex tidak valid", true);
      } catch (e) {
        notify("Gagal kirim Pronto Hex: " + (e.message || e), true);
      }
      return;
    }

    if (!addrRaw || !cmdRaw) return notify("Isi Address & Command hex NEC (mis: 00DF & 1C) atau Pronto Hex", true);
    var a0 = addrRaw.length >= 4 ? parseHexByte(addrRaw.slice(0, 2), 0) : parseHexByte(addrRaw, 0);
    var a1 = addrRaw.length >= 4 ? parseHexByte(addrRaw.slice(2, 4), null) : null;
    var c0 = cmdRaw.length >= 4 ? parseHexByte(cmdRaw.slice(0, 2), 0) : parseHexByte(cmdRaw, 0);
    var c1 = cmdRaw.length >= 4 ? parseHexByte(cmdRaw.slice(2, 4), null) : null;
    try { localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify({ addr: addrRaw, cmd: cmdRaw })); } catch (e) {}
    if (saveOnly) return notify("Kode NEC custom disimpan");
    sendEncoded(encodeNec(a0, a1, c0, c1), "Custom NEC " + addrRaw.toUpperCase() + ":" + cmdRaw.toUpperCase());
  }

  function updateBrandMeta() {
    var prof = getSelectedProfile();
    var noteEl = document.getElementById("samdexIrBrandNote");
    if (noteEl) noteEl.textContent = prof.note || "";
    var btns = document.querySelectorAll("#samdexIrTvModal [data-ir-key]");
    for (var i = 0; i < btns.length; i++) {
      var k = btns[i].getAttribute("data-ir-key");
      var has = !!(prof.keys && prof.keys[k]);
      btns[i].style.opacity = has ? "1" : "0.42";
    }
  }

  function injectStyles() {
    if (document.getElementById("samdexIrTvStyles")) return;
    var st = document.createElement("style");
    st.id = "samdexIrTvStyles";
    st.textContent =
      "#samdexIrTvModal{position:fixed;inset:0;z-index:99999;background:rgba(2,6,23,.78);display:flex;align-items:center;justify-content:center;padding:14px;backdrop-filter:blur(4px)}" +
      ".sir-box{width:100%;max-width:380px;max-height:92vh;overflow-y:auto;background:#0f172a;color:#f8fafc;border:1.5px solid #334155;border-radius:20px;padding:14px;box-shadow:0 20px 50px rgba(0,0,0,.55);font-family:inherit}" +
      ".sir-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}" +
      ".sir-close{width:32px;height:32px;border-radius:50%;border:1px solid #334155;background:#1e293b;color:#f8fafc;font-size:18px;font-weight:700;cursor:pointer}" +
      ".sir-select,.sir-input{width:100%;background:#1e293b;color:#f8fafc;border:1px solid #334155;border-radius:10px;padding:8px 10px;font-size:12.5px;font-weight:700;box-sizing:border-box}" +
      ".sir-btn{border:1px solid #334155;background:#1e293b;color:#f8fafc;border-radius:12px;padding:10px 8px;font-size:12px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;-webkit-tap-highlight-color:transparent}" +
      ".sir-btn:active{transform:scale(.96);filter:brightness(1.15)}" +
      ".sir-power{background:linear-gradient(135deg,#dc2626,#b91c1c);border-color:#f87171;font-size:14px;padding:12px}" +
      ".sir-grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}" +
      ".sir-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}";
    document.head.appendChild(st);
  }

  function closeModal() {
    stopAutoScan(false);
    var m = document.getElementById("samdexIrTvModal");
    if (m) m.remove();
  }

  function openModal() {
    injectStyles();
    closeModal();

    var irReady = hasNativeIr();
    var backLed = isBackLed();
    var savedBrand = getSelectedBrandId();
    var customSaved = {};
    try { customSaved = JSON.parse(localStorage.getItem(STORAGE_CUSTOM_KEY) || "{}") || {}; } catch (e) {}

    var optionsHtml = TV_PROFILES.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === savedBrand ? " selected" : "") + ">" + p.name + "</option>";
    }).join("");

    var irHintText = !irReady
      ? "⚠️ HP ini tidak ada IR Blaster (butuh HP ber-IR)"
      : (backLed
          ? "● IR Blaster Siap (LED di BELAKANG / Kamera HP) — arahkan punggung kamera HP ke TV!"
          : "● Sensor IR Blaster Siap — arahkan atas/kamera belakang HP ke TV");

    var wrap = document.createElement("div");
    wrap.id = "samdexIrTvModal";
    wrap.onclick = function (ev) { if (ev.target === wrap) closeModal(); };
    wrap.innerHTML =
      '<div class="sir-box">' +
        '<div class="sir-head">' +
          '<div>' +
            '<div style="font-size:15px;font-weight:900;">📡 Remote TV (Infrared)</div>' +
            '<div style="font-size:11px;margin-top:2px;font-weight:700;line-height:1.35;color:' + (irReady ? "#4ade80" : "#fbbf24") + ';">' +
              irHintText +
            "</div>" +
          "</div>" +
          '<button type="button" class="sir-close" id="samdexIrCloseBtn">&times;</button>' +
        "</div>" +

        '<div style="margin-bottom:8px">' +
          '<select id="samdexIrBrandSelect" class="sir-select">' + optionsHtml + "</select>" +
          '<div id="samdexIrBrandNote" style="font-size:10.5px;color:#94a3b8;margin-top:4px;line-height:1.3"></div>' +
        "</div>" +

        '<div id="samdexIrStatusLine" style="font-size:11px;font-weight:700;color:#93c5fd;min-height:16px;margin-bottom:8px;">' +
          (irReady ? (backLed ? "Penting: LED IR HP ini ada di modul kamera belakang!" : "Siap kirim sinyal IR (default Changhong 32\")") : "Gunakan APK terbaru di HP yang punya IR Blaster") +
        "</div>" +

        '<div class="sir-grid2" style="margin-bottom:8px">' +
          '<button type="button" class="sir-btn sir-power" data-ir-key="power">⏻ POWER TV</button>' +
          '<button type="button" id="samdexIrScanBtn" class="sir-btn" style="background:#1d4ed8;border-color:#60a5fa">🔍 Scan Power</button>' +
        "</div>" +

        '<button type="button" id="samdexIrSaveScanBtn" class="sir-btn" style="display:none;width:100%;margin-bottom:8px;background:#059669;border-color:#34d399;padding:10px"></button>' +

        '<div class="sir-grid3" style="margin-bottom:10px">' +
          '<button type="button" class="sir-btn" data-ir-key="input">🔌 Input/HDMI</button>' +
          '<button type="button" class="sir-btn" data-ir-key="mute">🔇 Mute</button>' +
          '<button type="button" class="sir-btn" data-ir-key="menu">☰ Menu</button>' +
        "</div>" +

        '<div class="sir-grid3" style="margin-bottom:10px;align-items:stretch">' +
          '<div style="display:flex;flex-direction:column;gap:8px">' +
            '<button type="button" class="sir-btn" style="flex:1;background:#1e3a8a;border-color:#3b82f6" data-ir-key="volUp">🔊 VOL +</button>' +
            '<button type="button" class="sir-btn" style="flex:1;background:#172554;border-color:#3b82f6" data-ir-key="volDown">🔉 VOL −</button>' +
          "</div>" +
          '<div class="sir-grid3" style="gap:4px">' +
            '<div></div><button type="button" class="sir-btn" data-ir-key="up">▲</button><div></div>' +
            '<button type="button" class="sir-btn" data-ir-key="left">◀</button>' +
            '<button type="button" class="sir-btn" style="background:#0f766e;border-color:#2dd4bf" data-ir-key="ok">OK</button>' +
            '<button type="button" class="sir-btn" data-ir-key="right">▶</button>' +
            '<div></div><button type="button" class="sir-btn" data-ir-key="down">▼</button><div></div>' +
          "</div>" +
          '<div style="display:flex;flex-direction:column;gap:8px">' +
            '<button type="button" class="sir-btn" style="flex:1;background:#064e3b;border-color:#10b981" data-ir-key="chUp">📺 CH +</button>' +
            '<button type="button" class="sir-btn" style="flex:1;background:#022c22;border-color:#10b981" data-ir-key="chDown">📺 CH −</button>' +
          "</div>" +
        "</div>" +

        '<div class="sir-grid2" style="margin-bottom:10px">' +
          '<button type="button" class="sir-btn" data-ir-key="home">🏠 Home</button>' +
          '<button type="button" class="sir-btn" data-ir-key="back">↩ Back / Exit</button>' +
        "</div>" +

        '<button type="button" id="samdexMouseBtn" class="sir-btn" style="width:100%;margin-bottom:10px;background:#7c3aed;border-color:#a78bfa;padding:12px">🖱️ Mouse HP (Trackpad STB)</button>' +
        '<details style="background:#020617;border:1px solid #1e293b;border-radius:12px;padding:8px 10px">' +
          '<summary style="font-size:11.5px;font-weight:800;color:#94a3b8;cursor:pointer">Kode Custom (NEC / Pronto Hex)</summary>' +
          '<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">' +
            '<div class="sir-grid2">' +
              '<input id="samdexIrCustomAddr" class="sir-input" placeholder="NEC Addr (mis: 00DF)" value="' + String(customSaved.addr || "").replace(/"/g, "") + '">' +
              '<input id="samdexIrCustomCmd" class="sir-input" placeholder="NEC Cmd (mis: 1C)" value="' + String(customSaved.cmd || "").replace(/"/g, "") + '">' +
            "</div>" +
            '<input id="samdexIrCustomPronto" class="sir-input" placeholder="Atau tempel Pronto Hex (0000 ...)" value="' + String(customSaved.pronto || "").replace(/"/g, "") + '">' +
            '<button type="button" id="samdexIrCustomSendBtn" class="sir-btn" style="background:#334155">▶ Tes Kirim Kode Custom</button>' +
          "</div>" +
        "</details>" +
      "</div>";

    document.body.appendChild(wrap);

    document.getElementById("samdexIrCloseBtn").onclick = closeModal;
    document.getElementById("samdexMouseBtn").onclick = openMousePad;
    document.getElementById("samdexIrBrandSelect").onchange = function (e) {
      stopAutoScan(false);
      try { localStorage.setItem(STORAGE_BRAND_KEY, e.target.value); } catch (err) {}
      updateBrandMeta();
    };
    document.getElementById("samdexIrScanBtn").onclick = toggleAutoScan;
    document.getElementById("samdexIrSaveScanBtn").onclick = function () { stopAutoScan(true); };
    document.getElementById("samdexIrCustomSendBtn").onclick = function () { sendCustomNec(false); };

    var buttons = wrap.querySelectorAll("[data-ir-key]");
    for (var i = 0; i < buttons.length; i++) {
      (function (btn) {
        btn.onclick = function () {
          stopAutoScan(false);
          sendKey(btn.getAttribute("data-ir-key"), btn.textContent.trim());
        };
      })(buttons[i]);
    }

    updateBrandMeta();
  }


  function openMousePad() {
    closeModal();
    var ip = "192.168.11.143";
    try { ip = localStorage.getItem("samdex_mouse_ip") || ip; } catch (e) {}
    var w = document.createElement("div");
    w.id = "samdexMouseModal";
    w.style.cssText = "position:fixed;inset:0;z-index:100000;background:#0b1220;color:#fff;display:flex;flex-direction:column;font-family:sans-serif";
    w.innerHTML =
      '<div style="display:flex;gap:8px;align-items:center;padding:12px">' +
        '<b style="flex:1">🖱️ Mouse STB</b>' +
        '<input id="smIp" value="' + ip + '" style="width:130px;padding:8px;border-radius:8px;border:1px solid #334155;background:#020617;color:#fff">' +
        '<button id="smClose" style="padding:8px 14px;border:0;border-radius:8px;background:#334155;color:#fff">Tutup</button></div>' +
      '<div id="smPad" style="flex:1;margin:0 12px;border:2px dashed #334155;border-radius:20px;display:flex;align-items:center;justify-content:center;color:#94a3b8;touch-action:none;text-align:center">Geser jari di sini<br>tap = klik, dua jari tap = klik kanan<br>dua jari geser = scroll</div>' +
      '<div style="display:flex;gap:10px;padding:12px">' +
        '<button id="smL" style="flex:1;padding:18px;border:0;border-radius:14px;background:#1e293b;color:#fff">Klik Kiri</button>' +
        '<button id="smR" style="flex:1;padding:18px;border:0;border-radius:14px;background:#1e293b;color:#fff">Klik Kanan</button>' +
        '<button id="smEsc" style="flex:1;padding:18px;border:0;border-radius:14px;background:#1e293b;color:#fff">Esc</button></div>';
    document.body.appendChild(w);
    function send(o) {
      var host = document.getElementById("smIp").value.trim();
      try { localStorage.setItem("samdex_mouse_ip", host); } catch (e) {}
      fetch("http://" + host + ":8791/api", { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(o) }).catch(function () {});
    }
    var pad = document.getElementById("smPad"), last = null, last2 = null, moved = 0, t0 = 0;
    pad.addEventListener("touchstart", function (e) { e.preventDefault(); t0 = Date.now(); moved = 0;
      if (e.touches.length == 1) last = [e.touches[0].clientX, e.touches[0].clientY];
      if (e.touches.length == 2) last2 = (e.touches[0].clientY + e.touches[1].clientY) / 2; }, { passive: false });
    pad.addEventListener("touchmove", function (e) { e.preventDefault();
      if (e.touches.length == 1 && last) { var x = e.touches[0].clientX, y = e.touches[0].clientY;
        var dx = Math.round((x - last[0]) * 2.2), dy = Math.round((y - last[1]) * 2.2);
        if (dx || dy) { moved += Math.abs(dx) + Math.abs(dy); send({ t: "move", dx: dx, dy: dy }); last = [x, y]; } }
      if (e.touches.length == 2 && last2 !== null) { var yy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        var d = yy - last2; if (Math.abs(d) > 24) { send({ t: "scroll", d: d > 0 ? 1 : -1 }); last2 = yy; moved += 99; } } }, { passive: false });
    pad.addEventListener("touchend", function (e) { e.preventDefault();
      if (Date.now() - t0 < 300 && moved < 12) send({ t: "click", b: e.changedTouches.length > 1 ? 3 : 1 });
      last = null; last2 = null; }, { passive: false });
    document.getElementById("smClose").onclick = function () { w.remove(); };
    document.getElementById("smL").onclick = function () { send({ t: "click", b: 1 }); };
    document.getElementById("smR").onclick = function () { send({ t: "click", b: 3 }); };
    document.getElementById("smEsc").onclick = function () { send({ t: "key", k: "Escape" }); };
  }

  window.openSamdexIrTvModal = openModal;
  window.openSamdexMousePad = openMousePad;
  window.closeSamdexIrTvModal = closeModal;
  window.SamdexIrTv = {
    open: openModal,
    close: closeModal,
    hasIr: hasNativeIr,
    isBackLed: isBackLed,
    profiles: TV_PROFILES,
    encodeNec: encodeNec,
    encodeSamsung32: encodeSamsung32,
    encodeSonySirc: encodeSonySirc,
    encodeKaseikyo: encodeKaseikyo
  };
})();
