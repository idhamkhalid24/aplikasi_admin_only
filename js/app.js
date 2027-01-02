import { createClient as createSupabaseClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

  const CASHIER_STAFF_URL = 'https://idhamkhalid24.github.io/Aplikasi_KASIR_STAF_ROCKY/';
  const ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL = 'https://ulxirpihvpgcgmkontnp.supabase.co/functions/v1/rocky-notif';
  const ROCKY_STAFF_NOTIFY_MANUAL_BONUS_URL = ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL + '/notify-staff-manual-bonus';
  const ROCKY_STAFF_NOTIFY_BONUS_WITHDRAWAL_URL = ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL + '/notify-staff-bonus-withdrawal';
  const ROCKY_STAFF_NOTIFY_HOME_NOTE_URL = ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL + '/notify-staff-home-note';
  const ROCKY_STAFF_NOTIFY_UNLOCK_REVIEW_URL = ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL + '/notify-staff-unlock-review';
  const ROCKY_NOTIFY_SETTINGS_URL = ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL + '/notify-settings';
  const ROCKY_TELEGRAM_NOTIFY_URL = ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL + '/notify-telegram';
  const ROCKY_WA_NOTIFY_URL = ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL + '/notify-whatsapp';

  function getAdminSessionToken(){
    return String(state?.user?.sessionToken || '').trim();
  }
  function adminAuthHeaders(extra = {}){
    const headers = { ...extra };
    const token = getAdminSessionToken();
    if(token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }
  async function verifyAdminPinOnServer(pin, errorMsg = 'PIN salah'){
    const cleanPin = String(pin || '').trim();
    const token = getAdminSessionToken();
    if(!cleanPin){ toast(errorMsg, true); return false; }
    if(!token){
      toast('Sesi login lama, silakan login ulang', true);
      if(typeof logout === 'function') logout();
      return false;
    }
    try{
      const res = await fetch(`${ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/auth-verify-pin`, {
        method: 'POST',
        headers: adminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ pin: cleanPin })
      });
      const data = await res.json().catch(()=>null);
      if(res.status === 401 && /sesi/i.test(String(data?.error || ''))){
        toast('Sesi berakhir, silakan login ulang', true);
        if(typeof logout === 'function') logout();
        return false;
      }
      if(!res.ok || !data?.ok){
        toast(data?.error || errorMsg, true);
        return false;
      }
      return true;
    }catch(e){
      toast('Gagal verifikasi PIN ke server: ' + (e?.message || e), true);
      return false;
    }
  }

  function notifyRockyStaff(url,payload={},label='Notif staff'){
    try{
      const token=getAdminSessionToken();
      if(!url||!token)return Promise.resolve(null);
      return fetch(url,{method:'POST',headers:adminAuthHeaders({'Content-Type':'application/json'}),body:JSON.stringify(payload)}).then(async r=>{const data=await r.json().catch(()=>null);if(!r.ok||data?.ok===false){console.warn(label+' gagal',data||r.status);try{toast('Data tersimpan, tapi notif staff belum terkirim',true)}catch(e){}}return data}).catch(e=>console.warn(label+' gagal',e?.message||e));
    }catch(e){
      console.warn(label+' gagal',e?.message||e);
      return Promise.resolve(null);
    }
  }
  function notifyStaffManualBonus(row={}){
    const username=cleanUser(row.user||row.username||'');
    if(!username||Number(row.amount||0)<=0||String(row.action||'add')==='subtract')return Promise.resolve(null);
    const actualRole=String(row.userRole||row.role||userBy(username)?.role||'staff');
    const bonusGroup=String(row.bonusGroup||(isDaily(userBy(username))?'harian':'staff'));
    const actualRoleKey=actualRole.toLowerCase().replace(/\s+/g,'_');
    const actualDaily=String(bonusGroup).toLowerCase()==='harian'||actualRoleKey==='harian'||actualRoleKey==='daily'||actualRoleKey==='karyawan_harian';
    return notifyRockyStaff(ROCKY_STAFF_NOTIFY_MANUAL_BONUS_URL,{targetUsername:username,username,user:username,name:row.name||username,amount:Number(row.amount||0),note:String(row.note||''),action:String(row.action||'add'),dateKey:String(row.dateKey||''),monthKey:String(row.monthKey||''),bonusId:String(row.id||row.docId||''),type:String(row.type||''),source:String(row.source||'admin_manual_bonus'),role:actualRole||'staff',userRole:actualRole,actualRole,bonusGroup,isDaily:actualDaily,dailyMode:actualDaily,actualDaily,canReceiveStaffNotifications:true,notificationAudience:'staff',createdByName:state.user?.name||state.user?.username||''},'Notif bonus staff');
  }
  function notifyStaffBonusWithdrawal(row={},balance={}){
    const username=cleanUser(row.user||row.username||'');
    const amount=bonusWithdrawalAmount(row);
    if(!username||amount<=0)return Promise.resolve(null);
    const actualRole=String(row.userRole||row.role||userBy(username)?.role||'staff');
    const bonusGroup=String(row.bonusGroup||(isDaily(userBy(username))?'harian':'staff'));
    const actualRoleKey=actualRole.toLowerCase().replace(/\s+/g,'_');
    const actualDaily=String(bonusGroup).toLowerCase()==='harian'||actualRoleKey==='harian'||actualRoleKey==='daily'||actualRoleKey==='karyawan_harian';
    const earned=Number(row.bonusEarned??balance.earned??0);
    const withdrawnBefore=Number(row.withdrawnBefore??balance.withdrawn??0);
    const remainingBefore=Number(row.remainingBefore??balance.remaining??0);
    const withdrawnAfter=Number(row.withdrawnAfter??(withdrawnBefore+amount));
    const remainingAfter=Number(row.remainingAfter??Math.max(0,remainingBefore-amount));
    return notifyRockyStaff(ROCKY_STAFF_NOTIFY_BONUS_WITHDRAWAL_URL,{targetUsername:username,username,user:username,name:row.name||username,amount,withdrawalAmount:amount,paidAmount:amount,bonusEarned:earned,withdrawnBefore,withdrawnAfter,remainingBefore,remainingAfter,note:String(row.note||'Ambil bonus sebagian'),action:'withdraw',dateKey:String(row.dateKey||''),monthKey:String(row.monthKey||''),bonusId:String(row.id||row.docId||''),type:BONUS_WITHDRAWAL_TYPE,source:BONUS_WITHDRAWAL_TYPE,role:actualRole||'staff',userRole:actualRole,actualRole,bonusGroup,isDaily:actualDaily,dailyMode:actualDaily,actualDaily,canReceiveStaffNotifications:true,notificationAudience:'staff',createdByName:state.user?.name||state.user?.username||''},'Notif ambil bonus staff');
  }
  function notifyStaffHomeNote(payload={}){
    return notifyRockyStaff(ROCKY_STAFF_NOTIFY_HOME_NOTE_URL,{note:String(payload.note||''),enabled:payload.enabled!==false,updatedByName:payload.updatedByName||state.user?.name||state.user?.username||'',updatedAtMs:Number(payload.updatedAtMs||Date.now())},'Notif catatan staff');
  }
  function notifyStaffUnlockReview(row={},status='approved'){
    const username=cleanUser(row.user||row.username||'');
    if(!username)return Promise.resolve(null);
    if(status==='approved'&&getAdminSessionToken()){
      fetch(ROCKY_WA_NOTIFY_URL,{
        method:'POST',
        headers:adminAuthHeaders({'Content-Type':'application/json'}),
        body:JSON.stringify({template:'unlock_approved',targetUsername:username})
      }).catch(()=>{});
    }
    return notifyRockyStaff(ROCKY_STAFF_NOTIFY_UNLOCK_REVIEW_URL,{targetUsername:username,username,user:username,name:row.name||userName(username)||username,status:String(status||row.status||''),unlockId:String(row.id||row.docId||''),lockId:String(row.lockId||row.parentLockId||''),missedDate:String(row.missedDate||''),targetDate:String(row.targetDate||row.dateKey||''),dateKey:String(row.dateKey||''),reason:String(row.reason||row.note||''),updatedByName:state.user?.name||state.user?.username||''},'Notif review buka fitur staff');
  }
  function normalizeCloudflareNotifySettings(data={}){
    const raw=data?.settings||data||{},modeRaw=String(raw.mode||'admin').toLowerCase();
    const mode=['admin','boot','server','both','off'].includes(modeRaw)?modeRaw:'admin';
    return{mode,adminEnabled:mode==='admin'||mode==='both',bootRockyEnabled:mode==='boot'||mode==='both',serverEnabled:mode==='server'||mode==='both',cloudflareEnabled:mode!=='off',staffEnabled:raw.staffEnabled!==false,updatedAtMs:Number(raw.updatedAtMs||0),updatedByName:String(raw.updatedByName||''),storageBinding:String(raw.storageBinding||'')};
  }
  async function loadCloudflareNotifySettings(showToast=false){
    try{
      // 1. Muat dari Supabase closings '__cloudflare_notify_settings' (Selalu Berhasil & Bebas Blokir ISP)
      const { data: sbData } = await supabase.from('closings').select('data').eq('id', '__cloudflare_notify_settings').maybeSingle();
      if(sbData?.data){
        state.cloudflareNotifySettings = normalizeCloudflareNotifySettings(sbData.data);
      }

      // 2. Coba sync dengan worker secara aman (background)
      if(ROCKY_NOTIFY_SETTINGS_URL && getAdminSessionToken()){
        try{
          const res = await fetch(ROCKY_NOTIFY_SETTINGS_URL,{
            method:'POST',
            headers:adminAuthHeaders({'Content-Type':'application/json'}),
            body:JSON.stringify({action:'get'}),
            signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(2000) : undefined
          });
          const data = await res.json().catch(()=>null);
          if(res.ok && data?.ok !== false){
            const normalized = normalizeCloudflareNotifySettings(data?.settings||data);
            state.cloudflareNotifySettings = normalized;
            await supabase.from('closings').upsert({ id: '__cloudflare_notify_settings', data: normalized }, { onConflict: 'id' }).catch(()=>{});
          }
        }catch(_netErr){
          // Abaikan error jaringan/blokir ISP karena data sudah aman terbaca dari Supabase
        }
      }

      delete state.cloudflareNotifySettings?.error;
      if(showToast)toast('Mode notifikasi Cloudflare dimuat');
    }catch(e){
      console.warn("Gagal load Cloudflare settings", e);
    }
    return state.cloudflareNotifySettings;
  }
  async function saveCloudflareNotifyMode(mode){
    mode=String(mode||'admin').toLowerCase();
    if(!['admin','boot','server','both','off'].includes(mode))return toast('Mode notifikasi tidak valid',true);
    const label=cloudflareNotifyModeLabel(mode);
    const pin=await askPin(`Ubah mode notifikasi Cloudflare ke ${label}?\nMasukkan PIN admin:`);
    if(!pin)return;
    if (!(await verifyAdminPinOnServer(pin))) return;
    setBusy(true);
    try{
      const payload = {
        mode,
        enabled: mode !== 'off',
        adminEnabled: mode === 'admin' || mode === 'both',
        bootRockyEnabled: mode === 'boot' || mode === 'both',
        serverEnabled: mode === 'server' || mode === 'both',
        cloudflareEnabled: mode !== 'off',
        updatedAtMs: Date.now(),
        updatedBy: state.user?.username,
        updatedByName: state.user?.name || state.user?.username || 'Admin'
      };

      // 1. Simpan langsung ke Supabase (Pasti Sukses 100% tanpa terhalang Internet Positif/XL)
      const { error: sbErr } = await supabase.from('closings').upsert({ id: '__cloudflare_notify_settings', data: payload }, { onConflict: 'id' });
      if(sbErr) throw sbErr;

      state.cloudflareNotifySettings = normalizeCloudflareNotifySettings(payload);
      delete state.cloudflareNotifySettings.error;

      // 2. Coba sync ke worker di background jika bisa
      if(ROCKY_NOTIFY_SETTINGS_URL && getAdminSessionToken()){
        fetch(ROCKY_NOTIFY_SETTINGS_URL,{
          method:'POST',
          headers:adminAuthHeaders({'Content-Type':'application/json'}),
          body:JSON.stringify({
            action:'set',
            mode,
            adminEnabled: payload.adminEnabled,
            bootRockyEnabled: payload.bootRockyEnabled,
            serverEnabled: payload.serverEnabled,
            updatedByName:state.user?.name||state.user?.username||'Admin'
          }),
          signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(2000) : undefined
        }).catch(()=>{});
      }

      toast(`Mode Cloudflare: ${label}`);
      render();
    }catch(e){
      toast(e.message||'Gagal simpan setting Cloudflare',true);
    }finally{
      setBusy(false);
    }
  }
  function cloudflareNotifyModeLabel(mode){
    return mode==='boot'?'Bot Rocky Hijab':mode==='server'?'Server Token':mode==='both'?'Admin + Bot Rocky':mode==='off'?'Nonaktif':'Admin Token';
  }
  function renderCloudflareNotifyControl(){
    const s=normalizeCloudflareNotifySettings(state.cloudflareNotifySettings),updated=s.updatedAtMs?formatConfigTime(s.updatedAtMs):'Belum pernah diupdate',err=state.cloudflareNotifySettings?.error||'',modes=[['admin','Admin Token','fa-user-shield'],['boot','Bot Rocky','fa-robot'],['both','Keduanya','fa-layer-group'],['off','Nonaktif','fa-bell-slash']];
    const buttons=modes.map(([mode,label,icon])=>{const active=s.mode===mode,cls=active?(mode==='off'?'red':'primary'):'';return`<button class="btn ${cls} full" onclick="saveCloudflareNotifyMode('${mode}')"><i class="fas ${icon}"></i> ${label}</button>`}).join('');
    return`<div class="card pad"><div class="row" style="justify-content:space-between;align-items:flex-start"><div class="grow"><div class="tiny"><i class="fas fa-cloud"></i> Cloudflare Notif</div><div class="title" style="margin-top:4px">Mode ${cloudflareNotifyModeLabel(s.mode)}</div><div class="meta">Pilih jalur token untuk notifikasi admin/server/bot. Mode Nonaktif membuat worker melewati pengiriman Cloudflare.</div></div><span class="chip ${s.cloudflareEnabled?'ok':'bad'}">${s.cloudflareEnabled?'Aktif':'Off'}</span></div><div class="sep"></div><div class="grid2 mb">${buttons}</div><button class="btn full" onclick="loadCloudflareNotifySettings(true).then(render)"><i class="fas fa-rotate"></i> Refresh Status</button><div class="meta" style="margin-top:8px">Update: ${esc(updated)}${s.updatedByName?` - ${esc(s.updatedByName)}`:''}${s.storageBinding?` - KV ${esc(s.storageBinding)}`:''}</div>${err?`<div class="meta" style="margin-top:8px;color:var(--danger)">${esc(err)}</div>`:''}</div>`;
  }
  window.loadCloudflareNotifySettings=loadCloudflareNotifySettings;
  window.saveCloudflareNotifyMode=saveCloudflareNotifyMode;

    function normalizeTelegramNotifySettings(data) {
    return { enabled: data?.enabled ?? true, updatedAtMs: data?.updatedAtMs, updatedByName: data?.updatedByName };
  }

  async function loadTelegramNotifySettings() {
    try {
      const { data, error } = await supabase.from('closings').select('data').eq('id', '__telegram_notify_settings').maybeSingle();
      if(error) throw error;
      state.telegramNotifySettings = data?.data ? normalizeTelegramNotifySettings(data.data) : normalizeTelegramNotifySettings({});
    } catch(e) {
      console.warn("Gagal load Telegram Notify Settings", e);
    }
  }

  window.saveTelegramNotifyMode = async function(enabled) {
    const label = enabled ? 'Aktif' : 'Nonaktif';
    const pin = await askPin(`Ubah notifikasi Telegram Transaksi ke ${label}?\nMasukkan PIN admin:`);
    if(!pin) return;
    if (!(await verifyAdminPinOnServer(pin))) return;
    setBusy(true);
    try {
      const payload = {
        enabled: enabled,
        updatedAtMs: Date.now(),
        updatedBy: state.user?.username,
        updatedByName: state.user?.name || state.user?.username || 'Admin'
      };
      
      const { error } = await supabase.from('closings').upsert({ id: '__telegram_notify_settings', data: payload }, { onConflict: 'id' });
      if(error) throw error;
      
      state.telegramNotifySettings = normalizeTelegramNotifySettings(payload);
      toast(`Notifikasi Telegram Transaksi: ${label}`);
      render();
    } catch(e) {
      toast('Gagal simpan setting Telegram', true);
    }
    setBusy(false);
  }

  window.renderTelegramNotifyControl = function() {
    const s = normalizeTelegramNotifySettings(state.telegramNotifySettings);
    const updated = s.updatedAtMs ? formatConfigTime(s.updatedAtMs) : 'Belum pernah diupdate';
    const isActive = s.enabled;
    const btnClassOn = isActive ? 'primary' : '';
    const btnClassOff = !isActive ? 'red' : '';
    
    return `<div class="card pad" style="margin-top:12px"><div class="row" style="justify-content:space-between;align-items:flex-start"><div class="grow"><div class="tiny" style="color:#18181b"><i class="fab fa-telegram"></i> Telegram Notif (Kasir)</div><div class="title" style="margin-top:4px">Status: <span style="color:var(--${isActive?'success':'danger'})">${isActive ? 'Aktif' : 'Nonaktif'}</span></div><div class="meta">Pilih apakah aplikasi kasir akan mengirim notifikasi ke Bot Telegram Bos (<b>@rocky_hijab_bot</b>) saat ada transaksi baru, hapus transaksi, atau kembalian.</div></div><span class="chip ${isActive ? 'ok' : 'bad'}">${isActive ? 'ON' : 'OFF'}</span></div><div class="sep"></div><div class="grid2 mb"><button class="btn ${btnClassOn} full" onclick="saveTelegramNotifyMode(true)"><i class="fas fa-check"></i> Aktif</button><button class="btn ${btnClassOff} full" onclick="saveTelegramNotifyMode(false)"><i class="fas fa-xmark"></i> Nonaktif</button></div><button class="btn full" onclick="loadTelegramNotifySettings().then(render)"><i class="fas fa-rotate"></i> Refresh Status</button><div class="meta" style="margin-top:8px">Update: ${esc(updated)}${s.updatedByName ? ` - ${esc(s.updatedByName)}` : ''}</div></div>`;
  }
  
  window.loadTelegramNotifySettings = loadTelegramNotifySettings;

function normalizeWaNotifySettings(data) {
    return { enabled: data?.enabled ?? true, updatedAtMs: data?.updatedAtMs, updatedByName: data?.updatedByName };
  }
  
  async function loadWaNotifySettings() {
    try {
      const { data, error } = await supabase.from('closings').select('data').eq('id', '__wa_notify_settings').maybeSingle();
      if(error) throw error;
      state.waNotifySettings = data?.data ? normalizeWaNotifySettings(data.data) : normalizeWaNotifySettings({});
    } catch(e) {
      console.warn("Gagal load WA Notify Settings", e);
    }
  }

  window.saveWaNotifyMode = async function(enabled) {
    const label = enabled ? 'Aktif' : 'Nonaktif';
    const pin = await askPin(`Ubah notifikasi WA Transaksi ke ${label}?\nMasukkan PIN admin:`);
    if(!pin) return;
    if (!(await verifyAdminPinOnServer(pin))) return;
    setBusy(true);
    try {
      const payload = {
        enabled: enabled,
        updatedAtMs: Date.now(),
        updatedBy: state.user?.username,
        updatedByName: state.user?.name || state.user?.username || 'Admin'
      };
      
      const { error } = await supabase.from('closings').upsert({ id: '__wa_notify_settings', data: payload }, { onConflict: 'id' });
      if(error) throw error;
      
      state.waNotifySettings = normalizeWaNotifySettings(payload);
      toast(`Notifikasi WA Transaksi: ${label}`);
      render();
    } catch(e) {
      toast('Gagal simpan setting WA', true);
    }
    setBusy(false);
  }

  window.renderWaNotifyControl = function() {
    const s = normalizeWaNotifySettings(state.waNotifySettings);
    const updated = s.updatedAtMs ? formatConfigTime(s.updatedAtMs) : 'Belum pernah diupdate';
    const isActive = s.enabled;
    const btnClassOn = isActive ? 'primary' : '';
    const btnClassOff = !isActive ? 'red' : '';
    
    return `<div class="card pad" style="margin-top:12px"><div class="row" style="justify-content:space-between;align-items:flex-start"><div class="grow"><div class="tiny"><i class="fab fa-whatsapp"></i> WA Notif (Kasir)</div><div class="title" style="margin-top:4px">Status: <span style="color:var(--${isActive?'success':'danger'})">${isActive ? 'Aktif' : 'Nonaktif'}</span></div><div class="meta">Pilih apakah aplikasi kasir akan mengirim pesan WhatsApp ke Admin saat ada transaksi baru/hapus transaksi.</div></div><span class="chip ${isActive ? 'ok' : 'bad'}">${isActive ? 'ON' : 'OFF'}</span></div><div class="sep"></div><div class="grid2 mb"><button class="btn ${btnClassOn} full" onclick="saveWaNotifyMode(true)"><i class="fas fa-check"></i> Aktif</button><button class="btn ${btnClassOff} full" onclick="saveWaNotifyMode(false)"><i class="fas fa-xmark"></i> Nonaktif</button></div><button class="btn full" onclick="loadWaNotifySettings().then(render)"><i class="fas fa-rotate"></i> Refresh Status</button><div class="meta" style="margin-top:8px">Update: ${esc(updated)}${s.updatedByName ? ` - ${esc(s.updatedByName)}` : ''}</div></div>`;
  }
  
  window.loadWaNotifySettings = loadWaNotifySettings;

  // === SUPABASE CONFIG - SELARAS SERVER PUSAT ===
  // Browser hanya boleh pakai anon public key, jangan service_role / sb_secret.
  const SUPABASE_URL = 'https://ismjupxoiywttkrekmfg.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlzbWp1cHhvaXl3dHRrcmVrbWZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkyNzc4MDEsImV4cCI6MjA5NDg1MzgwMX0.WVwqEdkPQ_x9NWR8QXTm85mIAvN8d9V2FaMJ2NiAMC0';
  const supabase = createSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // === FIRESTORE COMPAT LAYER DI ATAS SUPABASE ===
  // Struktur tabel mengikuti Server Pusat: id text primary key + data jsonb.
  const SERVER_TIMESTAMP_SENTINEL = { __supabaseServerTimestamp: true };
  const Timestamp = {
    fromMillis(ms){
      return {
        seconds: Math.floor(Number(ms || 0) / 1000),
        nanoseconds: (Number(ms || 0) % 1000) * 1000000,
        toDate(){ return new Date(Number(ms || 0)); },
        toMillis(){ return Number(ms || 0); }
      };
    }
  };
  const serverTimestamp = () => SERVER_TIMESTAMP_SENTINEL;
  const db = { type: 'supabase', client: supabase };
  const app = db;
  const doc = (_db, collectionName, id) => ({ kind: 'doc', collectionName, id: String(id || '') });
  const collection = (_db, collectionName) => ({ kind: 'collection', collectionName });
  const where = (field, op, value) => ({ kind: 'where', field, op, value });
  const limit = (count) => ({ kind: 'limit', count: Number(count || 0) });
  const query = (base, ...constraints) => ({ kind: 'query', collectionName: base.collectionName, constraints });
  function makeId(prefix = '') { return `${prefix}${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`; }
  function deepCloneCompat(value) {
    if (value === null || value === undefined) return value;
    if (value === SERVER_TIMESTAMP_SENTINEL || value?.__supabaseServerTimestamp) return new Date().toISOString();
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) return value.map(deepCloneCompat);
    if (typeof value === 'object') {
      if (typeof value.toDate === 'function') return value.toDate().toISOString();
      const out = {};
      Object.entries(value).forEach(([k, v]) => { if (v !== undefined) out[k] = deepCloneCompat(v); });
      return out;
    }
    return value;
  }
  function normalizeRow(row) {
    const data = row?.data && typeof row.data === 'object' ? row.data : {};
    return { id: row?.id, ...data };
  }
  function docSnapshot(id, data) { return { id, exists: () => !!data, data: () => data ? { ...data } : undefined }; }
  function querySnapshot(rows) {
    const docs = rows.map((row) => ({ id: row.id, data: () => ({ ...row }) }));
    return { docs, size: docs.length, empty: docs.length === 0, forEach(cb){ docs.forEach(cb); } };
  }
  function getFieldValue(row, field) { return String(field || '').split('.').reduce((acc, key) => acc == null ? undefined : acc[key], row); }
  function compareWhere(row, c) {
    const a = getFieldValue(row, c.field);
    const b = c.value;
    if (c.op === '==') return String(a) === String(b);
    if (c.op === '!=') return String(a) !== String(b);
    if (c.op === '>=') return String(a) >= String(b);
    if (c.op === '<=') return String(a) <= String(b);
    if (c.op === '>') return String(a) > String(b);
    if (c.op === '<') return String(a) < String(b);
    if (c.op === 'in') return Array.isArray(b) && b.map(String).includes(String(a));
    return true;
  }
  function supabaseJsonTextField(field) {
    const parts = String(field || '').split('.').map((part) => part.trim().replace(/"/g, '')).filter(Boolean);
    if (!parts.length) return '';
    if (parts.length === 1) return `data->>${parts[0]}`;
    return `data->${parts.slice(0, -1).join('->')}->>${parts[parts.length - 1]}`;
  }
  function applySupabaseWhere(request, c) {
    const field = supabaseJsonTextField(c.field);
    if (!field) return request;
    if (c.op === '==') return request.eq(field, String(c.value));
    if (c.op === '!=') return request.neq(field, String(c.value));
    if (c.op === '>=') return request.gte(field, String(c.value));
    if (c.op === '<=') return request.lte(field, String(c.value));
    if (c.op === '>') return request.gt(field, String(c.value));
    if (c.op === '<') return request.lt(field, String(c.value));
    if (c.op === 'in' && Array.isArray(c.value)) return request.in(field, c.value.map(String));
    return request;
  }
  async function getDocFromServer(ref) {
    const { data, error } = await supabase.from(ref.collectionName).select('id,data').eq('id', ref.id).maybeSingle();
    if (error) throw error;
    return docSnapshot(ref.id, data ? normalizeRow(data) : null);
  }
  async function setDoc(ref, payload, options = {}) {
    const nextData = deepCloneCompat(payload || {});
    let finalData = nextData;
    if (options?.merge) {
      if (options.localDoc) {
        finalData = { ...options.localDoc, ...nextData };
      } else {
        const oldSnap = await getDocFromServer(ref).catch(() => docSnapshot(ref.id, null));
        finalData = { ...(oldSnap.exists() ? oldSnap.data() : {}), ...nextData };
      }
      delete finalData.id;
    }
    const { error } = await supabase.from(ref.collectionName).upsert({ id: ref.id, data: finalData }, { onConflict: 'id' });
    if (error) throw error;
    return ref;
  }
  async function addDoc(colRef, payload) {
    const ref = doc(db, colRef.collectionName, makeId());
    await setDoc(ref, payload || {});
    return ref;
  }
  async function deleteDoc(ref) {
    const { error } = await supabase.from(ref.collectionName).delete().eq('id', ref.id);
    if (error) throw error;
  }
  const ADMIN_ARCHIVE_TX_TABLES = new Set([
    'transactions','closings','attendance','manualBonuses','drawer_withdrawals',
    'staff_leave_requests','targetBonusRewards','targetNotifications','audit_logs'
  ]);
  let _adminPusatArchiveClient = null;
  let _adminKasArchiveClient = null;
  function getAdminPusatArchiveClient() {
    if (!_adminPusatArchiveClient && typeof window !== 'undefined' && window.SamsungArchive) {
      _adminPusatArchiveClient = window.SamsungArchive.createClient({
        namespace: 'rocky_pusat',
        supabaseUrl: SUPABASE_URL,
        supabaseAnonKey: SUPABASE_ANON_KEY,
        adminSessionTokenGetter: getAdminSessionToken
      });
    }
    return _adminPusatArchiveClient;
  }
  function getAdminKasArchiveClient() {
    if (!_adminKasArchiveClient && typeof window !== 'undefined' && window.SamsungArchive) {
      _adminKasArchiveClient = window.SamsungArchive.createClient({
        namespace: 'kas_pribadi',
        supabaseUrl: CASH_FISIK_SUPABASE_URL,
        supabaseAnonKey: CASH_FISIK_SUPABASE_ANON_KEY
      });
    }
    return _adminKasArchiveClient;
  }
  function currentAdminMonthKeyWib() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit' }).format(new Date());
  }
  function isMonthKnownLockedInAdmin(mk) {
    const c = getAdminPusatArchiveClient();
    return Boolean(c && c._lockedMonthsSet && c._lockedMonthsSet.has(String(mk || '').slice(0, 7)));
  }
  function extractArchiveQueryParamsForFirestore(collectionName, whereConstraints = []) {
    if (!ADMIN_ARCHIVE_TX_TABLES.has(collectionName)) return null;
    const curMk = currentAdminMonthKeyWib();
    let eqMonth = '', eqDate = '', dateFrom = '', dateTo = '';
    for (const c of (whereConstraints || [])) {
      const f = String(c.field || ''), v = String(c.value || '').trim();
      if (f === 'monthKey' && c.op === '==') eqMonth = v.slice(0, 7);
      else if (f === 'dateKey' && c.op === '==') eqDate = v.slice(0, 10);
      else if (f === 'dateKey' && (c.op === '>=' || c.op === '>')) dateFrom = v.slice(0, 10);
      else if (f === 'dateKey' && (c.op === '<=' || c.op === '<')) dateTo = v.slice(0, 10);
      else if (f === 'id' && (c.op === '>=' || c.op === '>')) {
        const m = v.match(/(\d{4}-\d{2}-\d{2})/);
        if (m) dateFrom = m[1];
      } else if (f === 'id' && (c.op === '<=' || c.op === '<')) {
        const m = v.match(/(\d{4}-\d{2}-\d{2})/);
        if (m) dateTo = m[1];
      }
    }
    if (eqMonth) return (eqMonth < curMk || isMonthKnownLockedInAdmin(eqMonth)) ? { month: eqMonth, lockedOnly: true } : null;
    if (eqDate) {
      const dMk = eqDate.slice(0, 7);
      return (dMk < curMk || isMonthKnownLockedInAdmin(dMk)) ? { date: eqDate, lockedOnly: true } : null;
    }
    if (dateFrom || dateTo) {
      const fromMk = dateFrom ? dateFrom.slice(0, 7) : '';
      if (fromMk && fromMk >= curMk && !isMonthKnownLockedInAdmin(fromMk)) return null;
      return { dateFrom, dateTo, lockedOnly: true };
    }
    return null;
  }

  async function getDocs(qy) {
    const constraints = qy.constraints || [];
    const hardLimit = constraints.find((c) => c.kind === 'limit')?.count || 1000;
    const whereConstraints = constraints.filter((c) => c.kind === 'where');
    const readLimit = whereConstraints.length ? Math.min(Math.max(hardLimit * 6, hardLimit), Math.max(5000, hardLimit)) : Math.min(Math.max(hardLimit * 3, hardLimit), Math.max(5000, hardLimit));
    let request = supabase.from(qy.collectionName).select('id,data');
    whereConstraints.forEach((c) => { request = applySupabaseWhere(request, c); });

    const archParams = extractArchiveQueryParamsForFirestore(qy.collectionName, whereConstraints);
    const archClient = archParams ? getAdminPusatArchiveClient() : null;
    const archPromise = archClient
      ? archClient.fetchRecords(qy.collectionName, archParams).catch(() => ({ rows: [] }))
      : Promise.resolve({ rows: [] });

    let allData = [];
    let from = 0;
    const pageSize = 1000;
    let error = null;

    while (allData.length < readLimit) {
      let to = Math.min(from + pageSize - 1, readLimit - 1);
      let res = await request.range(from, to);
      if (res.error) {
        error = res.error;
        break;
      }
      if (res.data && res.data.length > 0) {
        allData.push(...res.data);
      }
      if (!res.data || res.data.length < (to - from + 1)) {
        break;
      }
      from += (to - from + 1);
    }

    const archRes = await archPromise;
    const archRows = Array.isArray(archRes?.rows) ? archRes.rows.map(normalizeRow) : [];
    if (error && !archRows.length) throw error;
    let liveRows = (allData || []).map(normalizeRow);
    let rows = (archRows.length && window.SamsungArchive)
      ? window.SamsungArchive.mergeRows(archRows, liveRows, 'id')
      : liveRows;
    whereConstraints.forEach((c) => { rows = rows.filter((row) => compareWhere(row, c)); });
    rows.sort((a, b) => Number(b.createdAtMs || b.closedAtMs || b.updatedAtMs || 0) - Number(a.createdAtMs || a.closedAtMs || a.updatedAtMs || 0));
    return querySnapshot(rows.slice(0, hardLimit));
  }
  

  const CASH_FISIK_SUPABASE_URL="https://myxrvipyodadnldtomzs.supabase.co",CASH_FISIK_SUPABASE_ANON_KEY="sb_publishable_aG-kyasJNCEk2U9fN5T4qg_GfY0FpPH",CASH_FISIK_OWNER_ID="rocky-hijab",OPS_PREFIX="[OPS] ",CASHOUT_PREFIX="[CASHOUT:",CASH_DRAWER_TABLE="cash_drawer_audits",CASH_DRAWER_ADJ_PREFIX="[SELISIH_LACI:",CASH_DRAWER_MINUS_CATEGORY_NAME="Selisih Kas Minus",CASH_DRAWER_PLUS_CATEGORY_NAME="Selisih Kas Lebih",DEFAULT_TRANSACTION_BONUS_RATE=.015,DEFAULT_CLOSING_BONUS_PER_MINUTE=100,DEFAULT_CLOSING_DEADLINE_HOUR=18,DEFAULT_CLOSING_DEADLINE_MINUTE=0,DEFAULT_CLOSING_DEADLINE_TIME="18:00",SESSION_KEY="rocky_admin_lite_supabase_session_v1",THEME_KEY="rocky_admin_lite_theme_v1";
  const STAFF_DAILY_NOTE_DOC_ID="__staff_daily_home_note",DEFAULT_STAFF_DAILY_NOTE="Semangat bekerja hari ini. Pastikan transaksi dicatat dengan benar dan refresh jika data belum masuk.",RISMA_MANUAL_CLOSING_DOC_ID="__risma_manual_closing",RISMA_MANUAL_CLOSING_COLLECTION="closings",STAFF_UNLOCK_TABLE="staff_leave_requests",RECEIPT_TEXT_DOC_ID="__receipt_text_settings",DEFAULT_RECEIPT_TEXT_SETTINGS={storeName:"ROCKY HIJAB",storeSubtext:"",dailyTitle:"TRANSAKSI HARI INI",dateLabel:"Tanggal",cashierLabel:"Kasir",productLabel:"Produk",totalLabel:"Total",countLabel:"Jumlah",footerText:"Terima kasih",bottomFeedLines:6};
  const BONUS_WITHDRAWAL_TYPE="bonus_withdrawal";
  const cashDb=createSupabaseClient(CASH_FISIK_SUPABASE_URL,CASH_FISIK_SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
  const esc=s=>String(s??"").replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c])),cleanUser=s=>String(s||"").trim().toLowerCase().replace(/[^a-z0-9_.-]/g,""),now=()=>new Date(),dateKey=(d=now())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`,monthKey=(d=now())=>dateKey(d).slice(0,7),rupiah=n=>new Intl.NumberFormat("id-ID").format(Math.round(Number(n||0))),rp=n=>`Rp ${rupiah(n)}`;
  let cachedPpobIpSettings={ppobPublicIp:"",ppobLocalIp:"192.168.1.100",ppobPort:3001,ipUpdatedAtMs:0,ipUpdatedBy:"",ipUpdatedByName:""};
  try{const rawIp=localStorage.getItem("rocky_ppob_ip_settings_v1");if(rawIp){const pIp=JSON.parse(rawIp);if(pIp&&typeof pIp==="object")cachedPpobIpSettings={...cachedPpobIpSettings,...pIp}}}catch(e){}
  const state={page:"home",user:null,users:[],tx:[],att:[],closing:[],manual:[],drawerWithdrawals:[],unlockRequests:[],trxViewMode:"month",trxSelectedDate:dateKey(),trxSelectedMonth:monthKey(),trxSelectedYear:String(monthKey()).slice(0,4),trxCustomStart:`${monthKey()}-01`,trxCustomEnd:dateKey(),trxUserFilter:"all",trxPaymentFilter:"all",trxDateTab:"semua",trxMonthTab:"rekap",trxYearTab:"rekap",trxCustomTab:"rekap",trxVisibleListLimit:80,trxDateCache:{},trxMonthCache:{},trxYearCache:{},trxCustomCache:{},trxDateLoaded:{},trxMonthLoaded:{},trxYearLoaded:{},trxCustomLoaded:{},trxDateExtrasCache:{},trxMonthExtrasCache:{},trxYearExtrasCache:{},trxCustomExtrasCache:{},bonusHistoryFilter:"month",bonusSelectedMonth:monthKey(),loadedBonusMonths:{},bonusSettings:{transactionBonusRate:DEFAULT_TRANSACTION_BONUS_RATE,transactionBonusPercent:1.5,closingBonusPerMinute:DEFAULT_CLOSING_BONUS_PER_MINUTE,closingDeadlineTime:DEFAULT_CLOSING_DEADLINE_TIME,closingDeadlineHour:DEFAULT_CLOSING_DEADLINE_HOUR,closingDeadlineMinute:DEFAULT_CLOSING_DEADLINE_MINUTE,closingDeadlineMinutes:(DEFAULT_CLOSING_DEADLINE_HOUR*60)+DEFAULT_CLOSING_DEADLINE_MINUTE},cashRows:[],cashAuditRows:[],lastRefresh:0,closingTarget:"global",attendanceDate:dateKey(),monthlyLoaded:false,monthlyLoadedAtMs:0,dayLoadedKey:"",loadedAttendanceDates:{},staffDailyHomeNote:{id:STAFF_DAILY_NOTE_DOC_ID,note:DEFAULT_STAFF_DAILY_NOTE,enabled:true,updatedAtMs:0,updatedBy:"",updatedByName:""},rismaManualClosing:{id:RISMA_MANUAL_CLOSING_DOC_ID,enabled:true,allowedUsers:[],allowedNames:{},updatedAtMs:0,updatedBy:"",updatedByName:""},cloudflareNotifySettings:{mode:"admin",adminEnabled:true,serverEnabled:false,cloudflareEnabled:true,updatedAtMs:0,updatedByName:""},receiptSettings:{id:RECEIPT_TEXT_DOC_ID,...DEFAULT_RECEIPT_TEXT_SETTINGS,updatedAtMs:0,updatedBy:"",updatedByName:""},digiflazzBalance:{deposit:195299,updatedAtMs:Date.now()},ppobSettings:{...cachedPpobIpSettings},staffApkRelease:null};
  /* === FIREBASE READ SAVER PATCH === */
  function nextMonthStartKey(mk=monthKey()){const[y,m]=String(mk||monthKey()).split("-").map(Number),d=new Date(y||new Date().getFullYear(),m||new Date().getMonth()+1,1);return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-01`}
  function localSortKey(r){return Number(r?.closedAtMs||r?.createdAtMs||r?.updatedAtMs||r?.deletedAtMs||0)||0}
  function localSort(listName){if(listName==="users")state.users.sort((a,b)=>String(a.name||a.username).localeCompare(String(b.name||b.username)));else state[listName].sort((a,b)=>localSortKey(b)-localSortKey(a))}
  function localUpsert(listName,row){if(!row||!row.id)return;const arr=state[listName]||[],idx=arr.findIndex(x=>String(x.id)===String(row.id));if(idx>=0)arr[idx]={...arr[idx],...row};else arr.unshift(row);localSort(listName)}
  function localMerge(listName,id,patch){const arr=state[listName]||[],idx=arr.findIndex(x=>String(x.id)===String(id));if(idx>=0)arr[idx]={...arr[idx],...patch};else if(id)arr.unshift({id,...patch});localSort(listName)}
  const CACHE_STATE_KEY="rocky_admin_lite_state_cache_v2";
  function saveCachedAdminState(){
    try{
      if(!state.user)return;
      const payload={
        cachedAt:Date.now(),
        dayLoadedKey:state.dayLoadedKey||dateKey(),
        users:state.users||[],
        tx:state.tx||[],
        att:state.att||[],
        closing:state.closing||[],
        manual:state.manual||[],
        drawerWithdrawals:state.drawerWithdrawals||[],
        cashRows:state.cashRows||[],
        cashAuditRows:state.cashAuditRows||[],
        bonusSettings:state.bonusSettings,
        staffDailyHomeNote:state.staffDailyHomeNote,
        rismaManualClosing:state.rismaManualClosing,
        receiptSettings:state.receiptSettings,
        waNotifySettings:state.waNotifySettings,
        ppobSettings:state.ppobSettings,
        staffApkRelease:state.staffApkRelease,
        zidstoreSettings:state.zidstoreSettings,
        targetSettings:state.targetSettings,
        targetSettingRows:state.targetSettingRows,
        dailyTarget:state.dailyTarget,
        adminChangeReserve:state.adminChangeReserve
      };
      localStorage.setItem(CACHE_STATE_KEY,JSON.stringify(payload));
    }catch(e){console.warn("Gagal simpan cache admin",e);}
  }
  function loadCachedAdminState(){
    try{
      const raw=localStorage.getItem(CACHE_STATE_KEY);
      if(!raw)return false;
      const c=JSON.parse(raw);
      if(!c||!c.cachedAt)return false;
      const isToday=(c.dayLoadedKey===dateKey());
      if(Array.isArray(c.users)&&c.users.length)state.users=c.users;
      if(c.bonusSettings)state.bonusSettings=c.bonusSettings;
      if(c.staffDailyHomeNote)state.staffDailyHomeNote=c.staffDailyHomeNote;
      if(c.rismaManualClosing)state.rismaManualClosing=c.rismaManualClosing;
      if(c.receiptSettings)state.receiptSettings=c.receiptSettings;
      if(c.waNotifySettings)state.waNotifySettings=c.waNotifySettings;
      if(c.ppobSettings)state.ppobSettings={...(state.ppobSettings||{}),...c.ppobSettings};
      if(c.staffApkRelease)state.staffApkRelease=c.staffApkRelease;
      if(c.zidstoreSettings)state.zidstoreSettings={...(state.zidstoreSettings||{}),...c.zidstoreSettings};
      if(c.targetSettings)state.targetSettings=c.targetSettings;
      if(Array.isArray(c.targetSettingRows))state.targetSettingRows=c.targetSettingRows;
      if(isToday){
        if(Array.isArray(c.tx))state.tx=c.tx;
        if(Array.isArray(c.att))state.att=c.att;
        if(Array.isArray(c.closing))state.closing=c.closing.filter(isRealClosingDoc);
        if(Array.isArray(c.manual))state.manual=c.manual;
        if(Array.isArray(c.drawerWithdrawals))state.drawerWithdrawals=c.drawerWithdrawals;
        if(Array.isArray(c.cashRows))state.cashRows=c.cashRows;
        if(Array.isArray(c.cashAuditRows))state.cashAuditRows=c.cashAuditRows;
        if(c.dailyTarget)state.dailyTarget=c.dailyTarget;
        if(c.adminChangeReserve!==undefined)state.adminChangeReserve=c.adminChangeReserve;
        state.dayLoadedKey=c.dayLoadedKey;
      }
      return true;
    }catch(e){console.warn("Gagal baca cache admin",e);return false;}
  }
  function finishLocalWrite(){state.lastRefresh=Date.now();syncUserSelects();render();saveCachedAdminState();}
  function warnLargeSnapshot(label,snap,limitValue){try{if(snap?.size>=limitValue)console.warn(`[READ SAVER] ${label} kena limit ${limitValue}. Pertimbangkan arsip/paginasi kalau data makin besar.`)}catch(e){}}

  const currentTheme=()=>"light";
  const themeIcon=()=>"fa-sun";
  const themeLabel=()=>"Mode Terang";
  const themeButton=()=>"";
  function syncThemeUi(){document.querySelectorAll('.themeBtn').forEach(el=>el.remove());document.querySelectorAll('.themeLabel').forEach(el=>el.textContent="Mode Terang")}
  function applyTheme(){document.documentElement.setAttribute("data-theme","light");try{localStorage.setItem(THEME_KEY,"light")}catch(e){}syncThemeUi()}
  function initialTheme(){return"light"}
  window.toggleTheme=()=>{applyTheme("light")};
  function isDummyUser(u){const value=String(u?.accountType||u?.mode||"").toLowerCase();return!!u&&(u.isDummy===true||u.trialMode===true||u.dummy===true||value==="dummy"||value==="trial")}
  function trialFlagsForUser(u){return isDummyUser(u)?{isDummy:true,trialMode:true,accountType:"dummy",excludeFromReports:true}:{isDummy:false,trialMode:false,accountType:"normal",excludeFromReports:false}}
  function isTrialRecord(r){if(!r)return false;if(r.isDummy===true||r.trialMode===true||r.excludeFromReports===true||String(r.accountType||"").toLowerCase()==="dummy")return true;const username=cleanUser(r.user||r.username||r.targetUsername||"");return!!username&&isDummyUser(userBy(username))}
  function isBonusWithdrawalRow(r={}){const type=String(r.type||r.bonusType||"").toLowerCase(),action=String(r.action||r.bonusAction||"").toLowerCase(),source=String(r.source||"").toLowerCase();return type===BONUS_WITHDRAWAL_TYPE||action==="withdraw"||source===BONUS_WITHDRAWAL_TYPE||String(r.id||"").startsWith("bonuswd_")}
  function bonusWithdrawalAmount(r={}){const raw=Number(r.withdrawalAmount??r.paidAmount??r.amount??0);return Number.isFinite(raw)?Math.abs(raw):0}
  const isDeleted=r=>r?.deleted===true||r?.isDeleted===true||r?.status==="deleted",isActive=u=>u&&u.active!==false&&u.deleted!==true&&u.status!=="inactive",isDaily=u=>String(u?.role||"").toLowerCase()==="harian",activeUsers=()=>state.users.filter(isActive).sort((a,b)=>String(a.name||a.username).localeCompare(String(b.name||b.username))),realActiveUsers=()=>activeUsers().filter(u=>!isDummyUser(u)),userBy=username=>state.users.find(u=>cleanUser(u.username)===cleanUser(username)),userName=username=>userBy(username)?.name||username||"-",visibleTx=()=>state.tx.filter(t=>!isDeleted(t)&&!isTrialRecord(t)),todayTx=()=>visibleTx().filter(t=>String(t.dateKey||"").slice(0,10)===(state.txDate||dateKey())),visibleManual=()=>state.manual.filter(b=>!isDeleted(b)&&!isTrialRecord(b)),extractDateKey=r=>String(r?.dateKey||(r?.createdAtMs?dateKey(new Date(Number(r.createdAtMs))):dateKey())).slice(0,10),recordTimeMs=r=>Number(r?.createdAtMs||r?.updatedAtMs||0)||Date.now(),todayAtt=()=>state.att.filter(a=>!isDeleted(a)&&!isTrialRecord(a)&&extractDateKey(a)===(state.txDate||dateKey()));
  function explicitRecordDateKey(r){const raw=String(r?.dateKey||r?.bonusDate||r?.date||"").slice(0,10);if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw;const idDate=String(r?.id||r?.docId||r?._docId||"").match(/(\d{4}-\d{2}-\d{2})/);if(idDate)return idDate[1];if(Number(r?.createdAtMs||0))return dateKey(new Date(Number(r.createdAtMs)));return""}
  function recordMonthKey(r){const raw=String(r?.monthKey||r?.bonusMonth||r?.month||"").slice(0,7);if(/^\d{4}-\d{2}$/.test(raw))return raw;const dk=explicitRecordDateKey(r);return dk?dk.slice(0,7):""}
  const setBusy=on=>$("loading").classList.toggle("show",!!on),toast=(msg,bad=false)=>{const t=$("toast");t.textContent=msg;t.style.borderColor=bad?"rgba(239,68,68,.32)":"rgba(79,140,255,.32)";t.classList.add("show");clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove("show"),2200)};
  /* === PATCH: Swipe/Back Android tutup popup dulu === */
  const modalCloseCallbacks=new Map();
  let modalBackIgnore=0,modalHistoryCleanup=false,modalSeq=0;
  function visibleModals(){return Array.from(document.querySelectorAll('.modal.show')).filter(el=>el&&el.id&&el.id!=="loading")}
  function topVisibleModal(){const items=visibleModals();if(!items.length)return null;return items.map((el,i)=>({el,i,z:Number(getComputedStyle(el).zIndex)||0})).sort((a,b)=>a.z-b.z||a.i-b.i).pop().el}
  function pushModalHistory(id){try{const st=history.state||{};if(st.rockyModalId===id)return;history.pushState({...st,rockyAdminPage:state.page,rockyModalId:id,rockyModalSeq:++modalSeq},"",location.href)}catch(e){}}
  function rawCloseModal(id,{runCallback=true}={}){const el=document.getElementById(id);if(!el)return false;if(el.dataset.dynamicSheet==="1"||id==="pinModal")el.remove();else el.classList.remove("show");if(runCallback&&modalCloseCallbacks.has(id)){const cb=modalCloseCallbacks.get(id);modalCloseCallbacks.delete(id);try{cb()}catch(e){}}return true}
  function requestModalHistoryBack(){try{if(history.state&&history.state.rockyModalId){modalBackIgnore++;history.back();return true}}catch(e){}return false}
  function cleanupModalHistoryIfNeeded(){if(visibleModals().length)return;try{if(history.state&&history.state.rockyModalId){modalHistoryCleanup=true;requestModalHistoryBack()}}catch(e){}}
  function openModal(id,{callback}={}){const el=$(id);if(!el)return;el.classList.add("show");if(callback)modalCloseCallbacks.set(id,callback);pushModalHistory(id)}
  function closeModalWithBack(id,{runCallback=true}={}){rawCloseModal(id,{runCallback});try{if(history.state&&history.state.rockyModalId===id)requestModalHistoryBack();else cleanupModalHistoryIfNeeded()}catch(e){}}
  function closeTopModalFromBack(){
    if(document.getElementById("ioMapOverlay")){closeInstantMapPicker();return true}
    if(document.getElementById("ioDestSheetOverlay")){closeInstantDestSheet();return true}
    if(document.getElementById("ioFormOverlay")){closeInstantOrderForm();return true}
    const el=topVisibleModal();if(!el)return false;rawCloseModal(el.id,{runCallback:true});return true
  }
  window.handleNativeAdminBack=function(){
    if(closeTopModalFromBack()){
      try{if(history.state&&history.state.rockyModalId)requestModalHistoryBack()}catch(e){}
      return "handled";
    }
    if(state&&state.page&&state.page!=="home"){
      setAppPage("home",{push:false,replace:true});
      return "handled";
    }
    return "exit";
  };
  const modal=id=>openModal(id);window.closeModal=id=>closeModalWithBack(id);
  function parseMoney(v){return Number(String(v||"").replace(/[^0-9-]/g,""))||0}
  function getDefaultBonusSettings(){return{transactionBonusRate:DEFAULT_TRANSACTION_BONUS_RATE,transactionBonusPercent:Number((DEFAULT_TRANSACTION_BONUS_RATE*100).toFixed(3)),closingBonusPerMinute:DEFAULT_CLOSING_BONUS_PER_MINUTE,closingDeadlineTime:DEFAULT_CLOSING_DEADLINE_TIME,closingDeadlineHour:DEFAULT_CLOSING_DEADLINE_HOUR,closingDeadlineMinute:DEFAULT_CLOSING_DEADLINE_MINUTE,closingDeadlineMinutes:(DEFAULT_CLOSING_DEADLINE_HOUR*60)+DEFAULT_CLOSING_DEADLINE_MINUTE}}
  function normalizeClosingDeadlineParts(value=null,fallback=null){const fb=fallback||{hour:DEFAULT_CLOSING_DEADLINE_HOUR,minute:DEFAULT_CLOSING_DEADLINE_MINUTE};if(value&&typeof value==="object"){const direct=value.deadlineTime??value.closingDeadlineTime??value.deadline??value.jamClosing??value.jam_closing??value.label??null;if(direct!==null&&direct!==undefined&&String(direct).trim()!=="")return normalizeClosingDeadlineParts(direct,fb);const h=Number(value.deadlineHour??value.closingDeadlineHour??value.hour),m=Number(value.deadlineMinute??value.closingDeadlineMinute??value.minute);if(Number.isInteger(h)&&Number.isInteger(m)&&h>=0&&h<=23&&m>=0&&m<=59)return{hour:h,minute:m};const total=Number(value.deadlineMinutes??value.closingDeadlineMinutes??NaN);if(Number.isFinite(total)&&total>=0)return{hour:Math.floor(total/60)%24,minute:Math.floor(total%60)};return fb}const raw=String(value??"").trim().replace(".",":").replace(/\s*WIB$/i,"");const match=raw.match(/^(\d{1,2}):(\d{2})/);if(match){const h=Number(match[1]),m=Number(match[2]);if(Number.isInteger(h)&&Number.isInteger(m)&&h>=0&&h<=23&&m>=0&&m<=59)return{hour:h,minute:m}}return fb}
  function getClosingDeadlineParts(source=null){if(source&&typeof source==="object")return normalizeClosingDeadlineParts(source,{hour:DEFAULT_CLOSING_DEADLINE_HOUR,minute:DEFAULT_CLOSING_DEADLINE_MINUTE});return normalizeClosingDeadlineParts(state.bonusSettings||{},{hour:DEFAULT_CLOSING_DEADLINE_HOUR,minute:DEFAULT_CLOSING_DEADLINE_MINUTE})}
  function getClosingDeadlineTimeLabel(source=null){const p=getClosingDeadlineParts(source);return`${String(p.hour).padStart(2,"0")}:${String(p.minute).padStart(2,"0")}`}
  function getClosingDeadlineMinutes(source=null){const p=getClosingDeadlineParts(source);return p.hour*60+p.minute}
  function getClosingDeadlineSnapshot(source=null){const p=getClosingDeadlineParts(source),label=`${String(p.hour).padStart(2,"0")}:${String(p.minute).padStart(2,"0")}`;return{deadline:`${label} WIB`,deadlineTime:label,deadlineHour:p.hour,deadlineMinute:p.minute,deadlineMinutes:p.hour*60+p.minute,closingDeadlineTime:label,closingDeadlineHour:p.hour,closingDeadlineMinute:p.minute,closingDeadlineMinutes:p.hour*60+p.minute}}
  function normalizeBonusSettings(data={}){const d=data||{},defs=getDefaultBonusSettings(),parts=normalizeClosingDeadlineParts(d,{hour:DEFAULT_CLOSING_DEADLINE_HOUR,minute:DEFAULT_CLOSING_DEADLINE_MINUTE}),label=`${String(parts.hour).padStart(2,"0")}:${String(parts.minute).padStart(2,"0")}`,rate=Number.isFinite(Number(d.transactionBonusRate))?Number(d.transactionBonusRate):defs.transactionBonusRate,pct=Number.isFinite(Number(d.transactionBonusPercent))?Number(d.transactionBonusPercent):Number((rate*100).toFixed(3)),closing=Number.isFinite(Number(d.closingBonusPerMinute))?Number(d.closingBonusPerMinute):defs.closingBonusPerMinute;return{transactionBonusRate:rate,transactionBonusPercent:pct,closingBonusPerMinute:closing,closingDeadlineTime:label,closingDeadlineHour:parts.hour,closingDeadlineMinute:parts.minute,closingDeadlineMinutes:parts.hour*60+parts.minute,withdrawalBonusEnabled:d.withdrawalBonusEnabled!==false,updatedAtMs:Number(d.updatedAtMs||0),updatedBy:d.updatedBy||"",updatedByName:d.updatedByName||""}}
  function formatClosingDeadline(source=null){return`${getClosingDeadlineTimeLabel(source)} WIB`}
  function parseClosingTimeInput(value){const m=String(value||"").trim().replace(".",":").match(/^(\d{1,2}):(\d{2})$/);if(!m)return null;const hour=Number(m[1]),minute=Number(m[2]);if(!Number.isInteger(hour)||!Number.isInteger(minute)||hour<0||hour>23||minute<0||minute>59)return null;return{hour,minute,label:`${String(hour).padStart(2,"0")}:${String(minute).padStart(2,"0")}`}}
  function getUserRate(u){const user=typeof u==="string"?userBy(u):u,raw=Number(user?.transactionBonusRate);if(Number.isFinite(raw)&&raw>=0)return raw;const percent=Number(user?.transactionBonusPercent);if(Number.isFinite(percent)&&percent>=0)return percent/100;return Number(state.bonusSettings.transactionBonusRate||DEFAULT_TRANSACTION_BONUS_RATE)}function getClosingMinute(u){const user=typeof u==="string"?userBy(u):u;if(isDaily(user))return 0;const n=Number(user?.closingBonusPerMinute);return Number.isFinite(n)&&n>=0?n:Number(state.bonusSettings.closingBonusPerMinute||DEFAULT_CLOSING_BONUS_PER_MINUTE)}function closingDelayMinutes(d=now(),source=null){const p=d instanceof Date?d:now(),wib=p.toLocaleTimeString("en-GB",{timeZone:"Asia/Jakarta",hour:"2-digit",minute:"2-digit",hour12:false}).split(":");const current=Number(wib[0])*60+Number(wib[1]);return Math.max(0,current-getClosingDeadlineMinutes(source))}function delayFromTimeLabel(label,source=null){const m=String(label||"").match(/^(\d{1,2}):(\d{2})$/);if(!m)return null;const h=Number(m[1]),min=Number(m[2]);if(h<0||h>23||min<0||min>59)return null;return Math.max(0,h*60+min-getClosingDeadlineMinutes(source))}function currentWibTimeLabel(){return new Date().toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Jakarta"}).replace(".",":")}function formatAttendanceTime(rec){return new Date(recordTimeMs(rec)).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Jakarta"}).replace(".",":")}
  function cashOutType(rec){const m=String(rec.description||"").match(/^\[CASHOUT:(\w+)\]/i);return m?String(m[1]).toLowerCase():"lainnya"}
  function isAdminLaciFundedDesc(desc=""){return /\[SUMBER:LACI\]/i.test(String(desc||""))}
  function adminRoundRp(n){return Math.round(Number(n||0))}
  function normalizeAdminCashDrawerAudit(r={}){const diff=adminRoundRp(r.differenceAmount??r.difference_amount??0),status=String(r.status||(diff<0?"minus":diff>0?"lebih":"pas")).toLowerCase(),date=String(r.dateKey||r.date_key||r.date||dateKey()).slice(0,10);return{id:Number(r.id)||0,owner_id:r.owner_id||CASH_FISIK_OWNER_ID,dateKey:date,baseAmount:adminRoundRp(r.baseAmount??r.base_amount??0),expectedAmount:adminRoundRp(r.expectedAmount??r.expected_amount??0),actualAmount:adminRoundRp(r.actualAmount??r.actual_amount??0),differenceAmount:diff,previousAdjustmentAmount:adminRoundRp(r.previousAdjustmentAmount??r.previous_adjustment_amount??0),adjustmentAmount:adminRoundRp(r.adjustmentAmount??r.adjustment_amount??0),status:["minus","pas","lebih"].includes(status)?status:(diff<0?"minus":diff>0?"lebih":"pas"),createdAt:r.createdAt||r.created_at||"",updatedAt:r.updatedAt||r.updated_at||""}}
  function isAdminCashDrawerAdjustmentTx(r={}){const desc=String(r&&r.description||""),cat=String(r&&r.category_name||"").toLowerCase();return desc.startsWith(CASH_DRAWER_ADJ_PREFIX)||cat===CASH_DRAWER_MINUS_CATEGORY_NAME.toLowerCase()||cat===CASH_DRAWER_PLUS_CATEGORY_NAME.toLowerCase()}
  function adminCashDrawerAdjustmentTxAuditId(r={}){const m=String(r&&r.description||"").match(/^\[SELISIH_LACI:([^\]]+)\]/);return m?String(m[1]):""}
  function latestAdminCashDrawerAudit(dk=dateKey()){const d=String(dk||dateKey()).slice(0,10);return (state.cashAuditRows||[]).filter(r=>String(r.dateKey||"").slice(0,10)===d).sort((a,b)=>(Date.parse(b.createdAt||"")||Number(b.id)||0)-(Date.parse(a.createdAt||"")||Number(a.id)||0))[0]||null}
  function adminCashDrawerAdjustmentForDate(dk=dateKey()){const d=String(dk||dateKey()).slice(0,10),latest=latestAdminCashDrawerAudit(d);let rows=(state.cashRows||[]).filter(r=>String(r.date||"").slice(0,10)===d&&isAdminCashDrawerAdjustmentTx(r));if(latest){const byAudit=rows.filter(r=>String(adminCashDrawerAdjustmentTxAuditId(r))===String(latest.id));if(byAudit.length)rows=byAudit;else if(!rows.length&&latest.status!=="pas"&&adminRoundRp(latest.adjustmentAmount)!==0)return adminRoundRp(latest.adjustmentAmount)}return adminRoundRp(rows.reduce((sum,r)=>sum+(String(r.type||"").toLowerCase()==="income"?Number(r.amount||0):-Number(r.amount||0)),0))}
  function financeDeductions(){
    let ops=0,qrisManual=0,tabunganManual=0,lainnya=0,bonusInCashRows=0;
    for(const r of state.cashRows){
      const desc=String(r.description||""),amount=Math.abs(Number(r.amount||0)),type=String(r.type||"").toLowerCase();
      if(isAdminCashDrawerAdjustmentTx(r))continue;
      if(type==="expense"&&desc.startsWith(OPS_PREFIX))ops+=amount;
      else if(type==="expense"&&isAdminLaciFundedDesc(desc))lainnya+=amount;
      if(type==="expense"&&desc.startsWith(CASHOUT_PREFIX)){
        const t=cashOutType(r);
        const isAutoQris = desc.includes('[AUTO-QRIS:') || /QRIS\s+otomatis\s+kasir/i.test(desc);
        if(t==="qris"){
           if(!isAutoQris) qrisManual+=amount;
        }
        else if(t==="tabungan"){
           // If somehow tabungan was auto-synced (doesn't exist right now, but just in case)
           tabunganManual+=amount;
        }
        else if(t==="bonus"){
           bonusInCashRows+=amount;
           lainnya+=amount;
        }
        else lainnya+=amount;
      }
    }
    
    // Hitung penarikan bonus laci yang sudah di-ACC hari ini dari state.manual
    const manualBonusWdToday = (state.manual || [])
      .filter(b => !isDeleted(b) && isBonusWithdrawalRow(b) && extractDateKey(b) === dateKey() && (b.status === "approved" || b.status === "success" || (!b.status && b.source === BONUS_WITHDRAWAL_TYPE)))
      .reduce((sum, b) => sum + bonusWithdrawalAmount(b), 0);
    const bonusMissing = Math.max(0, manualBonusWdToday - bonusInCashRows);
    lainnya += bonusMissing;
    
    // Hitung QRIS & Tabungan otomatis langsung dari transaksi hari ini secara LIVE
    let qrisAuto = 0, tabunganAuto = 0;
    for(const t of todayTx()){
      if (isAdminDigitalUnsettled(t)) continue;
      const p = String(t.paymentMethod || t.paymentLabel || t.payment || "").toLowerCase();
      if (p.includes("qris") || p.includes("transfer")) {
         qrisAuto += Number(t.amount || 0);
      } else if (p.includes("tabungan")) {
         tabunganAuto += Number(t.amount || 0);
      }
    }
    
    const qris = qrisManual + qrisAuto;
    const tabungan = tabunganManual + tabunganAuto;
    const laci=adminCashDrawerAdjustmentForDate(dateKey());
    return{ops,qris,tabungan,lainnya,laci,total:adminRoundRp(ops+qris+tabungan+lainnya-laci)}
  }function isRealClosingDoc(c){if(!c||typeof c!=="object")return false;const id=String(c.id||c.docId||"").trim(),dk=String(c.dateKey||"").trim(),tp=String(c.type||"").trim().toLowerCase();if(id.startsWith("__")||dk.startsWith("__"))return false;if(["bonus_settings","closing_manual_config","header_guide_note","staff_daily_home_note","receipt_text_settings"].includes(tp))return false;return true}function getAttendanceDocId(username,dk){return`${cleanUser(username)}_${dk}`}function getClosingDocId(dk,targetUsername=null){return targetUsername?`${dk}_${cleanUser(targetUsername)}`:`${dk}_global`}function getTodayGlobalClosing(){return state.closing.find(c=>!isDeleted(c)&&c.scope==="global"&&c.closed===true&&c.canceled!==true&&String(c.dateKey||"").slice(0,10)===dateKey())}function getTodayUserClosing(username){return state.closing.find(c=>!isDeleted(c)&&c.scope==="user"&&c.closed===true&&c.canceled!==true&&cleanUser(c.user)===cleanUser(username)&&String(c.dateKey||"").slice(0,10)===dateKey())}function isClosingCanceledForUser(globalClosing,username){return!!globalClosing?.canceledUsers?.[cleanUser(username)]}function closingTargetUser(){return state.closingTarget&&state.closingTarget!=="global"?userBy(state.closingTarget):null}function hasAttendanceToday(username){return todayAtt().some(a=>cleanUser(a.user)===cleanUser(username))}function closingTargetUsers(targetUsername=null){const all=realActiveUsers().filter(u=>String(u.role||"").toLowerCase()!=="admin"),eligible=all.filter(u=>isDaily(u)||hasAttendanceToday(u.username));return targetUsername?eligible.filter(u=>cleanUser(u.username)===cleanUser(targetUsername)):eligible}function buildClosingBonusByUser(delay,targetUsername=null){const targetUsers=closingTargetUsers(targetUsername),bonusByUser={},bonusPerMinuteByUser={},bonusPerUser={};for(const u of targetUsers){const perMinute=getClosingMinute(u);bonusPerMinuteByUser[u.username]=perMinute;bonusPerUser[u.username]=delay*perMinute;bonusByUser[u.username]=delay*perMinute}const totalBonus=Object.values(bonusByUser).reduce((s,n)=>s+Number(n||0),0);return{users:targetUsers,targetUsers,bonusByUser,bonusPerMinuteByUser,bonusPerUser,totalBonus}}
  function buildClosingBonusByUserForEdit(closing,delay,targetUsername=null){const target=targetUsername?cleanUser(targetUsername):null,storedBonus=closing?.bonusByUser&&typeof closing.bonusByUser==="object"?closing.bonusByUser:{},storedRate=closing?.bonusPerMinuteByUser&&typeof closing.bonusPerMinuteByUser==="object"?closing.bonusPerMinuteByUser:{},canceled=closing?.canceledUsers&&typeof closing.canceledUsers==="object"?closing.canceledUsers:{},names=[...new Set((target?[target]:[...Object.keys(storedBonus),...Object.keys(storedRate),closing?.user].map(cleanUser)).filter(Boolean))];if(!names.length)return buildClosingBonusByUser(delay,targetUsername);const bonusByUser={},bonusPerMinuteByUser={},bonusPerUser={},targetUsers=[];for(const uname of names){if(canceled[uname])continue;const u=userBy(uname)||{username:uname,name:uname,role:"staff"};if(isDaily(u))continue;const saved=Number(storedRate[uname]),legacy=Number(closing?.bonusPerMinute),perMinute=Number.isFinite(saved)&&saved>=0?saved:(Number.isFinite(legacy)&&legacy>=0?legacy:getClosingMinute(uname));bonusPerMinuteByUser[uname]=perMinute;bonusByUser[uname]=Math.round(Number(delay||0)*perMinute);bonusPerUser[uname]=bonusByUser[uname];targetUsers.push(u)}const totalBonus=Object.values(bonusByUser).reduce((s,n)=>s+Number(n||0),0);return{users:targetUsers,targetUsers,bonusByUser,bonusPerMinuteByUser,bonusPerUser,totalBonus}}
  async function saveClosingDeadlineSettings(){const raw=String($("closingDeadlineTime")?.value||"").trim(),parsed=parseClosingTimeInput(raw);if(!parsed)return toast("Format jam closing tidak valid",true);const oldLabel=getClosingDeadlineTimeLabel();if(parsed.label===oldLabel)return toast("Jam closing masih sama");const pin=await askPin(`Ubah jam closing default dari ${oldLabel} ke ${parsed.label} WIB?\n\nIni hanya berlaku untuk closing baru. Closing lama tetap pakai snapshot deadline masing-masing.`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;setBusy(true);try{const payload={type:"bonus_settings",transactionBonusRate:Number(state.bonusSettings.transactionBonusRate||DEFAULT_TRANSACTION_BONUS_RATE),transactionBonusPercent:Number(((state.bonusSettings.transactionBonusRate||DEFAULT_TRANSACTION_BONUS_RATE)*100).toFixed(3)),closingBonusPerMinute:Number(state.bonusSettings.closingBonusPerMinute||DEFAULT_CLOSING_BONUS_PER_MINUTE),...getClosingDeadlineSnapshot(parsed),updatedAt:serverTimestamp(),updatedAtMs:Date.now(),updatedBy:state.user.username,updatedByName:state.user.name};await setDoc(doc(db,"closings","__bonus_settings"),payload,{merge:true});state.bonusSettings=normalizeBonusSettings({...state.bonusSettings,...payload});finishLocalWrite();toast(`Jam closing default: ${parsed.label} WIB`)}catch(e){toast(e.message||"Gagal simpan jam closing",true)}finally{setBusy(false)}}
  function resetClosingDeadlineForm(){const el=$("closingDeadlineTime");if(el)el.value=getClosingDeadlineTimeLabel()}
  function renderClosingDeadlineSettingsCard(){const label=getClosingDeadlineTimeLabel(),updated=state.bonusSettings?.updatedAtMs?new Date(Number(state.bonusSettings.updatedAtMs)).toLocaleString("id-ID",{timeZone:"Asia/Jakarta"}):"Default sistem";return`<div class="card pad mb" style="background:linear-gradient(135deg,var(--warning-soft),var(--surface));border-color:rgba(245,158,11,.28)"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="tiny">Pengaturan Jam Closing</div><div class="title" style="margin-top:4px">Deadline default ${esc(label)} WIB</div><div class="meta">Berlaku hanya untuk closing baru. Data closing lama tetap memakai snapshot deadline tersimpan.</div></div><span class="chip ok"><i class="fas fa-clock"></i> Aktif</span></div><div class="sep"></div><input id="closingDeadlineTime" class="input mb" type="time" value="${esc(label)}"><div class="grid2"><button class="btn primary full" onclick="saveClosingDeadlineSettings()"><i class="fas fa-floppy-disk"></i> Simpan Jam</button><button class="btn full" onclick="resetClosingDeadlineForm()"><i class="fas fa-rotate-left"></i> Reset</button></div><div class="meta" style="margin-top:8px">Update setting: ${esc(updated)}${state.bonusSettings?.updatedByName?` - ${esc(state.bonusSettings.updatedByName)}`:""}</div></div>`}
  window.saveClosingDeadlineSettings=saveClosingDeadlineSettings;window.resetClosingDeadlineForm=resetClosingDeadlineForm;
  function todayClosingStatusForUser(username){const u=cleanUser(username),own=getTodayUserClosing(u),global=getTodayGlobalClosing();if(own)return{closed:true,mode:"user",closing:own,lockedByGlobal:false};if(global&&!isClosingCanceledForUser(global,u))return{closed:true,mode:"global",closing:global,lockedByGlobal:true};return{closed:false,mode:"none",closing:null,lockedByGlobal:false}}
  function closingStatusLabelForUser(u){const st=todayClosingStatusForUser(u?.username),role=isDaily(u)?"HARIAN - ":"";if(st.closed)return`${role}${st.lockedByGlobal?"SUDAH CLOSING GLOBAL":"SUDAH CLOSING"}`;if(hasAttendanceToday(u?.username))return`${role}SUDAH ABSEN`;if(isDaily(u))return"HARIAN";return"BELUM ABSEN"}
  function closingStatusChipClass(u){const st=todayClosingStatusForUser(u?.username);if(st.closed)return"ok";if(hasAttendanceToday(u?.username)||isDaily(u))return"warn";return"bad"}
  function isRismaSpecialClosingUser(userOrUsername){const username=typeof userOrUsername==="object"?cleanUser(userOrUsername?.username||userOrUsername?.user||userOrUsername?.id):cleanUser(userOrUsername);return username==="risma"}
  function hasRismaTransactionToday(){return todayTx().some(t=>!isAdminDigitalUnsettled(t)&&cleanUser(t.user||t.username||t.kasir||t.createdBy||"")==="risma"&&Number(t.amount||0)>0)}
  function isClosingAllowedWithoutAttendance(u){return isDaily(u)||(isRismaSpecialClosingUser(u)&&hasRismaTransactionToday())}
  closingTargetUsers=function(targetUsername=null){const all=realActiveUsers().filter(u=>String(u.role||"").toLowerCase()!=="admin"),eligible=all.filter(u=>isClosingAllowedWithoutAttendance(u)||hasAttendanceToday(u.username));return targetUsername?eligible.filter(u=>cleanUser(u.username)===cleanUser(targetUsername)):eligible};
  buildClosingBonusByUser=function(delay,targetUsername=null){const targetUsers=closingTargetUsers(targetUsername),bonusByUser={},bonusPerMinuteByUser={},bonusPerUser={};for(const u of targetUsers){const perMinute=getClosingMinute(u);bonusPerMinuteByUser[u.username]=perMinute;bonusPerUser[u.username]=delay*perMinute;bonusByUser[u.username]=delay*perMinute}const totalBonus=Object.values(bonusByUser).reduce((s,n)=>s+Number(n||0),0);return{users:targetUsers,targetUsers,bonusByUser,bonusPerMinuteByUser,bonusPerUser,totalBonus}};
  closingStatusLabelForUser=function(u){const st=todayClosingStatusForUser(u?.username),role=isDaily(u)?"HARIAN - ":"";if(st.closed)return`${role}${st.lockedByGlobal?"SUDAH CLOSING GLOBAL":"SUDAH CLOSING"}`;if(hasAttendanceToday(u?.username))return`${role}SUDAH ABSEN`;if(isDaily(u))return"HARIAN";if(isRismaSpecialClosingUser(u))return"RISMA";return"BELUM ABSEN"};
  closingStatusChipClass=function(u){const st=todayClosingStatusForUser(u?.username);if(st.closed)return"ok";if(hasAttendanceToday(u?.username)||isClosingAllowedWithoutAttendance(u))return"warn";return"bad"};
  closingStatusLabelForUser=function(u){const st=todayClosingStatusForUser(u?.username),role=isDaily(u)?"HARIAN - ":"";if(st.closed)return`${role}${st.lockedByGlobal?"SUDAH CLOSING GLOBAL":"SUDAH CLOSING"}`;if(hasAttendanceToday(u?.username))return`${role}SUDAH ABSEN`;if(isDaily(u))return"HARIAN";if(isRismaSpecialClosingUser(u))return hasRismaTransactionToday()?"RISMA TRANSAKSI":"RISMA BELUM TRANSAKSI";return"BELUM ABSEN"};
  function displayDateKey(k){const s=String(k||"").slice(0,10),m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?`${m[3]}/${m[2]}/${m[1]}`:"-"}
  function isFeatureUnlockRequest(r){return String(r?.requestKind||"")==="unlock"||String(r?.action||r?.type||"")==="feature_unlock_request"||r?.featureUnlockRequest===true}
  function unlockStatus(r){const s=cleanUser(r?.status||"pending");if(s==="approved"||s==="diterima")return"approved";if(s==="rejected"||s==="ditolak")return"rejected";if(s==="cancelled"||s==="batal")return"cancelled";return"pending"}
  function unlockStatusText(r){const s=unlockStatus(r);if(s==="approved")return"Dibuka";if(s==="rejected")return"Ditolak";if(s==="cancelled")return"Dibatalkan";return"Menunggu"}
  function unlockStatusChip(r){const s=unlockStatus(r);if(s==="approved")return"ok";if(s==="rejected")return"bad";if(s==="cancelled")return"warn";return"warn"}
  function isMissedAttendanceUnlock(r){const kind=cleanUser(r?.lockKind||r?.reasonKind||r?.unlockKind||"");return isFeatureUnlockRequest(r)&&(r?.missingAttendance===true||kind==="missed_attendance"||kind==="absen_kemarin"||String(r?.source||"")==="staff_app_missed_attendance_unlock")}
  function unlockRequestRows(){return(state.unlockRequests||[]).filter(r=>isFeatureUnlockRequest(r)&&!isDeleted(r)).sort((a,b)=>Number(b.createdAtMs||b.updatedAtMs||0)-Number(a.createdAtMs||a.updatedAtMs||0))}
  function pendingUnlockCount(){return unlockRequestRows().filter(r=>unlockStatus(r)==="pending").length}
  function unlockRequestMeta(r){const missed=String(r?.missedDate||r?.missingDate||r?.previousDate||"").slice(0,10),target=String(r?.targetDate||r?.workDate||r?.dateKey||"").slice(0,10);return{missed,target}}
  function renderUnlockRequestCard(r){
    const meta=unlockRequestMeta(r),pending=unlockStatus(r)==="pending",uname=cleanUser(r.user||r.username),title=isMissedAttendanceUnlock(r)?"Tidak absen hari sebelumnya":"Minta buka fitur",created=formatConfigTime(r.createdAtMs),reason=String(r.reason||r.note||"-");
    const actionBtns=pending
      ? `<div class="miniBtns" style="margin-top:8px"><button class="btn green" onclick="reviewUnlockRequest('${esc(r.id)}','approved')" title="Buka"><i class="fas fa-check"></i></button><button class="btn red" onclick="reviewUnlockRequest('${esc(r.id)}','rejected')" title="Tolak"><i class="fas fa-xmark"></i></button><button class="btn red" onclick="deleteUnlockRequest('${esc(r.id)}')" title="Hapus"><i class="fas fa-trash"></i></button></div>`
      : `<div class="miniBtns" style="margin-top:8px"><button class="btn red" onclick="deleteUnlockRequest('${esc(r.id)}')" title="Hapus"><i class="fas fa-trash"></i></button></div>`;
    return`<div class="item"><div class="ico"><i class="fas fa-unlock-keyhole"></i></div><div class="grow"><div class="name">${esc(r.name||userName(uname)||uname||"Staff")}</div><div class="meta">@${esc(uname)} - ${esc(title)}${meta.missed?` - tidak absen ${esc(displayDateKey(meta.missed))}`:""}${meta.target?` - target ${esc(displayDateKey(meta.target))}`:""}</div><div class="meta">Alasan: ${esc(reason)}</div><div class="meta">Dikirim: ${esc(created)}</div></div><div class="right" style="min-width:122px"><span class="chip ${unlockStatusChip(r)}">${unlockStatusText(r)}</span>${actionBtns}</div></div>`
  }
  function renderUnlockRequestsPage(){
    const rows=unlockRequestRows(),pending=pendingUnlockCount(),approved=rows.filter(r=>unlockStatus(r)==="approved").length,rejected=rows.filter(r=>unlockStatus(r)==="rejected").length,body=rows.length?`<div class="list">${rows.map(renderUnlockRequestCard).join("")}</div>`:`<div class="empty">Belum ada permintaan buka fitur.</div>`;
    return`<div class="wrap">${header("Buka Fitur",`${pending} menunggu admin`)}<div class="card pad mb"><div class="grid3"><div><div class="tiny">Menunggu</div><div class="amt num">${pending}</div></div><div><div class="tiny">Dibuka</div><div class="amt num">${approved}</div></div><div><div class="tiny">Ditolak</div><div class="amt num">${rejected}</div></div></div><div class="meta" style="margin-top:8px">Riwayat request tetap tampil walau sudah dibuka/ditolak. Gunakan tombol hapus untuk menyembunyikan riwayat.</div></div>${body}</div>`
  }
  window.reviewUnlockRequest=async(id,status)=>{const row=unlockRequestRows().find(r=>String(r.id)===String(id));if(!row)return toast("Request tidak ditemukan",true);const next=status==="approved"?"approved":"rejected",label=next==="approved"?"Buka fitur":"Tolak request",pin=await askPin(`${label} untuk ${row.name||userName(row.user)||row.user||"staff"}?

Masukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;setBusy(true);try{const nowMs=Date.now(),patch={status:next,adminRead:true,reviewedAt:serverTimestamp(),reviewedAtMs:nowMs,reviewedBy:state.user.username,reviewedByName:state.user.name,updatedAt:serverTimestamp(),updatedAtMs:nowMs,updatedBy:state.user.username,updatedByName:state.user.name};if(next==="approved"){patch.approvedAt=serverTimestamp();patch.approvedAtMs=nowMs;patch.approvedBy=state.user.username;patch.approvedByName=state.user.name;patch.featureOpened=true}else{patch.rejectedAt=serverTimestamp();patch.rejectedAtMs=nowMs;patch.rejectedBy=state.user.username;patch.rejectedByName=state.user.name;patch.featureOpened=false}await setDoc(doc(db,STAFF_UNLOCK_TABLE,id),patch,{merge:true});localMerge("unlockRequests",id,patch);await notifyStaffUnlockReview({...row,...patch,id},next);finishLocalWrite();toast(next==="approved"?"Fitur staff dibuka":"Request ditolak")}catch(e){toast(e.message||"Gagal update request",true)}finally{setBusy(false)}};
  window.deleteUnlockRequest=async(id)=>{const row=(state.unlockRequests||[]).find(r=>String(r.id)===String(id));if(!row||isDeleted(row))return toast("Request tidak ditemukan",true);const uname=cleanUser(row.user||row.username),pin=await askPin(`Hapus riwayat buka fitur untuk ${row.name||userName(uname)||uname||"staff"}?
Status: ${unlockStatusText(row)}

Masukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;if(!confirm("Yakin hapus riwayat buka fitur ini? Data dibuat soft-delete dan tidak mengubah status fitur staff yang sudah dibuka/ditolak."))return;setBusy(true);try{const nowMs=Date.now(),patch={deleted:true,adminRead:true,deletedAt:serverTimestamp(),deletedAtMs:nowMs,deletedBy:state.user.username,deletedByName:state.user.name,updatedAt:serverTimestamp(),updatedAtMs:nowMs,updatedBy:state.user.username,updatedByName:state.user.name};await setDoc(doc(db,STAFF_UNLOCK_TABLE,id),patch,{merge:true});localMerge("unlockRequests",id,patch);finishLocalWrite();toast("Riwayat buka fitur dihapus");render()}catch(e){toast(e.message||"Gagal hapus request",true)}finally{setBusy(false)}};
  function askPin(message="Masukkan PIN admin:"){return new Promise(resolve=>{const old=document.getElementById("pinModal");if(old)rawCloseModal("pinModal",{runCallback:true});const wrap=document.createElement("div");wrap.id="pinModal";wrap.className="modal show";wrap.style.zIndex="900";wrap.innerHTML=`<div class="sheet"><div class="sheetHead"><div><div class="title">Konfirmasi PIN</div><div class="meta">${esc(message).replace(/\n/g,"<br>")}</div></div><button class="btn icon" id="pinCancel"><i class="fas fa-xmark"></i></button></div><input id="pinInput" class="input" type="password" inputmode="numeric" placeholder="PIN admin" style="text-align:center;font-size:18px;letter-spacing:.12em"><div class="grid2" style="margin-top:10px"><button class="btn" id="pinNo">Batal</button><button class="btn primary" id="pinOk">Lanjut</button></div></div>`;document.body.appendChild(wrap);let settled=false;const done=v=>{if(settled)return;settled=true;modalCloseCallbacks.delete("pinModal");closeModalWithBack("pinModal",{runCallback:false});resolve(v)};modalCloseCallbacks.set("pinModal",()=>{if(settled)return;settled=true;resolve(null)});pushModalHistory("pinModal");wrap.querySelector("#pinCancel").onclick=()=>done(null);wrap.querySelector("#pinNo").onclick=()=>done(null);wrap.querySelector("#pinOk").onclick=()=>done(String(wrap.querySelector("#pinInput").value||"").trim());wrap.onclick=e=>{if(e.target===wrap)done(null)};setTimeout(()=>wrap.querySelector("#pinInput")?.focus(),50)})}
  function controlButton(){const active=state.page==="control";return`<button class="btn icon controlBtn ${active?"active":""}" onclick="go('control')" title="Catatan Home Staff & Harian"><i class="fas fa-clipboard-list"></i></button>`}function header(title,subtitle){return`<div class="top"><div class="brand"><div><h1>${title}</h1><div class="sub">${subtitle}</div></div></div><div class="row">${themeButton()}${controlButton()}<button class="btn icon" onclick="refreshFromHeader()" title="Refresh data halaman ini"><i class="fas fa-rotate"></i></button><button class="btn icon red" onclick="logout()"><i class="fas fa-right-from-bracket"></i></button></div></div>`}function optionUsers(selected=""){return activeUsers().map(u=>`<option value="${esc(u.username)}" ${cleanUser(selected)===cleanUser(u.username)?"selected":""}>${esc(u.name||u.username)} (@${esc(u.username)})</option>`).join("")}function optionClosingUsers(){const globalStatus=getTodayGlobalClosing()?"SUDAH CLOSING":"GLOBAL";return`<option value="global" ${state.closingTarget==="global"?"selected":""}>Semua / Global - ${globalStatus}</option>`+realActiveUsers().filter(u=>String(u.role||"").toLowerCase()!=="admin").map(u=>`<option value="${esc(u.username)}" ${cleanUser(state.closingTarget)===cleanUser(u.username)?"selected":""}>${esc(u.name||u.username)} (@${esc(u.username)}) - ${closingStatusLabelForUser(u)}</option>`).join("")}function syncUserSelects(){for(const id of["trxUser","bonusUser","attUser"]){const el=$(id);if(el)el.innerHTML=optionUsers(state.user?.username)}}
  function showLogin(){$("tabs").classList.add("hide");$("fab").classList.add("hide");$("view").innerHTML=`<section class="login"><div class="card loginBox loginCardFancy"><div class="loginThemeRow"><span class="chip"><i class="fas fa-palette"></i> <span class="themeLabel">${themeLabel()}</span></span>${themeButton()}</div><div class="loginHero"><h1 style="text-align:center;font-size:24px">Only Admin</h1><div class="sub" style="text-align:center;margin-bottom:16px">Koleksi Terbaik Untuk Muslimah Hebat</div></div><div class="form"><input id="loginUser" class="input" placeholder="Username admin" autocomplete="username"><input id="loginPin" class="input" type="password" inputmode="numeric" placeholder="PIN" autocomplete="current-password"><button class="btn primary full" onclick="login()"><i class="fas fa-unlock-keyhole"></i> Masuk</button></div></div></section>`;syncThemeUi()}async function login(){const username=cleanUser($("loginUser").value),pin=String($("loginPin").value||"").trim();if(!username||!pin)return toast("Username & PIN wajib",true);setBusy(true);try{const res=await fetch(`${ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/auth-login`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username,pin,app:"admin"})});const data=await res.json().catch(()=>null);if(!res.ok||!data?.ok||!data?.sessionToken||!data?.user)throw new Error(data?.error||"Login gagal");const u=data.user;state.user={username:cleanUser(u.username||username),name:u.name||u.username||username,role:u.role||"admin",sessionToken:String(data.sessionToken)};localStorage.setItem(SESSION_KEY,JSON.stringify(state.user));await refreshAll(true);const loginNotifTarget=typeof window.consumePendingAdminNotificationPage==="function"?window.consumePendingAdminNotificationPage():"";go(loginNotifTarget||"home")}catch(e){toast(e.message||"Login gagal",true)}finally{setBusy(false)}}window.login=login;window.logout=()=>{localStorage.removeItem(SESSION_KEY);Object.assign(state,{user:null,tx:[],att:[],closing:[],manual:[],unlockRequests:[]});showLogin()};
  async function fetchCashFisik(){const dk=state.txDate||dateKey();try{const{data,error}=await cashDb.from("transactions").select("id,date,description,amount,type,category_id,category_name,created_at").eq("owner_id",CASH_FISIK_OWNER_ID).eq("date",dk).order("id",{ascending:false});if(error)throw error;state.cashRows=data||[]}catch(e){console.warn("cash fisik supabase gagal",e);state.cashRows=[]}try{const{data,error}=await cashDb.from(CASH_DRAWER_TABLE).select("*").eq("owner_id",CASH_FISIK_OWNER_ID).eq("date_key",dk).order("created_at",{ascending:false}).limit(20);if(error)throw error;state.cashAuditRows=(data||[]).map(normalizeAdminCashDrawerAudit)}catch(e){console.warn("audit laci cash read-only gagal",e);state.cashAuditRows=[]}}
  async function refreshAll(force=false, isBackground=false){
    if(!state.user)return;
    const dk=state.txDate || dateKey();
    if(!force&&Date.now()-state.lastRefresh<12000&&state.dayLoadedKey===dk)return render();
    const hasData = (state.tx && state.tx.length > 0) || (state.users && state.users.length > 0);
    if(!isBackground && !hasData) {
      setBusy(true);
    }
    try{
      const mk=monthKey();
      const archClientInit = getAdminPusatArchiveClient();
      if (archClientInit) {
        await Promise.race([
          archClientInit.getLockedMonthsSet(false).catch(() => {}),
          new Promise((r) => setTimeout(r, 1200))
        ]);
      }
      const txQ=query(collection(db,"transactions"),where("dateKey","==",dk),limit(180));
      const attQ=query(collection(db,"attendance"),where("dateKey","==",dk),limit(80));
      const closingQ=query(collection(db,"closings"),where("dateKey","==",dk),limit(80));
      const manualQ=query(collection(db,"manualBonuses"),where("dateKey","==",dk),limit(120));
      const usersQ=query(collection(db,"users"),limit(80));
      const unlockQ=query(collection(db,STAFF_UNLOCK_TABLE),where("requestKind","==","unlock"),limit(160));
      const drawerWithdrawalsQ=query(collection(db,"drawer_withdrawals"),where("dateKey","==",dk),limit(50));
      const fetchReserveToday = async () => {
        try {
          return await supabase.from('staff_change_reserve').select('*').eq('date_key', dk).eq('deleted', false).order('created_at_ms', { ascending: false }).limit(1);
        } catch (e) {
          return { data: [] };
        }
      };
      const [txSnap, attSnap, closingSnap, manualSnap, userSnap, unlockSnap, drawerWithdrawalSnap, bonusSnap, staffNoteSnap, rismaManualSnap, receiptSnap, _cash, _wa, _tele, reserveRes, ppobSetSnap, ppobBalSnap, zidSetSnap, zidBalSnap, staffApkSnap] = await Promise.all([
        getDocs(txQ), getDocs(attQ), getDocs(closingQ), getDocs(manualQ),
        getDocs(usersQ), getDocs(unlockQ), getDocs(drawerWithdrawalsQ).catch(()=>({docs:[]})),
        getDocFromServer(doc(db,'closings','__bonus_settings')).catch(()=>null),
        getDocFromServer(doc(db,'closings',STAFF_DAILY_NOTE_DOC_ID)).catch(()=>null),
        getDocFromServer(doc(db,RISMA_MANUAL_CLOSING_COLLECTION,RISMA_MANUAL_CLOSING_DOC_ID)).catch(()=>null),
        getDocFromServer(doc(db,'closings',RECEIPT_TEXT_DOC_ID)).catch(()=>null),
        fetchCashFisik().catch(()=>null),
        loadWaNotifySettings().catch(()=>null),
        loadTelegramNotifySettings().catch(()=>null),
        fetchReserveToday(),
        getDocFromServer(doc(db,'closings','__ppob_settings')).catch(()=>null),
        getDocFromServer(doc(db,'closings','__ppob_balance')).catch(()=>null),
        getDocFromServer(doc(db,'closings','__zidstore_settings')).catch(()=>null),
        getDocFromServer(doc(db,'closings','__zidstore_balance')).catch(()=>null),
        getDocFromServer(doc(db,'closings','__staff_apk_release')).catch(()=>null)
      ]);






      warnLargeSnapshot("transactions_today",txSnap,180);
      warnLargeSnapshot("attendance_today",attSnap,80);
      warnLargeSnapshot("closings_today",closingSnap,80);
      warnLargeSnapshot("manualBonuses_today",manualSnap,120);
      warnLargeSnapshot("users",userSnap,80);
      warnLargeSnapshot("unlockRequests",unlockSnap,160);
      state.tx=txSnap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>Number(b.createdAtMs||0)-Number(a.createdAtMs||0));
      state.att=attSnap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>recordTimeMs(b)-recordTimeMs(a));
      state.closing=closingSnap.docs.map(d=>({id:d.id,...d.data()})).filter(isRealClosingDoc).sort((a,b)=>Number(b.closedAtMs||b.createdAtMs||0)-Number(a.closedAtMs||a.createdAtMs||0));
      state.manual=manualSnap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>Number(b.createdAtMs||0)-Number(a.createdAtMs||0));
      state.users=userSnap.docs.map(d=>({id:d.id,username:cleanUser(d.data().username||d.id),...d.data()}));
      state.unlockRequests=unlockSnap.docs.map(d=>({id:d.id,...d.data()})).filter(isFeatureUnlockRequest).sort((a,b)=>Number(b.createdAtMs||b.updatedAtMs||0)-Number(a.createdAtMs||a.updatedAtMs||0));
      state.drawerWithdrawals=drawerWithdrawalSnap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>Number(a.createdAtMs||0)-Number(b.createdAtMs||0));
      if (reserveRes?.data?.length) {
        state.adminChangeReserve = reserveRes.data[0];
      } else if (reserveRes?.data) {
        state.adminChangeReserve = null;
      }
      if (dk === dateKey()) {
        state.reserveForDrawerDate = state.adminChangeReserve;
      }
      if(bonusSnap?.exists()){
        const b=bonusSnap.data()||{};
        state.bonusSettings=normalizeBonusSettings(b)
      }
      state.staffDailyHomeNote=staffNoteSnap?.exists()?{id:STAFF_DAILY_NOTE_DOC_ID,note:DEFAULT_STAFF_DAILY_NOTE,enabled:true,updatedAtMs:0,updatedBy:"",updatedByName:"",...(staffNoteSnap.data()||{})}:{id:STAFF_DAILY_NOTE_DOC_ID,note:DEFAULT_STAFF_DAILY_NOTE,enabled:true,updatedAtMs:0,updatedBy:"",updatedByName:""};
      state.rismaManualClosing=rismaManualSnap?.exists()?{id:RISMA_MANUAL_CLOSING_DOC_ID,enabled:true,allowedUsers:[],allowedNames:{},updatedAtMs:0,updatedBy:"",updatedByName:"",...(rismaManualSnap.data()||{})}:{id:RISMA_MANUAL_CLOSING_DOC_ID,enabled:true,allowedUsers:[],allowedNames:{},updatedAtMs:0,updatedBy:"",updatedByName:""};
      state.receiptSettings=receiptSnap?.exists()?{id:RECEIPT_TEXT_DOC_ID,...DEFAULT_RECEIPT_TEXT_SETTINGS,updatedAtMs:0,updatedBy:"",updatedByName:"",...(receiptSnap.data()||{})}:{id:RECEIPT_TEXT_DOC_ID,...DEFAULT_RECEIPT_TEXT_SETTINGS,updatedAtMs:0,updatedBy:"",updatedByName:""};
      if(ppobSetSnap?.exists()){
        const ps=ppobSetSnap.data()||{};
        state.ppobSettings={...state.ppobSettings,...ps};
        try{localStorage.setItem("rocky_ppob_ip_settings_v1",JSON.stringify({ppobPublicIp:state.ppobSettings.ppobPublicIp||"",ppobLocalIp:state.ppobSettings.ppobLocalIp||"192.168.1.100",ppobPort:Number(state.ppobSettings.ppobPort||3001),ipUpdatedAtMs:Number(state.ppobSettings.ipUpdatedAtMs||0),ipUpdatedByName:state.ppobSettings.ipUpdatedByName||""}))}catch(e){}
      }
      if(ppobBalSnap?.exists()&&typeof ppobBalSnap.data()?.deposit==="number"){
        state.digiflazzBalance={deposit:Number(ppobBalSnap.data().deposit),updatedAtMs:Number(ppobBalSnap.data().updatedAtMs||Date.now())};
      }
      if(zidSetSnap?.exists()){
        state.zidstoreSettings={...(state.zidstoreSettings||{}),...(zidSetSnap.data()||{})};
      }
      if(zidBalSnap?.exists()&&typeof zidBalSnap.data()?.deposit==="number"){
        state.zidstoreBalance={deposit:Number(zidBalSnap.data().deposit),username:zidBalSnap.data().username||"",updatedAtMs:Number(zidBalSnap.data().updatedAtMs||Date.now())};
      }
      if(staffApkSnap?.exists()){
        state.staffApkRelease=staffApkSnap.data()||null;
      }
      loadCloudflareNotifySettings(false).catch(()=>{});

      state.dayLoadedKey=dk;
      state.monthlyLoaded=false;
      state.monthlyLoadedAtMs=0;
      state.loadedAttendanceDates={[dk]:true};
      if(!state.attendanceDate)state.attendanceDate=dk;
      state.lastRefresh=Date.now();
      syncUserSelects();
      render();
      saveCachedAdminState();
      loadAdminYesterdayDrawerData(true).catch(()=>{});
    }catch(e){toast(e.message||"Refresh gagal",true)}finally{setBusy(false)}
  }
  window.refreshAll=refreshAll;
  let refreshFromHeaderBusy=false;
  async function refreshFromHeader(){
    if(refreshFromHeaderBusy)return;
    refreshFromHeaderBusy=true;
    const pageBefore=state.page,selectedAttendanceDate=String(state.attendanceDate||dateKey()).slice(0,10);
    try{
      await refreshAll(true);
      if(state.monthlyLoaded || pageBefore==="gajian"){
        await loadMonthlyLite(true);
      }
      if(pageBefore==="ops"&&selectedAttendanceDate&&selectedAttendanceDate!==dateKey()){
        state.attendanceDate=selectedAttendanceDate;
        await loadAttendanceForDate(selectedAttendanceDate);
      }
      if(pageBefore==="trx"){
        await refreshAll(true);
        if (typeof setDrawerDate === 'function' && state.drawerDate) {
          await setDrawerDate(state.drawerDate);
        }
      }
      if(pageBefore==="rekapTrx"){
        if(state.trxViewMode === 'year' && typeof loadTrxForYear === 'function'){
          await loadTrxForYear(state.trxSelectedYear, true);
        } else if(state.trxViewMode === 'custom' && typeof loadTrxForCustomRange === 'function'){
          await loadTrxForCustomRange(state.trxCustomStart, state.trxCustomEnd, true);
        } else if(typeof loadTrxForMonth === 'function' && state.trxViewMode === 'month'){
          await loadTrxForMonth(state.trxSelectedMonth, true);
        } else if(typeof loadTrxForDate === 'function'){
          await loadTrxForDate(state.trxSelectedDate, true);
        }
      }
      if(pageBefore==="transfer"){
        if(typeof loadTransferData === 'function'){
          await loadTransferData(true);
        }
      }
    }finally{
      refreshFromHeaderBusy=false;
    }
  }
  window.refreshFromHeader=refreshFromHeader;

  async function loadMonthlyLite(force=false){
    if(!state.user)return;
    if(state.monthlyLoaded&&!force)return render();
    const mk=monthKey(),monthStart=`${mk}-01`,nextStart=nextMonthStartKey(mk);
    setBusy(true);
    try{
      const txQ=query(collection(db,"transactions"),where("monthKey","==",mk),limit(3800));
      const attQ=query(collection(db,"attendance"),where("dateKey",">=",monthStart),where("dateKey","<",nextStart),limit(800));
      const closingQ=query(collection(db,"closings"),where("monthKey","==",mk),limit(180));
      const manualQ=query(collection(db,"manualBonuses"),where("monthKey","==",mk),limit(500));
      const manualDateQ=query(collection(db,"manualBonuses"),where("dateKey",">=",monthStart),where("dateKey","<",nextStart),limit(500));
      const manualTargetIdQ=query(collection(db,"manualBonuses"),where("id",">=","targetbonus_"+monthStart),where("id","<","targetbonus_"+nextStart),limit(500));
      const manualTrialIdQ=query(collection(db,"manualBonuses"),where("id",">=","trial_targetbonus_"+monthStart),where("id","<","trial_targetbonus_"+nextStart),limit(500));
      const[txSnap,attSnap,closingSnap,manualSnap]=await Promise.all([
        getDocs(txQ),
        getDocs(attQ),
        getDocs(closingQ),
        getDocs(manualQ)
      ]);
      const[manualDateSnap,manualTargetSnap,manualTrialSnap]=await Promise.all([
        getDocs(manualDateQ).catch(()=>getDocs(manualDateQ)),
        getDocs(manualTargetIdQ).catch(()=>getDocs(manualTargetIdQ)),
        getDocs(manualTrialIdQ).catch(()=>getDocs(manualTrialIdQ))
      ]);
      warnLargeSnapshot("transactions_month_manual",txSnap,3800);
      warnLargeSnapshot("attendance_month_manual",attSnap,800);
      warnLargeSnapshot("closings_month_manual",closingSnap,180);
      warnLargeSnapshot("manualBonuses_month_manual",manualSnap,500);
      warnLargeSnapshot("manualBonuses_month_date",manualDateSnap,500);
      warnLargeSnapshot("manualBonuses_month_target",manualTargetSnap,500);
      warnLargeSnapshot("manualBonuses_month_trial",manualTrialSnap,500);
      state.tx=txSnap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>Number(b.createdAtMs||0)-Number(a.createdAtMs||0));
      state.att=attSnap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>recordTimeMs(b)-recordTimeMs(a));
      state.closing=closingSnap.docs.map(d=>({id:d.id,...d.data()})).filter(isRealClosingDoc).sort((a,b)=>Number(b.closedAtMs||b.createdAtMs||0)-Number(a.closedAtMs||a.createdAtMs||0));
      const manualById=new Map();
      [...manualSnap.docs,...manualDateSnap.docs,...manualTargetSnap.docs,...manualTrialSnap.docs].map(d=>({id:d.id,...d.data()})).filter(r=>recordMonthKey(r)===mk).forEach(r=>manualById.set(String(r.id),{...(manualById.get(String(r.id))||{}),...r}));
      state.manual=[...manualById.values()].sort((a,b)=>Number(b.createdAtMs||0)-Number(a.createdAtMs||0));
      state.monthlyLoaded=true;
      state.monthlyLoadedAtMs=Date.now();
      state.loadedAttendanceDates={};
      state.att.forEach(a=>{state.loadedAttendanceDates[extractDateKey(a)]=true});
      state.loadedAttendanceDates[dateKey()]=true;
      state.lastRefresh=Date.now();
      syncUserSelects();
      render();
      toast("Data bulanan dimuat manual")
    }catch(e){toast(e.message||"Gagal load data bulanan",true)}finally{setBusy(false)}
  }
  window.loadMonthlyLite=loadMonthlyLite;

  async function loadAttendanceForDate(dk){
    const cleanDk=String(dk||dateKey()).slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(cleanDk))return render();
    if(state.monthlyLoaded||state.loadedAttendanceDates?.[cleanDk])return render();
    setBusy(true);
    try{
      const attQ=query(collection(db,"attendance"),where("dateKey","==",cleanDk),limit(80));
      const attSnap=await getDocs(attQ);
      warnLargeSnapshot("attendance_selected_date",attSnap,80);
      attSnap.docs.forEach(d=>localUpsert("att",{id:d.id,...d.data()}));
      state.loadedAttendanceDates={...(state.loadedAttendanceDates||{}),[cleanDk]:true};
      state.lastRefresh=Date.now();
      render();
    }catch(e){toast(e.message||"Gagal load absen tanggal ini",true);render()}finally{setBusy(false)}
  }
  window.loadAttendanceForDate=loadAttendanceForDate;

  function adminCashierShortcutCard(){return`<div class="card pad mb cashier-shortcut-card"><div class="row" style="align-items:flex-start"><div class="cashier-shortcut-ico"><i class="fas fa-cash-register"></i></div><div class="grow"><div class="title">Mode Kasir Staff</div><div class="meta">Buka kasir dari link GitHub resmi. Kalau kasir di GitHub diupdate, halaman ini ikut memakai versi terbaru saat dibuka ulang.</div><button class="btn primary full" onclick="openEmbeddedKasir()" style="margin-top:10px"><i class="fas fa-up-right-from-square"></i> Buka Kasir Staff</button></div></div></div>`}
  function renderCashier(){return`<section class="cashier-page"><div class="cashier-admin-bar"><div class="grow"><div class="title"><i class="fas fa-cash-register"></i> Kasir Staff</div><div class="meta">Sumber: GitHub Pages kasir_staff - otomatis ikut update dari link. Swipe back Android akan kembali ke halaman admin sebelumnya.</div></div></div><div class="cashier-frame-wrap"><iframe id="embeddedKasirFrame" class="cashier-frame" title="Kasir Staff" src="${CASHIER_STAFF_URL}" referrerpolicy="no-referrer" loading="lazy" allow="clipboard-read; clipboard-write"></iframe></div><div class="card pad" style="margin:10px 0"><div class="meta">Kalau halaman kasir tidak tampil karena jaringan/cache browser, buka langsung: <a href="${CASHIER_STAFF_URL}" target="_blank" rel="noopener" style="color:var(--primary);font-weight:800">Buka Kasir GitHub</a></div></div></section>`}
  window.openEmbeddedKasir=()=>go("cashier");

  const APP_PAGES=new Set(["home","trx","rekapTrx","backupData","bonus","gajian","team","ops","cashier","ppob","instantOrder","control","transfer","unlockRequests","onlineOrders"]);
  function normalizePage(page){page=String(page||"home");return APP_PAGES.has(page)?page:"home"}
  function routeFromLocation(){const raw=decodeURIComponent(String(location.hash||"").replace(/^#\/?/,""));return normalizePage(raw||"home")}
  function writeAppHistory(page,{replace=false}={}){page=normalizePage(page);try{const hash="#"+page,stateData={rockyAdminPage:page};if(replace){history.replaceState(stateData,"",hash);return}const current=history.state&&history.state.rockyAdminPage;if(location.hash!==hash||current!==page)history.pushState(stateData,"",hash)}catch(e){}}
  function setAppPage(page,{push=true,replace=false}={}){state.page=normalizePage(page);if(push)writeAppHistory(state.page,{replace});render();if(state.page==="transfer"&&typeof ensureTransferLoaded==="function"){ensureTransferLoaded()}if(state.page==="instantOrder"&&typeof ensureInstantOrdersLoaded==="function"){ensureInstantOrdersLoaded()}}
  window.addEventListener("popstate",e=>{if(modalBackIgnore>0){modalBackIgnore--;if(modalHistoryCleanup&&!visibleModals().length&&e.state?.rockyModalId){requestModalHistoryBack();return}if(!visibleModals().length)modalHistoryCleanup=false;return}if(closeTopModalFromBack())return;state.page=normalizePage(e.state?.rockyAdminPage||routeFromLocation());render()});
  writeAppHistory(routeFromLocation(),{replace:true});

  function render(){if(!state.user)return showLogin();const inCashier=state.page==="cashier";$("tabs").classList.toggle("hide",inCashier);document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.page===state.page));$("fab").classList.toggle("hide",state.page!=="home");const map={home:renderHome,trx:renderTrx,rekapTrx:renderTrxReportPage,backupData:renderBackupDataPage,bonus:renderBonus,gajian:renderPayroll,team:renderTeam,ops:renderOps,cashier:renderCashier,control:renderControlPage,transfer:renderTransferPage,unlockRequests:renderUnlockRequestsPage};$("view").innerHTML=map[state.page]?.()||renderHome();syncUserSelects()}window.go=page=>setAppPage(page,{push:true});window.render=render;

  /* === PATCH: Ringkasan Bonus Harian + Receipt Printer === */
  const moneyValue=n=>Math.round(Number(n||0));
  function formatMoneyInput(el){if(!el)return;const n=parseMoney(el.value);el.value=n?rupiah(n):""}window.formatMoneyInput=formatMoneyInput;
  function txTimeMs(t){return Number(t?.createdAtMs||t?.updatedAtMs||Date.now())||Date.now()}
  function txTimeLabel(t){return new Date(txTimeMs(t)).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Jakarta"}).replace(".",":")}
  function dateId(dk=dateKey()){const a=String(dk||dateKey()).slice(0,10).split("-");return a.length===3?`${a[2]}/${a[1]}/${a[0]}`:String(dk||"")}
  function mapValueByUser(map,username){const target=cleanUser(username);if(!map||!target)return 0;if(Object.prototype.hasOwnProperty.call(map,target))return Number(map[target]||0);const k=Object.keys(map||{}).find(x=>cleanUser(x)===target);return k?Number(map[k]||0):0}
  function txBonusRate(t){if(t?.isPpob===true||t?.type==="ppob"||t?.category==="ppob"||t?.isZidstore===true||t?.type==="zidstore"||t?.provider==="zidstore"||t?.bonusExempt===true)return 0;const direct=Number(t?.bonusRate??t?.transactionBonusRate);if(Number.isFinite(direct)&&direct>=0)return direct;const pct=Number(t?.bonusPercent??t?.transactionBonusPercent);if(Number.isFinite(pct)&&pct>=0)return pct/100;return getUserRate(t?.user)}
  function txBonusAmount(t){if(t?.isPpob===true||t?.type==="ppob"||t?.category==="ppob"||t?.isZidstore===true||t?.type==="zidstore"||t?.provider==="zidstore"||t?.bonusExempt===true)return 0;return moneyValue(Number(t?.amount||0)*txBonusRate(t))}
  function txIsDaily(t){const role=String(t?.userRole||t?.role||userBy(t?.user)?.role||"").toLowerCase();const group=String(t?.bonusGroup||"").toLowerCase();return role==="harian"||group==="harian"||isDaily(userBy(t?.user))}
  function manualTodayRows(){return visibleManual().filter(b=>!isBonusWithdrawalRow(b)&&explicitRecordDateKey(b)===dateKey())}
  function manualBonusTodayForUser(username){const u=cleanUser(username);return manualTodayRows().filter(b=>cleanUser(b.user)===u).reduce((s,b)=>s+Number(b.amount||0),0)}
  function closingBonusStoredValueForUser(c,u){if(!c||!u||isDeleted(c)||c.closed!==true||c.canceled===true)return 0;const scope=String(c.scope||(c.user?"user":"global")).toLowerCase(),byUser=c.bonusByUser||{};if(scope==="global"){if(isClosingCanceledForUser(c,u))return 0;return Number(mapValueByUser(byUser,u)||0)}if(cleanUser(c.user)!==u)return 0;let val=Number(mapValueByUser(byUser,u)||0);if(val)return val;const perUser=c.bonusPerUser;if(perUser&&typeof perUser==="object")val=Number(mapValueByUser(perUser,u)||0);else val=Number(perUser||0);if(Number.isFinite(val)&&val)return val;val=Number(c.totalBonus||0);return Number.isFinite(val)?val:0}function closingBonusTodayForUser(username){const u=cleanUser(username),dk=dateKey();if(!u)return 0;let total=0;for(const c of state.closing){if(String(c.dateKey||"").slice(0,10)!==dk)continue;total+=closingBonusStoredValueForUser(c,u)}return moneyValue(total)}
  function dailyBonusRows(){const dk=dateKey(),tx=todayTx().filter(t=>!isAdminDigitalUnsettled(t));return realActiveUsers().filter(u=>String(u.role||"").toLowerCase()!=="admin").map(u=>{const username=cleanUser(u.username),items=tx.filter(t=>cleanUser(t.user)===username),omzet=items.reduce((s,t)=>s+adminSettledTxAmount(t),0),trxBonus=items.filter(t=>!txIsDaily(t)).reduce((s,t)=>s+txBonusAmount(t),0),dailySalary=items.filter(txIsDaily).reduce((s,t)=>s+txBonusAmount(t),0),manualBonus=manualBonusTodayForUser(username),closingBonus=isDaily(u)?0:closingBonusTodayForUser(username),total=trxBonus+dailySalary+manualBonus+closingBonus;return{username,name:u.name||username,role:u.role||"staff",omzet,trxCount:items.length,trxBonus,dailySalary,manualBonus,closingBonus,total}}).sort((a,b)=>b.total-a.total||b.omzet-a.omzet||String(a.name).localeCompare(String(b.name)))}
  function dailyBonusSummary(){const rows=dailyBonusRows(),staff=rows.reduce((s,r)=>s+r.trxBonus+r.closingBonus,0),harian=rows.reduce((s,r)=>s+r.dailySalary,0),manual=rows.reduce((s,r)=>s+r.manualBonus,0),total=rows.reduce((s,r)=>s+r.total,0),omzet=rows.reduce((s,r)=>s+r.omzet,0),active=rows.filter(r=>r.total||r.omzet||r.manualBonus).length;return{rows,staff,harian,manual,total,omzet,active}}
  function dailyBonusCard(){const s=dailyBonusSummary();return`<div class="card pad mb daily-bonus-card" onclick="openDailyBonusDetail()" role="button" tabindex="0"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="tiny" style="color:var(--green)">Ringkasan Bonus Harian</div><div class="bonus-total num">${rp(s.total)}</div><div class="bonus-sub">${s.active} user punya aktivitas/bonus hari ini - klik untuk detail masing-masing user</div></div><span class="chip ok"><i class="fas fa-chevron-right"></i> Detail</span></div><div class="daily-bonus-break"><div class="daily-bonus-mini"><div class="tiny">Staff</div><b class="num">${rp(s.staff)}</b></div><div class="daily-bonus-mini"><div class="tiny">Harian</div><b class="num">${rp(s.harian)}</b></div><div class="daily-bonus-mini"><div class="tiny">Manual</div><b class="num">${rp(s.manual)}</b></div></div></div>`}
  function openDynamicSheet(id,title,subtitle,body,footer=""){const old=document.getElementById(id);if(old)rawCloseModal(id,{runCallback:true});const wrap=document.createElement("div");wrap.id=id;wrap.className="modal show";wrap.dataset.dynamicSheet="1";wrap.style.zIndex="160";wrap.innerHTML=`<div class="sheet"><div class="sheetHead"><div><div class="title">${esc(title)}</div><div class="meta">${esc(subtitle||"")}</div></div><button class="btn icon" onclick="closeDynamicSheet('${id}')"><i class="fas fa-xmark"></i></button></div>${body}${footer}</div>`;document.body.appendChild(wrap);pushModalHistory(id);wrap.addEventListener("click",e=>{if(e.target===wrap)closeDynamicSheet(id)})}
  function closeDynamicSheet(id){closeModalWithBack(id)}window.closeDynamicSheet=closeDynamicSheet;
  function openDailyBonusDetail(){const s=dailyBonusSummary(),detailRows=s.rows.filter(r=>r.total||r.omzet||r.manualBonus);const rows=detailRows.length?detailRows.map(r=>{const harian=r.dailySalary?`<span>Harian <b>${rp(r.dailySalary)}</b></span>`:"";return`<div class="bonus-detail-row"><div class="bonus-detail-head"><div class="grow"><div class="name">${esc(r.name)}</div><div class="meta">@${esc(r.username)} - ${r.trxCount} trx - Omzet ${rp(r.omzet)}</div></div><div class="bonus-detail-total num">${rp(r.total)}</div></div><div class="bonus-compact-break"><span>Trx <b>${rp(r.trxBonus)}</b></span>${harian}<span>Manual <b>${rp(r.manualBonus)}</b></span><span>Closing <b>${rp(r.closingBonus)}</b></span></div></div>`}).join(""):`<div class="empty">Belum ada bonus / transaksi hari ini.</div>`;const body=`<div class="card pad mb bonus-summary-top" style="box-shadow:none"><div class="grid2"><div><div class="tiny">Total Bonus Hari Ini</div><div class="amt num" style="font-size:18px;color:var(--green)">${rp(s.total)}</div></div><div><div class="tiny">Omzet Hari Ini</div><div class="amt num" style="font-size:18px">${rp(s.omzet)}</div></div></div><div class="meta" style="margin-top:8px">Staff ${rp(s.staff)} - Harian ${rp(s.harian)} - Manual ${rp(s.manual)}</div></div>${rows}`;const footer=`<button class="btn full" onclick="closeDynamicSheet('dailyBonusDetailModal')"><i class="fas fa-arrow-left"></i> Kembali</button>`;openDynamicSheet("dailyBonusDetailModal","Detail Bonus Harian",`Tanggal ${dateId(dateKey())}`,body,footer)}window.openDailyBonusDetail=openDailyBonusDetail;

  let receiptPreviewText="",receiptPreviewTitle="Struk Transaksi";
  function receiptLine(ch="-",n=32){return String(ch).repeat(n)}
  const ADMIN_LITE_PAYMENT_METHODS={cash:"Cash",qris_transfer:"QRIS / Transfer"};
  let adminLitePendingTxDraft=null,adminLitePaymentSubmitting=false;
  function normalizeAdminLitePaymentMethod(v){const s=cleanUser(String(v||"").replace(/[^a-zA-Z0-9]+/g,"_"));if(s==="cash"||s==="tunai")return "cash";if(s==="qris"||s==="transfer"||s==="transfer_bank"||s==="bank_transfer"||s==="edc"||s==="qris_barcode"||s==="qris_transfer"||s==="qris_dan_transfer"||s==="qris_transfer_bank")return "qris_transfer";return ""}
  function adminLitePaymentLabel(v){const m=normalizeAdminLitePaymentMethod(v);return m?ADMIN_LITE_PAYMENT_METHODS[m]:String(v||"").trim()}
  function txPaymentMethod(t={}){return normalizeAdminLitePaymentMethod(t.paymentMethod||t.payment_method||t.paymentLabel||t.payment_label||t.paymentType||t.payment_type||t.metodePembayaran||t.metode_pembayaran)||"cash"}
  function txPaymentLabel(t={}){const ch=String(t?.paymentChannel||"").toLowerCase(),pm=String(t?.paymentMethod||t?.payment_method||"").toLowerCase(),lbl=String(t?.paymentLabel||t?.payment_label||"").trim();if(ch==="edc"||pm==="transfer"||lbl.toLowerCase().includes("edc")||lbl.toLowerCase().includes("transfer bank"))return "EDC / Transfer";if(ch==="qris_barcode"||t?.qrisOrderId||lbl.toLowerCase()==="qris barcode")return "QRIS Barcode";return ADMIN_LITE_PAYMENT_METHODS[txPaymentMethod(t)]||"Cash"}
  function isAdminZidStoreTx(t={}){return Boolean(t&&(t.provider==="zidstore"||t.isZidstore===true||t.type==="zidstore"||t.source==="zidstore_transaction"))}
  function isAdminZidStoreAkrabTx(t={}){return Boolean(isAdminZidStoreTx(t)&&(t.zidstoreKind==="akrab"||String(t.ppobCategory||t.category||"").toLowerCase()==="akrab"))}
  function isAdminPpobTx(t={}){return Boolean(!isAdminZidStoreTx(t)&&t&&(t.isPpob===true||t.type==="ppob"||t.category==="ppob"||t.source==="ppob_transaction"))}
  function getAdminDigitalStatus(t={}){
    const raw=String(t?.status||"").toLowerCase().trim();
    const rc=String(t?.rc||"").trim();
    if(raw==="sukses"||raw==="success"||rc==="00")return"Sukses";
    if(raw==="gagal"||raw==="failed"||raw==="error"||(rc!==""&&rc!=="00"&&rc!=="03"))return"Gagal";
    return"Pending";
  }
  function isAdminDigitalAwaitingPay(t={}){
    if(!t)return false;
    if(!isAdminPpobTx(t)&&!isAdminZidStoreTx(t))return false;
    return getAdminDigitalStatus(t)==="Sukses"&&Boolean(t.paymentStatus&&t.paymentStatus!=="success");
  }
  function isAdminDigitalUnsettled(t={}){
    if(!t)return false;
    if(!isAdminPpobTx(t)&&!isAdminZidStoreTx(t))return false;
    return getAdminDigitalStatus(t)!=="Sukses"||isAdminDigitalAwaitingPay(t);
  }
  function adminSettledTxAmount(t={}){return isAdminDigitalUnsettled(t)?0:Number(t?.amount||0)}
  function adminDigitalStatusChip(t={}){
    if(!isAdminPpobTx(t)&&!isAdminZidStoreTx(t))return"";
    if(isAdminDigitalAwaitingPay(t))return`<span class="chip warn" style="padding:2px 6px;font-size:9px;font-weight:800;letter-spacing:0">BELUM BAYAR</span>`;
    const st=getAdminDigitalStatus(t);
    if(st==="Sukses")return`<span class="chip ok" style="padding:2px 6px;font-size:9px;font-weight:800;letter-spacing:0">SUKSES</span>`;
    if(st==="Gagal")return`<span class="chip bad" style="padding:2px 6px;font-size:9px;font-weight:800;letter-spacing:0">GAGAL</span>`;
    return`<span class="chip warn" style="padding:2px 6px;font-size:9px;font-weight:800;letter-spacing:0">PENDING</span>`;
  }
  function adminDigitalPayChip(t={}){
    if(!isAdminPpobTx(t)&&!isAdminZidStoreTx(t))return"";
    const ch=String(t?.paymentChannel||"").toLowerCase(),pm=String(t?.paymentMethod||"").toLowerCase(),lbl=String(t?.paymentLabel||"").toLowerCase();
    if(ch==="qris_barcode"||t?.qrisOrderId||lbl.includes("qris"))return`<span class="chip" style="background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;padding:2px 6px;font-size:9px;font-weight:800;letter-spacing:0">QRIS</span>`;
    if(ch==="edc"||pm==="transfer"||lbl.includes("edc"))return`<span class="chip" style="background:#ffedd5;color:#c2410c;border:1px solid #fed7aa;padding:2px 6px;font-size:9px;font-weight:800;letter-spacing:0">EDC</span>`;
    return`<span class="chip" style="background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;padding:2px 6px;font-size:9px;font-weight:800;letter-spacing:0">TUNAI</span>`;
  }
  function txPaymentBadge(t={}){const stChip=adminDigitalStatusChip(t),payChip=adminDigitalPayChip(t);if(isAdminZidStoreTx(t)||isAdminPpobTx(t))return`<span class="chip" style="background:#2563eb;color:#fff;border:none;padding:3px 7px;font-size:9px;font-weight:800;text-transform:none;letter-spacing:0">PPOB</span>${payChip}${stChip}`;const method=txPaymentMethod(t),label=txPaymentLabel(t);return`<span class="chip ${method==="qris_transfer"?"warn":"ok"}" style="padding:3px 7px;font-size:9px;text-transform:none;letter-spacing:0">${esc(label)}</span>`}
  function receiptTextForTx(t){const kasir=t?.name||userName(t?.user)||state.user?.name||state.user?.username||"-",pay=txPaymentLabel(t);return`ROCKY HIJAB\n${receiptLine()}\nTanggal : ${dateId(String(t?.dateKey||dateKey()).slice(0,10))} ${txTimeLabel(t)}\nKasir   : ${kasir}\nProduk  : ${String(t?.note||"Transaksi").trim()}\n${receiptSummaryLine("Total Bayar",rp(t?.amount||0))}\n${receiptSummaryLine("Bayar",pay)}\n${receiptLine()}\nTerima kasih\n\n\n`}
  function receiptTextForTodayTransactions(){const items=[...todayTx()].filter(t=>!isAdminDigitalUnsettled(t)).sort((a,b)=>txTimeMs(a)-txTimeMs(b)),total=items.reduce((s,t)=>s+Number(t.amount||0),0),rows=items.map((t,i)=>`${String(i+1).padStart(2,"0")}. ${txTimeLabel(t)} - ${String(t.name||userName(t.user)||"-")}\n    ${String(t.note||"Transaksi").trim()}\n${receiptSummaryLine("Total Bayar",rp(t.amount),"    ")}\n${receiptSummaryLine("Bayar",txPaymentLabel(t),"    ")}`).join("\n\n");return`ROCKY HIJAB\nTRANSAKSI HARI INI\n${receiptLine()}\nTanggal : ${dateId(dateKey())}\nAdmin   : ${state.user?.name||state.user?.username||"-"}\nJumlah  : ${items.length} trx\n${receiptLine()}\n${rows}\n${receiptLine()}\n${receiptSummaryLine("TOTAL",rp(total))}\n${receiptLine()}\nTerima kasih\n\n\n`}
  function openReceiptPreview(text,title="Struk Transaksi"){
    receiptPreviewText = String(text || "");
    receiptPreviewTitle = String(title || "Struk Transaksi");
    document.getElementById("receiptPreviewOverlay")?.remove();
    const overlay = document.createElement("div");
    overlay.id = "receiptPreviewOverlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box";
    overlay.innerHTML = `
      <div style="background:#fff;color:#111827;border-radius:16px;width:100%;max-width:420px;max-height:90vh;display:flex;flex-direction:column;padding:18px;box-sizing:border-box;box-shadow:0 20px 50px rgba(0,0,0,.35)">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px">
          <div style="font-weight:800;font-size:16px">${esc(receiptPreviewTitle)}</div>
          <button type="button" id="receiptPreviewClose" aria-label="Tutup" style="border:0;background:#f3f4f6;color:#111827;width:32px;height:32px;border-radius:999px;font-size:16px;font-weight:800;cursor:pointer;flex:none">×</button>
        </div>
        <div style="font-size:12.5px;color:#6b7280;margin-bottom:10px">Preview dulu. Bisa dibagikan atau langsung dicetak ke printer Android.</div>
        <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:12px;padding:12px;overflow:auto;flex:1;min-height:0">
          <pre style="margin:0;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;line-height:1.45;white-space:pre;color:#111827">${esc(receiptPreviewText)}</pre>
        </div>
        <div style="display:flex;gap:10px;margin-top:14px">
          <button type="button" onclick="shareReceiptText()" style="flex:1;border:1px solid #d1d5db;background:#fff;color:#111827;border-radius:12px;padding:12px;font-weight:800;cursor:pointer">Bagikan</button>
          <button type="button" onclick="nativePrintReceiptText()" style="flex:1;border:1px solid #00AA13;background:#00AA13;color:#fff;border-radius:12px;padding:12px;font-weight:800;cursor:pointer">Cetak</button>
        </div>
      </div>`;
    overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
    document.body.appendChild(overlay);
    overlay.querySelector("#receiptPreviewClose")?.addEventListener("click", () => overlay.remove());
  }
  function nativePrintReceiptText(){const text=receiptPreviewText||"";if(!text)return toast("Struk kosong",true);if(window.Android&&typeof window.Android.printReceipt==="function"){window.Android.printReceipt(text);return}if(window.Android&&typeof window.Android.printPdf==="function"){window.Android.printPdf(receiptPreviewTitle||"Struk Transaksi",text);return}toast("Cetak Android aktif saat dibuka dari APK Android Studio",true)}window.nativePrintReceiptText=nativePrintReceiptText;
  async function copyReceiptText(){const text=receiptPreviewText||"";if(!text)return toast("Struk kosong",true);try{if(window.Android&&typeof window.Android.copyReceipt==="function"){window.Android.copyReceipt(text);return}if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);else{const ta=document.createElement("textarea");ta.value=text;ta.style.position="fixed";ta.style.left="-9999px";document.body.appendChild(ta);ta.focus();ta.select();document.execCommand("copy");ta.remove()}toast("Struk disalin")}catch(e){console.log(text);toast("Gagal salin struk",true)}}
  async function shareReceiptText(){const text=receiptPreviewText||"";if(!text)return toast("Struk kosong",true);try{if(window.Android&&typeof window.Android.shareReceipt==="function"){window.Android.shareReceipt(text);return}if(navigator.share){await navigator.share({title:receiptPreviewTitle,text});return}await copyReceiptText()}catch(e){if(String(e?.name||"")!=="AbortError")toast("Gagal bagikan struk",true)}}window.shareReceiptText=shareReceiptText;
  function directPrintReceiptText(text,title="Struk Transaksi"){receiptPreviewText=String(text||"");receiptPreviewTitle=String(title||"Struk Transaksi");nativePrintReceiptText()}
  function receiptTextForPpob(tx){const storeName="ROCKY HIJAB",dateStr=dateId(String(tx?.dateKey||dateKey()).slice(0,10))+" "+txTimeLabel(tx),cashier=tx?.cashier_name||tx?.name||userName(tx?.user)||"Kasir",sep=receiptLine(),isPln=String(tx?.buyer_sku_code||tx?.note||"").toLowerCase().includes("pln"),st=getAdminDigitalStatus(tx),stLabel=st==="Sukses"?"LUNAS / SUKSES":(st==="Gagal"?"GAGAL / BATAL":"PROSES PENDING"),payStr=String(txPaymentLabel(tx)||"Tunai").toUpperCase();return`${storeName}\n${sep}\nTanggal : ${dateStr}\nKasir   : ${cashier}\nNo Ref  : ${tx?.ref_id||tx?.id}\n${sep}\nProduk  : ${tx?.product_name||tx?.note}\nTujuan  : ${tx?.customer_no||"-"}\n${isPln?`TOKEN   : ${tx?.sn||"SEDANG DIPROSES"}`:`SN      : ${tx?.sn||"SEDANG DIPROSES"}`}\nStatus  : ${stLabel}\n${sep}\n${receiptSummaryLine("TOTAL",rp(tx?.price_sell||tx?.amount||0))}\n${receiptSummaryLine("BAYAR",payStr)}\n${sep}\n${isPln?"Masukkan 20 digit token di meteran\n":"Simpan struk sebagai bukti transaksi\n"}Terima kasih telah berbelanja\ndi Rocky Hijab\n\n\n`}
  function printReceiptFromTx(id){const t=state.tx.find(x=>String(x.id)===String(id));if(!t)return toast("Transaksi tidak ditemukan",true);const text=(t?.isPpob||t?.type==="ppob"||t?.category==="ppob")?receiptTextForPpob(t):receiptTextForTx(t);openReceiptPreview(text,`Struk - ${dateId(String(t.dateKey||dateKey()).slice(0,10))}`)}window.printReceiptFromTx=printReceiptFromTx;
  function printTodayTransactions(){const items=todayTx();if(!items.length)return toast("Belum ada transaksi hari ini",true);openReceiptPreview(receiptTextForTodayTransactions(),`Semua Transaksi - ${dateId(dateKey())}`)}window.printTodayTransactions=printTodayTransactions;


  /* === PATCH: Halaman Kontrol Catatan Home Staff/Harian + Closing Manual Risma === */
  function getStaffDailyHomeNoteText(){const note=String(state.staffDailyHomeNote?.note||"").trim();return note||DEFAULT_STAFF_DAILY_NOTE}
  function formatConfigTime(ms){const n=Number(ms||0);return n?new Date(n).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"}):"Belum pernah diupdate"}
  function renderControlNoteLinks(text){const safe=esc(text||DEFAULT_STAFF_DAILY_NOTE);return safe.replace(/(https?:\/\/[^\s<]+)/g,(url)=>`<a href="${url}" target="_blank" rel="noopener">${url}</a>`)}
  function updateStaffDailyNoteLivePreview(){const input=$("staffDailyNoteInput"),check=$("staffDailyNoteEnabled"),preview=$("staffDailyNotePreview"),count=$("staffDailyNoteCount");const value=String(input?.value||"");const note=value.trim();const enabled=check?.checked!==false;if(count)count.textContent=`${value.length}/320`;if(preview){preview.classList.toggle("off",!enabled);preview.innerHTML=enabled?renderControlNoteLinks(note||DEFAULT_STAFF_DAILY_NOTE):"Card catatan sedang nonaktif dan tidak tampil di Home staff/harian."}}
  window.updateStaffDailyNoteLivePreview=updateStaffDailyNoteLivePreview;
  function resetStaffDailyHomeNoteInput(){const input=$("staffDailyNoteInput"),check=$("staffDailyNoteEnabled");if(input)input.value=DEFAULT_STAFF_DAILY_NOTE;if(check)check.checked=true;updateStaffDailyNoteLivePreview()}
  window.resetStaffDailyHomeNoteInput=resetStaffDailyHomeNoteInput;
  async function saveStaffDailyHomeNote(){const note=String($("staffDailyNoteInput")?.value||"").trim();const enabled=$("staffDailyNoteEnabled")?.checked!==false;if(enabled&&!note)return toast("Catatan tidak boleh kosong saat aktif",true);if(note.length>320)return toast("Catatan maksimal 320 karakter",true);const pin=await askPin("Simpan Catatan Home Staff & Harian?\nMasukkan PIN admin:");if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;setBusy(true);try{const payload={id:STAFF_DAILY_NOTE_DOC_ID,type:"staff_daily_home_note",note:note||DEFAULT_STAFF_DAILY_NOTE,enabled,updatedAt:serverTimestamp(),updatedAtMs:Date.now(),updatedBy:state.user.username,updatedByName:state.user.name||state.user.username};await setDoc(doc(db,"closings",STAFF_DAILY_NOTE_DOC_ID),payload,{merge:true});state.staffDailyHomeNote={...(state.staffDailyHomeNote||{}),...payload};if(enabled){await notifyStaffHomeNote(payload)}finishLocalWrite();toast("Catatan Home Staff & Harian disimpan")}catch(e){toast(e.message||"Gagal simpan catatan",true)}finally{setBusy(false)}}
  window.saveStaffDailyHomeNote=saveStaffDailyHomeNote;
  function renderStaffDailyHomeNoteControl(){const note=getStaffDailyHomeNoteText();const enabled=state.staffDailyHomeNote?.enabled!==false;const updatedBy=state.staffDailyHomeNote?.updatedByName||state.staffDailyHomeNote?.updatedBy||"-";const updated=formatConfigTime(state.staffDailyHomeNote?.updatedAtMs);return`<div class="card pad control-card-soft"><div class="row" style="justify-content:space-between;align-items:flex-start"><div class="grow"><div class="tiny"><i class="fas fa-house"></i> Catatan Home</div><div class="title" style="margin-top:4px">Catatan Home Staff & Harian</div><div class="meta">Tampil di Home aplikasi staff dan karyawan harian. Link otomatis bisa diklik.</div></div><label class="chip ${enabled?"ok":"bad"}" style="cursor:pointer"><input id="staffDailyNoteEnabled" type="checkbox" ${enabled?"checked":""} onchange="updateStaffDailyNoteLivePreview()" style="accent-color:var(--primary);margin-right:4px"> ${enabled?"Aktif":"Off"}</label></div><div class="sep"></div><div class="form"><textarea id="staffDailyNoteInput" class="input" maxlength="320" rows="4" placeholder="Tulis catatan atau tempel link update/download untuk staff dan karyawan harian." oninput="updateStaffDailyNoteLivePreview()">${esc(note)}</textarea><div class="row" style="justify-content:space-between;align-items:center"><div class="meta">Update: ${esc(updated)} - ${esc(updatedBy)}</div><span id="staffDailyNoteCount" class="chip">${String(note).length}/320</span></div><div><div class="tiny" style="margin-bottom:8px"><i class="fas fa-eye"></i> Preview Home</div><div id="staffDailyNotePreview" class="staff-note-preview ${enabled?"":"off"}">${enabled?renderControlNoteLinks(note):"Card catatan sedang nonaktif dan tidak tampil di Home staff/harian."}</div></div><div class="control-actions"><button class="btn" onclick="resetStaffDailyHomeNoteInput()"><i class="fas fa-rotate-left"></i> Default</button><button class="btn primary" onclick="saveStaffDailyHomeNote()"><i class="fas fa-paper-plane"></i> Update Status</button></div></div></div>`}
  function rismaAllowedUsers(){return[...new Set((state.rismaManualClosing?.allowedUsers||[]).map(cleanUser).filter(Boolean))]}
  function rismaEligibleUsers(){return realActiveUsers().filter(u=>String(u.role||"").toLowerCase()!=="admin"&&(isClosingAllowedWithoutAttendance(u)||hasAttendanceToday(u.username)))}
  function rismaSelectedTargetsFromDom(){const checked=[...document.querySelectorAll(".rismaManualTarget:checked")].map(el=>cleanUser(el.value)).filter(Boolean);return[...new Set(checked.length?checked:rismaAllowedUsers())]}
  function rismaTargetData(selectedUsers=null){const users=rismaEligibleUsers(),eligibleSet=new Set(users.map(u=>cleanUser(u.username))),allowed=new Set((selectedUsers||rismaAllowedUsers()).map(cleanUser).filter(u=>eligibleSet.has(u)));const selected=users.filter(u=>allowed.has(cleanUser(u.username))),closed=selected.filter(u=>todayClosingStatusForUser(u.username).closed),open=selected.filter(u=>!todayClosingStatusForUser(u.username).closed);return{users,eligibleSet,allowed,selected,closed,open}}
  function renderRismaManualClosingControl(){const data=rismaTargetData(),users=data.users,allowed=data.allowed,selectedCount=data.selected.length,closedCount=data.closed.length,openCount=data.open.length;const updatedBy=state.rismaManualClosing?.updatedByName||state.rismaManualClosing?.updatedBy||"-";const updated=formatConfigTime(state.rismaManualClosing?.updatedAtMs);const rows=users.map(u=>{const uname=cleanUser(u.username),checked=allowed.has(uname),st=todayClosingStatusForUser(uname),closed=st.closed;return`<label class="risma-target-row"><span class="grow"><div class="name">${esc(u.name||uname)}</div><div class="meta">@${esc(uname)} - ${isDaily(u)?"Harian":"Staff absen"}${closed?` - sudah closing ${st.lockedByGlobal?"global":"hari ini"}`:""}</div></span><span class="chip ${closed?"ok":"warn"}">${closed?"Sudah Closing":"Siap"}</span><input class="rismaManualTarget" type="checkbox" value="${esc(uname)}" ${checked?"checked":""} onchange="updateRismaClosingPreview()"></label>`}).join("")||`<div class="empty">Belum ada target valid. Yang muncul hanya staff yang sudah absen hari ini dan karyawan harian aktif.</div>`;return`<div class="card pad"><div class="row" style="justify-content:space-between;align-items:flex-start"><div class="grow"><div class="tiny"><i class="fas fa-user-check"></i> Closing Manual</div><div class="title" style="margin-top:4px">Arahan Closing untuk Risma</div><div class="meta">Pilih target untuk Risma. Sekarang admin juga bisa langsung closing target terpilih dari halaman ini.</div></div><span class="chip ok" id="rismaTargetBadge">${selectedCount} target</span></div><div class="sep"></div><div class="grid2 mb"><div class="risma-mini-stat"><div class="tiny">Dipilih Admin</div><b id="rismaSelectedCount">${selectedCount} user</b></div><div class="risma-mini-stat"><div class="tiny">Belum Closing</div><b id="rismaOpenCount" style="color:${openCount?"var(--warning)":"var(--success)"}">${openCount} user</b></div></div><div class="risma-mini-stat mb"><div class="tiny">Sudah Closing</div><b id="rismaClosedCount" style="color:${closedCount?"var(--success)":"var(--text-soft)"}">${closedCount} user</b><div class="meta">Kalau sudah closing dari admin, Risma tidak perlu closing ulang.</div></div><div class="risma-target-grid mb">${rows}</div><div class="meta mb">Update: ${esc(updated)} - ${esc(updatedBy)}</div><div class="grid2 mb"><button class="btn primary full" onclick="saveRismaManualClosingConfig()"><i class="fas fa-paper-plane"></i> Simpan Arahan</button><button class="btn green full" ${openCount?"":"disabled"} onclick="closeRismaManualTargetsNow()"><i class="fas fa-lock"></i> Closing Sekaligus</button></div><div class="meta" style="margin-top:8px">Catatan: closing sekaligus akan membuat data closing per user sesuai target yang dicentang. User yang sudah closing akan dilewati agar tidak double.</div></div>`}
  function updateRismaClosingPreview(){const data=rismaTargetData(rismaSelectedTargetsFromDom()),selectedCount=data.selected.length,closedCount=data.closed.length,openCount=data.open.length;if($("rismaTargetBadge"))$("rismaTargetBadge").textContent=`${selectedCount} target`;if($("rismaSelectedCount"))$("rismaSelectedCount").textContent=`${selectedCount} user`;if($("rismaOpenCount")){$("rismaOpenCount").textContent=`${openCount} user`;$('rismaOpenCount').style.color=openCount?"var(--warning)":"var(--success)"}if($("rismaClosedCount")){$("rismaClosedCount").textContent=`${closedCount} user`;$('rismaClosedCount').style.color=closedCount?"var(--success)":"var(--text-soft)"}}
  window.updateRismaClosingPreview=updateRismaClosingPreview;
  async function persistRismaManualClosingConfig(allowedUsers){allowedUsers=[...new Set((allowedUsers||[]).map(cleanUser).filter(Boolean))];const allowedNames={};allowedUsers.forEach(u=>{const found=userBy(u);allowedNames[u]=found?.name||found?.username||u});const payload={id:RISMA_MANUAL_CLOSING_DOC_ID,enabled:true,allowedUsers,allowedNames,updatedAt:serverTimestamp(),updatedAtMs:Date.now(),updatedBy:state.user.username,updatedByName:state.user.name||state.user.username,source:"admin_only",type:"closing_manual_config",dateKey:RISMA_MANUAL_CLOSING_DOC_ID,title:"Closing Manual Risma"};await setDoc(doc(db,RISMA_MANUAL_CLOSING_COLLECTION,RISMA_MANUAL_CLOSING_DOC_ID),payload,{merge:true});state.rismaManualClosing={...(state.rismaManualClosing||{}),...payload};return payload}
  async function saveRismaManualClosingConfig(){const allowedUsers=rismaSelectedTargetsFromDom();const pin=await askPin(`Simpan arahan closing Risma?\nTarget: ${allowedUsers.length} user\nMasukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;setBusy(true);try{await persistRismaManualClosingConfig(allowedUsers);finishLocalWrite();toast(allowedUsers.length?`Arahan closing Risma: ${allowedUsers.length} user`:"Arahan closing Risma dikosongkan")}catch(e){toast(e.message||"Gagal simpan arahan closing",true)}finally{setBusy(false)}}
  window.saveRismaManualClosingConfig=saveRismaManualClosingConfig;
  function buildRismaClosingPayload(targetUser,today,currentClosingTime,delay,built,deadlineSnapshot=getClosingDeadlineSnapshot()){const targetUsername=cleanUser(targetUser?.username),docId=getClosingDocId(today,targetUsername);return{id:docId,closed:true,scope:"user",user:targetUsername,name:targetUser?.name||targetUsername,dateKey:today,monthKey:monthKey(),closedAt:serverTimestamp(),closedAtMs:Date.now(),closedBy:state.user.username,closedByName:state.user.name,actualClosingTime:currentClosingTime,closingTime:currentClosingTime,manualClosingTime:currentClosingTime,canceled:false,canceledAtMs:null,editedAtMs:null,...deadlineSnapshot,delayMinutes:delay,bonusPerMinute:state.bonusSettings.closingBonusPerMinute,bonusPerMinuteByUser:built.bonusPerMinuteByUser,bonusPerUser:built.bonusPerUser,bonusByUser:built.bonusByUser,bonusLogicVersion:3,totalUsers:built.targetUsers.length,totalBonus:built.totalBonus,source:"admin_only_risma_manual",rismaManualClosing:true,rismaManualSourceDoc:RISMA_MANUAL_CLOSING_DOC_ID}}
  async function closeRismaManualTargetsNow(){const selectedUsers=rismaSelectedTargetsFromDom();if(!selectedUsers.length)return toast("Pilih minimal 1 target dulu",true);let data=rismaTargetData(selectedUsers);if(!data.open.length)return toast("Semua target terpilih sudah closing hari ini",true);const today=dateKey(),deadlineSnapshot=getClosingDeadlineSnapshot(),delay=closingDelayMinutes(now(),deadlineSnapshot),currentClosingTime=currentWibTimeLabel();let totalBonus=0,validCount=0;for(const u of data.open){const built=buildClosingBonusByUser(delay,cleanUser(u.username));if(built.targetUsers.length){validCount+=1;totalBonus+=Number(built.totalBonus||0)}}if(!validCount)return toast("Tidak ada target valid untuk diclosing",true);const pin=await askPin(`Closing sekaligus sesuai arahan Risma?\nDeadline: ${deadlineSnapshot.deadline}\nTarget dipilih: ${data.selected.length} user\nAkan diclosing sekarang: ${validCount} user\nSudah closing/dilewati: ${data.closed.length} user\nMasukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;if(!confirm(`Yakin closing SEKALIGUS ${validCount} target terpilih?\nJam closing: ${currentClosingTime} WIB\nDeadline: ${deadlineSnapshot.deadline}\nLewat deadline: ${delay} menit\nTotal bonus closing: ${rp(totalBonus)}\n\nUser yang sudah closing tidak akan dibuat ulang.`))return;setBusy(true);try{await persistRismaManualClosingConfig(selectedUsers);let success=0,skipped=0,finalBonus=0;for(const u of data.open){const username=cleanUser(u.username);if(todayClosingStatusForUser(username).closed){skipped++;continue}const built=buildClosingBonusByUser(delay,username);if(!built.targetUsers.length){skipped++;continue}const payload=buildRismaClosingPayload(u,today,currentClosingTime,delay,built,deadlineSnapshot);await setDoc(doc(db,"closings",payload.id),payload,{merge:true});localUpsert("closing",payload);success++;finalBonus+=Number(built.totalBonus||0)}finishLocalWrite();if(success)toast(`Closing ${success} target berhasil - ${rp(finalBonus)}${skipped?` - ${skipped} dilewati`:""}`);else toast("Tidak ada target baru yang diclosing",true)}catch(e){toast(e.message||"Gagal closing target Risma",true)}finally{setBusy(false)}}
  window.closeRismaManualTargetsNow=closeRismaManualTargetsNow;

  function renderControlPage(){return`<div class="wrap">${header("Catatan Staff","Catatan Home Staff & Harian")}<div class="control-stack">${renderCloudflareNotifyControl()}${renderTelegramNotifyControl()}${renderWaNotifyControl()}${renderStaffDailyHomeNoteControl()}</div></div>`}
  function renderRismaManualClosingShortcut(){const allowed=rismaAllowedUsers();const users=realActiveUsers().filter(u=>String(u.role||"").toLowerCase()!=="admin"&&(isDaily(u)||hasAttendanceToday(u.username)));const closedCount=users.filter(u=>allowed.includes(cleanUser(u.username))&&todayClosingStatusForUser(u.username).closed).length;const updated=formatConfigTime(state.rismaManualClosing?.updatedAtMs);return`<div class="card pad mb risma-shortcut-card" onclick="go('rismaClosing')" role="button" tabindex="0"><div class="row" style="justify-content:space-between;align-items:flex-start"><div class="grow"><div class="tiny"><i class="fas fa-route"></i> Arahan Closing</div><div class="title" style="margin-top:4px">Arahan Closing untuk Risma</div><div class="meta">Klik buka untuk masuk ke halaman khusus tujuan closing manual Risma.</div></div><span class="chip warn"><i class="fas fa-chevron-right"></i> Buka</span></div><div class="sep"></div><div class="grid2"><div><div class="tiny">Target dipilih</div><div class="amt num">${allowed.length} user</div></div><div><div class="tiny">Sudah closing</div><div class="amt num" style="color:${closedCount?"var(--success)":"var(--text-soft)"}">${closedCount} user</div></div></div><div class="meta" style="margin-top:10px">Update terakhir: ${esc(updated)}</div></div>`}
  renderRismaManualClosingShortcut=function(){const allowed=rismaAllowedUsers();const users=realActiveUsers().filter(u=>String(u.role||"").toLowerCase()!=="admin"&&(isClosingAllowedWithoutAttendance(u)||hasAttendanceToday(u.username)));const closedCount=users.filter(u=>allowed.includes(cleanUser(u.username))&&todayClosingStatusForUser(u.username).closed).length;const updated=formatConfigTime(state.rismaManualClosing?.updatedAtMs);return`<div class="card pad mb risma-shortcut-card" onclick="go('rismaClosing')" role="button" tabindex="0"><div class="row" style="justify-content:space-between;align-items:flex-start"><div class="grow"><div class="tiny"><i class="fas fa-route"></i> Arahan Closing</div><div class="title" style="margin-top:4px">Arahan Closing untuk Risma</div><div class="meta">Klik buka untuk masuk ke halaman khusus tujuan closing manual Risma.</div></div><span class="chip warn"><i class="fas fa-chevron-right"></i> Buka</span></div><div class="sep"></div><div class="grid2"><div><div class="tiny">Target dipilih</div><div class="amt num">${allowed.length} user</div></div><div><div class="tiny">Sudah closing</div><div class="amt num" style="color:${closedCount?"var(--success)":"var(--text-soft)"}">${closedCount} user</div></div></div><div class="meta" style="margin-top:10px">Update terakhir: ${esc(updated)}</div></div>`};
  function renderRismaManualClosingPage(){return`<div class="wrap">${header("Arahan Closing Risma","Halaman khusus tujuan closing manual")}<div class="control-stack">${renderRismaManualClosingControl()}</div></div>`}

  function renderHome(){
    const tToday=todayTx(),totalToday=tToday.reduce((sum,t)=>sum+adminSettledTxAmount(t),0),ded=financeDeductions(),cashFisik=Math.max(0,adminRoundRp(totalToday-ded.total));
    const monthRows=state.monthlyLoaded?visibleTx().filter(t=>String(t.monthKey||String(t.dateKey||"").slice(0,7))===monthKey()):[];
    const manualMonthRows=state.monthlyLoaded?visibleManual().filter(b=>!isBonusWithdrawalRow(b)&&rowMonthKey(b)===monthKey()):[];
    const withdrawalMonth=state.monthlyLoaded?bonusWithdrawnMonth(null,monthKey()):0;
    const totalMonth=monthRows.reduce((sum,t)=>sum+adminSettledTxAmount(t),0);
    const manualMonth=manualMonthRows.reduce((sum,b)=>sum+Number(b.amount||0),0);
    const bonusTrxMonth=monthRows.reduce((sum,t)=>sum+txBonusAmount(t),0);
    const closingMonth=state.monthlyLoaded?realActiveUsers().filter(isPayrollStaff).reduce((sum,u)=>sum+closingBonusMonthForUser(u.username,monthKey()),0):0;
    const totalBonusMonth=bonusTrxMonth+closingMonth+manualMonth;
    const sisaBonusMonth=Math.max(0,totalBonusMonth-withdrawalMonth);
    const monthBadge=state.monthlyLoaded?`<span class="monthly-status loaded"><i class="fas fa-check"></i> Bulanan loaded</span>`:`<span class="monthly-status light"><i class="fas fa-bolt"></i> Hemat read</span>`;
    const monthCard=state.monthlyLoaded?`<div class="card stat"><div class="tiny">Bulan Ini</div><div class="val num">${rp(totalMonth)}</div><div class="meta">${monthRows.length} trx - manual load</div></div>`:`<div class="card stat read-saver-card"><div class="tiny">Bulan Ini</div><div class="val num" style="font-size:16px">Manual</div><div class="read-saver-note">Tidak auto baca ribuan trx.</div></div>`;
    const monthlyBonusCard=state.monthlyLoaded?`<div class="card pad mb"><div class="row" style="justify-content:space-between"><div><div class="title">Ringkasan Bonus Bulanan</div><div class="meta">Data bulan ini dimuat manual - sudah termasuk transaksi, closing, manual, dan ambil bonus</div></div>${monthBadge}</div><div class="sep"></div><div class="grid2"><div><div class="tiny">Bonus Transaksi</div><div class="amt num">${rp(bonusTrxMonth)}</div></div><div><div class="tiny">Bonus Closing</div><div class="amt num">${rp(closingMonth)}</div></div><div><div class="tiny">Sudah Diambil</div><div class="amt num">${rp(withdrawalMonth)}</div></div><div><div class="tiny">Sisa Bonus</div><div class="amt num">${rp(sisaBonusMonth)}</div></div></div><div class="compact-load-row"><div class="meta">Total ${rp(totalBonusMonth)} - manual ${rp(manualMonth)}</div><button class="btn amber" onclick="loadMonthlyLite(true)"><i class="fas fa-rotate"></i> Reload Bulanan</button></div></div>`:`<div class="card pad mb read-saver-card"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="title">Ringkasan Bulanan</div><div class="meta">Mode ultra hemat: data bulan ini tidak otomatis dibaca</div></div>${monthBadge}</div><div class="read-saver-note">Klik tombol ini hanya saat butuh laporan bulan ini. Perkiraan read: sesuai jumlah transaksi + absen bulan berjalan.</div><div class="compact-load-row"><span class="chip warn"><i class="fas fa-database"></i> Manual</span><button class="btn amber" onclick="loadMonthlyLite(false)"><i class="fas fa-cloud-arrow-down"></i> Load Bulanan</button></div></div>`;
  return`<div class="wrap">${header("Panel Admin",`${esc(state.user.name)} - ${dateKey()} - refresh hemat hari ini`)}${renderAdminPendingBonusAlert()}<div class="hero mb"><div class="tiny">Cash Fisik Hari Ini</div><div class="val num">${rp(cashFisik)}</div><div class="meta">Pendapatan ${rp(totalToday)} - ${tToday.length} transaksi hari ini</div></div><div class="grid2 mb">${monthCard}<div class="card stat"><div class="tiny">Pendapatan Hari Ini</div><div class="val num">${rp(totalToday)}</div><div class="meta">${tToday.length} trx</div></div></div>${adminDigiflazzBalanceCard()}${dailyBonusCard()}${adminCashierShortcutCard()}<div class="grid3 mb"><div class="card stat"><div class="tiny">Oprasional</div><div class="val num">${rp(ded.ops)}</div></div><div class="card stat"><div class="tiny">QRIS</div><div class="val num">${rp(ded.qris)}</div></div><div class="card stat"><div class="tiny">Tabungan</div><div class="val num">${rp(ded.tabungan)}</div></div></div>${monthlyBonusCard}</div>`}
  const ADMIN_PPOB_MENU_ITEMS=[
    {key:'pulsa',label:'Pulsa'},
    {key:'data',label:'Paket Data'},
    {key:'pln',label:'Token PLN'},
    {key:'emoney',label:'E-Money'}
  ];
  const ADMIN_ZIDSTORE_MENU_ITEMS=[
    {key:'akrab',label:'XL/AXIS Akrab'},
    {key:'pulsa',label:'Pulsa'},
    {key:'data',label:'Paket Data'},
    {key:'emoney',label:'E-Money'},
    {key:'digital',label:'Game & Digital'},
    {key:'lainnya',label:'Lainnya'}
  ];
  function normalizeAdminVisibleMenus(raw,items){
    const out={};
    items.forEach(it=>{
      out[it.key]=!(raw&&typeof raw==='object'&&raw[it.key]===false);
    });
    return out;
  }
  function adminZidStoreBalanceCard(forceOpen = false){
    const cached = state.zidstoreBalance;
    const deposit = cached?.deposit !== undefined ? Number(cached.deposit) : 0;
    const timeStr = cached?.updatedAtMs ? new Date(cached.updatedAtMs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "Belum cek";
    const uname = String(cached?.username || "ZidStore").trim();
    const zidMenuMap = normalizeAdminVisibleMenus(state.zidstoreSettings?.visibleMenus, ADMIN_ZIDSTORE_MENU_ITEMS);
    const zidMenuOn = ADMIN_ZIDSTORE_MENU_ITEMS.filter(it => zidMenuMap[it.key]).length;
    const isOpen = forceOpen || Boolean(state.adminHomeCardOpen?.zid);
    if (!isOpen) {
      return `<div class="card pad mb" onclick="toggleAdminHomeCard('zid')" style="background:#eef2ff;border:1.5px solid #a5b4fc;border-radius:16px;margin:8px 0;padding:10px 13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;"><div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;"><div style="width:34px;height:34px;border-radius:10px;background:#4f46e5;color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="fas fa-store" style="font-size:15px;"></i></div><div style="min-width:0;flex:1;"><div style="font-size:9.5px;color:#312e81;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;">SALDO ZIDSTORE (PPOB &amp; AKRAB)</div><div class="val num" style="font-size:15px;font-weight:900;color:#3730a3;line-height:1.15;margin-top:1px;">${rp(deposit)}</div></div></div><span class="chip" style="background:#fff;border:1px solid #a5b4fc;color:#4f46e5;font-size:10px;font-weight:800;padding:4px 9px;display:inline-flex;align-items:center;gap:4px;flex-shrink:0;">Buka <i class="fas fa-chevron-down"></i></span></div>`;
    }
    const toggleAttr = forceOpen ? "" : ` onclick="toggleAdminHomeCard('zid')" style="display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;"`;
    const headStyle = forceOpen ? ` style="display:flex;align-items:center;justify-content:space-between;gap:10px;"` : toggleAttr;
    const closePill = forceOpen ? "" : `<span class="chip" style="background:#fff;border:1px solid #a5b4fc;color:#4f46e5;font-size:9.5px;font-weight:800;padding:3px 7px;display:inline-flex;align-items:center;gap:4px;">Tutup <i class="fas fa-chevron-up"></i></span>`;
    return `<div class="card pad mb" style="background:#eef2ff;border:1.5px solid #a5b4fc;border-radius:18px;margin:${forceOpen ? "0" : "8px 0"};padding:12px 13px;"><div${headStyle}><div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;"><div style="width:40px;height:40px;border-radius:12px;background:#4f46e5;color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 3px 8px rgba(79,70,229,0.28);"><i class="fas fa-store" style="font-size:17px;"></i></div><div style="min-width:0;flex:1;"><div style="font-size:10px;color:#312e81;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;">SALDO ZIDSTORE (PPOB &amp; AKRAB)</div><div class="val num" id="homeZidBalance" style="font-size:20px;font-weight:900;color:#3730a3;line-height:1.15;margin-top:2px;">${rp(deposit)}</div><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:3px;font-size:10px;"><span id="homeZidTime" style="color:#4f46e5;font-weight:600;">Update: ${timeStr}</span><span style="color:#a5b4fc;">&bull;</span><span style="font-weight:800;color:#312e81;font-family:monospace;">@${esc(uname)}</span></div></div></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;flex-shrink:0;">${closePill}<button id="btnCheckHomeZid" type="button" class="btn" style="background:#4f46e5;color:#fff;border-radius:11px;font-weight:800;font-size:11px;padding:7px 10px;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;" onclick="event.stopPropagation(); fetchZidStoreBalance()"><i class="fas fa-rotate"></i> Cek Saldo</button></div></div><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:10px;padding-top:9px;border-top:1px dashed #a5b4fc;"><button type="button" class="btn" style="background:#fff;border:1px solid #a5b4fc;color:#4f46e5;border-radius:10px;font-weight:800;font-size:10.5px;padding:7px 4px;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;" onclick="event.stopPropagation(); openZidStoreAccessModal()"><i class="fas fa-key"></i> Akses</button><button type="button" class="btn" style="background:#e0e7ff;border:1px solid #818cf8;color:#3730a3;border-radius:10px;font-weight:800;font-size:10.5px;padding:7px 4px;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;" onclick="event.stopPropagation(); openDigitalMenuModal('zidstore')"><i class="fas fa-sliders"></i> Menu (${zidMenuOn}/${ADMIN_ZIDSTORE_MENU_ITEMS.length})</button><button type="button" class="btn" style="background:#fff;border:1px solid #a5b4fc;color:#312e81;border-radius:10px;font-weight:800;font-size:10.5px;padding:7px 4px;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;" onclick="event.stopPropagation(); openZidStorePriceModal()"><i class="fas fa-tags"></i> Harga</button></div></div>`;
  }
  let homeDigiIpsExpanded = false;
  function parseDigiIpTokens(rawIp) {
    return [...new Set(String(rawIp || "").split(",").map(x => x.trim()).filter(x => x && x !== "-"))];
  }
  function formatCompactDigiIpLabel(rawIp) {
    const list = parseDigiIpTokens(rawIp);
    if (!list.length) return "-";
    if (list.length <= 2) return list.join(", ");
    return `${list[0]}, ${list[1]} (+${list.length - 2} IP)`;
  }
  function renderHomeDigiIpChipsHtml(rawIp) {
    const list = parseDigiIpTokens(rawIp);
    if (!list.length) {
      return `<span style="font-size:10px;font-weight:700;color:#64748b;display:inline-flex;align-items:center;gap:4px;"><i class="fas fa-network-wired" style="color:#1d4ed8;"></i> Belum diset</span>`;
    }
    const maxPreview = 2;
    const shown = homeDigiIpsExpanded ? list : list.slice(0, maxPreview);
    const hiddenCount = list.length - shown.length;
    const pillStyle = "display:inline-flex;align-items:center;gap:4px;font-size:10px;font-weight:800;font-family:monospace;color:#1d4ed8;background:#fff;border:1px solid #bfdbfe;border-radius:7px;padding:2px 7px;line-height:1.3;max-width:100%;overflow-wrap:anywhere;";
    const pills = shown.map((ip, idx) =>
      `<span style="${pillStyle}">${idx === 0 ? '<i class="fas fa-network-wired" style="font-size:9px;color:#2563eb;flex-shrink:0;"></i>' : ''}<span>${esc(ip)}</span></span>`
    ).join("");
    const toggleBtn = list.length > maxPreview
      ? `<button type="button" onclick="event.stopPropagation(); toggleHomeDigiIpExpand()" style="font-size:10px;font-weight:800;color:#065f46;background:#dcfce7;border:1px solid #86efac;border-radius:7px;padding:2px 7px;cursor:pointer;line-height:1.3;">${homeDigiIpsExpanded ? 'Ringkas' : `+${hiddenCount} IP`}</button>`
      : "";
    return pills + toggleBtn;
  }
  window.toggleHomeDigiIpExpand = () => {
    homeDigiIpsExpanded = !homeDigiIpsExpanded;
    const el = $("homeDigiIp");
    if (el) {
      el.innerHTML = renderHomeDigiIpChipsHtml(state.ppobSettings?.ppobPublicIp || "");
    } else {
      render();
    }
  };

  function adminDigiflazzBalanceCard(forceOpen = false){
    const cached = state.digiflazzBalance;
    const deposit = cached?.deposit !== undefined ? Number(cached.deposit) : 195299;
    const timeStr = cached?.updatedAtMs ? new Date(cached.updatedAtMs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "Baru saja";
    const activeIp = String(state.ppobSettings?.ppobPublicIp || "-").trim();
    const ppobMenuMap = normalizeAdminVisibleMenus(state.ppobSettings?.visibleMenus, ADMIN_PPOB_MENU_ITEMS);
    const ppobMenuOn = ADMIN_PPOB_MENU_ITEMS.filter(it => ppobMenuMap[it.key]).length;
    const isOpen = forceOpen || Boolean(state.adminHomeCardOpen?.digi);
    if (!isOpen) {
      return `<div class="card pad mb" onclick="toggleAdminHomeCard('digi')" style="background:#ecfdf5;border:1.5px solid #86efac;border-radius:16px;margin:8px 0;padding:10px 13px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;"><div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;"><div style="width:34px;height:34px;border-radius:10px;background:#059669;color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="fas fa-wallet" style="font-size:15px;"></i></div><div style="min-width:0;flex:1;"><div style="font-size:9.5px;color:#065f46;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;">SALDO DIGIFLAZZ (PPOB)</div><div class="val num" style="font-size:15px;font-weight:900;color:#047857;line-height:1.15;margin-top:1px;">${rp(deposit)}</div></div></div><span class="chip" style="background:#fff;border:1px solid #86efac;color:#059669;font-size:10px;font-weight:800;padding:4px 9px;display:inline-flex;align-items:center;gap:4px;flex-shrink:0;">Buka <i class="fas fa-chevron-down"></i></span></div>`;
    }
    const headAttr = forceOpen ? ` style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;"` : ` onclick="toggleAdminHomeCard('digi')" style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;cursor:pointer;"`;
    const closePill = forceOpen ? "" : `<span class="chip" style="background:#fff;border:1px solid #86efac;color:#059669;font-size:9.5px;font-weight:800;padding:3px 7px;display:inline-flex;align-items:center;gap:4px;">Tutup <i class="fas fa-chevron-up"></i></span>`;
    return `<div class="card pad mb" style="background:#ecfdf5;border:1.5px solid #86efac;border-radius:18px;margin:${forceOpen ? "0" : "8px 0"};padding:12px 13px;"><div${headAttr}><div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;"><div style="width:40px;height:40px;border-radius:12px;background:#059669;color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 3px 8px rgba(5,150,105,0.28);"><i class="fas fa-wallet" style="font-size:18px;"></i></div><div style="min-width:0;flex:1;"><div style="font-size:10px;color:#065f46;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;">SALDO DIGIFLAZZ (PPOB)</div><div class="val num" id="homeDigiBalance" style="font-size:20px;font-weight:900;color:#047857;line-height:1.15;margin-top:2px;">${rp(deposit)}</div><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:3px;font-size:10px;"><span id="homeDigiTime" style="color:#059669;font-weight:600;">Update: ${timeStr}</span></div></div></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;flex-shrink:0;">${closePill}<button id="btnCheckHomeDigi" type="button" class="btn" style="background:#059669;color:#fff;border-radius:11px;font-weight:800;font-size:11px;padding:7px 10px;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;" onclick="event.stopPropagation(); fetchDigiflazzBalance()"><i class="fas fa-rotate"></i> Cek Saldo</button></div></div><div id="homeDigiIp" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-top:8px;">${renderHomeDigiIpChipsHtml(activeIp)}</div><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:9px;padding-top:9px;border-top:1px dashed #86efac;"><button type="button" class="btn" style="background:#fff;border:1px solid #86efac;color:#059669;border-radius:10px;font-weight:800;font-size:11px;padding:7px 4px;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;" onclick="event.stopPropagation(); openPpobAccessModal()"><i class="fas fa-bolt"></i> Akses</button><button type="button" class="btn" style="background:#dcfce7;border:1px solid #4ade80;color:#065f46;border-radius:10px;font-weight:800;font-size:11px;padding:7px 4px;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;" onclick="event.stopPropagation(); openDigitalMenuModal('ppob')"><i class="fas fa-sliders"></i> Menu (${ppobMenuOn}/${ADMIN_PPOB_MENU_ITEMS.length})</button><button type="button" class="btn" style="background:#fff;border:1px solid #86efac;color:#065f46;border-radius:10px;font-weight:800;font-size:11px;padding:7px 4px;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;" onclick="event.stopPropagation(); openPpobPriceModal()"><i class="fas fa-tags"></i> Harga</button><button type="button" class="btn" style="background:#eff6ff;border:1px solid #93c5fd;color:#1d4ed8;border-radius:10px;font-weight:800;font-size:11px;padding:7px 4px;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;" onclick="event.stopPropagation(); openPpobIpModal()"><i class="fas fa-network-wired"></i> Setting IP</button></div></div>`;
  }
  function renderPpobPage(){
    const digiCard=(typeof adminDigiflazzBalanceCard==='function')?adminDigiflazzBalanceCard(true):'';
    const zidCard=(typeof adminZidStoreBalanceCard==='function')?adminZidStoreBalanceCard(true):'';
    return `<div class="wrap">${header("PPOB","Digiflazz & ZidStore")}<div style="display:flex;flex-direction:column;gap:10px;">${digiCard}${zidCard}</div></div>`;
  }

  /* === ORDER INSTAN (BITESHIP) - ADMIN ONLY === */
  state.instantOrders = Array.isArray(state.instantOrders) ? state.instantOrders : [];
  state.instantOrderSettings = state.instantOrderSettings || null;
  state.instantOrderConfigured = Boolean(state.instantOrderConfigured);
  state.instantOrderMode = state.instantOrderMode || '';
  state.instantOrderFilter = state.instantOrderFilter || 'all';
  state.instantOrderLoadedAt = state.instantOrderLoadedAt || 0;
  state.instantOrderLoading = false;
  state.instantOrderError = '';
  let instantOrderDraft = null;

  async function instantOrderApi(path, opts = {}) {
    const token = getAdminSessionToken();
    if (!token) throw new Error('Sesi login tidak ditemukan, silakan login ulang.');
    const method = opts.method || 'GET';
    const res = await fetch(`${ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}${path}`, {
      method,
      headers: adminAuthHeaders(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || (data && data.ok === false)) {
      if (res.status === 401 && /sesi/i.test(String(data?.error || ''))) {
        toast('Sesi berakhir, silakan login ulang', true);
        if (typeof logout === 'function') logout();
      }
      throw new Error(String(data?.error || `Gagal terhubung ke server (${res.status})`));
    }
    return data || {};
  }

  function instantOrderActiveCount() {
    const doneOrClosed = new Set(['delivered', 'cancelled', 'returned', 'disposed', 'draft']);
    return (Array.isArray(state.instantOrders) ? state.instantOrders : []).filter((o) => {
      if (!o || o.archived) return false;
      const st = String(o.courierStatus || 'draft').toLowerCase();
      return !doneOrClosed.has(st);
    }).length;
  }

  function instantOrderStatusMeta(status) {
    const s = String(status || 'draft').toLowerCase();
    if (s === 'delivered') return { label: 'SELESAI', cls: 'ok', icon: 'fa-check-circle' };
    if (s === 'dropping_off' || s === 'picked' || s === 'in_transit') return { label: 'DIANTAR', cls: 'info', icon: 'fa-motorcycle' };
    if (s === 'picking_up' || s === 'allocated') return { label: 'MENUJU TOKO', cls: 'info', icon: 'fa-person-biking' };
    if (s === 'confirmed' || s === 'scheduled') return { label: 'CARI DRIVER', cls: 'warn', icon: 'fa-clock' };
    if (s === 'cancelled' || s === 'rejected' || s === 'returned' || s === 'disposed') return { label: 'BATAL', cls: 'bad', icon: 'fa-xmark' };
    return { label: 'DRAFT', cls: 'neutral', icon: 'fa-file-lines' };
  }

  function instantOrderTimeLabel(ms) {
    const t = Number(ms || 0);
    if (!t) return '-';
    const d = new Date(t);
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }) + ' ' +
      d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':');
  }

  async function copyInstantText(text, successMsg = 'Teks disalin') {
    const val = String(text || '');
    if (!val) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
        return toast(successMsg);
      }
    } catch (_) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast(successMsg);
    } catch (_) {
      toast('Gagal menyalin teks', true);
    }
  }

  function formatInstantCourierLabel(company, serviceName, courierName) {
    const comp = String(company || '').toLowerCase().trim();
    const svc = String(serviceName || '').trim();
    const brandMap = {
      grab: 'Grab',
      gojek: 'GoSend',
      gosend: 'GoSend',
      lalamove: 'Lalamove',
      paxel: 'Paxel',
      borzo: 'Borzo',
      sicepat: 'SiCepat',
      jne: 'JNE',
      jnt: 'J&T',
    };
    const brand = brandMap[comp] || String(courierName || comp || '').trim();
    if (!svc) return brand || 'Kurir Instan';
    if (!brand) return svc;
    const svcLow = svc.toLowerCase();
    const brandLow = brand.toLowerCase();
    if (svcLow.includes(brandLow) || (comp === 'gojek' && svcLow.includes('gojek'))) return svc;
    return `${brand} ${svc}`;
  }

  let __leafletLoadPromise = null;
  function loadLeafletLazy() {
    if (window.L && typeof window.L.map === 'function') return Promise.resolve(window.L);
    if (__leafletLoadPromise) return __leafletLoadPromise;
    __leafletLoadPromise = new Promise((resolve, reject) => {
      if (!document.getElementById('rockyLeafletCss')) {
        const link = document.createElement('link');
        link.id = 'rockyLeafletCss';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }
      const existingScript = document.getElementById('rockyLeafletJs');
      if (existingScript) {
        existingScript.addEventListener('load', () => resolve(window.L));
        existingScript.addEventListener('error', () => { __leafletLoadPromise = null; reject(new Error('Gagal memuat peta')); });
        return;
      }
      const script = document.createElement('script');
      script.id = 'rockyLeafletJs';
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.async = true;
      script.onload = () => {
        if (window.L) resolve(window.L);
        else { __leafletLoadPromise = null; reject(new Error('Peta tidak siap')); }
      };
      script.onerror = () => { __leafletLoadPromise = null; reject(new Error('Gagal memuat library peta (cek internet)')); };
      document.head.appendChild(script);
    });
    return __leafletLoadPromise;
  }

  // Mapbox dipakai hanya untuk peta + pin koordinat. Alamat lengkap (gang, nomor
  // rumah, RT/RW, patokan) tetap diisi manual di form dan tidak ditimpa hasil peta.
  // Token publik (pk.) diambil dari Edge Function; mapbox-config.js hanya override lokal opsional.
  let __ioMapboxTokenCache = '';
  let __ioMapboxTokenPromise = null;
  function ioMapboxToken() {
    const t = String(window.ROCKY_MAPBOX_PUBLIC_TOKEN || __ioMapboxTokenCache || '').trim();
    return t.startsWith('pk.') ? t : '';
  }
  // Token tiles diambil dari Edge Function (secret), bukan file config di repo.
  async function ensureIoMapboxToken() {
    const local = ioMapboxToken();
    if (local) return local;
    if (__ioMapboxTokenPromise) return __ioMapboxTokenPromise;
    __ioMapboxTokenPromise = (async () => {
      try {
        const r = await instantOrderApi('/instant-order-mapbox-token', { method: 'POST', body: {} });
        const t = String(r?.token || '').trim();
        if (t.startsWith('pk.')) __ioMapboxTokenCache = t;
      } catch (_) {}
      return ioMapboxToken();
    })();
    return __ioMapboxTokenPromise;
  }
  let __mapboxLoadPromise = null;
  function loadMapboxLazy() {
    if (window.mapboxgl && typeof window.mapboxgl.Map === 'function') return Promise.resolve(window.mapboxgl);
    if (__mapboxLoadPromise) return __mapboxLoadPromise;
    __mapboxLoadPromise = new Promise((resolve, reject) => {
      if (!document.getElementById('rockyMapboxCss')) {
        const link = document.createElement('link');
        link.id = 'rockyMapboxCss';
        link.rel = 'stylesheet';
        link.href = 'https://api.mapbox.com/mapbox-gl-js/v3.9.4/mapbox-gl.css';
        document.head.appendChild(link);
      }
      const script = document.createElement('script');
      script.id = 'rockyMapboxJs';
      script.src = 'https://api.mapbox.com/mapbox-gl-js/v3.9.4/mapbox-gl.js';
      script.async = true;
      script.onload = () => {
        if (window.mapboxgl) resolve(window.mapboxgl);
        else { __mapboxLoadPromise = null; reject(new Error('Peta Mapbox belum siap')); }
      };
      script.onerror = () => { __mapboxLoadPromise = null; reject(new Error('Gagal memuat Mapbox (cek internet)')); };
      document.head.appendChild(script);
    });
    return __mapboxLoadPromise;
  }

  let ioMapState = { map: null, engine: '', target: 'order', lat: -6.786168, lng: 106.780918, address: '', timer: null, seq: 0 };

  window.closeInstantMapPicker = function() {
    if (ioMapState.timer) { clearTimeout(ioMapState.timer); ioMapState.timer = null; }
    if (ioMapState.map) { try { ioMapState.map.remove(); } catch (_) {} ioMapState.map = null; ioMapState.engine = ''; }
    document.getElementById('ioMapOverlay')?.remove();
  };

  // Geocoding lewat Edge Function (token di Supabase secret); pk browser hanya untuk tiles peta.
  async function ioProxyGeocode(body) {
    if (window.__ioProxyGeocodeEnabled === false) return null;
    try {
      const r = await instantOrderApi('/instant-order-search-places', { method: 'POST', body });
      if (r?.configured === false) { window.__ioProxyGeocodeEnabled = false; return null; }
      if (Array.isArray(r?.places)) return r;
    } catch (_) {}
    return null;
  }

  async function reverseGeocodeIoMap(lat, lng) {
    const seq = ++ioMapState.seq;
    const addrEl = document.getElementById('ioMapAddr');
    const coordEl = document.getElementById('ioMapCoord');
    if (coordEl) coordEl.textContent = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    if (addrEl) addrEl.textContent = 'Mencari nama alamat...';
    try {
      let disp = '';
      const prox = await ioProxyGeocode({ reverse: true, lat, lng });
      if (seq !== ioMapState.seq) return;
      disp = String(prox?.address || prox?.places?.[0]?.display_name || '').trim();
      const token = await ensureIoMapboxToken();
      if (!disp && token) {
        const res = await fetch(`https://api.mapbox.com/search/geocode/v6/reverse?longitude=${encodeURIComponent(lng)}&latitude=${encodeURIComponent(lat)}&language=id&access_token=${encodeURIComponent(token)}`);
        if (seq !== ioMapState.seq) return;
        const data = await res.json().catch(() => null);
        disp = String(data?.features?.[0]?.properties?.full_address || data?.features?.[0]?.properties?.name || '').trim();
      }
      if (!disp) {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=id&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
        const res = await fetch(url);
        if (seq !== ioMapState.seq) return;
        const data = await res.json().catch(() => null);
        disp = String(data?.display_name || '').trim();
      }
      ioMapState.address = disp;
      if (addrEl) addrEl.textContent = disp || 'Titik dipilih (tambahkan patokan manual)';
    } catch (_) {
      if (seq !== ioMapState.seq) return;
      ioMapState.address = '';
      if (addrEl) addrEl.textContent = 'Koordinat siap dipakai (isi alamat/patokan manual)';
    }
  }

  window.searchInstantMapPlace = async function() {
    const q = String(document.getElementById('ioMapSearch')?.value || '').trim();
    const box = document.getElementById('ioMapResults');
    if (!box) return;
    if (!q) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="io-map-res-empty">Mencari lokasi...</div>';
    try {
      let rows = [];
      const prox = await ioProxyGeocode({ query: q, lat: ioMapState.lat, lng: ioMapState.lng });
      if (prox?.places?.length) rows = prox.places;
      const token = await ensureIoMapboxToken();
      if (!rows.length && token) {
        const res = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(q)}&country=id&language=id&limit=5&proximity=${encodeURIComponent(ioMapState.lng + ',' + ioMapState.lat)}&access_token=${encodeURIComponent(token)}`);
        const data = await res.json().catch(() => null);
        rows = (Array.isArray(data?.features) ? data.features : []).map((f) => ({
          lat: f?.properties?.coordinates?.latitude ?? f?.geometry?.coordinates?.[1],
          lon: f?.properties?.coordinates?.longitude ?? f?.geometry?.coordinates?.[0],
          display_name: f?.properties?.full_address || f?.properties?.name || '',
        })).filter((r) => Number.isFinite(Number(r.lat)) && Number.isFinite(Number(r.lon)));
      }
      if (!rows.length) {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=id&viewbox=106.55,-7.05,107.05,-6.55&limit=5&accept-language=id&q=${encodeURIComponent(q)}`;
        const res = await fetch(url);
        rows = await res.json().catch(() => []);
      }
      if (!Array.isArray(rows) || !rows.length) {
        box.innerHTML = '<div class="io-map-res-empty">Lokasi tidak ditemukan — coba geser peta manual.</div>';
        return;
      }
      box.innerHTML = rows.map((r) => {
        const lat = Number(r.lat);
        const lng = Number(r.lon);
        const label = String(r.display_name || '').trim();
        return `<button type="button" class="io-map-res-item" onclick="panInstantMapTo(${lat},${lng})">${esc(label)}</button>`;
      }).join('');
    } catch (_) {
      box.innerHTML = '<div class="io-map-res-empty">Gagal mencari lokasi. Geser peta manual saja.</div>';
    }
  };

  window.panInstantMapTo = function(lat, lng) {
    const box = document.getElementById('ioMapResults');
    if (box) box.innerHTML = '';
    if (!ioMapState.map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (ioMapState.engine === 'mapbox') ioMapState.map.flyTo({ center: [lng, lat], zoom: 17 });
    else ioMapState.map.setView([lat, lng], 17);
  };

  window.useInstantMapGps = function() {
    if (!navigator.geolocation) return toast('GPS tidak tersedia di perangkat ini', true);
    toast('Mengambil lokasi GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => window.panInstantMapTo(pos.coords.latitude, pos.coords.longitude),
      () => toast('GPS gagal / izin lokasi ditolak', true),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  };

  let ioDestSuggestTimer = null;
  let ioDestSuggestSeq = 0;

  window.closeInstantDestSheet = function() {
    if (ioDestSuggestTimer) { clearTimeout(ioDestSuggestTimer); ioDestSuggestTimer = null; }
    document.getElementById('ioDestSheetOverlay')?.remove();
  };

  const IO_OLC_ALPHA = '23456789CFGHJMPQRVWX';
  function ioDecodePlusCode(raw, refLat = -6.786168, refLng = 106.780918) {
    const m = String(raw || '').toUpperCase().match(/\b([23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3})\b/);
    if (!m) return null;
    let code = m[1];
    const plusIdx = code.indexOf('+');
    if (plusIdx < 8) {
      const padLen = 8 - plusIdx;
      let a = Math.min(90, Math.max(-90, Number(refLat))) + 90;
      let o = ((Number(refLng) + 180) % 360 + 360) % 360;
      let pref = '';
      let pStep = 20;
      for (let i = 0; i < 4; i++) {
        const dLat = Math.floor(a / pStep);
        const dLng = Math.floor(o / pStep);
        a -= dLat * pStep;
        o -= dLng * pStep;
        pref += IO_OLC_ALPHA[dLat] + IO_OLC_ALPHA[dLng];
        pStep /= 20;
      }
      code = pref.slice(0, padLen) + code;
    }
    const clean = code.replace('+', '');
    let lat = 0, lng = 0, step = 20, latRes = 20, lngRes = 20;
    for (let i = 0; i < Math.min(10, clean.length); i += 2) {
      const la = IO_OLC_ALPHA.indexOf(clean[i]);
      const lo = IO_OLC_ALPHA.indexOf(clean[i + 1]);
      if (la < 0 || lo < 0) return null;
      lat += la * step;
      lng += lo * step;
      latRes = step;
      lngRes = step;
      step /= 20;
    }
    if (clean.length > 10) {
      const g = IO_OLC_ALPHA.indexOf(clean[10]);
      if (g < 0) return null;
      lat += Math.floor(g / 4) * (latRes / 5);
      lng += (g % 4) * (lngRes / 4);
      latRes /= 5;
      lngRes /= 4;
    }
    lat = lat - 90 + latRes / 2;
    lng = lng - 180 + lngRes / 2;
    if (plusIdx < 8) {
      const resArea = Math.pow(20, 2 - Math.floor(plusIdx / 2));
      const half = resArea / 2;
      if (lat + half < refLat && lat + resArea <= 90) lat += resArea;
      else if (lat - half > refLat && lat - resArea >= -90) lat -= resArea;
      if (lng + half < refLng) lng += resArea;
      else if (lng - half > refLng) lng -= resArea;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { code: m[1], fullCode: code, lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
  }

  function ioHaversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function ioFmtDist(km) {
    if (!Number.isFinite(km)) return '';
    if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 10) * 10)} m`;
    return `${km.toFixed(1).replace('.', ',')} km`;
  }

  const IO_SPLIT_PREFIXES = ['babakan', 'bojong', 'pondok', 'kebon', 'kampung', 'gunung', 'pasir', 'tanjung', 'telaga', 'sumber', 'karang', 'mekar', 'bantar', 'warung', 'sindang', 'parung', 'taman', 'suka', 'rawa', 'pulo', 'lebak'];
  const IO_SPLIT_SUFFIXES = ['pari', 'kerta', 'kaso', 'laya', 'kuda', 'panjang', 'wangi', 'giri', 'raja', 'agung', 'jaya', 'mulya', 'sari', 'baru', 'indah', 'utara', 'selatan', 'timur', 'barat', 'tengah', 'hilir', 'ilir', 'kidul', 'kulon', 'wetan', 'manis', 'asih', 'maju', 'bakti', 'harja', 'nagara', 'salam', 'karya', 'murni'];
  function ioSplitCompoundWord(word) {
    const w = String(word || '').toLowerCase().trim();
    if (w.length < 9 || /\s/.test(w)) return '';
    for (const p of IO_SPLIT_PREFIXES) {
      if (w.startsWith(p) && w.length - p.length >= 3) return `${p} ${w.slice(p.length)}`;
    }
    for (const s of IO_SPLIT_SUFFIXES) {
      if (w.endsWith(s) && w.length - s.length >= 4) return `${w.slice(0, -s.length)} ${s}`;
    }
    return '';
  }

  function ioIsCoordOrUrl(raw) {
    const q = String(raw || '').trim();
    return /https?:\/\/|maps\.google|goo\.gl|maps\.app\.goo\.gl/i.test(q) || /^\s*-?\d{1,2}\.\d+\s*[,;\s]\s*\d{2,3}\.\d+\s*$/.test(q);
  }

  function ioParseSmartIndoAddress(raw, refLat = -6.786168, refLng = 106.780918) {
    const text = String(raw || '').replace(/\s+/g, ' ').trim();
    const plusCode = ioDecodePlusCode(text, refLat, refLng);
    let mainAddress = text;
    let patokan = '';
    const patMatch = text.match(/\b(?:patokan|catatan(?:\s+driver|\s+kurir)?|ancer[-\s]?ancer|ket(?:erangan)?)\s*[:\-]\s*(.+)$/i);
    if (patMatch) {
      patokan = patMatch[1].trim().replace(/^[,.;\s]+/, '');
      mainAddress = text.slice(0, patMatch.index).trim().replace(/[,.;\s]+$/, '');
    }
    const isLongAddress = Boolean(patokan) || mainAddress.length >= 32 || (/,|\brt\b|\brw\b|\bkp\.?\b|\bdesa\b|\bkec\.?\b|\bkel\.?\b/i.test(mainAddress));

    const cleanPart = (s) => String(s || '')
      .replace(/\brt\s*\.?\s*\d{1,3}\s*(?:\/\s*rw\s*\.?\s*\d{1,3})?/gi, ' ')
      .replace(/\brw\s*\.?\s*\d{1,3}/gi, ' ')
      .replace(/\b(?:no|nomor|blok|gang|gg|lt|lantai)\.?\s*[a-z0-9\/-]+/gi, ' ')
      .replace(/\b(?:kp|kampung|ds|desa|kel|kelurahan|kec|kecamatan|kab|kabupaten|kota|prov|provinsi|dusun|jl|jln|jalan)\.?\s*/gi, ' ')
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const desaMatch = mainAddress.match(/\b(?:desa|ds\.?|kelurahan|kel\.?)\s+([a-zA-Z\s]{3,28}?)(?=[,;.]|\bkec|\bkab|\bkota|\bprov|\brt|\brw|$)/i);
    const kecMatch = mainAddress.match(/\b(?:kecamatan|kec\.?)\s+([a-zA-Z\s]{3,28}?)(?=[,;.]|\bkab|\bkota|\bprov|$)/i);
    const kpMatch = mainAddress.match(/\b(?:kp\.?|kampung|dusun)\s+([a-zA-Z\s]{3,28}?)(?=[,;.]|\brt|\brw|\bdesa|\bds|\bkel|\bkec|$)/i);
    const kabMatch = mainAddress.match(/\b(?:kabupaten|kab\.?|kota)\s+([a-zA-Z\s]{3,28}?)(?=[,;.]|\bprov|$)/i);

    const villageRaw = cleanPart((desaMatch && desaMatch[1]) || (kpMatch && kpMatch[1]) || '');
    const kecRaw = cleanPart((kecMatch && kecMatch[1]) || '');
    const kabRaw = cleanPart((kabMatch && kabMatch[1]) || '') || 'sukabumi';
    const rawParts = mainAddress.split(',').map(cleanPart).filter((p) => p.length >= 3);
    const cleanedAll = cleanPart(mainAddress);

    const candidates = [];
    const pushCand = (s) => {
      const c = String(s || '').replace(/\s+/g, ' ').trim();
      if (c.length < 3) return;
      if (!candidates.some((x) => x.toLowerCase() === c.toLowerCase())) candidates.push(c);
    };

    if (!isLongAddress && text.length >= 3) pushCand(text);
    const villageSplit = ioSplitCompoundWord(villageRaw);
    if (villageSplit && kecRaw) pushCand(`${villageSplit} ${kecRaw}`);
    if (villageRaw && kecRaw) pushCand(`${villageRaw} ${kecRaw}`);
    if (villageSplit) pushCand(villageSplit);
    if (villageRaw) pushCand(villageRaw);
    if (rawParts.length >= 2) {
      const p0Split = ioSplitCompoundWord(rawParts[0]);
      if (p0Split) pushCand(`${p0Split} ${rawParts[1]}`);
      pushCand(`${rawParts[0]} ${rawParts[1]}`);
    }
    if (cleanedAll && cleanedAll.length <= 45) pushCand(cleanedAll);
    if (rawParts[0]) {
      const sp = ioSplitCompoundWord(rawParts[0]);
      if (sp) pushCand(sp);
      pushCand(rawParts[0]);
    }
    if (kecRaw) pushCand(`${kecRaw} ${kabRaw}`);
    // Patokan sering menyebut ponpes/masjid/sekolah: jadikan kandidat pencarian titik.
    if (patokan) {
      const lm = patokan.match(/\b(?:ponpes|pondok pesantren|masjid|musholla|sekolah|sd|smp|sma|madrasah|balai desa|kantor desa)\s+[a-zA-Z][a-zA-Z\s]{2,30}?(?=[,.;]|\bdisebelah\b|\bdi sebelah\b|\bsamping\b|\bdepan\b|\bbelakang\b|\brumahnya\b|$)/i);
      if (lm) {
        const place = lm[0].replace(/\s+/g, ' ').trim();
        if (villageRaw) pushCand(`${place} ${villageRaw}`);
        pushCand(place);
      }
    }

    return {
      raw: text,
      isLongAddress,
      mainAddress: mainAddress || text,
      patokan,
      plusCode,
      candidates: candidates.slice(0, 8),
    };
  }

  async function ioSmartGeocodeSearch(raw, originLat = -6.786168, originLng = 106.780918) {
    const parsed = ioParseSmartIndoAddress(raw, originLat, originLng);
    if (parsed.plusCode) {
      const pc = parsed.plusCode;
      let label = `Kode Plus ${pc.code}`;
      let full = `${pc.code} (${pc.lat}, ${pc.lng})`;
      try {
        const rev = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=id&lat=${encodeURIComponent(pc.lat)}&lon=${encodeURIComponent(pc.lng)}`);
        const d = await rev.json().catch(() => null);
        if (d?.display_name) {
          full = `${pc.code}, ${String(d.display_name).trim()}`;
          label = String(d.name || String(d.display_name).split(',')[0] || label).trim();
        }
      } catch (_) {}
      const distKm = ioHaversineKm(originLat, originLng, pc.lat, pc.lng);
      return {
        parsed,
        matchedQuery: pc.code,
        usedFallback: false,
        rows: [{ name: label, display_name: full, lat: pc.lat, lon: pc.lng, distKm, isPlusCode: true, plusCode: pc.code }],
      };
    }

    // Prioritas 1: Google Places API via Edge Function (jika GOOGLE_MAPS_API_KEY aktif di Secrets)
    if (window.__ioGooglePlacesEnabled !== false && raw && raw.length >= 3) { // Mapbox aktif: langsung cari, jangan tunggu Google
      try {
        const gRes = await instantOrderApi('/instant-order-search-places', {
          method: 'POST',
          body: { query: parsed.mainAddress || raw, lat: originLat, lng: originLng },
        });
        if (gRes?.configured === false) {
          window.__ioGooglePlacesEnabled = false;
        } else if (Array.isArray(gRes?.places) && gRes.places.length) {
          const gRows = gRes.places
            .map((p) => {
              const lat = Number(p.lat);
              const lng = Number(p.lon);
              if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
              return { ...p, lat, lon: lng, distKm: ioHaversineKm(originLat, originLng, lat, lng) };
            })
            .filter(Boolean);
          if (gRows.length) {
            return {
              parsed,
              matchedQuery: gRes.provider === 'mapbox' ? 'Mapbox' : 'Google Maps',
              usedFallback: false,
              provider: gRes.provider || 'google',
              rows: gRows,
            };
          }
        }
      } catch (_) {}
    }

    const collected = [];
    const seen = [];
    let matchedQuery = '';
    const addRow = (r) => {
      const lat = Number(r.lat);
      const lng = Number(r.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const dup = seen.some((x) => ioHaversineKm(x.lat, x.lng, lat, lng) < 0.12);
      if (dup) return;
      const distKm = ioHaversineKm(originLat, originLng, lat, lng);
      seen.push({ lat, lng });
      collected.push({ ...r, lat, lon: lng, distKm });
    };

    const queryPhoton = async (q) => {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${encodeURIComponent(originLat)}&lon=${encodeURIComponent(originLng)}&limit=5`;
      const res = await fetch(url);
      const d = await res.json().catch(() => null);
      const feats = Array.isArray(d?.features) ? d.features : [];
      return feats.map((f) => {
        const p = f.properties || {};
        const coords = f.geometry?.coordinates || [];
        const parts = [p.name, p.street, p.district, p.city, p.county, p.state, p.postcode].filter(Boolean);
        return {
          name: String(p.name || p.street || p.district || p.city || q).trim(),
          display_name: parts.filter((v, idx, arr) => arr.indexOf(v) === idx).join(', '),
          lat: Number(coords[1]),
          lon: Number(coords[0]),
          source: 'photon',
        };
      });
    };

    const queryMapbox = async (q) => {
      const prox = await ioProxyGeocode({ query: q, lat: originLat, lng: originLng });
      if (prox?.places?.length) return prox.places;
      if (prox) return [];
      const token = await ensureIoMapboxToken();
      if (!token) return [];
      const res = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(q)}&country=id&language=id&limit=5&proximity=${encodeURIComponent(originLng + ',' + originLat)}&access_token=${encodeURIComponent(token)}`);
      const d = await res.json().catch(() => null);
      return (Array.isArray(d?.features) ? d.features : []).map((f) => ({
        name: String(f?.properties?.name || q).trim(),
        display_name: String(f?.properties?.full_address || f?.properties?.name || q).trim(),
        lat: Number(f?.properties?.coordinates?.latitude ?? f?.geometry?.coordinates?.[1]),
        lon: Number(f?.properties?.coordinates?.longitude ?? f?.geometry?.coordinates?.[0]),
        source: 'mapbox',
      }));
    };

    const queryNominatim = async (q) => {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=id&viewbox=106.55,-7.05,107.05,-6.55&limit=5&accept-language=id&q=${encodeURIComponent(q)}`;
      const res = await fetch(url);
      const rows = await res.json().catch(() => []);
      return Array.isArray(rows) ? rows.map((r) => ({ ...r, source: 'nominatim' })) : [];
    };

    for (const cand of parsed.candidates) {
      let localHits = [];
      try {
        const [mb, ph, nm] = await Promise.allSettled([queryMapbox(cand), queryPhoton(cand), queryNominatim(cand)]);
        if (mb.status === 'fulfilled') localHits = localHits.concat(mb.value);
        if (nm.status === 'fulfilled') localHits = localHits.concat(nm.value);
        if (ph.status === 'fulfilled') localHits = localHits.concat(ph.value);
      } catch (_) {}
      const closeHits = localHits.filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lon) && ioHaversineKm(originLat, originLng, x.lat, x.lon) <= 50);
      if (closeHits.length) {
        closeHits.forEach(addRow);
        if (!matchedQuery) matchedQuery = cand;
        if (collected.length >= 3) break;
      } else if (!collected.length && localHits.length) {
        localHits.forEach(addRow);
        if (!matchedQuery) matchedQuery = cand;
      }
    }

    collected.sort((a, b) => a.distKm - b.distKm);
    const hasNear = collected.some((x) => x.distKm <= 60);
    const finalRows = (hasNear ? collected.filter((x) => x.distKm <= 60) : collected).slice(0, 6);
    const usedFallback = Boolean(parsed.isLongAddress || (matchedQuery && matchedQuery.toLowerCase() !== parsed.raw.toLowerCase()));
    return { parsed, matchedQuery, usedFallback, rows: finalRows };
  }

  window.copySharelocRequestWa = async function() {
    const msg = 'Halo kak, boleh kirim *Share Location* WhatsApp atau *Kode Plus* Google Maps rumahnya biar titik kurir pas? Terima kasih 🙏';
    try {
      await navigator.clipboard.writeText(msg);
      toast('Template minta shareloc WA disalin!');
    } catch (_) {
      window.prompt('Salin pesan WA ini ke customer:', msg);
    }
  };

  window.pastePlusCodeIntoSheet = async function() {
    const inp = document.getElementById('ioFsDestInput');
    if (navigator.clipboard?.readText) {
      try {
        const clip = String((await navigator.clipboard.readText()) || '').trim();
        if (clip) {
          if (inp) inp.value = clip;
          if (ioDecodePlusCode(clip) || ioIsCoordOrUrl(clip)) {
            return window.checkInstantLocationFromSheet();
          }
          if (inp) window.onInstantDestInput(inp);
        }
      } catch (_) {}
    }
    if (inp) {
      inp.focus();
      inp.placeholder = 'Contoh: 6Q38+CXG';
    }
    toast('Buka Google Maps → tekan lama titik rumah → salin Kode Plus (mis. 6Q38+CXG)');
  };

  window.openExternalGoogleMapsSearch = function() {
    const inp = document.getElementById('ioFsDestInput');
    const q = String(inp?.value || instantOrderDraft?.destinationInput || '').trim();
    const url = q
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
      : 'https://www.google.com/maps';
    window.open(url, '_blank', 'noopener');
    toast('Salin link Bagikan atau Kode Plus dari Google Maps lalu tempel di sini');
  };

  window.openInstantMapFromSheet = function() {
    const top = (window.__ioLastSuggestRows || [])[0];
    if (top && Number.isFinite(Number(top.lat)) && Number.isFinite(Number(top.lon))) {
      return window.openInstantMapPicker('order', Number(top.lat), Number(top.lon));
    }
    return window.openInstantMapPicker('order');
  };

  function ioRenderHelperRowsHtml() {
    return `<div class="io-fs-help">
      <div class="io-fs-help-title">Belum nemuin lokasi yang akurat?</div>
      <button type="button" class="io-fs-help-row" onclick="copySharelocRequestWa()">
        <span class="io-fs-help-ico orange"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s-7-5.6-7-11a7 7 0 1 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="11" r="2.2"/></svg></span>
        <span class="io-fs-help-txt">Bagikan link buat <b>minta lokasi</b> dari customer</span>
        <span class="io-fs-help-chev">›</span>
      </button>
      <button type="button" class="io-fs-help-row" onclick="openExternalGoogleMapsSearch()">
        <span class="io-fs-help-ico green"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></span>
        <span class="io-fs-help-txt">Cari alamat ini di <b>Google Maps</b></span>
        <span class="io-fs-help-chev">›</span>
      </button>
      <button type="button" class="io-fs-help-row" onclick="pastePlusCodeIntoSheet()">
        <span class="io-fs-help-ico green"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 9v6"/><path d="M9 12h6"/></svg></span>
        <span class="io-fs-help-txt">Salin <b>Kode Plus</b> dari Google Maps</span>
        <span class="io-fs-help-chev">›</span>
      </button>
      <button type="button" class="io-fs-help-row" onclick="openInstantMapFromSheet()">
        <span class="io-fs-help-ico red"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="3"/><path d="M12 2a8 8 0 0 0-8 8c0 5.2 8 12 8 12s8-6.8 8-12a8 8 0 0 0-8-8Z"/></svg></span>
        <span class="io-fs-help-txt">Atur titik lokasi di <b>peta</b></span>
        <span class="io-fs-help-chev">›</span>
      </button>
    </div>`;
  }

  window.openInstantDestSheet = function(autoSearch = false) {
    closeInstantDestSheet();
    syncInstantDraftFromForm();
    const s = state.instantOrderSettings || {};
    const curVal = String(instantOrderDraft?.destinationInput || '').trim();
    const wrap = document.createElement('div');
    wrap.id = 'ioDestSheetOverlay';
    wrap.className = 'io-fs-overlay';
    wrap.innerHTML = `<div class="io-fs-sheet" role="dialog" aria-modal="true" aria-label="Pilih lokasi tujuan">
      <div class="io-fs-head">
        <button type="button" class="io-fs-close" onclick="closeInstantDestSheet()" aria-label="Tutup">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
        </button>
        <div class="io-fs-title">Mau kirim ke mana?</div>
      </div>
      <div class="io-fs-card">
        <div class="io-fs-row">
          <span class="io-fs-dot origin" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>
          </span>
          <div class="io-fs-origin-txt">${esc(s.originName || 'Rocky Hijab')} · Pasar Cicurug</div>
        </div>
        <div class="io-fs-sep"><span class="io-fs-dots"></span><span class="io-fs-hair"></span></div>
        <div class="io-fs-row">
          <span class="io-fs-dot dest" aria-hidden="true"><span class="io-fs-dot-core"></span></span>
          <input id="ioFsDestInput" class="io-fs-input" autocomplete="off" placeholder="Cari alamat, desa, Kode Plus, atau shareloc" oninput="onInstantDestInput(this)" onkeydown="if(event.key==='Enter'){event.preventDefault();checkInstantLocationFromSheet();}" value="${esc(curVal)}">
          <button type="button" id="ioFsClearBtn" class="io-fs-clear" style="display:${curVal ? 'inline-flex' : 'none'};" onclick="const i=document.getElementById('ioFsDestInput');if(i){i.value='';onInstantDestInput(i);i.focus();}" aria-label="Hapus">×</button>
        </div>
      </div>
      <div class="io-fs-pills">
        <button type="button" class="io-fs-pill" onclick="openInstantMapFromSheet()">
          <span class="io-fs-pill-ico green"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s-7-5.6-7-11a7 7 0 1 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="11" r="2.5"/></svg></span>
          Pilih lewat peta
        </button>
        <button type="button" id="ioFsCheckBtn" class="io-fs-pill" onclick="checkInstantLocationFromSheet()">
          <span class="io-fs-pill-ico orange"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg></span>
          Cek shareloc WA
        </button>
      </div>
      <div id="ioFsStatus" class="io-fs-status" style="display:none;"></div>
      <div id="ioFsBody" class="io-fs-body">
        <div id="ioDestSuggest" class="io-fs-results" style="display:none;"></div>
        <div id="ioFsEmpty" class="io-fs-empty">
          <div class="io-fs-empty-ico" aria-hidden="true">
            <svg viewBox="0 0 48 48" width="44" height="44" fill="none"><circle cx="24" cy="24" r="20" fill="#FEF3C7"/><path d="M24 13c-4.4 0-8 3.6-8 8 0 5.8 8 14 8 14s8-8.2 8-14c0-4.4-3.6-8-8-8Z" fill="#E85D04"/><circle cx="24" cy="21" r="3" fill="#FFFFFF"/></svg>
          </div>
          <div class="io-fs-empty-copy">
            <b>Kirim instan makin gampang!</b>
            <p>Tempel alamat lengkap WA, Kode Plus (mis. 6Q38+CXG), shareloc Maps, atau pilih langsung di peta.</p>
          </div>
        </div>
        ${ioRenderHelperRowsHtml()}
      </div>
    </div>`;
    document.body.appendChild(wrap);
    pushModalHistory('ioDestSheetOverlay');
    setTimeout(() => {
      const inp = document.getElementById('ioFsDestInput');
      if (inp) {
        inp.focus();
        try { const len = inp.value.length; inp.setSelectionRange(len, len); } catch (_) {}
        if (inp.value.trim().length >= 3) window.onInstantDestInput(inp); // langsung cari, tidak perlu ketik ulang
      }
    }, 40);
  };

  window.checkInstantLocationFromSheet = async function() {
    const inp = document.getElementById('ioFsDestInput');
    const st = document.getElementById('ioFsStatus');
    const btn = document.getElementById('ioFsCheckBtn');
    const q = String(inp?.value || '').trim();
    if (!q) {
      if (st) { st.style.display = 'block'; st.className = 'io-fs-status bad'; st.textContent = 'Tempel link shareloc WA, Kode Plus, koordinat, atau alamat tujuan dulu.'; }
      return toast('Masukkan lokasi tujuan dulu', true);
    }
    if (instantOrderDraft) instantOrderDraft.destinationInput = q;
    const elDest = document.getElementById('ioDestInput');
    if (elDest) elDest.value = q;
    const s = state.instantOrderSettings || {};
    const pc = ioDecodePlusCode(q, Number(s.originLat ?? -6.786168), Number(s.originLng ?? 106.780918));
    if (pc && !ioIsCoordOrUrl(q)) {
      if (st) { st.style.display = 'block'; st.className = 'io-fs-status'; st.textContent = `Membaca Kode Plus ${pc.code}...`; }
      if (btn) btn.disabled = true;
      try {
        const res = await ioSmartGeocodeSearch(q, Number(s.originLat ?? -6.786168), Number(s.originLng ?? 106.780918));
        window.__ioLastSuggestRows = res.rows;
        window.__ioLastParsedAddr = res.parsed;
        if (res.rows.length) {
          window.pickInstantDestSuggest(0);
          return;
        }
      } finally {
        if (btn) btn.disabled = false;
      }
    }
    if (!ioIsCoordOrUrl(q)) {
      if (st) { st.style.display = 'block'; st.className = 'io-fs-status ok'; st.textContent = 'Mencari area terdekat dari alamat lengkap...'; }
      if (inp) window.onInstantDestInput(inp);
      return;
    }
    if (st) { st.style.display = 'block'; st.className = 'io-fs-status'; st.textContent = 'Membaca titik koordinat dari link shareloc...'; }
    if (btn) btn.disabled = true;
    try {
      const ok = await checkInstantLocationOnly();
      if (ok) {
        closeInstantDestSheet();
      } else {
        const msg = document.getElementById('ioCoordInfo')?.textContent || 'Link belum terbaca. Coba paste Kode Plus atau pilih lewat peta.';
        if (st) { st.style.display = 'block'; st.className = 'io-fs-status bad'; st.textContent = msg; }
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  // Paste alamat lengkap WA: langsung isi form alamat + patokan, tanpa menunggu pilih saran.
  window.ioAutoFillFromPaste = function ioAutoFillFromPaste(q) {
    const parsed = ioParseSmartIndoAddress(q);
    if (!parsed.isLongAddress) return;
    window.__ioLastParsedAddr = parsed;
    const elAddr = document.getElementById('ioCustAddress');
    if (elAddr && parsed.mainAddress) {
      elAddr.value = parsed.mainAddress;
      elAddr.dataset.autoGeo = '0';
      if (instantOrderDraft) instantOrderDraft.customerAddress = parsed.mainAddress;
    }
    const elNote = document.getElementById('ioCustNote');
    if (elNote && parsed.patokan) {
      elNote.value = parsed.patokan;
      elNote.dataset.autoPatokan = '1';
      if (instantOrderDraft) instantOrderDraft.customerNote = parsed.patokan;
    }
  };

  window.onInstantDestInput = function(el) {
    const q = String(el?.value || '').trim();
    const clr = document.getElementById('ioFsClearBtn');
    if (clr) clr.style.display = q ? 'inline-flex' : 'none';
    if (instantOrderDraft) {
      instantOrderDraft.destinationInput = q;
      instantOrderDraft.destinationLat = '';
      instantOrderDraft.destinationLng = '';
    }
    const elMain = document.getElementById('ioDestInput');
    if (elMain && elMain !== el) elMain.value = q;
    if (q.length >= 20 && !ioIsCoordOrUrl(q)) window.ioAutoFillFromPaste(q);
    const box = document.getElementById('ioDestSuggest') || document.getElementById('ioDestSuggestMain');
    const empty = document.getElementById('ioFsEmpty');
    const st = document.getElementById('ioFsStatus');
    if (!box) return;
    if (ioDestSuggestTimer) clearTimeout(ioDestSuggestTimer);
    if (q.length < 3 || ioIsCoordOrUrl(q)) {
      box.innerHTML = '';
      box.style.display = 'none';
      if (empty) empty.style.display = 'flex';
      if (st && ioIsCoordOrUrl(q)) {
        st.style.display = 'block';
        st.className = 'io-fs-status ok';
        st.textContent = 'Link shareloc terdeteksi — tekan "Cek shareloc WA" untuk membaca titiknya.';
      } else if (st) {
        st.style.display = 'none';
      }
      return;
    }
    ioDestSuggestTimer = setTimeout(async () => {
      const seq = ++ioDestSuggestSeq;
      if (empty) empty.style.display = 'none';
      box.style.display = 'block';
      box.innerHTML = '<div class="io-map-res-empty">Mencari lokasi...</div>';
      try {
        const s = state.instantOrderSettings || {};
        const originLat = Number(s.originLat ?? -6.786168);
        const originLng = Number(s.originLng ?? 106.780918);
        const res = await ioSmartGeocodeSearch(q, originLat, originLng);
        if (seq !== ioDestSuggestSeq) return;
        window.__ioLastSuggestRows = res.rows;
        window.__ioLastParsedAddr = res.parsed;
        if (!res.rows.length) {
          if (st) {
            st.style.display = 'block';
            st.className = 'io-fs-status bad';
            st.textContent = 'Alamat belum ketemu — coba ketik nama desa/kecamatan atau pilih lewat peta.';
          }
          box.innerHTML = '<div class="io-map-res-empty">Tidak ditemukan. Gunakan menu bantuan di bawah untuk minta shareloc atau atur di peta.</div>';
          return;
        }
        if (st) {
          if (res.usedFallback) {
            st.style.display = 'block';
            st.className = 'io-fs-status ok';
            st.textContent = `Menampilkan area terdekat (${res.matchedQuery}). Alamat & patokan asli tetap disimpan otomatis.`;
          } else {
            st.style.display = 'none';
          }
        }
        box.innerHTML = res.rows.map((r, i) => {
          const name = String(r.name || String(r.display_name || '').split(',')[0] || '').trim();
          const full = String(r.display_name || '').trim();
          const dist = ioFmtDist(r.distKm);
          return `<button type="button" class="io-suggest-item" onclick="pickInstantDestSuggest(${i})">
            <span class="io-suggest-pin-col">
              <span class="io-suggest-pin"><i class="fas fa-location-dot"></i></span>
              ${dist ? `<span class="io-suggest-dist num">${esc(dist)}</span>` : ''}
            </span>
            <span class="io-suggest-text"><b>${esc(name)}</b><small>${esc(full)}</small></span>
          </button>`;
        }).join('');
      } catch (_) {
        if (seq !== ioDestSuggestSeq) return;
        box.innerHTML = '<div class="io-map-res-empty">Gagal mencari — coba "Atur titik lokasi di peta".</div>';
      }
    }, 450);
  };

  window.pickInstantDestSuggest = function(idx) {
    const r = (window.__ioLastSuggestRows || [])[idx];
    if (!r) return;
    const parsed = window.__ioLastParsedAddr || null;
    const lat = Number(Number(r.lat).toFixed(6));
    const lng = Number(Number(r.lon).toFixed(6));
    const full = String(r.display_name || '').trim();
    const shortName = String(r.name || full.split(',')[0] || `${lat}, ${lng}`).trim();
    if (instantOrderDraft) {
      instantOrderDraft.destinationLat = lat;
      instantOrderDraft.destinationLng = lng;
      instantOrderDraft.destinationInput = shortName;
    }
    const elDest = document.getElementById('ioDestInput');
    if (elDest) elDest.value = shortName;
    const elAddr = document.getElementById('ioCustAddress');
    const keepRawAddr = Boolean(parsed && parsed.isLongAddress && parsed.mainAddress);
    if (elAddr) {
      if (keepRawAddr) {
        elAddr.value = parsed.mainAddress;
        elAddr.dataset.autoGeo = '0';
        if (instantOrderDraft) instantOrderDraft.customerAddress = parsed.mainAddress;
      } else if (full && (!elAddr.value.trim() || elAddr.dataset.autoGeo === '1')) {
        elAddr.value = full;
        elAddr.dataset.autoGeo = '1';
        if (instantOrderDraft) instantOrderDraft.customerAddress = full;
      }
    }
    const elNote = document.getElementById('ioCustNote');
    let patFilled = false;
    if (elNote && parsed?.patokan && (!elNote.value.trim() || elNote.dataset.autoPatokan === '1')) {
      elNote.value = parsed.patokan;
      elNote.dataset.autoPatokan = '1';
      if (instantOrderDraft) instantOrderDraft.customerNote = parsed.patokan;
      patFilled = true;
    }
    const elCoord = document.getElementById('ioCoordInfo');
    if (elCoord) {
      elCoord.textContent = keepRawAddr
        ? `✓ Titik area ${shortName} (${lat}, ${lng})${patFilled ? ' · Alamat & patokan asli tersimpan' : ''}. Geser di peta jika perlu lebih pas.`
        : `✓ Koordinat tujuan: ${lat}, ${lng}`;
    }
    const mainBox = document.getElementById('ioDestSuggestMain');
    if (mainBox) { mainBox.innerHTML = ''; mainBox.style.display = 'none'; }
    closeInstantDestSheet();
    if (keepRawAddr) toast(`Area ${shortName} dipilih · alamat & patokan tetap tersimpan`);
  };

  window.confirmInstantMapPick = function() {
    const lat = Number(ioMapState.lat.toFixed(6));
    const lng = Number(ioMapState.lng.toFixed(6));
    const addr = String(ioMapState.address || '').trim();
    if (ioMapState.target === 'settings') {
      const elLat = document.getElementById('ioSetLat');
      const elLng = document.getElementById('ioSetLng');
      if (elLat) elLat.value = String(lat);
      if (elLng) elLng.value = String(lng);
      toast(`Titik toko dipilih: ${lat}, ${lng}`);
    } else {
      syncInstantDraftFromForm();
      if (instantOrderDraft) {
        instantOrderDraft.destinationLat = lat;
        instantOrderDraft.destinationLng = lng;
        instantOrderDraft.destinationInput = `${lat}, ${lng}`;
      }
      const elDest = document.getElementById('ioDestInput');
      if (elDest) elDest.value = `${lat}, ${lng}`;
      const elCoord = document.getElementById('ioCoordInfo');
      if (elCoord) elCoord.textContent = `✓ Koordinat tujuan: ${lat}, ${lng}`;
      const elAddr = document.getElementById('ioCustAddress');
      if (elAddr && addr) {
        const cur = elAddr.value.trim();
        if (!cur || elAddr.dataset.autoGeo === '1') {
          elAddr.value = addr;
          elAddr.dataset.autoGeo = '1';
        }
      }
      toast(`Titik tujuan dipilih: ${lat}, ${lng}`);
      closeInstantDestSheet();
    }
    closeInstantMapPicker();
  };

  window.openInstantMapPicker = async function(target = 'order', overrideLat = null, overrideLng = null) {
    closeInstantMapPicker();
    const s = state.instantOrderSettings || {};
    let startLat = Number(s.originLat ?? -6.786168);
    let startLng = Number(s.originLng ?? 106.780918);
    if (target === 'settings') {
      const la = Number(document.getElementById('ioSetLat')?.value);
      const ln = Number(document.getElementById('ioSetLng')?.value);
      if (Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) > 0.01) { startLat = la; startLng = ln; }
    } else if (Number.isFinite(Number(overrideLat)) && Number.isFinite(Number(overrideLng)) && Math.abs(Number(overrideLat)) > 0.01) {
      startLat = Number(overrideLat);
      startLng = Number(overrideLng);
    } else {
      syncInstantDraftFromForm();
      const la = Number(instantOrderDraft?.destinationLat);
      const ln = Number(instantOrderDraft?.destinationLng);
      if (Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) > 0.01) { startLat = la; startLng = ln; }
    }
    ioMapState = { map: null, engine: '', target, lat: startLat, lng: startLng, address: '', timer: null, seq: 0 };

    const wrap = document.createElement('div');
    wrap.id = 'ioMapOverlay';
    wrap.className = 'io-map-overlay';
    wrap.innerHTML = `<div class="io-map-sheet">
      <div class="io-map-head">
        <div><b>${target === 'settings' ? 'Pilih Titik Toko' : 'Pilih Titik Tujuan'}</b><div class="io-subline">Geser peta sampai pin tepat di lokasi</div></div>
        <button type="button" class="btn icon" onclick="closeInstantMapPicker()"><i class="fas fa-xmark"></i></button>
      </div>
      <div class="io-map-search-row">
        <input id="ioMapSearch" class="input" placeholder="Cari jalan, desa, tempat (mis. Cidahu)..." onkeydown="if(event.key==='Enter'){event.preventDefault();searchInstantMapPlace();}">
        <button type="button" class="btn primary" onclick="searchInstantMapPlace()">Cari</button>
        <button type="button" class="btn" onclick="useInstantMapGps()" title="Lokasi saya">◎</button>
      </div>
      <div id="ioMapResults" class="io-map-results"></div>
      <div class="io-map-stage">
        <div id="ioMapCanvas" class="io-map-canvas"><div class="io-map-loading">Memuat peta...</div></div>
        <div class="io-map-center-pin" aria-hidden="true">
          <svg viewBox="0 0 24 32" width="32" height="42"><path d="M12 0C5.4 0 0 5.4 0 12c0 8.5 12 20 12 20s12-11.5 12-20C24 5.4 18.6 0 12 0z" fill="#dc2626" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg>
        </div>
      </div>
      <div class="io-map-foot">
        <div id="ioMapCoord" class="io-map-coord num">${startLat.toFixed(6)}, ${startLng.toFixed(6)}</div>
        <div id="ioMapAddr" class="io-map-addr">Geser peta untuk memuat alamat...</div>
        <button type="button" class="btn primary full" onclick="confirmInstantMapPick()"><i class="fas fa-location-dot"></i> Gunakan Titik Ini</button>
      </div>
    </div>`;
    document.body.appendChild(wrap);
    pushModalHistory('ioMapOverlay');

    try {
      const canvas = document.getElementById('ioMapCanvas');
      if (!canvas) return;
      canvas.innerHTML = '';
      const token = await ensureIoMapboxToken();
      if (token) {
        const mapboxgl = await loadMapboxLazy();
        if (!document.getElementById('ioMapCanvas')) return;
        mapboxgl.accessToken = token;
        const map = new mapboxgl.Map({
          container: canvas,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: [startLng, startLat],
          zoom: 16,
          attributionControl: true,
        });
        map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
        ioMapState.map = map;
        ioMapState.engine = 'mapbox';
        map.on('moveend', () => {
          const c = map.getCenter();
          ioMapState.lat = c.lat;
          ioMapState.lng = c.lng;
          if (ioMapState.timer) clearTimeout(ioMapState.timer);
          ioMapState.timer = setTimeout(() => reverseGeocodeIoMap(c.lat, c.lng), 500);
        });
      } else {
        const L = await loadLeafletLazy();
        if (!document.getElementById('ioMapCanvas')) return;
        const map = L.map(canvas, { zoomControl: true, attributionControl: false }).setView([startLat, startLng], 16);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
        ioMapState.map = map;
        ioMapState.engine = 'leaflet';
        setTimeout(() => { try { map.invalidateSize(); } catch (_) {} }, 120);
        map.on('moveend', () => {
          const c = map.getCenter();
          ioMapState.lat = c.lat;
          ioMapState.lng = c.lng;
          if (ioMapState.timer) clearTimeout(ioMapState.timer);
          ioMapState.timer = setTimeout(() => reverseGeocodeIoMap(c.lat, c.lng), 500);
        });
      }
      reverseGeocodeIoMap(startLat, startLng);
    } catch (e) {
      const canvas = document.getElementById('ioMapCanvas');
      if (canvas) canvas.innerHTML = `<div class="io-map-loading">${esc(e.message || 'Gagal memuat peta')}</div>`;
      toast(e.message || 'Gagal memuat peta', true);
    }
  };

  function wrapThermalLine(text, width = 32) {
    const out = [];
    String(text || '').split(/\r?\n/).forEach((para) => {
      const words = para.trim().split(/\s+/).filter(Boolean);
      if (!words.length) return;
      let line = '';
      for (const w of words) {
        if (!line) {
          line = w;
        } else if (line.length + 1 + w.length <= width) {
          line += ' ' + w;
        } else {
          out.push(line);
          line = w;
        }
      }
      if (line) out.push(line);
    });
    return out;
  }

  function buildInstantShippingLabelText(o) {
    const s = state.instantOrderSettings || {};
    const sepEq = '================================';
    const sepDash = '--------------------------------';
    const courierLabel = (o.courierCompany || o.courierServiceName)
      ? formatInstantCourierLabel(o.courierCompany, o.courierServiceName, o.courierName)
      : 'Kurir Instan';
    const paidLabel = String(o.paymentStatus || '').toUpperCase() === 'PAID' ? 'LUNAS' : 'BELUM BAYAR';
    const lines = [
      sepEq,
      '          ROCKY HIJAB',
      '        LABEL PENGIRIMAN',
      sepDash,
      `Order  : ${o.id || 'BARU'}`,
      `Kurir  : ${courierLabel}`,
    ];
    if (o.waybillId) lines.push(`Resi   : ${o.waybillId}`);
    lines.push(`Bayar  : ${paidLabel}`);
    lines.push(sepDash);
    lines.push('PENERIMA:');
    lines.push(`Nama   : ${o.customerName || '-'}`);
    lines.push(`No WA  : ${o.customerPhone || '-'}`);
    lines.push('Alamat :');
    lines.push(...wrapThermalLine(o.customerAddress || '-', 32));
    if (o.customerNote) {
      lines.push('Catatan:');
      lines.push(...wrapThermalLine(o.customerNote, 32));
    }
    lines.push(sepDash);
    lines.push('PENGIRIM:');
    lines.push(String(s.originName || 'Rocky Hijab'));
    if (s.originPhone) lines.push(`WA     : ${s.originPhone}`);
    lines.push(...wrapThermalLine(s.originAddress || 'Pasar Semi Modern Cicurug, Blok A1 No 2, Sukabumi', 32));
    lines.push(sepDash);
    lines.push('ISI PAKET:');
    lines.push(...wrapThermalLine(`${o.itemName || 'Kerudung Rocky Hijab'} (${Number(o.weightGram || 250)}g)`, 32));
    lines.push(sepEq);
    lines.push('   Ongkir sudah dibayar');
    lines.push(' (Jangan bayar tunai ke driver)');
    lines.push('');
    lines.push('         Terima Kasih!');
    return lines.join('\n');
  }

  window.printInstantOrderLabel = function(orderId = '') {
    const o = state.instantOrders.find((x) => String(x.id) === String(orderId));
    if (!o) return toast('Order tidak ditemukan', true);
    const label = buildInstantShippingLabelText(o);
    openReceiptPreview(label, `Label ${o.id}`);
  };

  window.printInstantLabelDraft = function() {
    syncInstantDraftFromForm();
    const d = instantOrderDraft;
    if (!d || (!d.customerName && !d.customerAddress)) {
      return toast('Isi nama atau alamat penerima dulu', true);
    }
    const label = buildInstantShippingLabelText({
      id: d.orderId || 'BARU',
      customerName: d.customerName || '-',
      customerPhone: d.customerPhone || '-',
      customerAddress: d.customerAddress || '-',
      customerNote: d.customerNote || '',
      itemName: d.itemName || 'Kerudung Rocky Hijab',
      weightGram: d.weightGram || 250,
      paymentStatus: d.paymentStatus,
      courierCompany: d.selectedRate?.company || '',
      courierServiceName: d.selectedRate?.courierServiceName || '',
      courierType: d.selectedRate?.type || '',
    });
    openReceiptPreview(label, 'Label Pengiriman Instan');
  };

  function buildInstantWaText(o) {
    const name = o.customerName || 'Kak';
    const courierLabel = formatInstantCourierLabel(o.courierCompany, o.courierServiceName, o.courierName);
    const status = String(o.courierStatus || 'draft').toLowerCase();
    const lines = [`Halo ${name}, pesanan Rocky Hijab (${o.id}):`];
    lines.push(`• Barang: ${o.itemName || 'Kerudung'} — ${rp(o.itemValue || 0)}`);
    if (Number(o.shippingFee || 0) > 0) {
      lines.push(`• Ongkir (${courierLabel}): ${rp(o.shippingFee || 0)}`);
      lines.push(`• Total: ${rp(Number(o.itemValue || 0) + Number(o.shippingFee || 0))}`);
    }
    if (o.paymentStatus === 'PAID') lines.push(`• Status bayar: LUNAS ✓`);
    else lines.push(`• Status bayar: Belum bayar`);
    if (o.trackingLink && status !== 'draft' && status !== 'cancelled') {
      lines.push('');
      lines.push(`Lacak kurir live: ${o.trackingLink}`);
    }
    if (o.driverName) {
      lines.push(`Driver: ${o.driverName}${o.driverPlateNumber ? ` (${o.driverPlateNumber})` : ''}`);
    }
    lines.push('');
    lines.push('Terima kasih sudah belanja di Rocky Hijab!');
    return lines.join('\n');
  }

  function instantOrderWaHref(o) {
    let digits = String(o?.customerPhone || '').replace(/[^0-9]/g, '');
    if (digits.startsWith('0')) digits = '62' + digits.slice(1);
    const msg = buildInstantWaText(o);
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  }

  async function loadInstantOrders(showToast = false) {
    if (state.instantOrderLoading) return;
    state.instantOrderLoading = true;
    state.instantOrderError = '';
    try {
      const data = await instantOrderApi('/instant-orders', { method: 'GET' });
      state.instantOrderConfigured = Boolean(data.configured);
      state.instantOrderMode = String(data.mode || '');
      state.instantOrderSettings = data.settings || state.instantOrderSettings;
      state.instantOrders = Array.isArray(data.orders) ? data.orders : [];
      state.instantOrderLoadedAt = Date.now();
      if (showToast) toast('Data Order Instan diperbarui');
    } catch (e) {
      state.instantOrderError = e.message || 'Gagal memuat Order Instan';
      if (showToast) toast(state.instantOrderError, true);
    } finally {
      state.instantOrderLoading = false;
      if (state.page === 'instantOrder' || state.page === 'home') render();
    }
  }

  window.ensureInstantOrdersLoaded = function(force = false) {
    const stale = !state.instantOrderLoadedAt || (Date.now() - state.instantOrderLoadedAt > 45000);
    if (force || stale) loadInstantOrders(false);
  };
  window.refreshInstantOrders = function() { return loadInstantOrders(true); };
  window.setInstantOrderFilter = function(filter) { state.instantOrderFilter = filter || 'all'; render(); };

  function instantVisibleOrders() {
    const f = state.instantOrderFilter || 'all';
    const doneSet = new Set(['delivered']);
    const cancelSet = new Set(['cancelled', 'rejected', 'returned', 'disposed']);
    return (Array.isArray(state.instantOrders) ? state.instantOrders : []).filter((o) => {
      if (!o || o.archived) return false;
      const st = String(o.courierStatus || 'draft').toLowerCase();
      if (f === 'active') return st !== 'draft' && !doneSet.has(st) && !cancelSet.has(st);
      if (f === 'draft') return st === 'draft';
      if (f === 'done') return doneSet.has(st);
      if (f === 'cancelled') return cancelSet.has(st);
      return true;
    });
  }

  function renderInstantOrderCard(o) {
    const st = String(o.courierStatus || 'draft').toLowerCase();
    const meta = instantOrderStatusMeta(st);
    const isPaid = String(o.paymentStatus || '').toUpperCase() === 'PAID';
    const isCancel = st === 'cancelled' || st === 'rejected' || st === 'returned' || st === 'disposed';
    const canCancel = st !== 'delivered' && !isCancel;
    const itemVal = Number(o.itemValue || 0);
    const fee = Number(o.shippingFee || 0);
    const total = itemVal + fee;
    const courierLabel = o.courierCompany || o.courierServiceName
      ? formatInstantCourierLabel(o.courierCompany, o.courierServiceName, o.courierName)
      : 'Belum pilih kurir';
    const driverBox = (o.driverName || o.waybillId || o.trackingLink)
      ? `<div class="io-driver-box">
          ${o.driverName ? `<div><i class="fas fa-id-badge"></i> <b>${esc(o.driverName)}</b>${o.driverPlateNumber ? ` · ${esc(o.driverPlateNumber)}` : ''}${o.driverPhone ? ` · <a href="tel:${esc(o.driverPhone)}">${esc(o.driverPhone)}</a>` : ''}</div>` : ''}
          ${o.waybillId ? `<div class="io-subline">Resi: <span class="num">${esc(o.waybillId)}</span></div>` : ''}
        </div>`
      : '';
    const posBadge = o.posTxId
      ? `<span class="io-pill ok"><i class="fas fa-receipt"></i> Omzet: ${esc(o.posTxUserName || o.posTxUser || o.dispatchedByName || '-')}</span>`
      : (!isCancel && st !== 'draft' && itemVal > 0
        ? `<span class="io-pill info"><i class="fas fa-clock"></i> Sampai → otomatis omzet ${esc(o.dispatchedByName || o.createdByName || '-')}</span>`
        : '');

    return `<div class="io-card">
      <div class="io-card-head">
        <div class="grow">
          <div class="io-id-row">
            <span class="io-order-id num">${esc(o.id)}</span>
            <span class="io-time">${esc(instantOrderTimeLabel(o.createdAtMs))}</span>
          </div>
          <div class="io-cust-name">${esc(o.customerName)} <span class="io-phone num">· ${esc(o.customerPhone)}</span></div>
        </div>
        <div class="io-total-col">
          <div class="io-total-val num">${rp(total)}</div>
          <div class="io-total-sub num">${rp(itemVal)} + ${rp(fee)}</div>
        </div>
      </div>
      <div class="io-pill-row">
        <span class="io-pill ${meta.cls}"><i class="fas ${meta.icon}"></i> ${esc(meta.label)}</span>
        <span class="io-pill ${isPaid ? 'ok' : 'warn'}"><i class="fas ${isPaid ? 'fa-check' : 'fa-clock'}"></i> ${isPaid ? 'LUNAS' : 'BELUM BAYAR'}</span>
        <span class="io-pill neutral"><i class="fas fa-motorcycle"></i> ${esc(courierLabel)}</span>
        ${posBadge}
      </div>
      <div class="io-detail-line"><i class="fas fa-bag-shopping"></i> <span><b>${esc(o.itemName || 'Kerudung')}</b> (${Number(o.weightGram || 250)}g)</span></div>
      <div class="io-detail-line"><i class="fas fa-location-dot"></i> <span>${esc(o.customerAddress || '-')}</span></div>
      ${o.dispatchedByName ? `<div class="io-detail-line"><i class="fas fa-user-check"></i> <span>Kurir dipanggil oleh: <b>${esc(o.dispatchedByName)}</b></span></div>` : (o.createdByName ? `<div class="io-detail-line"><i class="fas fa-user"></i> <span>Dibuat oleh: <b>${esc(o.createdByName)}</b></span></div>` : '')}
      ${o.customerNote ? `<div class="io-detail-line"><i class="fas fa-note-sticky"></i> <span>${esc(o.customerNote)}</span></div>` : ''}
      ${driverBox}
      <div class="io-actions">
        ${(st === 'draft' || isCancel) ? `<button type="button" class="btn primary" style="background:#00AA13 !important;color:#fff !important;border-color:#00AA13 !important" onclick="openInstantOrderFormModal('${esc(o.id)}')"><i class="fas fa-motorcycle"></i> Panggil Kurir</button>` : ''}
        ${(o.biteshipOrderId && st !== 'draft') ? `<button type="button" class="btn" onclick="syncInstantOrder('${esc(o.id)}')"><i class="fas fa-rotate"></i> Status</button>` : ''}
        ${(o.trackingLink && !isCancel) ? `<a class="btn" href="${esc(o.trackingLink)}" target="_blank" rel="noopener"><i class="fas fa-map-location-dot"></i> Lacak</a>` : ''}
        <a class="btn green" href="${esc(instantOrderWaHref(o))}" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i> WA</a>
        <button type="button" class="btn" onclick="printInstantOrderLabel('${esc(o.id)}')"><i class="fas fa-print"></i> Label</button>
        ${(!o.posTxId && !isCancel) ? `<button type="button" class="btn" onclick="openInstantRecordOmzetModal('${esc(o.id)}')"><i class="fas fa-cash-register"></i> Omzet</button>` : ''}
        ${!isPaid && !isCancel ? `<button type="button" class="btn amber" onclick="toggleInstantOrderPaid('${esc(o.id)}', true)"><i class="fas fa-check"></i> Lunas</button>` : ''}
        ${canCancel ? `<button type="button" class="btn io-btn-danger" onclick="cancelInstantOrder('${esc(o.id)}')"><i class="fas fa-xmark"></i> Batal</button>` : ''}
        ${(st === 'draft' || isCancel) ? `<button type="button" class="btn io-btn-danger" onclick="archiveInstantOrder('${esc(o.id)}')"><i class="fas fa-trash"></i> Hapus</button>` : ''}
      </div>
    </div>`;
  }

  function renderInstantOrderPage() {
    const orders = (Array.isArray(state.instantOrders) ? state.instantOrders : []).filter((o) => o && !o.archived);
    const todayDk = dateKey();
    const todayOrders = orders.filter((o) => String(o.dateKey || '') === todayDk && String(o.courierStatus || '').toLowerCase() !== 'cancelled');
    const todayItemSum = todayOrders.reduce((s, o) => s + Number(o.itemValue || 0), 0);
    const todayShipSum = todayOrders.reduce((s, o) => s + Number(o.shippingFee || 0), 0);
    const s = state.instantOrderSettings || {};
    const filter = state.instantOrderFilter || 'all';
    const visible = instantVisibleOrders();

    const banners = [];
    if (state.instantOrderLoadedAt && !state.instantOrderConfigured) {
      banners.push(`<div class="io-banner bad"><i class="fas fa-triangle-exclamation"></i> <div><b>BITESHIP_API_KEY belum diset</b><div class="io-subline">Tambahkan secret <code>BITESHIP_API_KEY</code> di Supabase Edge Functions (rocky-notif) lalu Refresh.</div></div></div>`);
    } else if (state.instantOrderLoadedAt && !s.originPhone) {
      banners.push(`<div class="io-banner warn"><i class="fas fa-phone"></i> <div class="grow"><b>No. WA Toko belum diisi</b><div class="io-subline">Wajib diisi agar driver Grab/GoSend bisa hubungi toko saat pickup.</div></div><button type="button" class="btn primary" style="padding:6px 10px;font-size:11px;white-space:nowrap" onclick="openInstantOrderSettingsModal()">Isi</button></div>`);
    }
    if (state.instantOrderError) {
      banners.push(`<div class="io-banner bad"><i class="fas fa-circle-exclamation"></i> <div><b>Gagal load:</b> ${esc(state.instantOrderError)}</div></div>`);
    }

    const modeBadge = state.instantOrderConfigured
      ? `<span class="io-pill ${state.instantOrderMode === 'live' ? 'ok' : 'warn'}">${state.instantOrderMode === 'live' ? 'LIVE' : 'TEST'}</span>`
      : '';

    const filters = [
      ['all', 'Semua'],
      ['active', 'Aktif'],
      ['draft', 'Draft'],
      ['done', 'Selesai'],
      ['cancelled', 'Batal'],
    ].map(([k, l]) => `<button type="button" class="io-filter ${filter === k ? 'active' : ''}" onclick="setInstantOrderFilter('${k}')">${l}</button>`).join('');

    return `<div class="wrap">
      ${header('Order Instan', 'Panggil kurir Biteship & riwayat')}
      <div class="io-toolbar">
        <div class="io-origin-pill">${modeBadge} <span><i class="fas fa-store"></i> ${esc(s.originName || 'Rocky Hijab')} · ${esc(s.couriers || 'grab,gojek')}</span></div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn" style="padding:7px 10px;font-size:11.5px;" onclick="openInstantOrderSettingsModal()" title="Pengaturan Pengirim"><i class="fas fa-gear"></i></button>
          <button type="button" class="btn" style="padding:7px 10px;font-size:11.5px;" onclick="refreshInstantOrders()" title="Refresh"><i class="fas fa-rotate ${state.instantOrderLoading ? 'fa-spin' : ''}"></i></button>
        </div>
      </div>
      ${banners.join('')}
      <div class="card pad mb">
        <div class="grid3" style="text-align:center;">
          <div><div class="tiny">Hari Ini</div><div class="amt num">${todayOrders.length}</div></div>
          <div><div class="tiny">Barang</div><div class="amt num" style="font-size:15px;">${rp(todayItemSum)}</div></div>
          <div><div class="tiny">Ongkir</div><div class="amt num" style="font-size:15px;">${rp(todayShipSum)}</div></div>
        </div>
        <button type="button" class="btn primary full" style="margin-top:12px;" onclick="openInstantOrderFormModal('')"><i class="fas fa-plus"></i> Buat Order Instan / Panggil Kurir</button>
      </div>
      <div class="io-filter-row">${filters}</div>
      <div class="io-list">
        ${state.instantOrderLoading && !state.instantOrderLoadedAt
          ? '<div class="empty">Memuat Order Instan...</div>'
          : (visible.length ? visible.map(renderInstantOrderCard).join('') : '<div class="empty">Belum ada transaksi Order Instan untuk filter ini.</div>')}
      </div>
    </div>`;
  }

  function renderInstantRateCardsHtml() {
    const d = instantOrderDraft;
    if (!d) return '';
    if (d.ratesLoading) return '<div class="io-subline" style="padding:10px 0;"><i class="fas fa-circle-notch fa-spin"></i> Menghitung ongkir Biteship...</div>';
    if (d.ratesError) return `<div class="io-banner bad" style="margin:8px 0 0;"><span>${esc(d.ratesError)}</span></div>`;
    if (!Array.isArray(d.rates) || !d.rates.length) return '';
    const inactive = Array.isArray(d.inactiveCouriers) && d.inactiveCouriers.length
      ? `<div class="io-subline" style="margin-top:6px;">Kurir belum aktif di Biteship: ${esc(d.inactiveCouriers.join(', '))}</div>`
      : '';
    return `<div class="io-go-rates">${d.rates.map((r, idx) => {
      const active = d.selectedRate && d.selectedRate.company === r.company && d.selectedRate.type === r.type;
      const rateLabel = formatInstantCourierLabel(r.company, r.courierServiceName || r.type, r.courierName);
      const comp = String(r.company || '').toLowerCase();
      const badgeTxt = comp === 'gojek' ? 'Go' : (comp === 'grab' ? 'G' : (rateLabel.slice(0, 1).toUpperCase() || 'K'));
      const badgeCls = comp === 'gojek' ? 'is-go' : (comp === 'grab' ? 'is-grab' : 'is-other');
      return `<button type="button" class="io-go-rate ${active ? 'active' : ''}" onclick="selectInstantRate(${idx})">
        <span class="io-go-badge ${badgeCls}" aria-hidden="true">${esc(badgeTxt)}</span>
        <div class="grow" style="text-align:left;min-width:0;">
          <div class="io-go-rate-name">${esc(rateLabel)}</div>
          <div class="io-go-rate-sub">${esc(r.duration || '-')} · ${esc(r.collectionMethod || 'Jemput')}${r.availableForCod ? ' · COD' : ''}</div>
        </div>
        <div class="io-go-rate-price num">${rp(r.price)}</div>
      </button>`;
    }).join('')}</div>${inactive}`;
  }

  function updateInstantTotalsUi() {
    const d = instantOrderDraft;
    if (!d) return;
    const itemVal = Math.max(0, parseMoney(document.getElementById('ioItemValue')?.value || d.itemValue || 0));
    const fee = Number(d.selectedRate?.price || d.shippingFee || 0);
    const total = itemVal + fee;
    const elItem = document.getElementById('ioSumItem');
    const elFee = document.getElementById('ioSumFee');
    const elTotal = document.getElementById('ioSumTotal');
    if (elItem) elItem.textContent = rp(itemVal);
    if (elFee) elFee.textContent = rp(fee);
    if (elTotal) elTotal.textContent = rp(total);
  }

  function syncInstantDraftFromForm() {
    if (!instantOrderDraft) return;
    const g = (id) => document.getElementById(id)?.value;
    instantOrderDraft.customerName = String(g('ioCustName') ?? instantOrderDraft.customerName ?? '').trim();
    instantOrderDraft.customerPhone = String(g('ioCustPhone') ?? instantOrderDraft.customerPhone ?? '').trim();
    instantOrderDraft.destinationInput = String(g('ioDestInput') ?? instantOrderDraft.destinationInput ?? '').trim();
    instantOrderDraft.customerAddress = String(g('ioCustAddress') ?? instantOrderDraft.customerAddress ?? '').trim();
    instantOrderDraft.customerNote = String(g('ioCustNote') ?? instantOrderDraft.customerNote ?? '').trim();
    instantOrderDraft.itemName = String(g('ioItemName') ?? instantOrderDraft.itemName ?? '').trim();
    instantOrderDraft.itemValue = Math.max(0, parseMoney(g('ioItemValue') ?? instantOrderDraft.itemValue ?? 0));
    instantOrderDraft.weightGram = Math.max(50, Math.round(Number(g('ioWeight') ?? instantOrderDraft.weightGram ?? 250)) || 250);
    instantOrderDraft.paymentStatus = document.getElementById('ioPaidToggle')?.checked ? 'PAID' : 'UNPAID';
  }

  window.onInstantFormAmountInput = function(el) {
    formatMoneyInput(el);
    updateInstantTotalsUi();
  };

  window.closeInstantOrderForm = function() {
    if (typeof closeInstantDestSheet === 'function') closeInstantDestSheet();
    if (typeof closeInstantMapPicker === 'function') closeInstantMapPicker();
    document.getElementById('ioFormOverlay')?.remove();
  };

  window.openInstantOrderFormModal = function(orderId = '') {
    closeInstantOrderForm();
    const existing = orderId ? state.instantOrders.find((o) => String(o.id) === String(orderId)) : null;
    const s = state.instantOrderSettings || {};
    instantOrderDraft = {
      orderId: existing?.id || '',
      customerName: existing?.customerName || '',
      customerPhone: existing?.customerPhone || '',
      destinationInput: existing?.destinationInput || (existing?.destinationLat ? `${existing.destinationLat}, ${existing.destinationLng}` : ''),
      destinationLat: existing?.destinationLat || '',
      destinationLng: existing?.destinationLng || '',
      customerAddress: existing?.customerAddress || '',
      customerNote: existing?.customerNote || '',
      itemName: existing?.itemName || 'Kerudung Rocky Hijab',
      itemValue: Number(existing?.itemValue || 0),
      weightGram: Number(existing?.weightGram || s.defaultWeightGram || 250),
      paymentStatus: existing?.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID',
      shippingFee: Number(existing?.shippingFee || 0),
      rates: [],
      ratesLoading: false,
      ratesError: '',
      inactiveCouriers: [],
      selectedRate: existing?.courierCompany && existing?.courierType ? {
        company: existing.courierCompany,
        courierServiceName: existing.courierServiceName || `${existing.courierCompany} ${existing.courierType}`,
        type: existing.courierType,
        price: Number(existing.shippingFee || 0),
      } : null,
    };

    const modeBadge = state.instantOrderConfigured
      ? `<span class="io-go-mode ${state.instantOrderMode === 'live' ? 'live' : 'test'}">${state.instantOrderMode === 'live' ? 'LIVE' : 'TEST'}</span>`
      : '';

    const wrap = document.createElement('div');
    wrap.id = 'ioFormOverlay';
    wrap.className = 'io-go-overlay';
    wrap.innerHTML = `<div class="io-go-shell" role="dialog" aria-modal="true" aria-label="Kirim Instan">
      <div class="io-go-topbar">
        <button type="button" class="io-go-back" onclick="closeInstantOrderForm()" aria-label="Kembali">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>
        </button>
        <div class="io-go-top-title">
          <b>${existing ? esc(`Order ${existing.id}`) : 'Kirim Instan'}</b>
          <span>${esc(s.originName || 'Rocky Hijab')} · Kurir Express</span>
        </div>
        ${modeBadge}
      </div>

      <div class="io-go-scroll">
        <div class="io-go-card">
          <div class="io-go-card-head">Rute Pengiriman</div>
          <div class="io-fs-card io-fs-card-compact">
            <div class="io-fs-row">
              <span class="io-fs-dot origin" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>
              </span>
              <div class="io-fs-origin-txt">${esc(s.originName || 'Rocky Hijab')} · Pasar Cicurug</div>
            </div>
            <div class="io-fs-sep"><span class="io-fs-dots"></span><span class="io-fs-hair"></span></div>
            <div class="io-fs-row">
              <span class="io-fs-dot dest" aria-hidden="true"><span class="io-fs-dot-core"></span></span>
              <input id="ioDestInput" class="io-fs-input" autocomplete="off" placeholder="Paste alamat lengkap / shareloc WA" oninput="onInstantDestInput(this)" value="${esc(instantOrderDraft.destinationInput)}">
              <button type="button" class="io-fs-clear" style="display:inline-flex;background:#e5e7eb;color:#111827;" onclick="openInstantDestSheet()" title="Cari lokasi layar penuh" aria-label="Cari lokasi">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
              </button>
            </div>
          </div>
          <div id="ioDestSuggestMain" class="io-fs-results" style="display:none;margin-top:8px;"></div>
          <div class="io-fs-pills">
            <button type="button" class="io-fs-pill" onclick="openInstantMapPicker('order')">
              <span class="io-fs-pill-ico green"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s-7-5.6-7-11a7 7 0 1 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="11" r="2.5"/></svg></span>
              Pilih lewat peta
            </button>
            <button type="button" class="io-fs-pill" onclick="checkInstantLocationOnly(true)">
              <span class="io-fs-pill-ico orange"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg></span>
              Cek shareloc WA
            </button>
          </div>
          <div id="ioCoordInfo" class="io-go-hint">${instantOrderDraft.destinationLat ? `✓ Koordinat tujuan: ${esc(instantOrderDraft.destinationLat)}, ${esc(instantOrderDraft.destinationLng)}` : 'Paste link shareloc WA lalu tekan "Cek shareloc WA", atau tap ikon kaca pembesar.'}</div>
          <div class="io-go-divider"></div>
          <label class="io-go-label">Alamat Lengkap Tujuan</label>
          <textarea id="ioCustAddress" class="io-go-input" rows="2" placeholder="Paste alamat lengkap WA di sini juga bisa" oninput="this.dataset.autoGeo='0';if(/patokan\s*:/i.test(this.value))ioAutoFillFromPaste(this.value)">${esc(instantOrderDraft.customerAddress)}</textarea>
          <label class="io-go-label" style="margin-top:10px;">Catatan untuk Driver (opsional)</label>
          <input id="ioCustNote" class="io-go-input" placeholder="Mis. pagar hitam sebelah warung" oninput="this.dataset.autoPatokan='0'" value="${esc(instantOrderDraft.customerNote)}">
        </div>

        <div class="io-go-card">
          <div class="io-go-rate-head">
            <div class="io-go-card-head" style="margin:0;">Detail Penerima</div>
            <button type="button" class="io-go-check-btn" onclick="printInstantLabelDraft()">Cetak alamat</button>
          </div>
          <div class="io-go-grid2">
            <div><label class="io-go-label">Nama penerima</label><input id="ioCustName" class="io-go-input" placeholder="Mis. Siti" value="${esc(instantOrderDraft.customerName)}"></div>
            <div><label class="io-go-label">No. WhatsApp</label><input id="ioCustPhone" class="io-go-input" type="tel" placeholder="0812..." value="${esc(instantOrderDraft.customerPhone)}"></div>
          </div>
        </div>

        <div class="io-go-card">
          <div class="io-go-card-head">Detail Paket</div>
          <label class="io-go-label">Nama / rincian barang</label>
          <input id="ioItemName" class="io-go-input" placeholder="Mis. Pashmina Voal 2 pcs (Hitam, Sage)" value="${esc(instantOrderDraft.itemName)}">
          <div class="io-go-grid2" style="margin-top:10px;">
            <div><label class="io-go-label">Harga barang (Rp)</label><input id="ioItemValue" class="io-go-input num" type="tel" inputmode="numeric" placeholder="0" oninput="onInstantFormAmountInput(this)" value="${instantOrderDraft.itemValue ? rupiah(instantOrderDraft.itemValue) : ''}"></div>
            <div><label class="io-go-label">Berat (gram)</label><input id="ioWeight" class="io-go-input num" type="number" inputmode="numeric" min="50" value="${instantOrderDraft.weightGram}"></div>
          </div>
          <label class="io-go-switch-row">
            <span>
              <b>Customer sudah bayar (LUNAS)</b>
              <small>Aktifkan jika pembayaran sudah diterima</small>
            </span>
            <input id="ioPaidToggle" class="io-go-switch" type="checkbox" ${instantOrderDraft.paymentStatus === 'PAID' ? 'checked' : ''}>
          </label>
        </div>

        <div class="io-go-card">
          <div class="io-go-rate-head">
            <div class="io-go-card-head" style="margin:0;">Layanan Kurir</div>
            <button type="button" class="io-go-check-btn" onclick="fetchInstantRates()">Cek ongkir</button>
          </div>
          <div id="ioRatesContainer">${renderInstantRateCardsHtml() || '<div class="io-go-hint" style="margin-top:6px;">Tekan <b>Cek ongkir</b> untuk melihat tarif Grab &amp; GoSend real-time.</div>'}</div>
        </div>
      </div>

      <div class="io-go-dock">
        <div id="ioDockErr" class="io-go-dock-err" style="display:none;"></div>
        <div class="io-go-dock-sum">
          <div class="io-go-dock-meta">
            <span>Total tagihan WA</span>
            <small class="num">Barang <b id="ioSumItem">${rp(instantOrderDraft.itemValue)}</b> · Ongkir <b id="ioSumFee">${rp(instantOrderDraft.shippingFee)}</b></small>
          </div>
          <div id="ioSumTotal" class="io-go-dock-total num">${rp(instantOrderDraft.itemValue + instantOrderDraft.shippingFee)}</div>
        </div>
        <div class="io-go-dock-btns">
          <button type="button" class="io-go-sec-btn" onclick="copyInstantInvoiceDraft()">Copy WA</button>
          <button type="button" class="io-go-sec-btn" onclick="submitInstantOrder('draft')">Draft</button>
          <button type="button" class="io-go-cta" onclick="submitInstantOrder('dispatch')">Panggil Kurir</button>
        </div>
      </div>
    </div>`;
    document.body.appendChild(wrap);
    pushModalHistory('ioFormOverlay');
  };

  window.checkInstantLocationOnly = async function(tryClipboard = false) {
    syncInstantDraftFromForm();
    const el = document.getElementById('ioCoordInfo');
    const elDest = document.getElementById('ioDestInput');
    let rawInput = String(instantOrderDraft.destinationInput || '').trim();
    if (!rawInput && tryClipboard && navigator.clipboard?.readText) {
      try {
        const clip = String(await navigator.clipboard.readText() || '').trim();
        if (clip) {
          rawInput = clip;
          instantOrderDraft.destinationInput = clip;
          if (elDest) elDest.value = clip;
        }
      } catch (_) {}
    }
    if (!rawInput) {
      if (el) el.textContent = 'Tempel link shareloc WA, alamat lengkap, Kode Plus, atau koordinat dulu.';
      toast('Masukkan lokasi tujuan dulu', true);
      return false;
    }
    const s = state.instantOrderSettings || {};
    const pc = ioDecodePlusCode(rawInput, Number(s.originLat ?? -6.786168), Number(s.originLng ?? 106.780918));
    if (pc && !ioIsCoordOrUrl(rawInput)) {
      if (el) el.textContent = `Membaca Kode Plus ${pc.code}...`;
      const geo = await ioSmartGeocodeSearch(rawInput, Number(s.originLat ?? -6.786168), Number(s.originLng ?? 106.780918));
      window.__ioLastSuggestRows = geo.rows;
      window.__ioLastParsedAddr = geo.parsed;
      if (geo.rows.length) {
        window.pickInstantDestSuggest(0);
        return true;
      }
    }
    if (!ioIsCoordOrUrl(rawInput)) {
      openInstantDestSheet(true);
      return false;
    }
    if (el) el.textContent = 'Membaca titik lokasi...';
    try {
      const res = await instantOrderApi('/instant-order-resolve-location', {
        method: 'POST',
        body: { input: rawInput },
      });
      instantOrderDraft.destinationLat = res.lat;
      instantOrderDraft.destinationLng = res.lng;
      if (el) el.textContent = `✓ Koordinat terbaca: ${res.lat}, ${res.lng} (mengambil alamat...)`;
      // Otomatis isi Alamat Lengkap Tujuan dari reverse-geocode Nominatim
      const elAddr = document.getElementById('ioCustAddress');
      let addrFilled = false;
      try {
        const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=id&lat=${encodeURIComponent(res.lat)}&lon=${encodeURIComponent(res.lng)}`);
        const geoData = await geoRes.json().catch(() => null);
        const disp = String(geoData?.display_name || '').trim();
        if (disp && elAddr && (!elAddr.value.trim() || elAddr.dataset.autoGeo === '1')) {
          elAddr.value = disp;
          elAddr.dataset.autoGeo = '1';
          instantOrderDraft.customerAddress = disp;
          addrFilled = true;
        }
      } catch (_) {}
      if (el) {
        el.textContent = addrFilled
          ? `✓ Koordinat: ${res.lat}, ${res.lng} · Alamat terisi otomatis`
          : `✓ Koordinat terbaca: ${res.lat}, ${res.lng}`;
      }
      toast(addrFilled ? 'Titik & alamat otomatis terisi' : 'Titik lokasi berhasil dibaca');
      return true;
    } catch (e) {
      if (el) el.textContent = `Gagal: ${e.message}`;
      toast(e.message, true);
      return false;
    }
  };

  window.fetchInstantRates = async function() {
    syncInstantDraftFromForm();
    if (!instantOrderDraft.destinationInput && !instantOrderDraft.destinationLat) {
      return toast('Masukkan link shareloc Google Maps atau koordinat dulu', true);
    }
    instantOrderDraft.ratesLoading = true;
    instantOrderDraft.ratesError = '';
    const box = document.getElementById('ioRatesContainer');
    if (box) box.innerHTML = renderInstantRateCardsHtml();
    try {
      const res = await instantOrderApi('/instant-order-rates', {
        method: 'POST',
        body: {
          destinationInput: instantOrderDraft.destinationInput,
          destinationLat: instantOrderDraft.destinationLat || undefined,
          destinationLng: instantOrderDraft.destinationLng || undefined,
          itemName: instantOrderDraft.itemName || 'Kerudung Rocky Hijab',
          itemValue: instantOrderDraft.itemValue || 50000,
          weightGram: instantOrderDraft.weightGram || 250,
        },
      });
      instantOrderDraft.destinationLat = res.destination?.lat || instantOrderDraft.destinationLat;
      instantOrderDraft.destinationLng = res.destination?.lng || instantOrderDraft.destinationLng;
      instantOrderDraft.rates = Array.isArray(res.pricing) ? res.pricing : [];
      instantOrderDraft.inactiveCouriers = Array.isArray(res.inactiveCouriers) ? res.inactiveCouriers : [];
      if (instantOrderDraft.rates.length) {
        instantOrderDraft.selectedRate = instantOrderDraft.rates[0];
        instantOrderDraft.shippingFee = instantOrderDraft.rates[0].price;
      }
      const elCoord = document.getElementById('ioCoordInfo');
      if (elCoord && instantOrderDraft.destinationLat) {
        elCoord.textContent = `✓ Koordinat tujuan: ${instantOrderDraft.destinationLat}, ${instantOrderDraft.destinationLng}`;
      }
      updateInstantTotalsUi();
    } catch (e) {
      instantOrderDraft.rates = [];
      instantOrderDraft.ratesError = e.message || 'Gagal cek ongkir Biteship';
      toast(instantOrderDraft.ratesError, true);
    } finally {
      instantOrderDraft.ratesLoading = false;
      if (box) box.innerHTML = renderInstantRateCardsHtml();
    }
  };

  window.selectInstantRate = function(idx) {
    if (!instantOrderDraft || !Array.isArray(instantOrderDraft.rates)) return;
    const picked = instantOrderDraft.rates[idx];
    if (!picked) return;
    instantOrderDraft.selectedRate = picked;
    instantOrderDraft.shippingFee = Number(picked.price || 0);
    const box = document.getElementById('ioRatesContainer');
    if (box) box.innerHTML = renderInstantRateCardsHtml();
    updateInstantTotalsUi();
  };

  window.copyInstantInvoiceDraft = function() {
    syncInstantDraftFromForm();
    const d = instantOrderDraft;
    const fee = Number(d.selectedRate?.price || d.shippingFee || 0);
    const svc = d.selectedRate?.courierServiceName || 'Kurir Instan';
    const text = buildInstantWaText({
      id: d.orderId || 'BARU',
      customerName: d.customerName || 'Kak',
      itemName: d.itemName || 'Kerudung Rocky Hijab',
      itemValue: d.itemValue || 0,
      shippingFee: fee,
      courierCompany: d.selectedRate?.company || '',
      courierServiceName: svc,
      paymentStatus: d.paymentStatus,
    });
    copyInstantText(text, 'Ringkasan tagihan WA disalin');
  };

  
function ioConfirmDispatch(info) {
  return new Promise((resolve) => {
    const badge = info.isTest
      ? '<span style="background:#facc15;color:#713f12;font-size:11px;font-weight:900;letter-spacing:.08em;padding:4px 10px;border-radius:999px">TEST</span>'
      : '<span style="background:#00AA13;color:#fff;font-size:11px;font-weight:900;letter-spacing:.08em;padding:4px 10px;border-radius:999px">REAL</span>';
    const row = (k, v) => `<div style="display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid #eef2f0"><span style="color:#6b7280;font-size:13px">${k}</span><b style="font-size:13.5px;text-align:right">${esc(v)}</b></div>`;
    const ov = document.createElement("div");
    ov.style.cssText = "position:fixed;inset:0;background:rgba(10,20,14,.55);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
    ov.innerHTML = `<div style="background:#fff;border-radius:20px;max-width:380px;width:100%;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,.3)">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><div style="font-size:18px;font-weight:900">Panggil Kurir</div>${badge}</div>
      ${row("Customer", info.customer)}${row("Kurir", info.courier)}${row("Ongkir", info.ongkir)}${row("Barang", info.barang)}
      <div style="display:flex;gap:10px;margin-top:18px">
        <button type="button" data-act="no" style="flex:1;padding:13px;border-radius:999px;border:1.5px solid #d1d5db;background:#fff;font-weight:800;cursor:pointer">Batal</button>
        <button type="button" data-act="yes" style="flex:1.4;padding:13px;border-radius:999px;border:none;background:#00AA13;color:#fff;font-weight:900;cursor:pointer">Panggil Kurir</button>
      </div></div>`;
    const done = (v) => { ov.remove(); resolve(v); };
    ov.addEventListener("click", (e) => { if (e.target === ov) done(false); });
    ov.querySelector('[data-act="no"]').onclick = () => done(false);
    ov.querySelector('[data-act="yes"]').onclick = () => done(true);
    document.body.appendChild(ov);
  });
}

  window.submitInstantOrder = async function(mode = 'dispatch') {
    syncInstantDraftFromForm();
    const d = instantOrderDraft;
    const errEl = document.getElementById('ioDockErr');
    const showErr = (msg) => {
      if (errEl) { errEl.textContent = msg; errEl.style.display = 'block'; }
      toast(msg, true);
    };
    if (errEl) { errEl.textContent = ''; errEl.style.display = 'none'; }
    if (!d.customerName) return showErr('Nama penerima wajib diisi.');
    if (!d.customerPhone) return showErr('No. WhatsApp penerima wajib diisi.');
    if (!d.customerAddress) return showErr('Alamat lengkap tujuan wajib diisi.');
    if (!d.destinationInput && !d.destinationLat) return showErr('Titik lokasi / shareloc Maps wajib diisi.');

    if (mode === 'dispatch') {
      if (!d.selectedRate?.company || !d.selectedRate?.type) {
        return showErr('Tekan "Cek ongkir" dan pilih layanan kurir dulu.');
      }
      const ok = await ioConfirmDispatch({
        isTest: state.instantOrderMode === 'test',
        customer: `${d.customerName} (${d.customerPhone})`,
        courier: formatInstantCourierLabel(d.selectedRate.company, d.selectedRate.courierServiceName || d.selectedRate.type, d.selectedRate.courierName),
        ongkir: rp(Number(d.selectedRate.price || 0)),
        barang: rp(d.itemValue),
      });
      if (!ok) return;
    }

    setBusy(true);
    try {
      const res = await instantOrderApi('/instant-order-create', {
        method: 'POST',
        body: {
          mode,
          orderId: d.orderId || undefined,
          customerName: d.customerName,
          customerPhone: d.customerPhone,
          customerAddress: d.customerAddress,
          customerNote: d.customerNote,
          destinationInput: d.destinationInput,
          destinationLat: d.destinationLat || undefined,
          destinationLng: d.destinationLng || undefined,
          itemName: d.itemName || 'Kerudung Rocky Hijab',
          itemValue: d.itemValue || 0,
          weightGram: d.weightGram || 250,
          paymentStatus: d.paymentStatus,
          courierCompany: d.selectedRate?.company || '',
          courierServiceName: d.selectedRate?.courierServiceName || '',
          courierType: d.selectedRate?.type || '',
          shippingFee: Number(d.selectedRate?.price || d.shippingFee || 0),
        },
      });
      const labelOrder = res.order || { id: d.orderId || 'BARU', customerName: d.customerName, customerPhone: d.customerPhone, customerAddress: d.customerAddress, customerNote: d.customerNote, itemName: d.itemName, weightGram: d.weightGram, paymentStatus: d.paymentStatus, courierCompany: d.selectedRate?.company || '', courierServiceName: d.selectedRate?.courierServiceName || '', courierType: d.selectedRate?.type || '' };
      const labelText = mode === 'dispatch' ? buildInstantShippingLabelText(labelOrder) : '';
      closeInstantOrderForm();
      instantOrderDraft = null;
      await loadInstantOrders(false);
      toast(mode === 'dispatch' ? `Kurir dipanggil untuk ${res.order?.id || 'order'}` : `Draft ${res.order?.id || ''} disimpan`);
      if (mode === 'dispatch' && labelText) openReceiptPreview(labelText, `Label ${labelOrder.id || ''}`);
    } catch (e) {
      showErr(e.message || 'Gagal memproses order instan');
    } finally {
      setBusy(false);
    }
  };

  window.syncInstantOrder = async function(orderId) {
    setBusy(true);
    try {
      const res = await instantOrderApi('/instant-order-sync', { method: 'POST', body: { orderId } });
      await loadInstantOrders(false);
      toast(res.autoRecorded
        ? `Sampai! Omzet otomatis masuk ke ${res.order?.posTxUserName || res.order?.posTxUser || 'user'}`
        : `Status diperbarui: ${instantOrderStatusMeta(res.order?.courierStatus).label}`);
    } catch (e) {
      toast(e.message || 'Gagal sinkronisasi status', true);
    } finally {
      setBusy(false);
    }
  };

  window.cancelInstantOrder = async function(orderId) {
    const o = state.instantOrders.find((x) => String(x.id) === String(orderId));
    if (!o) return;
    const msg = o.biteshipOrderId
      ? `Batalkan order ${o.id} dan pickup kurir di Biteship?`
      : `Batalkan draft order ${o.id}?`;
    if (!confirm(msg)) return;
    setBusy(true);
    try {
      await instantOrderApi('/instant-order-cancel', { method: 'POST', body: { orderId, reason: 'Dibatalkan admin toko' } });
      await loadInstantOrders(false);
      toast(`Order ${orderId} dibatalkan`);
    } catch (e) {
      toast(e.message || 'Gagal membatalkan order', true);
    } finally {
      setBusy(false);
    }
  };

  window.archiveInstantOrder = async function(orderId) {
    if (!confirm(`Hapus order ${orderId} dari daftar?`)) return;
    setBusy(true);
    try {
      await instantOrderApi('/instant-order-update', { method: 'POST', body: { orderId, archived: true } });
      state.instantOrders = state.instantOrders.filter((x) => String(x.id) !== String(orderId));
      render();
      toast('Order dihapus dari daftar');
    } catch (e) {
      toast(e.message || 'Gagal menghapus order', true);
    } finally {
      setBusy(false);
    }
  };

  window.toggleInstantOrderPaid = async function(orderId, paid = true) {
    setBusy(true);
    try {
      await instantOrderApi('/instant-order-update', { method: 'POST', body: { orderId, paymentStatus: paid ? 'PAID' : 'UNPAID' } });
      await loadInstantOrders(false);
      toast(paid ? 'Ditandai LUNAS' : 'Ditandai BELUM BAYAR');
    } catch (e) {
      toast(e.message || 'Gagal ubah status bayar', true);
    } finally {
      setBusy(false);
    }
  };

  window.openInstantRecordOmzetModal = function(orderId) {
    const o = state.instantOrders.find((x) => String(x.id) === String(orderId));
    if (!o) return toast('Order tidak ditemukan', true);
    if (o.posTxId) return toast('Order ini sudah tercatat di omzet kasir', true);
    const body = `<div class="form">
      <div class="io-summary-box">
        <div class="io-sum-row"><span>Order</span><b>${esc(o.id)}</b></div>
        <div class="io-sum-row"><span>Harga Barang (masuk omzet)</span><b class="num">${rp(o.itemValue || 0)}</b></div>
        <div class="io-sum-row"><span>Ongkir (TIDAK masuk omzet)</span><b class="num">${rp(o.shippingFee || 0)}</b></div>
      </div>
      <div>
        <label class="io-label">Catat Atas Nama User</label>
        <select id="ioPosUser" class="input">${optionUsers(o.dispatchedBy || o.createdBy || state.user?.username)}</select>
        <div class="io-subline">Default user yang memanggil kurir agar omzet &amp; bonus sesuai pelaksana transaksi.</div>
      </div>
      <div class="grid2" style="gap:8px;margin-top:6px;">
        <button type="button" class="btn green" onclick="recordInstantOrderToPos('${esc(o.id)}','cash')"><i class="fas fa-money-bill-wave"></i> Catat Cash</button>
        <button type="button" class="btn primary" onclick="recordInstantOrderToPos('${esc(o.id)}','qris_transfer')"><i class="fas fa-qrcode"></i> Catat QRIS / TF</button>
      </div>
    </div>`;
    openDynamicSheet('instantOmzetModal', 'Catat ke Omzet Kasir', 'Nominal hanya harga barang (tanpa ongkir)', body);
  };

  window.recordInstantOrderToPos = async function(orderId, paymentMethod) {
    const o = state.instantOrders.find((x) => String(x.id) === String(orderId));
    if (!o) return;
    const itemVal = Math.round(Number(o.itemValue || 0));
    if (itemVal <= 0) return toast('Harga barang harus lebih dari Rp 0 untuk dicatat ke omzet', true);
    const username = cleanUser(document.getElementById('ioPosUser')?.value || state.user?.username);
    const u = userBy(username);
    if (!username || !u) return toast('Pilih user', true);
    const payment = normalizeAdminLitePaymentMethod(paymentMethod);
    const paymentText = adminLitePaymentLabel(payment);
    const courierLabel = formatInstantCourierLabel(o.courierCompany, o.courierServiceName, o.courierName);
    const note = `${o.itemName || 'Order Instan'} [${o.id}] (Ongkir ${rp(o.shippingFee || 0)} - ${courierLabel})`;

    setBusy(true);
    try {
      const createdAtMs = Date.now();
      const payload = {
        ...trialFlagsForUser(u),
        user: username,
        name: u.name || username,
        note,
        amount: itemVal,
        paymentMethod: payment,
        paymentLabel: paymentText,
        paymentStatus: 'success',
        paymentCashOutType: payment === 'qris_transfer' ? 'qris' : '',
        isNonCashPayment: payment === 'qris_transfer',
        paymentConfirmed: true,
        paymentConfirmedAtMs: createdAtMs,
        dateKey: dateKey(),
        monthKey: monthKey(),
        userRole: u.role || 'staff',
        role: u.role || 'staff',
        bonusGroup: isDaily(u) ? 'harian' : 'staff',
        bonusRate: getUserRate(u),
        bonusPercent: Number((getUserRate(u) * 100).toFixed(3)),
        transactionBonusRate: getUserRate(u),
        transactionBonusPercent: Number((getUserRate(u) * 100).toFixed(3)),
        bonusLogicVersion: 3,
        source: 'instant_order',
        instantOrderId: o.id,
        shippingFee: Math.max(0, Math.round(Number(o.shippingFee || 0))),
        deleted: false,
        updatedAt: serverTimestamp(),
        updatedAtMs: createdAtMs,
        updatedBy: state.user.username,
        updatedByName: state.user.name,
      };
      const ref = await addDoc(collection(db, 'transactions'), {
        ...payload,
        createdAt: serverTimestamp(),
        createdAtMs,
        createdBy: state.user.username,
      });
      localUpsert('tx', { id: ref.id, ...payload, createdAtMs });
      await instantOrderApi('/instant-order-update', {
        method: 'POST',
        body: { orderId: o.id, paymentStatus: 'PAID', posTxId: ref.id, posTxUser: username, posTxMethod: payment },
      });
      closeDynamicSheet('instantOmzetModal');
      finishLocalWrite();
      await loadInstantOrders(false);
      toast(`Omzet ${rp(itemVal)} (${paymentText}) tercatat`);
    } catch (e) {
      toast(e.message || 'Gagal mencatat ke omzet', true);
    } finally {
      setBusy(false);
    }
  };

  window.openInstantOrderSettingsModal = function() {
    const s = state.instantOrderSettings || {};
    const body = `<div class="form io-form">
      <div class="io-banner neutral"><span><b>Keamanan:</b> Kunci <code>BITESHIP_API_KEY</code> disimpan di Supabase Edge Functions Secrets (bukan di aplikasi ini).</span></div>
      <div><label class="io-label">Nama Pengirim Toko</label><input id="ioSetName" class="input" value="${esc(s.originName || 'Rocky Hijab')}"></div>
      <div><label class="io-label">No. WA Toko (wajib untuk driver pickup)</label><input id="ioSetPhone" class="input" type="tel" placeholder="0812..." value="${esc(s.originPhone || '')}"></div>
      <div><label class="io-label">Alamat Toko</label><textarea id="ioSetAddr" class="input" rows="2">${esc(s.originAddress || 'Pasar Semi Modern Cicurug, Jl. Siliwangi, Cicurug, Sukabumi')}</textarea></div>
      <div><label class="io-label">Patokan Pickup</label><input id="ioSetNote" class="input" placeholder="Mis. Blok A dekat pintu utama" value="${esc(s.originNote || '')}"></div>
      <div class="grid2" style="gap:8px;">
        <div><label class="io-label">Latitude Toko</label><input id="ioSetLat" class="input" value="${esc(s.originLat ?? -6.786168)}"></div>
        <div><label class="io-label">Longitude Toko</label><input id="ioSetLng" class="input" value="${esc(s.originLng ?? 106.780918)}"></div>
      </div>
      <button type="button" class="btn" onclick="openInstantMapPicker('settings')"><i class="fas fa-map-location-dot"></i> Pilih Titik Toko di Peta</button>
      <div class="grid2" style="gap:8px;">
        <div><label class="io-label">Kurir Aktif (pisah koma)</label><input id="ioSetCouriers" class="input" placeholder="grab,gojek" value="${esc(s.couriers || 'grab,gojek')}"></div>
        <div><label class="io-label">Berat Default (gram)</label><input id="ioSetWeight" class="input" type="number" min="50" value="${Number(s.defaultWeightGram || 250)}"></div>
      </div>
      <button type="button" class="btn primary full" onclick="saveInstantOrderSettings()"><i class="fas fa-floppy-disk"></i> Simpan Pengaturan</button>
    </div>`;
    openDynamicSheet('instantOrderSettingsModal', 'Pengaturan Pengirim Biteship', 'Titik jemput toko & nomor driver', body);
  };

  window.saveInstantOrderSettings = async function() {
    setBusy(true);
    try {
      const res = await instantOrderApi('/instant-order-settings', {
        method: 'POST',
        body: {
          originName: document.getElementById('ioSetName')?.value,
          originPhone: document.getElementById('ioSetPhone')?.value,
          originAddress: document.getElementById('ioSetAddr')?.value,
          originNote: document.getElementById('ioSetNote')?.value,
          originLat: document.getElementById('ioSetLat')?.value,
          originLng: document.getElementById('ioSetLng')?.value,
          couriers: document.getElementById('ioSetCouriers')?.value,
          defaultWeightGram: document.getElementById('ioSetWeight')?.value,
        },
      });
      state.instantOrderSettings = res.settings;
      closeDynamicSheet('instantOrderSettingsModal');
      render();
      toast('Pengaturan pengirim tersimpan');
    } catch (e) {
      toast(e.message || 'Gagal simpan pengaturan', true);
    } finally {
      setBusy(false);
    }
  };
function isTxAfterLatestWithdrawal(t){
  const dk=String(t.dateKey||"").slice(0,10);
  if(!dk)return false;
  let latestMs=0;
  const dwSource=(dk===dateKey())?(state.drawerWithdrawals||[]):(dk===String(state.drawerDate||"").slice(0,10)?(state.drawerWithdrawalsForDate||[]):[]);
  if(dwSource.length){
    const dws=dwSource.filter(w=>!w.deleted&&String(w.dateKey||"").slice(0,10)===dk);
    if(dws.length){
      let latestDw=dws[0];
      for(const w of dws){if((w.createdAtMs||0)>(latestDw.createdAtMs||0))latestDw=w;}
      latestMs=Number(latestDw.createdAtMs||0);
    }
  }
  const reserveSource=(dk===dateKey())?state.adminChangeReserve:(dk===String(state.drawerDate||"").slice(0,10)?state.reserveForDrawerDate:null);
  if(reserveSource&&!reserveSource.deleted){
    const rms=Number(reserveSource.created_at_ms||0);
    if(rms>latestMs)latestMs=rms;
  }
  if(latestMs===0)return false;
  return Number(t.createdAtMs||t.updatedAtMs||0)>latestMs;
}
function renderTxList(list,withActions=true){if(!list.length)return`<div class="empty">Belum ada transaksi</div>`;return`<div class="list">${list.map(t=>`<div class="item" ${isTxAfterLatestWithdrawal(t)?'style="border:1.5px solid #18181b !important;box-shadow:none !important;"':''}><div class="ico"><i class="fas fa-receipt"></i></div><div class="grow"><div class="name">${esc(t.note||"Transaksi")}</div><div class="meta">${esc(t.name||userName(t.user))} - ${txTimeLabel(t)} - ${txPaymentLabel(t)}</div><div style="margin-top:5px">${txPaymentBadge(t)}</div></div><div class="right"><div class="amt num">${rp(t.amount)}</div>${withActions?`<div class="miniBtns" style="margin-top:6px"><button class="btn green" onclick="printReceiptFromTx('${esc(t.id)}')" title="Cetak"><i class="fas fa-print"></i></button><button class="btn" onclick="editTransaction('${esc(t.id)}')" title="Edit"><i class="fas fa-pen"></i></button><button class="btn red" onclick="deleteTransaction('${esc(t.id)}')" title="Hapus"><i class="fas fa-trash"></i></button></div>`:""}</div></div>`).join("")}</div>`}function renderTrx(){
  const list=todayTx(),total=list.reduce((s,t)=>s+Number(t.amount||0),0);
  const ppobList=list.filter(t=>t.isPpob===true||t.type==='ppob'||t.category==='ppob');
  const ppobOmset=ppobList.reduce((s,t)=>s+Number(t.amount||t.price_sell||0),0);
  const ppobModal=ppobList.reduce((s,t)=>s+Number(t.price_modal||0),0);
  const ppobProfit=ppobList.reduce((s,t)=>s+Number(t.profit||Math.max(0,(t.amount||t.price_sell||0)-(t.price_modal||0))),0);
  const ppobCard=ppobList.length?`<div class="card pad mb" style="background:#f4f4f5;border:1.5px solid #d4d4d8;border-radius:16px;"><div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;"><div style="display:flex;align-items:center;gap:8px;"><div style="width:30px;height:30px;border-radius:8px;background:#18181b;color:#fff;display:flex;align-items:center;justify-content:center;"><i class="fas fa-bolt"></i></div><div><div style="font-weight:800;font-size:13px;color:#18181b;">PRODUK DIGITAL (PPOB) HARI INI</div><div class="meta" style="font-size:11px;">${ppobList.length} transaksi • Non-bonus staf</div></div></div><span class="chip ok" style="font-size:10px;">Laba Bersih</span></div><div class="grid3" style="gap:8px;text-align:center;"><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #f4f4f5;"><div class="tiny" style="color:var(--muted);">Omzet PPOB</div><div class="amt num" style="font-size:13.5px;color:var(--text-main);">${rp(ppobOmset)}</div></div><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #f4f4f5;"><div class="tiny" style="color:var(--muted);">Modal Digiflazz</div><div class="amt num" style="font-size:13.5px;color:#18181b;">${rp(ppobModal)}</div></div><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #f4f4f5;"><div class="tiny" style="color:var(--muted);">Keuntungan</div><div class="amt num" style="font-size:13.5px;color:#18181b;font-weight:900;">${rp(ppobProfit)}</div></div></div></div>`:"";
  const instList=list.filter(t=>t.source==='instant_order'||Boolean(t.instantOrderId));
  const instOmset=instList.reduce((s,t)=>s+Number(t.amount||0),0);
  const instOngkir=instList.reduce((s,t)=>s+Number(t.shippingFee||0),0);
  const instCard=instList.length?`<div class="card pad mb" style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:16px;cursor:pointer;" onclick="go('instantOrder')"><div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;"><div style="display:flex;align-items:center;gap:8px;"><div style="width:30px;height:30px;border-radius:8px;background:#00AA13;color:#fff;display:flex;align-items:center;justify-content:center;"><i class="fas fa-motorcycle"></i></div><div><div style="font-weight:800;font-size:13px;color:#14532d;">ORDER INSTAN (GRAB / GOSEND)</div><div class="meta" style="font-size:11px;color:#166534;">${instList.length} transaksi sampai · masuk omzet user</div></div></div><span class="chip ok" style="font-size:10px;background:#dcfce7;color:#166534;">Buka &rarr;</span></div><div class="grid3" style="gap:8px;text-align:center;"><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #bbf7d0;"><div class="tiny" style="color:#166534;">Order</div><div class="amt num" style="font-size:13.5px;color:#14532d;">${instList.length}</div></div><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #bbf7d0;"><div class="tiny" style="color:#166534;">Omzet Barang</div><div class="amt num" style="font-size:13.5px;color:#14532d;font-weight:900;">${rp(instOmset)}</div></div><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #bbf7d0;"><div class="tiny" style="color:#166534;">Ongkir</div><div class="amt num" style="font-size:13.5px;color:#166534;">${rp(instOngkir)}</div></div></div></div>`:"";
  const printAll=list.length?`<div class="card pad mb trx-print-card"><button class="btn primary full" onclick="printTodayTransactions()"><i class="fas fa-print"></i> Cetak Semua Transaksi Hari Ini</button><div class="meta" style="margin-top:6px">Cetak ${list.length} transaksi hari ini dalam 1 struk.</div></div>`:"";
  return`<div class="wrap">${header("Transaksi","Riwayat hari ini - cetak simpan batal")}<div class="card pad mb"><div class="grid2"><div><div class="tiny">Total Hari Ini</div><div class="amt num">${rp(total)}</div></div><div><div class="tiny">Jumlah Data</div><div class="amt num">${list.length}</div></div></div></div>${instCard}${ppobCard}${printAll}${renderTxList(list,true)}</div>`
};
  window.openTransactionModal=()=>{$("trxTitle").textContent="Tambah Transaksi";$("trxId").value="";$("trxNote").value="";$("trxAmount").value="";$("trxUser").innerHTML=optionUsers(state.user?.username);modal("trxModal")};window.editTransaction=id=>{const t=state.tx.find(x=>x.id===id);if(!t)return toast("Transaksi tidak ditemukan",true);$("trxTitle").textContent="Edit Transaksi";$("trxId").value=t.id;$("trxUser").innerHTML=optionUsers(t.user);$("trxNote").value=t.note||"";$("trxAmount").value=rupiah(t.amount);modal("trxModal")};function openAdminLitePaymentModal(draft){adminLitePaymentSubmitting=false;adminLitePendingTxDraft={...(draft||{})};const label=adminLitePendingTxDraft.id?"Update transaksi":"Transaksi baru";const note=esc(adminLitePendingTxDraft.note||"Transaksi").replace(/\n/g,"<br>");const body=`<div class="card pad mb" style="box-shadow:none"><div class="tiny">${esc(label)}</div><div class="title num" style="margin-top:6px;color:var(--primary)">${rp(adminLitePendingTxDraft.amount||0)}</div><div class="meta" style="margin-top:6px;color:var(--text-main);font-weight:700;white-space:normal">${note}</div><div class="meta" style="margin-top:8px">Pilih metode pembayaran. Data baru dikirim ke Firebase setelah memilih Cash atau QRIS / Transfer.</div></div><div class="grid2" style="gap:10px"><button type="button" data-admin-lite-payment="cash" class="btn green" onpointerdown="confirmAdminLitePayment('cash',this,event)" ontouchstart="confirmAdminLitePayment('cash',this,event)" onclick="confirmAdminLitePayment('cash',this,event)" style="min-height:56px;background:var(--success);color:#fff"><i class="fas fa-money-bill-wave"></i> Cash</button><button type="button" data-admin-lite-payment="qris_transfer" class="btn primary" onpointerdown="confirmAdminLitePayment('qris_transfer',this,event)" ontouchstart="confirmAdminLitePayment('qris_transfer',this,event)" onclick="confirmAdminLitePayment('qris_transfer',this,event)" style="min-height:56px"><i class="fas fa-qrcode"></i> QRIS / Transfer</button></div><button class="btn red full" onclick="closeDynamicSheet('adminLitePaymentModal')" style="margin-top:10px"><i class="fas fa-xmark"></i> Batal</button>`;openDynamicSheet("adminLitePaymentModal","Pilih Pembayaran","Cash atau QRIS / Transfer",body)}window.confirmAdminLitePayment=async(method,btn,event)=>{try{event?.preventDefault?.();event?.stopPropagation?.()}catch(e){}if(adminLitePaymentSubmitting)return;adminLitePaymentSubmitting=true;const buttons=[...document.querySelectorAll('[data-admin-lite-payment]')];buttons.forEach(b=>{b.disabled=true;b.style.opacity='.72'});if(btn){btn.dataset.originalText=btn.dataset.originalText||btn.innerHTML;btn.innerHTML='<i class="fas fa-circle-notch fa-spin"></i> Menyimpan...'}try{const draft=adminLitePendingTxDraft?{...adminLitePendingTxDraft}:null;if(!draft)return toast("Data transaksi tidak ditemukan",true);await saveTransaction(Boolean(draft.printAfterSave),method)}finally{adminLitePaymentSubmitting=false;buttons.forEach(b=>{b.disabled=false;b.style.opacity='';if(b.dataset.originalText)b.innerHTML=b.dataset.originalText})}};window.saveTransaction=async(printAfterSave=false,paymentMethod="")=>{const id=$("trxId").value,username=cleanUser($("trxUser").value),u=userBy(username),amount=parseMoney($("trxAmount").value),note=String($("trxNote").value||"Transaksi").trim();if(!username||!u)return toast("Pilih user",true);if(amount<=0)return toast("Nominal wajib lebih dari 0",true);if(!paymentMethod){adminLitePendingTxDraft={id,username,amount,note,printAfterSave:Boolean(printAfterSave)};return openAdminLitePaymentModal(adminLitePendingTxDraft)}const payment=normalizeAdminLitePaymentMethod(paymentMethod);if(!payment)return toast("Pilih Cash atau QRIS / Transfer",true);const paymentText=adminLitePaymentLabel(payment);setBusy(true);try{const old=id?state.tx.find(t=>t.id===id):null,createdAtMs=id?Number(old?.createdAtMs||Date.now()):Date.now(),payload={...trialFlagsForUser(u),user:username,name:u.name||username,note,amount,paymentMethod:payment,paymentLabel:paymentText,paymentStatus:"success",paymentCashOutType:payment==="qris_transfer"?"qris":"",isNonCashPayment:payment==="qris_transfer",paymentConfirmed:true,paymentConfirmedAtMs:Date.now(),dateKey:dateKey(),monthKey:monthKey(),userRole:u.role||"staff",role:u.role||"staff",bonusGroup:isDaily(u)?"harian":"staff",bonusRate:getUserRate(u),bonusPercent:Number((getUserRate(u)*100).toFixed(3)),transactionBonusRate:getUserRate(u),transactionBonusPercent:Number((getUserRate(u)*100).toFixed(3)),bonusLogicVersion:3,source:old?.source||"admin_lite_manual",deleted:false,updatedAt:serverTimestamp(),updatedAtMs:Date.now(),updatedBy:state.user.username,updatedByName:state.user.name};let savedId=id;if(id){await setDoc(doc(db,"transactions",id),payload,{merge:true, localDoc: old})}else{const ref=await addDoc(collection(db,"transactions"),{...payload,createdAt:serverTimestamp(),createdAtMs,createdBy:state.user.username});savedId=ref.id}const savedTx={id:savedId,...(old||{}),...payload,createdAtMs};localUpsert("tx",savedTx);closeDynamicSheet("adminLitePaymentModal");closeModal("trxModal");adminLitePendingTxDraft=null;finishLocalWrite();if(printAfterSave){toast("Transaksi tersimpan, mencetak struk");setTimeout(()=>directPrintReceiptText(receiptTextForTx(savedTx),"Struk Transaksi Baru"),120)}else toast(`Transaksi tersimpan - ${paymentText}`)}catch(e){toast(e.message||"Gagal simpan transaksi",true)}finally{setBusy(false)}};window.deleteTransaction=async id=>{const t=state.tx.find(x=>String(x.id)===String(id));if(!t)return toast("Transaksi tidak ditemukan",true);const pin=await askPin(`Hapus transaksi ini?\n${t.name||userName(t.user)||"-"} - ${rp(t.amount)}\n${String(t.note||"Transaksi").trim()}\n\nMasukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;if(!confirm("Yakin hapus transaksi ini? Data dibuat soft-delete."))return;setBusy(true);try{const patch={deleted:true,deletedAt:serverTimestamp(),deletedAtMs:Date.now(),deletedBy:state.user.username,deletedByName:state.user.name};await setDoc(doc(db,"transactions",id),patch,{merge:true, localDoc: t});localMerge("tx",id,patch);finishLocalWrite();toast("Transaksi dihapus")}catch(e){toast(e.message||"Gagal hapus",true)}finally{setBusy(false)}};
  function isPayrollStaff(u){const role=String(u?.role||"").toLowerCase();return isActive(u)&&role!=="admin"&&!isDaily(u)}
  function rowMonthKey(r){return recordMonthKey(r)}
  function bonusWithdrawalRowsForMonth(username=null,mk=monthKey()){const target=username?cleanUser(username):"";return visibleManual().filter(b=>isBonusWithdrawalRow(b)&&rowMonthKey(b)===mk&&(!target||cleanUser(b.user)===target)&&bonusWithdrawalAmount(b)>0)}
  function bonusWithdrawnMonth(username=null,mk=monthKey()){return bonusWithdrawalRowsForMonth(username,mk).reduce((s,b)=>s+bonusWithdrawalAmount(b),0)}
  function closingBonusMonthForUser(username,mk=monthKey()){const u=cleanUser(username);if(!u)return 0;let total=0;for(const c of state.closing){if(rowMonthKey(c)!==mk)continue;total+=closingBonusStoredValueForUser(c,u)}return moneyValue(total)}
function monthlyStaffPayrollRows(){if(!state.monthlyLoaded)return[];const mk=monthKey(),staff=realActiveUsers().filter(isPayrollStaff);return staff.map(u=>{const username=cleanUser(u.username),txRows=visibleTx().filter(t=>cleanUser(t.user)===username&&rowMonthKey(t)===mk),attRows=state.att.filter(a=>!isDeleted(a)&&!isTrialRecord(a)&&cleanUser(a.user)===username&&rowMonthKey(a)===mk),manualRows=visibleManual().filter(b=>!isBonusWithdrawalRow(b)&&cleanUser(b.user)===username&&rowMonthKey(b)===mk),hadir=new Set(attRows.map(extractDateKey)).size,pendapatan=txRows.reduce((s,t)=>s+adminSettledTxAmount(t),0),bonusTransaksi=txRows.reduce((s,t)=>s+txBonusAmount(t),0),bonusManual=manualRows.reduce((s,b)=>s+Number(b.amount||0),0),bonusClosing=closingBonusMonthForUser(username,mk),totalBonus=bonusTransaksi+bonusManual+bonusClosing,sudahDiambil=bonusWithdrawnMonth(username,mk),sisaBonus=Math.max(0,totalBonus-sudahDiambil);return{username,name:u.name||username,role:u.role||"staff",hadir,pendapatan,bonusTransaksi,bonusManual,bonusClosing,totalBonus,sudahDiambil,sisaBonus,trxCount:txRows.length}}).sort((a,b)=>b.sisaBonus-a.sisaBonus||b.totalBonus-a.totalBonus||b.pendapatan-a.pendapatan||String(a.name).localeCompare(String(b.name)))}
  function renderPayroll(){const loaded=state.monthlyLoaded,rows=monthlyStaffPayrollRows(),sum=rows.reduce((a,r)=>({hadir:a.hadir+r.hadir,pendapatan:a.pendapatan+r.pendapatan,bonus:a.bonus+r.totalBonus,diambil:a.diambil+Number(r.sudahDiambil||0),sisa:a.sisa+Number(r.sisaBonus||0),trx:a.trx+r.trxCount}),{hadir:0,pendapatan:0,bonus:0,diambil:0,sisa:0,trx:0}),status=loaded?`<span class="monthly-status loaded"><i class="fas fa-check"></i> Bulanan loaded</span>`:`<span class="monthly-status light"><i class="fas fa-database"></i> Load manual</span>`,loadBtn=loaded?`<button class="btn amber" onclick="loadMonthlyLite(true)"><i class="fas fa-rotate"></i> Reload Bulanan</button>`:`<button class="btn primary" onclick="loadMonthlyLite(false)"><i class="fas fa-cloud-arrow-down"></i> Load Bulanan</button>`,body=!loaded?`<div class="empty">Data gajian staff belum dibaca otomatis supaya hemat read. Klik <b>Load Bulanan</b> untuk memuat transaksi, absen, closing, bonus manual, dan ambil bonus bulan ini.</div>`:(rows.length?`<div class="list">${rows.map(r=>`<div class="payroll-user-card"><div class="payroll-user-head"><div class="grow"><div class="name">${esc(r.name)}</div><div class="meta">@${esc(r.username)} - ${esc(r.role)} - ${r.trxCount} trx bulan ini</div></div><span class="chip ok">Staff</span></div><div class="payroll-grid"><div class="payroll-mini"><div class="tiny">Total Hadir</div><div class="amt num">${r.hadir} hari</div></div><div class="payroll-mini"><div class="tiny">Pendapatan</div><div class="amt num">${rp(r.pendapatan)}</div></div><div class="payroll-mini"><div class="tiny">Sisa Bonus</div><div class="amt num">${rp(r.sisaBonus)}</div></div><div class="payroll-mini"><div class="tiny">Sudah Diambil</div><div class="amt num">${rp(r.sudahDiambil)}</div></div></div><div class="meta">Bonus trx ${rp(r.bonusTransaksi)} - closing ${rp(r.bonusClosing)} - manual ${rp(r.bonusManual)} - total ${rp(r.totalBonus)}</div></div>`).join("")}</div>`:`<div class="empty">Belum ada user staff aktif. Karyawan harian dan admin tidak dimasukkan.</div>`);return`<div class="wrap">${header("Gajian Staff","Khusus staff bulanan - karyawan harian tidak masuk")}<div class="card pad mb payroll-top-card"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="title">Ringkasan ${monthKey()}</div><div class="meta">Data khusus staff. Admin dan karyawan harian otomatis dikecualikan.</div></div>${status}</div><div class="sep"></div><div class="grid3"><div><div class="tiny">Total Bonus</div><div class="amt num">${rp(sum.bonus)}</div></div><div><div class="tiny">Sudah Diambil</div><div class="amt num">${rp(sum.diambil)}</div></div><div><div class="tiny">Sisa Bonus</div><div class="amt num">${rp(sum.sisa)}</div></div></div><div class="row" style="margin-top:10px;justify-content:space-between;align-items:center"><div class="meta">${loaded?`Loaded ${new Date(state.monthlyLoadedAtMs||Date.now()).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"})} - ${rows.length} staff - ${sum.trx} trx`:"Belum load bulanan"}</div>${loadBtn}</div></div>${body}</div>`}

  function isTargetAutoBonusRow(r){return String(r?.source||"")==="daily_target"||String(r?.type||"")==="daily_target_bonus"||String(r?.id||"").startsWith("targetbonus_")}
  function bonusHistoryRows(){
    const isMonth = (state.bonusHistoryFilter || "month") === "month";
    const targetMk = state.bonusSelectedMonth || monthKey();
    const targetDk = dateKey();
    return visibleManual().filter(b => {
      if (isDeleted(b) || isBonusWithdrawalRow(b) || String(b.type||"manual").toLowerCase() !== "manual" || isTargetAutoBonusRow(b)) return false;
      if (isMonth) return rowMonthKey(b) === targetMk;
      return explicitRecordDateKey(b) === targetDk;
    }).sort((a,b)=>recordTimeMs(b)-recordTimeMs(a));
  }
  function targetAutoBonusRows(){
    const isMonth = (state.bonusHistoryFilter || "month") === "month";
    const targetMk = state.bonusSelectedMonth || monthKey();
    const targetDk = dateKey();
    return visibleManual().filter(b => {
      if (isDeleted(b) || !isTargetAutoBonusRow(b)) return false;
      if (isMonth) return rowMonthKey(b) === targetMk;
      return explicitRecordDateKey(b) === targetDk;
    }).sort((a,b)=>recordTimeMs(b)-recordTimeMs(a));
  }
  window.openBonusWithdrawal=()=>{const body=`<div class="card pad mb" style="box-shadow:none"><div class="tiny">Ambil Bonus Sebagian</div><div class="meta" style="margin-top:6px">Catat uang bonus yang sudah diambil. Bonus terhitung tetap utuh, sisa bonus otomatis berkurang.</div></div><div class="form"><select id="bonusWithdrawalUser" class="input">${optionUsers(state.user?.username)}</select><input id="bonusWithdrawalAmount" class="input" inputmode="numeric" placeholder="Nominal diambil" oninput="this.value=rupiah(parseMoney(this.value))"><input id="bonusWithdrawalNote" class="input" placeholder="Catatan, contoh: ambil dulu sebagian"><button class="btn green full" onclick="saveBonusWithdrawal()"><i class="fas fa-money-bill-wave"></i> Simpan Ambil Bonus</button></div>`;openDynamicSheet("bonusWithdrawalModal","Ambil Bonus","Bulan "+monthKey(),body)}
  window.saveBonusWithdrawal=async()=>{
    const username=cleanUser($("bonusWithdrawalUser")?.value),u=userBy(username),amount=Math.abs(parseMoney($("bonusWithdrawalAmount")?.value||"")),note=String($("bonusWithdrawalNote")?.value||"Ambil bonus sebagian").trim()||"Ambil bonus sebagian";
    if(!u)return toast("Pilih user",true);
    if(amount<=0)return toast("Nominal ambil bonus wajib",true);
    const mk=monthKey(),payrollRow=state.monthlyLoaded?monthlyStaffPayrollRows().find(r=>cleanUser(r.username)===username):null,earned=Number(payrollRow?.totalBonus||0),withdrawn=bonusWithdrawnMonth(username,mk),remaining=Math.max(0,Number(earned||0)-withdrawn);
    if(earned&&amount>remaining&&!confirm(`Nominal melebihi sisa bonus terbaca.\nSisa: ${rp(remaining)}\nTetap simpan?`))return;
    const pin=await askPin(`Catat ambil bonus untuk ${u.name||username}?\nNominal: ${rp(amount)}\nBulan: ${mk}\n\nMasukkan PIN admin:`);
    if(!pin)return;
    if (!(await verifyAdminPinOnServer(pin))) return;
    setBusy(true);
    try{
      const nowMs=Date.now(),withdrawnAfter=withdrawn+amount,remainingAfter=Math.max(0,remaining-amount);
      const payload={...trialFlagsForUser(u),user:username,name:u.name||username,userRole:u.role||"staff",role:u.role||"staff",bonusGroup:isDaily(u)?"harian":"staff",amount:-amount,withdrawalAmount:amount,paidAmount:amount,bonusEarned:earned,withdrawnBefore:withdrawn,withdrawnAfter,remainingBefore:remaining,remainingAfter,note,type:BONUS_WITHDRAWAL_TYPE,action:"withdraw",source:BONUS_WITHDRAWAL_TYPE,dateKey:dateKey(),monthKey:mk,deleted:false,createdAt:serverTimestamp(),createdAtMs:nowMs,createdBy:state.user.username,createdByName:state.user.name};
      const ref=await addDoc(collection(db,"manualBonuses"),payload);
      const saved={id:ref.id,...payload};
      localUpsert("manual",saved);
      await notifyStaffBonusWithdrawal(saved,{earned,withdrawn,remaining});
      closeDynamicSheet("bonusWithdrawalModal");
      finishLocalWrite();
      toast("Ambil bonus disimpan");
    }catch(e){toast(e.message||"Gagal simpan ambil bonus",true)}
    finally{setBusy(false)}
  }
  async function sendTelegramMessage(text) {
    try {
      const token = getAdminSessionToken();
      if (!token || !text) return null;
      const res = await fetch(ROCKY_TELEGRAM_NOTIFY_URL, {
        method: 'POST',
        headers: adminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          text: text,
          parse_mode: 'Markdown',
          respectSetting: false
        })
      });
      return await res.json().catch(() => null);
    } catch(e) {
      console.warn("Gagal kirim notif Telegram:", e);
      return null;
    }
  }

  function pendingBonusWithdrawalRows() {
    return (state.manual || []).filter(b => !isDeleted(b) && isBonusWithdrawalRow(b) && b.status === "pending").sort((a,b) => recordTimeMs(b) - recordTimeMs(a));
  }

  function renderAdminPendingBonusAlert() {
    const pending = pendingBonusWithdrawalRows();
    if (!pending.length) return "";
    return `
      <div class="card pad mb" style="background:#f4f4f5;border:1.5px solid #18181b;cursor:pointer;margin-bottom:12px;" onclick="go('bonus')">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:42px;height:42px;border-radius:12px;background:#d4d4d8;display:flex;align-items:center;justify-content:center;color:#18181b;font-size:20px;flex-shrink:0;">
              <i class="fas fa-bell"></i>
            </div>
            <div>
              <div style="font-size:13.5px;font-weight:900;color:#18181b;">PERMINTAAN WITHDRAW BONUS</div>
              <div style="font-size:11.5px;color:#18181b;"><b>${pending.length} staf</b> menunggu persetujuan ambil uang laci</div>
            </div>
          </div>
          <span class="chip warn" style="font-weight:900;font-size:11px;padding:4px 10px;">Review Sekarang &rsaquo;</span>
        </div>
      </div>
    `;
  }

  function renderPendingBonusWithdrawalSection() {
    const pending = pendingBonusWithdrawalRows();
    if (!pending.length) return "";
    
    const tToday = todayTx();
    const totalToday = tToday.reduce((sum,t)=>sum+adminSettledTxAmount(t),0);
    const ded = financeDeductions();
    const currentCashFisik = Math.max(0, adminRoundRp(totalToday - ded.total));

    const list = pending.map(r => {
      const raw = bonusWithdrawalAmount(r);
      const id = esc(r.id || "");
      const username = cleanUser(r.user || r.username || "");
      const name = userName(r.user) || r.name || r.user || "Staff";
      const note = String(r.note || "Ambil bonus dari uang laci").trim();
      const sisaLaciSetelah = currentCashFisik - raw;
      const laciAman = sisaLaciSetelah >= 500000;

      return `
        <div class="item" style="background:#f4f4f5;border:1.5px solid #d4d4d8;border-radius:14px;padding:12px 14px;margin-bottom:8px;">
          <div class="ico" style="background:#d4d4d8;color:#18181b;font-size:18px;">
            <i class="fas fa-hand-holding-dollar"></i>
          </div>
          <div class="grow" style="min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span style="font-size:14px;font-weight:900;color:#18181b;">${esc(name)}</span>
              <span style="font-size:11px;color:var(--muted);">@${esc(username)}</span>
              <span class="chip warn" style="font-size:9.5px;padding:2px 6px;">Menunggu ACC</span>
            </div>
            <div style="font-size:11.5px;color:#18181b;margin-top:3px;">Catatan: <i>${esc(note)}</i></div>
            <div style="font-size:11px;color:var(--muted);margin-top:4px;display:flex;gap:12px;flex-wrap:wrap;">
              <span>Laci Sekarang: <b>${rp(currentCashFisik)}</b></span>
              <span>Sisa Laci: <b style="color:${laciAman ? '#18181b' : '#18181b'}">${rp(sisaLaciSetelah)}</b> ${laciAman ? '(Aman ≥ 500rb)' : '(Di bawah 500rb)'}</span>
            </div>
          </div>
          <div class="right" style="text-align:right;flex-shrink:0;">
            <div class="amt num" style="color:#18181b;font-size:17px;font-weight:950;">Rp ${rp(raw)}</div>
            <div style="display:flex;gap:6px;margin-top:8px;justify-content:flex-end;">
              <button class="btn green" style="padding:6px 12px;font-size:12px;font-weight:850;border-radius:10px;" onclick="adminApproveBonusWithdrawal('${id}')" title="Setujui Permintaan">
                <i class="fas fa-check"></i> ACC
              </button>
              <button class="btn red" style="padding:6px 10px;font-size:12px;font-weight:850;border-radius:10px;" onclick="adminRejectBonusWithdrawal('${id}')" title="Tolak Permintaan">
                <i class="fas fa-xmark"></i> Tolak
              </button>
            </div>
          </div>
        </div>
      `;
    }).join("");

    return `
      <div class="card pad mb" style="border:2px solid #18181b;background:#fffdf5;box-shadow:0 4px 16px rgba(245,158,11,0.15);margin-bottom:12px;">
        <div class="row" style="justify-content:space-between;align-items:flex-start">
          <div>
            <div class="title" style="color:#18181b;display:flex;align-items:center;gap:6px;">
              <i class="fas fa-bell" style="color:#18181b"></i> Permintaan Withdraw Bonus (Menunggu ACC)
            </div>
            <div class="meta" style="color:#18181b;">Staf mengajukan ambil uang laci dan belum mengambil uangnya sebelum di-ACC.</div>
          </div>
          <span class="chip warn" style="font-weight:900;">${pending.length} Permintaan</span>
        </div>
        <div class="sep"></div>
        <div class="list">${list}</div>
      </div>
    `;
  }

  window.adminApproveBonusWithdrawal = async (id) => {
    const row = (state.manual || []).find(x => String(x.id) === String(id));
    if (!row || !isBonusWithdrawalRow(row)) return toast("Data tidak ditemukan", true);

    const amount = bonusWithdrawalAmount(row);
    const staffTitle = userName(row.user) || row.name || row.user;
    const pin = await askPin(`SETUJUI WITHDRAW BONUS DARI LACI?\n\nStaf: ${staffTitle}\nNominal: ${rp(amount)}\n\nSetelah di-ACC, staf diperbolehkan mengambil uang dari laci toko sekarang.\n\nMasukkan PIN Admin:`);
    if (!pin) return;
    if (!(await verifyAdminPinOnServer(pin))) return;

    setBusy(true);
    try {
      const nowMs = Date.now();
      const patch = {
        status: "approved",
        approvedAt: serverTimestamp(),
        approvedAtMs: nowMs,
        approvedBy: state.user.username,
        approvedByName: state.user.name || state.user.username,
        updatedAt: serverTimestamp(),
        updatedAtMs: nowMs
      };

      const txDate = row.dateKey || dateKey();
      const txDesc = `[CASHOUT:bonus] Ambil Bonus Laci: ${staffTitle} (${rp(amount)})`;
      const txId = Number(nowMs.toString().slice(-9));
      const txPayload = {
        id: txId,
        owner_id: CASH_FISIK_OWNER_ID,
        date: txDate,
        description: txDesc,
        amount: amount,
        type: "expense",
        category_name: "Gaji & Bonus"
      };
      patch.cashDbTxId = txId;

      // 1. Update manualBonuses di Supabase Server Pusat
      await setDoc(doc(db, "manualBonuses", id), patch, { merge: true });
      localMerge("manual", id, patch);

      // 2. Simpan transaksi Cash Out ke cashDb (Supabase Kas Pribadi / Cash Fisik Toko)
      try {
        await cashDb.from("transactions").upsert(txPayload, { onConflict: "id" });
      } catch(errCash) {
        console.warn("Gagal simpan transaksi cash out ke cashDb:", errCash);
      }

      // Sentuh __bonus_settings agar kasir staf langsung update realtime tanpa refresh
      try {
        await setDoc(doc(db, "closings", "__bonus_settings"), {
          lastWithdrawalSyncMs: nowMs,
          lastWithdrawalAction: "approved",
          lastWithdrawalId: id,
          updatedAt: serverTimestamp()
        }, { merge: true });
      } catch(errSync) {}

      // 3. Kirim notifikasi Telegram konfirmasi
      const tgConf = `✅ *PERMINTAAN WITHDRAW BONUS TELAH DI-ACC ADMIN*

• Kasir / Staf: *${staffTitle}* (@${row.user})
• Nominal: *Rp ${rp(amount)}*
• Di-ACC oleh: *${state.user.name || state.user.username}*
• Waktu: *${new Date(nowMs).toLocaleTimeString("id-ID")} WIB*

👉 _Staf dipersilakan mengambil uang tunai dari laci kasir sekarang._`;
      sendTelegramMessage(tgConf).catch(() => {});

      // 4. Kirim notifikasi push ke HP staf via Cloudflare
      try {
        notifyStaffBonusWithdrawal(
          { ...row, ...patch, id },
          { remainingAfter: Math.max(0, Number(row.remainingBefore || 0) - amount) }
        );
      } catch(errStaf) {}

      finishLocalWrite();
      toast(`✓ Withdraw bonus ${staffTitle} berhasil di-ACC!`);
      await refreshAll(true, true);
      render();
    } catch (e) {
      toast(e.message || "Gagal menyetujui withdraw bonus", true);
    } finally {
      setBusy(false);
    }
  };

  window.adminRejectBonusWithdrawal = async (id) => {
    const row = (state.manual || []).find(x => String(x.id) === String(id));
    if (!row || !isBonusWithdrawalRow(row)) return toast("Data tidak ditemukan", true);

    const amount = bonusWithdrawalAmount(row);
    const staffTitle = userName(row.user) || row.name || row.user;
    const reason = prompt("Masukkan alasan penolakan:", "Uang laci sedang dibutuhkan untuk operasional/kembalian");
    if (reason === null) return;

    const pin = await askPin(`TOLAK PERMINTAAN WITHDRAW BONUS?\n\nStaf: ${staffTitle}\nNominal: ${rp(amount)}\nAlasan: ${reason}\n\nMasukkan PIN Admin:`);
    if (!pin) return;
    if (!(await verifyAdminPinOnServer(pin))) return;

    setBusy(true);
    try {
      const nowMs = Date.now();
      const patch = {
        status: "rejected",
        rejectReason: reason || "Ditolak admin",
        rejectedAt: serverTimestamp(),
        rejectedAtMs: nowMs,
        rejectedBy: state.user.username,
        rejectedByName: state.user.name || state.user.username,
        updatedAt: serverTimestamp(),
        updatedAtMs: nowMs
      };

      await setDoc(doc(db, "manualBonuses", id), patch, { merge: true });
      localMerge("manual", id, patch);

      const tgReject = `❌ *PERMINTAAN WITHDRAW BONUS DITOLAK ADMIN*

• Kasir / Staf: *${staffTitle}* (@${row.user})
• Nominal: *Rp ${rp(amount)}*
• Alasan: _${reason || "Ditolak admin"}_
• Oleh: *${state.user.name || state.user.username}*`;
      sendTelegramMessage(tgReject).catch(() => {});

      // Sentuh __bonus_settings agar kasir staf langsung update realtime tanpa refresh
      try {
        await setDoc(doc(db, "closings", "__bonus_settings"), {
          lastWithdrawalSyncMs: nowMs,
          lastWithdrawalAction: "rejected",
          lastWithdrawalId: id,
          updatedAt: serverTimestamp()
        }, { merge: true });
      } catch(errSync) {}

      finishLocalWrite();
      toast("Permintaan withdraw bonus ditolak");
      render();
    } catch (e) {
      toast(e.message || "Gagal tolak withdraw bonus", true);
    } finally {
      setBusy(false);
    }
  };

  window.deleteBonusWithdrawal = async (id) => {
    const row = state.manual.find((x) => String(x.id) === String(id));
    if (!row || !isBonusWithdrawalRow(row))
      return toast("Riwayat ambil bonus tidak ditemukan", true);
    const pin = await askPin(
      `Hapus riwayat ambil bonus ${userName(row.user)}?\nNominal: ${rp(bonusWithdrawalAmount(row))}\n\nMasukkan PIN admin:`,
    );
    if (!pin) return;
    if (!(await verifyAdminPinOnServer(pin))) return;
    setBusy(true);
    try {
      const nowMs = Date.now();
      const patch = {
        deleted: true,
        status: "deleted",
        deletedAt: serverTimestamp(),
        deletedAtMs: nowMs,
        deletedBy: state.user.username,
        deletedByName: state.user.name,
      };

      // 1. Update manualBonuses di Supabase Server Pusat
      await setDoc(doc(db, "manualBonuses", id), patch, { merge: true });
      localMerge("manual", id, patch);

      // 2. Hapus transaksi cash out di cashDb (Kas Pribadi / Cash Fisik Toko)
      const txDate = row.dateKey || dateKey();
      const amount = bonusWithdrawalAmount(row);
      const staffTitle = userName(row.user) || row.name || row.user || "";
      try {
        if (row.cashDbTxId) {
          const resId = await cashDb.from("transactions").delete().eq("id", row.cashDbTxId);
          if (resId?.error) console.warn("Delete by id error:", resId.error);
        }
        if (staffTitle) {
          await cashDb.from("transactions").delete()
            .eq("owner_id", CASH_FISIK_OWNER_ID)
            .eq("date", txDate)
            .ilike("description", `%[CASHOUT:bonus]%${staffTitle}%`);
        }
        await cashDb.from("transactions").delete()
          .eq("owner_id", CASH_FISIK_OWNER_ID)
          .eq("date", txDate)
          .ilike("description", "%[CASHOUT:bonus]%");
      } catch (errCash) {
        console.warn("Gagal hapus transaksi cash out dari cashDb:", errCash);
      }

      // 3. Sentuh __bonus_settings di Server Pusat agar semua kasir staf langsung reload realtime
      try {
        await setDoc(doc(db, "closings", "__bonus_settings"), {
          lastWithdrawalSyncMs: nowMs,
          lastWithdrawalAction: "deleted",
          lastWithdrawalId: id,
          updatedAt: serverTimestamp()
        }, { merge: true });
      } catch (errSync) {
        console.warn("Gagal update sync signal ke staff:", errSync);
      }

      // 4. Kirim notifikasi status ke HP staf via Cloudflare
      try {
        notifyStaffBonusWithdrawal(
          { ...row, ...patch, id },
          { remainingAfter: Math.max(0, Number(row.remainingBefore || 0) + amount) }
        );
      } catch (errStaf) {}

      finishLocalWrite();
      toast("Riwayat ambil bonus dihapus & saldo laci kasir dipulihkan");
      await refreshAll(true, true);
      render();
    } catch (e) {
      toast(e.message || "Gagal hapus ambil bonus", true);
    } finally {
      setBusy(false);
    }
  };
  function bonusWithdrawalHistoryRows(){
    const isMonth = (state.bonusHistoryFilter || "month") === "month";
    const targetMk = state.bonusSelectedMonth || monthKey();
    const targetDk = dateKey();
    return visibleManual().filter(b => {
      if (isDeleted(b) || !isBonusWithdrawalRow(b)) return false;
      if (isMonth) return rowMonthKey(b) === targetMk;
      return explicitRecordDateKey(b) === targetDk;
    }).sort((a,b)=>recordTimeMs(b)-recordTimeMs(a));
  }

  let bonusMonthLoading = false;
  async function loadBonusMonthData(mk = monthKey(), force = false) {
    if (!state.user) return;
    const targetMk = String(mk || monthKey()).slice(0, 7);
    if (!force && state.loadedBonusMonths?.[targetMk]) return;
    if (bonusMonthLoading) return;
    bonusMonthLoading = true;
    const monthStart = `${targetMk}-01`, nextStart = nextMonthStartKey(targetMk);
    try {
      const manualQ = query(collection(db, "manualBonuses"), where("monthKey", "==", targetMk), limit(500));
      const manualDateQ = query(collection(db, "manualBonuses"), where("dateKey", ">=", monthStart), where("dateKey", "<", nextStart), limit(500));
      const manualTargetIdQ = query(collection(db, "manualBonuses"), where("id", ">=", "targetbonus_" + monthStart), where("id", "<", "targetbonus_" + nextStart), limit(500));
      const manualTrialIdQ = query(collection(db, "manualBonuses"), where("id", ">=", "trial_targetbonus_" + monthStart), where("id", "<", "trial_targetbonus_" + nextStart), limit(500));

      const [manualSnap, manualDateSnap, manualTargetSnap, manualTrialSnap] = await Promise.all([
        getDocs(manualQ).catch(() => ({ docs: [] })),
        getDocs(manualDateQ).catch(() => ({ docs: [] })),
        getDocs(manualTargetIdQ).catch(() => ({ docs: [] })),
        getDocs(manualTrialIdQ).catch(() => ({ docs: [] }))
      ]);

      const docs = [...manualSnap.docs, ...manualDateSnap.docs, ...manualTargetSnap.docs, ...manualTrialSnap.docs];
      const incoming = docs.map(d => ({ id: d.id, ...d.data() })).filter(r => recordMonthKey(r) === targetMk);

      const map = new Map();
      (state.manual || []).forEach(r => map.set(String(r.id), r));
      incoming.forEach(r => map.set(String(r.id), { ...(map.get(String(r.id)) || {}), ...r }));

      state.manual = [...map.values()].sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
      state.loadedBonusMonths = { ...(state.loadedBonusMonths || {}), [targetMk]: true };
      if (state.page === "bonus") render();
    } catch (e) {
      console.error("Gagal load data bonus bulanan:", e);
    } finally {
      bonusMonthLoading = false;
    }
  }
  window.loadBonusMonthData = loadBonusMonthData;

  window.setBonusHistoryFilter = function(filter) {
    state.bonusHistoryFilter = filter === "today" ? "today" : "month";
    if (state.bonusHistoryFilter === "month") {
      loadBonusMonthData(state.bonusSelectedMonth || monthKey());
    }
    render();
  };

  window.changeBonusSelectedMonth = function(val) {
    if (!val) return;
    state.bonusSelectedMonth = String(val).slice(0, 7);
    state.bonusHistoryFilter = "month";
    loadBonusMonthData(state.bonusSelectedMonth, true);
    render();
  };

  function renderBonusHistoryFilterBar() {
    const isMonth = (state.bonusHistoryFilter || "month") === "month";
    const mk = state.bonusSelectedMonth || monthKey();
    return `
      <div class="card pad mb" style="margin-top:14px;background:var(--card);border:1.5px solid var(--line);">
        <div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <div class="title" style="font-size:14px;font-weight:900;display:flex;align-items:center;gap:6px;">
              <i class="fas fa-clock-rotate-left" style="color:var(--primary);"></i> Filter Riwayat Bonus
            </div>
            <div class="meta" style="font-size:11.5px;color:var(--muted);margin-top:2px;">
              Pilih tampilan riwayat harian atau data sebulan penuh
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <button type="button" class="btn ${!isMonth ? 'primary' : ''}" style="padding:6px 14px;font-size:12px;font-weight:800;border-radius:10px;" onclick="setBonusHistoryFilter('today')">
              <i class="fas fa-calendar-day"></i> Hari Ini
            </button>
            <button type="button" class="btn ${isMonth ? 'primary' : ''}" style="padding:6px 14px;font-size:12px;font-weight:800;border-radius:10px;" onclick="setBonusHistoryFilter('month')">
              <i class="fas fa-calendar-alt"></i> Bulan Ini
            </button>
            ${isMonth ? `
              <input type="month" value="${esc(mk)}" onchange="changeBonusSelectedMonth(this.value)" class="input" style="height:36px;padding:2px 10px;font-size:12px;font-weight:800;width:auto;border-radius:10px;cursor:pointer;">
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function renderBonusWithdrawalHistory(){
    const isMonth = (state.bonusHistoryFilter || "month") === "month";
    const mk = state.bonusSelectedMonth || monthKey();
    const periodLabel = isMonth ? `Bulan ${mk}` : "Hari Ini";
    const rows=bonusWithdrawalHistoryRows(),
    total=rows.filter(r=>r.status==="approved"||r.status==="success"||(!r.status&&r.source===BONUS_WITHDRAWAL_TYPE)).reduce((s,r)=>s+bonusWithdrawalAmount(r),0),
    emptyMsg = bonusMonthLoading && isMonth
      ? `<div class="empty"><i class="fas fa-circle-notch fa-spin"></i> Memuat riwayat ambil bonus ${mk}...</div>`
      : `<div class="empty">Belum ada ambil bonus ${isMonth ? `di bulan ${mk}` : 'hari ini'}</div>`;
    const list=rows.map(r=>{
      const raw=bonusWithdrawalAmount(r),id=esc(r.id||"");
      const st=r.status||"approved";
      const isApproved=st==="approved"||st==="success";
      const isPending=st==="pending";
      const isRejected=st==="rejected";
      const chipClass=isApproved?"ok":(isPending?"warn":"bad");
      const chipLabel=isApproved?"Sudah diambil":(isPending?"Menunggu ACC":"Ditolak");
      return `<div class="item">
        <div class="ico" style="background:${isApproved?'var(--success-soft)':(isPending?'var(--warning-soft)':'var(--danger-soft)')};color:${isApproved?'var(--success)':(isPending?'var(--warning)':'var(--danger)')}">
          <i class="fas fa-money-bill-wave"></i>
        </div>
        <div class="grow">
          <div class="name">${esc(userName(r.user)||r.name||r.user||"User")}</div>
          <div class="meta">@${esc(cleanUser(r.user||r.username||""))} - ${bonusHistoryTime(r)}</div>
          <div class="meta">${esc(r.note||"Ambil bonus sebagian")}</div>
        </div>
        <div class="right" style="text-align:right">
          <span class="chip ${chipClass}">${chipLabel}</span>
          <div class="amt num" style="margin-top:5px;color:${isApproved?'var(--success)':(isPending?'var(--warning)':'var(--muted)')}">- ${rp(raw)}</div>
          <div class="miniBtns">
            ${isPending ? `<button class="btn green" onclick="adminApproveBonusWithdrawal('${id}')" title="Setujui (ACC)"><i class="fas fa-check"></i> ACC</button><button class="btn red" onclick="adminRejectBonusWithdrawal('${id}')" title="Tolak"><i class="fas fa-xmark"></i></button>` : ''}
            <button class="btn red" onclick="deleteBonusWithdrawal('${id}')" title="Hapus ambil bonus"><i class="fas fa-trash"></i></button>
          </div>
        </div>
      </div>`;
    }).join("");
    return `<div class="card pad" style="margin-top:12px"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="title">Riwayat Ambil Bonus <span style="font-size:12px;color:var(--primary);font-weight:800;">(${periodLabel})</span></div><div class="meta">${isMonth ? `Uang bonus yang sudah diambil sebagian di bulan ${mk}. Tidak mengubah bonus manual.` : 'Uang bonus yang sudah diambil sebagian. Tidak mengubah bonus manual.'}</div></div><span class="chip ok">${rp(total)}</span></div><div class="sep"></div><div class="list">${list||emptyMsg}</div></div>`;
  }
  function bonusHistoryKind(row){const action=String(row?.action||row?.bonusAction||"").toLowerCase(),amount=Number(row?.amount||0);return action==="subtract"||amount<0?"subtract":"add"}
  function bonusHistoryLabel(row){return bonusHistoryKind(row)==="subtract"?"Kurangi":"Tambah"}
  function bonusHistoryTime(row){const ms=recordTimeMs(row);try{return `${dateId(extractDateKey(row))} - ${new Date(ms).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Jakarta"}).replace(".",":")}`}catch(e){return extractDateKey(row)||"Hari ini"}}
  function renderBonusHistory(){
    const isMonth = (state.bonusHistoryFilter || "month") === "month";
    const mk = state.bonusSelectedMonth || monthKey();
    const periodLabel = isMonth ? `Bulan ${mk}` : "Hari Ini";
    const rows=bonusHistoryRows(),addTotal=rows.filter(r=>bonusHistoryKind(r)==="add").reduce((s,r)=>s+Math.abs(Number(r.amount||0)),0),subTotal=rows.filter(r=>bonusHistoryKind(r)==="subtract").reduce((s,r)=>s+Math.abs(Number(r.amount||0)),0);
    const emptyMsg = bonusMonthLoading && isMonth
      ? `<div class="empty"><i class="fas fa-circle-notch fa-spin"></i> Memuat riwayat bonus manual ${mk}...</div>`
      : `<div class="empty">Belum ada riwayat bonus manual ${isMonth ? `di bulan ${mk}` : 'hari ini'}</div>`;
    const list=rows.map(r=>{const kind=bonusHistoryKind(r),raw=Math.abs(Number(r.amount||0)),badge=kind==="subtract"?"bad":"ok",sign=kind==="subtract"?"-":"+",icon=kind==="subtract"?"fa-minus":"fa-plus",id=esc(r.id||"");return `<div class="item"><div class="ico" style="background:${kind==="subtract"?"var(--danger-soft)":"var(--success-soft)"};color:${kind==="subtract"?"var(--danger)":"var(--success)"}"><i class="fas ${icon}"></i></div><div class="grow"><div class="name">${esc(userName(r.user)||r.name||r.user||"User")}</div><div class="meta">@${esc(cleanUser(r.user||r.username||""))} - ${bonusHistoryTime(r)}</div><div class="meta">${esc(r.note||"Tanpa catatan")}</div></div><div class="right" style="text-align:right"><span class="chip ${badge}">${bonusHistoryLabel(r)}</span><div class="amt num" style="margin-top:5px;color:${kind==="subtract"?"var(--danger)":"var(--success)"}">${sign} ${rp(raw)}</div><div class="miniBtns"><button class="btn amber" onclick="openEditManualBonus('${id}')" title="Edit bonus"><i class="fas fa-pen"></i></button><button class="btn red" onclick="deleteManualBonus('${id}')" title="Hapus bonus"><i class="fas fa-trash"></i></button></div></div></div>`}).join("");
    return `<div class="card pad" style="margin-top:12px"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="title">Riwayat Bonus Manual <span style="font-size:12px;color:var(--primary);font-weight:800;">(${periodLabel})</span></div><div class="meta">${isMonth ? `Tambah & kurangi bonus bulan ${mk}. Bisa edit atau hapus.` : 'Tambah & kurangi bonus hari ini. Bisa edit atau hapus.'}</div></div><span class="chip ok">${rows.length} riwayat</span></div><div class="sep"></div><div class="grid2 mb"><div class="bonus-mini"><div class="tiny">Total Tambah</div><div class="amt num" style="color:var(--success)">${rp(addTotal)}</div></div><div class="bonus-mini"><div class="tiny">Total Kurangi</div><div class="amt num" style="color:var(--danger)">${rp(subTotal)}</div></div></div><div class="list">${list||emptyMsg}</div></div>`;
  }
  function renderUniversalWithdrawalBonusCard() {
    const isWdEnabled = state.bonusSettings?.withdrawalBonusEnabled !== false;
    return `
      <div class="card pad mb" style="border:1.5px solid ${isWdEnabled ? 'var(--line)' : '#d4d4d8'};background:${isWdEnabled ? 'var(--card)' : '#fff5f5'};">
        <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px;">
          <div class="grow">
            <div class="title" style="display:flex;align-items:center;gap:6px;color:${isWdEnabled ? 'var(--text)' : '#18181b'};">
              <i class="fas fa-hand-holding-dollar" style="color:${isWdEnabled ? 'var(--success)' : '#18181b'}"></i>
              Tombol Withdraw Bonus Kasir
            </div>
            <div class="meta" style="margin-top:3px;color:${isWdEnabled ? 'var(--muted)' : '#18181b'};">
              Kontrol universal untuk memunculkan / menyembunyikan tombol penarikan bonus di aplikasi kasir staf.
            </div>
          </div>
          <span class="chip ${isWdEnabled ? 'ok' : 'bad'}" style="font-size:11px;font-weight:900;">
            ${isWdEnabled ? 'AKTIF' : 'NONAKTIF'}
          </span>
        </div>
        <div class="sep" style="margin:10px 0;"></div>
        <div class="grid2">
          <button class="btn ${isWdEnabled ? 'primary' : ''} full" onclick="toggleUniversalWithdrawalBonus(true)">
            <i class="fas fa-check"></i> Aktifkan
          </button>
          <button class="btn ${!isWdEnabled ? 'red' : ''} full" onclick="toggleUniversalWithdrawalBonus(false)">
            <i class="fas fa-ban"></i> Nonaktifkan
          </button>
        </div>
      </div>
    `;
  }

  window.toggleUniversalWithdrawalBonus = async (enabled) => {
    const isCurrent = (state.bonusSettings?.withdrawalBonusEnabled !== false) === !!enabled;
    if (isCurrent) return toast(`Tombol withdraw bonus kasir sudah dalam status ${enabled ? 'AKTIF' : 'NONAKTIF'}`);
    const pin = await askPin(`${enabled ? 'Aktifkan' : 'Nonaktifkan'} tombol withdraw bonus di aplikasi staf secara universal?\n\nMasukkan PIN admin:`);
    if (!pin) return;
    if (!(await verifyAdminPinOnServer(pin))) return;
    setBusy(true);
    try {
      const payload = {
        type: "bonus_settings",
        withdrawalBonusEnabled: !!enabled,
        updatedAt: serverTimestamp(),
        updatedAtMs: Date.now(),
        updatedBy: state.user.username,
        updatedByName: state.user.name
      };
      await setDoc(doc(db, "closings", "__bonus_settings"), payload, { merge: true });
      state.bonusSettings = normalizeBonusSettings({ ...(state.bonusSettings || {}), ...payload });
      finishLocalWrite();
      render();
      toast(`Tombol withdraw bonus kasir sekarang ${enabled ? 'AKTIF' : 'NONAKTIF'}`);
    } catch (e) {
      toast(e.message || "Gagal mengubah status withdraw bonus", true);
    } finally {
      setBusy(false);
    }
  };

  function renderBonus(){
    const users=activeUsers(),rows=users.map(u=>`<div class="bonus-user-card"><div class="ico"><i class="fas fa-user"></i></div><div class="grow"><div class="name">${esc(u.name||u.username)}</div><div class="meta">@${esc(u.username)} - ${esc(u.role||"staff")}</div><div class="bonus-stats"><div class="bonus-mini"><div class="tiny">Trx</div><div class="amt num">${Number((getUserRate(u)*100).toFixed(3))}%</div></div><div class="bonus-mini"><div class="tiny">Closing</div><div class="amt num">${rp(getClosingMinute(u))}/mnt</div></div></div></div><button class="btn amber" onclick="openBonusControl('${esc(u.username)}')"><i class="fas fa-sliders"></i></button></div>`).join("");
    if ((state.bonusHistoryFilter || "month") === "month") {
      const mk = state.bonusSelectedMonth || monthKey();
      if (!state.loadedBonusMonths?.[mk]) {
        loadBonusMonthData(mk);
      }
    }
    return`<div class="wrap">${header("Bonus","Tambah manual, ambil bonus, & control bonus user")}${renderPendingBonusWithdrawalSection()}${renderUniversalWithdrawalBonusCard()}<div class="grid3 mb"><button class="btn primary full" onclick="openManualBonus('add')"><i class="fas fa-plus"></i> Tambah Bonus</button><button class="btn red full" onclick="openManualBonus('subtract')"><i class="fas fa-minus"></i> Kurangi Bonus</button><button class="btn green full" onclick="openBonusWithdrawal()"><i class="fas fa-money-bill-wave"></i> Ambil Bonus</button></div><div class="card pad mb"><button class="btn amber full" onclick="saveGlobalBonusSettings()"><i class="fas fa-gear"></i> Setting Global Bonus</button></div><div class="card pad"><div class="row" style="justify-content:space-between"><div><div class="title">Control Bonus User</div><div class="meta">Rapih: persen transaksi + bonus closing per user</div></div><span class="chip ok">${users.length} user</span></div><div class="sep"></div><div class="bonus-control-grid">${rows||`<div class="empty">Belum ada user</div>`}</div></div>${renderBonusHistoryFilterBar()}${renderBonusHistory()}${renderBonusWithdrawalHistory()}</div>`
  }
  function renderTargetAutoBonusHistory(){
    const isMonth = (state.bonusHistoryFilter || "month") === "month";
    const mk = state.bonusSelectedMonth || monthKey();
    const periodLabel = isMonth ? `Bulan ${mk}` : "Hari Ini";
    const rows=targetAutoBonusRows(),total=rows.reduce((s,r)=>s+Number(r.amount||0),0);
    const emptyMsg = bonusMonthLoading && isMonth
      ? `<div class="empty"><i class="fas fa-circle-notch fa-spin"></i> Memuat bonus target otomatis ${mk}...</div>`
      : `<div class="empty">Belum ada bonus target otomatis ${isMonth ? `di bulan ${mk}` : 'hari ini'}</div>`;
    const list=rows.map(r=>{const raw=Math.abs(Number(r.amount||0)),id=esc(r.id||"");return `<div class="item"><div class="ico" style="background:var(--success-soft);color:var(--success)"><i class="fas fa-bullseye"></i></div><div class="grow"><div class="name">${esc(userName(r.user)||r.name||r.user||"User")}</div><div class="meta">@${esc(cleanUser(r.user||r.username||""))} - ${bonusHistoryTime(r)}</div><div class="meta">${esc(r.note||"Bonus target omzet harian tercapai")}</div></div><div class="right" style="text-align:right"><span class="chip ok">Otomatis</span><div class="amt num" style="margin-top:5px;color:var(--success)">+ ${rp(raw)}</div><div class="miniBtns"><button class="btn red" onclick="deleteManualBonus('${id}')" title="Reset bonus target otomatis"><i class="fas fa-trash"></i></button></div></div></div>`}).join("");
    return `<div class="card pad" style="margin-top:12px"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="title">Bonus Target Otomatis <span style="font-size:12px;color:var(--primary);font-weight:800;">(${periodLabel})</span></div><div class="meta">${isMonth ? `Bonus yang dibuat otomatis saat target omzet tercapai di bulan ${mk}. Hapus untuk reset bonus staff terkait.` : 'Bonus yang dibuat otomatis saat target omzet tercapai. Hapus untuk reset bonus staff terkait.'}</div></div><span class="chip ok">${rp(total)}</span></div><div class="sep"></div><div class="list">${list||emptyMsg}</div></div>`;
  }
  const renderBonusWithoutTargetAuto=renderBonus;renderBonus=function(){const html=renderBonusWithoutTargetAuto();return String(html).endsWith("</div>")?html.slice(0,-6)+renderTargetAutoBonusHistory()+"</div>":html+renderTargetAutoBonusHistory()};
  window.openManualBonus=(mode="add")=>{window.__editingManualBonusId="";$("bonusUser").innerHTML=optionUsers(state.user?.username);if($("bonusMode"))$("bonusMode").value=mode==="subtract"?"subtract":"add";$("bonusAmount").value="";$("bonusNote").value="";const title=document.querySelector('#bonusModal .title'),meta=document.querySelector('#bonusModal .meta'),btn=document.querySelector('#bonusModal button[onclick="saveManualBonus()"]');if(title)title.textContent="Bonus Manual";if(meta)meta.textContent="Tambah / kurangi bonus secara kustom";if(btn)btn.innerHTML='<i class="fas fa-floppy-disk"></i> Simpan Bonus';modal("bonusModal")};
  window.openEditManualBonus=id=>{const row=state.manual.find(x=>String(x.id)===String(id));if(!row||isDeleted(row))return toast("Riwayat bonus tidak ditemukan",true);window.__editingManualBonusId=String(row.id);const username=cleanUser(row.user||row.username||"");$("bonusUser").innerHTML=optionUsers(username);$("bonusUser").value=username;if($("bonusMode"))$("bonusMode").value=bonusHistoryKind(row);$("bonusAmount").value=rupiah(Math.abs(Number(row.amount||0)));$("bonusNote").value=String(row.note||"");const title=document.querySelector('#bonusModal .title'),meta=document.querySelector('#bonusModal .meta'),btn=document.querySelector('#bonusModal button[onclick="saveManualBonus()"]');if(title)title.textContent="Edit Bonus Manual";if(meta)meta.textContent=`Edit riwayat bonus ${userName(username)}`;if(btn)btn.innerHTML='<i class="fas fa-pen"></i> Update Bonus';modal("bonusModal")};
  window.saveManualBonus=async()=>{const editId=String(window.__editingManualBonusId||""),oldRow=editId?state.manual.find(x=>String(x.id)===editId):null,username=cleanUser($("bonusUser").value),u=userBy(username),mode=String($("bonusMode")?.value||"add")==="subtract"?"subtract":"add",rawAmount=Math.abs(parseMoney($("bonusAmount").value)),signedAmount=mode==="subtract"?-rawAmount:rawAmount,actionText=mode==="subtract"?"Kurangi":"Tambah",noteDefault=mode==="subtract"?"Koreksi pengurangan bonus":"Bonus manual",note=String($("bonusNote").value||noteDefault).trim();if(!u)return toast("Pilih user",true);if(rawAmount<=0)return toast("Nominal bonus wajib",true);const pin=await askPin(`${editId?"Update":actionText} bonus manual untuk ${u.name||username}?
Nominal: ${mode==="subtract"?"- ":""}${rp(rawAmount)}

Masukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;setBusy(true);try{if(editId){const patch={...trialFlagsForUser(u),user:username,name:u.name||username,userRole:u.role||"staff",role:u.role||"staff",bonusGroup:isDaily(u)?"harian":"staff",amount:signedAmount,note,type:"manual",action:mode,dateKey:oldRow?.dateKey||dateKey(),monthKey:oldRow?.monthKey||monthKey(),deleted:false,updatedAt:serverTimestamp(),updatedAtMs:Date.now(),updatedBy:state.user.username,updatedByName:state.user.name};await setDoc(doc(db,"manualBonuses",editId),patch,{merge:true});localMerge("manual",editId,patch);window.__editingManualBonusId="";closeModal("bonusModal");finishLocalWrite();toast("Riwayat bonus diupdate")}else{const payload={...trialFlagsForUser(u),user:username,name:u.name||username,userRole:u.role||"staff",role:u.role||"staff",bonusGroup:isDaily(u)?"harian":"staff",amount:signedAmount,note,type:"manual",action:mode,dateKey:dateKey(),monthKey:monthKey(),deleted:false,createdAt:serverTimestamp(),createdAtMs:Date.now(),createdBy:state.user.username,createdByName:state.user.name};const ref=await addDoc(collection(db,"manualBonuses"),payload);const saved={id:ref.id,...payload};localUpsert("manual",saved);await notifyStaffManualBonus(saved);closeModal("bonusModal");finishLocalWrite();toast(mode==="subtract"?"Bonus manual dikurangi":"Bonus manual ditambahkan")}}catch(e){toast(e.message||"Gagal bonus manual",true)}finally{setBusy(false)}};
  window.deleteManualBonus=async id=>{const row=state.manual.find(x=>String(x.id)===String(id));if(!row||isDeleted(row))return toast("Riwayat bonus tidak ditemukan",true);const pin=await askPin(`Hapus riwayat bonus ${bonusHistoryLabel(row).toLowerCase()} untuk ${userName(row.user)}?
Nominal: ${rp(Math.abs(Number(row.amount||0)))}

Masukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;setBusy(true);try{const patch={deleted:true,status:"deleted",deletedAt:serverTimestamp(),deletedAtMs:Date.now(),deletedBy:state.user.username,deletedByName:state.user.name};await setDoc(doc(db,"manualBonuses",id),patch,{merge:true});localMerge("manual",id,patch);finishLocalWrite();toast("Riwayat bonus dihapus")}catch(e){toast(e.message||"Gagal hapus bonus",true)}finally{setBusy(false)}};window.openBonusControl=username=>{const u=userBy(username);if(!u)return toast("User tidak ditemukan",true);$("bcUsername").value=u.username;$("bcMeta").textContent=`${u.name||u.username} (@${u.username})`;$("bcTransactionPercent").value=Number((getUserRate(u)*100).toFixed(3));$("bcClosingMinute").value=getClosingMinute(u);modal("bonusControlModal")};window.saveUserBonusControl=async()=>{const username=cleanUser($("bcUsername").value),percent=Number($("bcTransactionPercent").value||0),minute=parseMoney($("bcClosingMinute").value);if(!username)return toast("User kosong",true);if(percent<0||minute<0)return toast("Bonus tidak boleh minus",true);const pin=await askPin(`Simpan control bonus untuk ${userName(username)}?\nTrx ${percent}% - Closing ${rp(minute)}/menit`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;setBusy(true);try{await setDoc(doc(db,"users",username),{transactionBonusRate:percent/100,transactionBonusPercent:percent,closingBonusPerMinute:minute,bonusUpdatedAt:serverTimestamp(),bonusUpdatedAtMs:Date.now(),bonusUpdatedBy:state.user.username},{merge:true});localMerge("users",username,{transactionBonusRate:percent/100,transactionBonusPercent:percent,closingBonusPerMinute:minute,bonusUpdatedAtMs:Date.now(),bonusUpdatedBy:state.user.username});closeModal("bonusControlModal");finishLocalWrite();toast("Control bonus tersimpan")}catch(e){toast(e.message||"Gagal update bonus",true)}finally{setBusy(false)}};window.saveGlobalBonusSettings=async()=>{const trx=prompt("Bonus transaksi global (%)",Number((state.bonusSettings.transactionBonusRate*100).toFixed(3)));if(trx===null)return;const close=prompt("Bonus closing global per menit",state.bonusSettings.closingBonusPerMinute);if(close===null)return;const pin=await askPin("Masukkan PIN admin untuk simpan setting global:");if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;setBusy(true);try{const settingsPayload={type:"bonus_settings",transactionBonusRate:Number(trx)/100,transactionBonusPercent:Number(trx),closingBonusPerMinute:parseMoney(close),withdrawalBonusEnabled:state.bonusSettings?.withdrawalBonusEnabled!==false,...getClosingDeadlineSnapshot(),updatedAt:serverTimestamp(),updatedAtMs:Date.now(),updatedBy:state.user.username,updatedByName:state.user.name};await setDoc(doc(db,"closings","__bonus_settings"),settingsPayload,{merge:true});state.bonusSettings=normalizeBonusSettings({...state.bonusSettings,...settingsPayload});finishLocalWrite();toast("Setting global tersimpan")}catch(e){toast(e.message||"Gagal setting global",true)}finally{setBusy(false)}};
  function userDeviceExempt(u){return isDaily(u)}
  function userDeviceLocked(u){return !userDeviceExempt(u)&&!!String(u?.deviceId||"").trim()}
  function shortDeviceId(id){const s=String(id||"").trim();return s?s.slice(-6).toUpperCase():"-"}
  function userDeviceStatusText(u){return userDeviceExempt(u)?"Bebas login dimana saja":(userDeviceLocked(u)?`Terkunci - ${shortDeviceId(u.deviceId)}`:"Belum terkunci")}
  window.resetUserDevice=async(username)=>{const safeUsername=cleanUser(username);if(!safeUsername)return toast("Pilih user dulu!",true);const user=userBy(safeUsername);if(!user)return toast("User tidak ditemukan!",true);if(userDeviceExempt(user))return toast("Karyawan harian bebas login di perangkat mana saja");if(!userDeviceLocked(user))return toast("Device user ini belum terkunci");const pin=await askPin(`Reset device untuk ${user.name||safeUsername} (@${safeUsername})?\n\nSetelah direset, session staff di HP lama akan otomatis keluar, lalu staff bisa login ulang di perangkat barunya.\n\nMasukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;setBusy(true);try{const payload={deviceId:"",deviceLocked:false,deviceUser:"",deviceApp:"",deviceLabel:"",deviceUserAgent:"",devicePlatform:"",deviceLockedAt:null,deviceLockedAtMs:0,deviceLastLoginAt:null,deviceLastLoginAtMs:0,deviceResetAt:serverTimestamp(),deviceResetAtMs:Date.now(),deviceResetBy:state.user.username,deviceResetByName:state.user.name||state.user.username};await setDoc(doc(db,"users",safeUsername),payload,{merge:true});localMerge("users",safeUsername,payload);finishLocalWrite();closeModal("userModal");render();toast("✓ Device user direset")}catch(e){console.error(e);toast("Gagal reset device user",true)}finally{setBusy(false)}};
  function renderTeam(){
    const list = state.users.slice().sort((a,b) => (String(a.name||"").trim()||a.username).localeCompare(String(b.name||"").trim()||b.username));
    const targetApkMeta = getTargetStaffApkMeta();
    const targetWebVer = latestStaffWebVersion || FALLBACK_STAFF_WEB_VERSION;
    if (!state._teamWebVerChecked) {
      state._teamWebVerChecked = true;
      fetchLatestStaffWebVersion().then(() => { if (state.page === "team") render(); }).catch(() => {});
    }
    return `<div class="wrap">${header("User","Manajemen user simple")}<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;"><button class="btn primary full" onclick="openUserModal()">Tambah User</button><button class="btn full" style="background:#18181b;color:#fff;border-radius:12px;font-weight:800;display:flex;align-items:center;justify-content:center;" onclick="openRamadhanAccessModal()">QR Setoran Pending Ramadhan</button></div><div class="list">${list.map(u => {
      const displayName = String(u.name || "").trim() || u.username;
      const roleLower = String(u.role || "staff").toLowerCase();
      const roleLabel = `${esc(u.role||"staff")}${isDummyUser(u) ? " • TRIAL" : ""}`;
      let versionPillsHtml = "";
      if (roleLower !== "admin") {
        const apkV3 = u.hasNativePpobApk === true;
        const apkName = String(u.staffApkVersionName || "").trim();
        const apkCode = Number(u.staffApkVersionCode || 0);
        const isApkLatest = apkCode >= targetApkMeta.versionCode || (apkName && apkName === targetApkMeta.versionName && apkCode === 0);
        const apkPill = isApkLatest
          ? `<span class="chip" style="background:#dcfce7;color:#166534;border:1px solid #86efac;font-size:9px;font-weight:800;padding:1px 6px;border-radius:999px;">v${esc(apkName || targetApkMeta.versionName)} &check;</span>`
          : (apkName || apkCode > 0)
            ? `<span class="chip" style="background:#fef2f2;color:#dc2626;border:1px solid #fecaca;font-size:9px;font-weight:800;padding:1px 6px;border-radius:999px;">v${esc(apkName || String(apkCode))} Lama</span>`
            : apkV3
              ? `<span class="chip" style="background:#fef2f2;color:#dc2626;border:1px solid #fecaca;font-size:9px;font-weight:800;padding:1px 6px;border-radius:999px;">APK V3 Lama</span>`
              : `<span class="chip" style="background:#f4f4f5;color:#71717a;border:1px solid #e4e4e7;font-size:9px;font-weight:700;padding:1px 6px;border-radius:999px;">Belum APK</span>`;
        const webVer = String(u.staffWebVersion || "").trim();
        const isWebLatest = Boolean(webVer && webVer === targetWebVer);
        const webPill = isWebLatest
          ? `<span class="chip" style="background:#dcfce7;color:#166534;border:1px solid #86efac;font-size:9px;font-weight:800;padding:1px 6px;border-radius:999px;">GitHub ${esc(webVer)} &check;</span>`
          : webVer
            ? `<span class="chip" style="background:#fef2f2;color:#dc2626;border:1px solid #fecaca;font-size:9px;font-weight:800;padding:1px 6px;border-radius:999px;">GitHub ${esc(webVer)} Lama</span>`
            : `<span class="chip" style="background:#f4f4f5;color:#71717a;border:1px solid #e4e4e7;font-size:9px;font-weight:700;padding:1px 6px;border-radius:999px;">GitHub Belum</span>`;
        versionPillsHtml = apkPill + webPill;
      }
      return `<div class="item user-card"><div class="user-card-head"><div class="ico"><i class="fas fa-user"></i></div><div class="grow"><div class="name" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><span>${esc(displayName)}</span>${versionPillsHtml}</div><div class="meta user-meta"><span class="user-meta-role">@${esc(u.username)} &bull; ${roleLabel}</span></div></div><div class="user-actions"><button class="btn" onclick="editUser('${esc(u.username)}')"><i class="fas fa-pen"></i></button></div></div><div class="user-chips"><span class="chip ${isActive(u)?"ok":"bad"}">${isActive(u)?"Aktif":"Off"}</span>${isDummyUser(u) ? `<span class="chip warn">Dummy</span>` : ""}${(u.ramadhanAccess&&roleLower==="staff") ? `<span class="chip" style="background:rgba(5,150,105,0.16);color:#18181b;font-weight:800;border:1px solid rgba(5,150,105,0.35);">RAMADHAN</span>` : ""}${u.fastCashierAccess ? `<span class="chip" style="background:rgba(234,88,12,0.15);color:#18181b;font-weight:800;border:1px solid rgba(234,88,12,0.3);">CEPAT</span>` : ""}${u.qrisAccess ? `<span class="chip" style="background:rgba(2,132,199,0.15);color:#18181b;font-weight:800;border:1px solid rgba(2,132,199,0.3);">QRIS</span>` : ""}${u.ppobAccess ? `<span class="chip" style="background:rgba(5,150,105,0.15);color:#18181b;font-weight:800;border:1px solid rgba(5,150,105,0.3);">PPOB</span>` : ""}${u.zidstoreAccess ? `<span class="chip" style="background:rgba(79,70,229,0.15);color:#18181b;font-weight:800;border:1px solid rgba(79,70,229,0.3);">ZIDSTORE</span>` : ""}${u.instantOrderAccess ? `<span class="chip" style="background:rgba(13,148,136,0.15);color:#18181b;font-weight:800;border:1px solid rgba(13,148,136,0.35);">KURIR</span>` : ""}</div></div>`;
    }).join("") || `<div class="empty">Belum ada user</div>`}</div></div>`;
  }function syncUserRamadhanCheckboxByRole(){const roleEl=$("uRole"),cb=$("uRamadhanAccess"),wrap=$("uRamadhanAccessWrap");if(!roleEl||!cb)return;const isStaffRole=String(roleEl.value||"staff").toLowerCase()==="staff";if(!isStaffRole)cb.checked=false;cb.disabled=!isStaffRole;if(wrap)wrap.style.opacity=isStaffRole?"1":"0.48"}if($("uRole")&&!$("uRole").dataset.rmdBound){$("uRole").dataset.rmdBound="1";$("uRole").addEventListener("change",syncUserRamadhanCheckboxByRole)}window.openUserModal=()=>{$("userTitle").textContent="Tambah User";$("uUsername").disabled=false;$("uUsername").value="";$("uName").value="";$("uPin").value="";$("uRole").value="staff";$("uActive").value="true";if($("uDummy"))$("uDummy").checked=false;if($("uQrisAccess"))$("uQrisAccess").checked=false;if($("uFastCashierAccess"))$("uFastCashierAccess").checked=false;if($("uRamadhanAccess"))$("uRamadhanAccess").checked=false;syncUserRamadhanCheckboxByRole();if($("uPpobAccess"))$("uPpobAccess").checked=false;if($("uZidstoreAccess"))$("uZidstoreAccess").checked=false;if($("uInstantOrderAccess"))$("uInstantOrderAccess").checked=false;if($("uDeviceLockContainer"))$("uDeviceLockContainer").innerHTML="";modal("userModal")};window.editUser=username=>{const u=userBy(username);if(!u)return;$("userTitle").textContent="Edit User";$("uUsername").value=u.username;$("uUsername").disabled=true;$("uName").value=u.name||"";$("uPin").value=u.pin||"";$("uRole").value=u.role||"staff";$("uActive").value=String(isActive(u));if($("uDummy"))$("uDummy").checked=isDummyUser(u);if($("uQrisAccess"))$("uQrisAccess").checked=u.qrisAccess===true;if($("uFastCashierAccess"))$("uFastCashierAccess").checked=u.fastCashierAccess===true;if($("uRamadhanAccess"))$("uRamadhanAccess").checked=String(u.role||"staff").toLowerCase()==="staff"&&u.ramadhanAccess===true;syncUserRamadhanCheckboxByRole();if($("uPpobAccess"))$("uPpobAccess").checked=u.ppobAccess===true;if($("uZidstoreAccess"))$("uZidstoreAccess").checked=u.zidstoreAccess===true;if($("uInstantOrderAccess"))$("uInstantOrderAccess").checked=u.instantOrderAccess===true;if($("uDeviceLockContainer")){if(String(u.role||"staff").toLowerCase()==="admin"){$("uDeviceLockContainer").innerHTML=""}else{const exempt=userDeviceExempt(u);const locked=userDeviceLocked(u);const statusColor=exempt?"var(--primary)":(locked?"var(--success)":"var(--warning)");const statusIcon=exempt?"fa-person-walking-arrow-right":(locked?"fa-lock":"fa-unlock");$("uDeviceLockContainer").innerHTML=`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px;border:1px solid var(--border);border-radius:12px;background:rgba(245,158,11,.10);margin-top:12px"><div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:850;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Kunci Perangkat</div><div style="font-size:10px;color:${statusColor};margin-top:3px"><i class="fas ${statusIcon}"></i> ${esc(userDeviceStatusText(u))}</div></div><button type="button" onclick="resetUserDevice('${esc(username)}')" class="btn ${locked?'red':''}" style="padding:8px 10px;font-size:10.5px;border-radius:11px;white-space:nowrap" ${locked?"":"disabled"}><i class="fas ${exempt?'fa-check':'fa-rotate-left'}"></i> ${exempt?'Bebas':'Reset'}</button></div>`}}modal("userModal")};window.saveUser=async()=>{const username=cleanUser($("uUsername").value),name=String($("uName").value||username).trim(),pin=String($("uPin").value||"").trim(),role=$("uRole").value,active=$("uActive").value==="true",dummyMode=$("uDummy")?.checked===true,qrisAccess=$("uQrisAccess")?.checked===true,fastCashierAccess=$("uFastCashierAccess")?.checked===true,ramadhanAccess=(String(role||"staff").toLowerCase()==="staff"&&$("uRamadhanAccess")?.checked===true),ppobAccess=$("uPpobAccess")?.checked===true,zidstoreAccess=$("uZidstoreAccess")?.checked===true,instantOrderAccess=$("uInstantOrderAccess")?.checked===true;if(!username||!pin)return toast("Username & PIN wajib",true);setBusy(true);try{const existing=userBy(username)||{};const userPayload={username,name,pin,role,active,qrisAccess,fastCashierAccess,ramadhanAccess,ppobAccess,zidstoreAccess,instantOrderAccess,isDummy:dummyMode,trialMode:dummyMode,accountType:dummyMode?"dummy":"normal",excludeFromReports:dummyMode,trialTargetAmount:dummyMode?Number(existing.trialTargetAmount||10000):0,trialBonusAmount:dummyMode?Number(existing.trialBonusAmount||1000):0,updatedAt:serverTimestamp(),updatedAtMs:Date.now(),updatedBy:state.user.username};await setDoc(doc(db,"users",username),userPayload,{merge:true});localUpsert("users",{id:username,...existing,...userPayload});closeModal("userModal");finishLocalWrite();toast(dummyMode?"User dummy tersimpan":"User tersimpan")}catch(e){toast(e.message||"Gagal simpan user",true)}finally{setBusy(false)}};window.openRamadhanAccessModal=()=>{modal("ramadhanAccessModal");refreshAdminRamadhanPending();};function renderRamadhanAccessList(){const listEl=$("ramadhanAccessList");if(!listEl)return;const list=state.users.filter(u=>String(u.role||"staff").toLowerCase()==="staff");if(!list.length){listEl.innerHTML=`<div class="empty">Belum ada user dengan Mode Staff</div>`;return;}listEl.innerHTML=list.map(u=>{const has=u.ramadhanAccess===true;return`<div style="display:flex;align-items:center;justify-content:space-between;background:var(--bg,#f4f4f5);border:1.5px solid var(--line,#d4d4d8);border-radius:14px;padding:12px 14px;gap:10px;"><div style="min-width:0;flex:1;"><div style="font-size:13.5px;font-weight:800;color:var(--text-main,#18181b);display:flex;align-items:center;gap:6px;">${esc(u.name||u.username)} ${has?`<span class="chip" style="background:#18181b;color:#fff;font-size:9.5px;padding:2px 6px;">🌙 RAMADHAN ON</span>`:`<span class="chip bad" style="font-size:9.5px;padding:2px 6px;">OFF</span>`}</div><div style="font-size:11px;color:var(--muted,#52525b);margin-top:2px;">@${esc(u.username)} &bull; ${esc(u.role||"staff")}</div></div><button type="button" class="btn ${has?'red':'primary'}" style="background:${has?'':'#18181b'};padding:7px 12px;font-size:11.5px;font-weight:800;border-radius:10px;white-space:nowrap;display:flex;align-items:center;gap:6px;" onclick="toggleRamadhanAccess('${esc(u.username)}')"><i class="fas ${has?'fa-ban':'fa-moon'}"></i> ${has?'Cabut Akses':'Beri Akses'}</button></div>`}).join("")}window.toggleRamadhanAccess=async username=>{const u=userBy(username);if(!u)return toast("User tidak ditemukan",true);if(String(u.role||"staff").toLowerCase()!=="staff")return toast("Mode Ramadhan khusus untuk user dengan Mode Staff",true);const willEnable=!(u.ramadhanAccess===true);setBusy(true);try{const patch={ramadhanAccess:willEnable,updatedAt:serverTimestamp(),updatedAtMs:Date.now()};await setDoc(doc(db,"users",username),patch,{merge:true});localMerge("users",username,patch);finishLocalWrite();toast(`✓ Mode Ramadhan ${u.name||username} ${willEnable?'diaktifkan':'dinonaktifkan'}`);renderRamadhanAccessList();render()}catch(e){console.error(e);toast("Gagal ubah Mode Ramadhan: "+(e.message||e),true)}finally{setBusy(false)}};window.refreshAdminRamadhanPending=async()=>{const box=$("ramadhanPendingList");if(!box)return;box.innerHTML=`<div style="color:var(--muted);font-size:12px;">Memeriksa QR pending...</div>`;try{const token=getAdminSessionToken();if(!token){box.innerHTML=`<div class="meta">Sesi login admin perlu refresh.</div>`;return;}const res=await fetch(`${ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/ramadhan-deposit-status`,{headers:{Authorization:`Bearer ${token}`}});const data=await res.json().catch(()=>null);if(!res.ok||!data?.ok){box.innerHTML=`<div class="meta" style="color:var(--danger)">${esc(data?.error||"Gagal memuat status QR Ramadhan")}</div>`;return;}const pending=Array.isArray(data.pendingDeposits)?data.pendingDeposits:[];if(!pending.length){box.innerHTML=`<div style="padding:10px 12px;border-radius:12px;background:rgba(16,185,129,.08);border:1px solid rgba(16,185,129,.25);font-size:12px;color:#18181b;font-weight:700;">Tidak ada QR setoran yang menunggu scan DeX.</div>`;return;}box.innerHTML=pending.map(p=>{const jam=p.createdAtMs?new Date(Number(p.createdAtMs)).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'}):'-';return`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:12px;background:rgba(245,158,11,.10);border:1px solid rgba(245,158,11,.35);"><div style="min-width:0;flex:1;"><div style="font-size:12.5px;font-weight:800;color:var(--text-main);">${esc(p.staffName||p.username)} &bull; ${rp(p.grandTotal||0)}</div><div style="font-size:11px;color:var(--muted);margin-top:2px;">${Number(p.itemCount||0)} trx (Tunai ${rp(p.cashTotal||0)}${Number(p.edcTotal||0)>0?` + EDC ${rp(p.edcTotal)}`:''}) &bull; ${esc(jam)}</div></div><button type="button" class="btn red" style="padding:6px 10px;font-size:11px;border-radius:9px;white-space:nowrap;" onclick="cancelAdminRamadhanDeposit('${esc(p.depositId)}')">Batalkan QR</button></div>`;}).join("");}catch(e){box.innerHTML=`<div class="meta" style="color:var(--danger)">Error: ${esc(e?.message||e)}</div>`;}};window.cancelAdminRamadhanDeposit=async depositId=>{if(!confirm("Batalkan QR setoran pending ini? Staff harus klik Buat QR Setoran lagi di HP-nya."))return;const token=getAdminSessionToken();if(!token)return toast("Login ulang admin dulu",true);setBusy(true);try{const res=await fetch(`${ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/ramadhan-deposit-cancel`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({depositId})});const data=await res.json().catch(()=>null);if(!res.ok||!data?.ok)throw new Error(data?.error||"Gagal batal QR");toast("QR setoran dibatalkan");refreshAdminRamadhanPending();}catch(e){toast(e.message||"Gagal batal QR",true);}finally{setBusy(false);}};window.openFastCashierAccessModal=()=>{renderFastCashierAccessList();modal("fastCashierAccessModal")};function renderFastCashierAccessList(){const listEl=$("fastCashierAccessList");if(!listEl)return;const list=state.users.filter(u=>String(u.role||"").toLowerCase()!=="admin");if(!list.length){listEl.innerHTML=`<div class="empty">Belum ada user staff</div>`;return;}listEl.innerHTML=list.map(u=>{const has=u.fastCashierAccess===true;return`<div style="display:flex;align-items:center;justify-content:space-between;background:var(--bg,#f4f4f5);border:1.5px solid var(--line,#d4d4d8);border-radius:14px;padding:12px 14px;gap:10px;"><div style="min-width:0;flex:1;"><div style="font-size:13.5px;font-weight:800;color:var(--text-main,#18181b);display:flex;align-items:center;gap:6px;">${esc(u.name||u.username)} ${has?`<span class="chip" style="background:#18181b;color:#fff;font-size:9.5px;padding:2px 6px;">⚡ CEPAT ON</span>`:`<span class="chip bad" style="font-size:9.5px;padding:2px 6px;">OFF</span>`}</div><div style="font-size:11px;color:var(--muted,#52525b);margin-top:2px;">@${esc(u.username)} &bull; ${esc(u.role||"staff")}</div></div><button type="button" class="btn ${has?'red':'primary'}" style="background:${has?'':'#18181b'};padding:7px 12px;font-size:11.5px;font-weight:800;border-radius:10px;white-space:nowrap;display:flex;align-items:center;gap:6px;" onclick="toggleFastCashierAccess('${esc(u.username)}')"><i class="fas ${has?'fa-ban':'fa-bolt'}"></i> ${has?'Cabut Akses':'Beri Akses'}</button></div>`}).join("")}window.toggleFastCashierAccess=async username=>{const u=userBy(username);if(!u)return toast("User tidak ditemukan",true);const willEnable=!(u.fastCashierAccess===true);setBusy(true);try{const patch={fastCashierAccess:willEnable,updatedAt:serverTimestamp(),updatedAtMs:Date.now()};await setDoc(doc(db,"users",username),patch,{merge:true});localMerge("users",username,patch);finishLocalWrite();toast(`✓ Akses Kasir Cepat ${u.name||username} ${willEnable?'diaktifkan':'dinonaktifkan'}`);renderFastCashierAccessList();render()}catch(e){console.error(e);toast("Gagal ubah akses Kasir Cepat: "+(e.message||e),true)}finally{setBusy(false)}};window.openQrisAccessModal=()=>{renderQrisAccessList();modal("qrisAccessModal")};function renderQrisAccessList(){const listEl=$("qrisAccessList");if(!listEl)return;const list=state.users.filter(u=>String(u.role||"").toLowerCase()!=="admin");if(!list.length){listEl.innerHTML=`<div class="empty">Belum ada user staff</div>`;return;}listEl.innerHTML=list.map(u=>{const has=u.qrisAccess===true;return`<div style="display:flex;align-items:center;justify-content:space-between;background:var(--bg,#f4f4f5);border:1.5px solid var(--line,#d4d4d8);border-radius:14px;padding:12px 14px;gap:10px;"><div style="min-width:0;flex:1;"><div style="font-size:13.5px;font-weight:800;color:var(--text-main,#18181b);display:flex;align-items:center;gap:6px;">${esc(u.name||u.username)} ${has?`<span class="chip" style="background:#18181b;color:#fff;font-size:9.5px;padding:2px 6px;">QRIS ON</span>`:`<span class="chip bad" style="font-size:9.5px;padding:2px 6px;">OFF</span>`}</div><div style="font-size:11px;color:var(--muted,#52525b);margin-top:2px;">@${esc(u.username)} &bull; ${esc(u.role||"staff")}</div></div><button type="button" class="btn ${has?'red':'primary'}" style="padding:7px 12px;font-size:11.5px;font-weight:800;border-radius:10px;white-space:nowrap;display:flex;align-items:center;gap:6px;" onclick="toggleQrisAccess('${esc(u.username)}')"><i class="fas ${has?'fa-ban':'fa-check'}"></i> ${has?'Cabut Akses':'Beri Akses'}</button></div>`}).join("")}window.toggleQrisAccess=async username=>{const u=userBy(username);if(!u)return toast("User tidak ditemukan",true);const willEnable=!(u.qrisAccess===true);setBusy(true);try{const patch={qrisAccess:willEnable,updatedAt:serverTimestamp(),updatedAtMs:Date.now()};await setDoc(doc(db,"users",username),patch,{merge:true});localMerge("users",username,patch);finishLocalWrite();toast(`✓ Akses QRIS ${u.name||username} ${willEnable?'diaktifkan':'dinonaktifkan'}`);renderQrisAccessList();render()}catch(e){console.error(e);toast("Gagal ubah akses QRIS: "+(e.message||e),true)}finally{setBusy(false)}};window.openPpobAccessModal=()=>{renderPpobAccessList();modal("ppobAccessModal")};function renderPpobAccessList(){const listEl=$("ppobAccessList");if(!listEl)return;const list=state.users.filter(u=>String(u.role||"").toLowerCase()!=="admin");if(!list.length){listEl.innerHTML='<div class="empty">Belum ada user staff</div>';return;}listEl.innerHTML=list.map(u=>{const has=u.ppobAccess===true;return`<div style="display:flex;align-items:center;justify-content:space-between;background:var(--bg,#f4f4f5);border:1.5px solid var(--line,#d4d4d8);border-radius:14px;padding:12px 14px;gap:10px;"><div style="min-width:0;flex:1;"><div style="font-size:13.5px;font-weight:800;color:var(--text-main,#18181b);display:flex;align-items:center;gap:6px;">${esc(u.name||u.username)} ${has?'<span class="chip" style="background:#18181b;color:#fff;font-size:9.5px;padding:2px 6px;">⚡ PPOB ON</span>':'<span class="chip bad" style="font-size:9.5px;padding:2px 6px;">OFF</span>'}</div><div style="font-size:11px;color:var(--muted,#52525b);margin-top:2px;">@${esc(u.username)} &bull; ${esc(u.role||"staff")}</div></div><button type="button" class="btn ${has?'red':'primary'}" style="background:${has?'':'#18181b'};padding:7px 12px;font-size:11.5px;font-weight:800;border-radius:10px;white-space:nowrap;display:flex;align-items:center;gap:6px;" onclick="togglePpobAccess('${esc(u.username)}')"><i class="fas ${has?'fa-ban':'fa-bolt'}"></i> ${has?'Cabut Akses':'Beri Akses'}</button></div>`}).join("")}window.togglePpobAccess=async username=>{const u=userBy(username);if(!u)return toast("User tidak ditemukan",true);const willEnable=!(u.ppobAccess===true);setBusy(true);try{const patch={ppobAccess:willEnable,updatedAt:serverTimestamp(),updatedAtMs:Date.now()};await setDoc(doc(db,"users",username),patch,{merge:true});localMerge("users",username,patch);finishLocalWrite();toast(`✓ Akses PPOB ${u.name||username} ${willEnable?'diaktifkan':'dinonaktifkan'}`);renderPpobAccessList();render()}catch(e){console.error(e);toast("Gagal ubah akses PPOB: "+(e.message||e),true)}finally{setBusy(false)}};

  // ===== ADMIN PPOB PRICE & IP MANAGEMENT =====
  let adminPpobPriceState = {
    tab: 'pulsa',
    markup: 1500,
    roundUpTo: 1000,
    priceBaseMode: 'nominal',
    customPrices: {},
    visibleMenus: normalizeAdminVisibleMenus(null, ADMIN_PPOB_MENU_ITEMS),
    products: []
  };

  function extractAdminPpobNominal(item) {
    if (!item) return 0;
    const cat = String(item.category || '').toLowerCase().trim();
    if (item.package_code || cat === 'akrab' || cat === 'data' || cat.includes('kuota') || cat.includes('paket')) {
      return 0;
    }
    const name = String(item.name || '');
    const dotted = name.match(/(\d{1,3}(?:\.\d{3})+)(?!\s*(?:gb|mb|kb|tb|hari|hr|jam|menit|mnt))/i);
    if (dotted) {
      const val = Number(dotted[1].replace(/\./g, ''));
      if (Number.isFinite(val) && val >= 500) return val;
    }
    const isNominalCat = cat === 'pulsa' || cat === 'pln' || cat === 'e-money' || cat === 'emoney' || cat.includes('wallet') || cat.includes('money') || cat.includes('listrik');
    if (isNominalCat) {
      const kMatch = name.match(/\b(\d{1,4})\s*k\b/i);
      if (kMatch) {
        const val = Number(kMatch[1]) * 1000;
        if (Number.isFinite(val) && val >= 500) return val;
      }
      const plain = name.match(/\b(\d{4,7})\b(?!\s*(?:gb|mb|kb|tb|hari|hr|jam|menit|mnt))/i);
      if (plain) {
        const val = Number(plain[1]);
        if (Number.isFinite(val) && val >= 1000 && !(val >= 2020 && val <= 2035)) return val;
      }
    }
    return 0;
  }

  let lastDetectedPpobInfo = {
    publicIp: '',
    lanIp: '',
    port: 3001
  };

  function normalizeSinglePpobEndpoint(raw, defaultPort = 3001) {
    const clean = String(raw || '').trim().replace(/\/+$/, '');
    if (!clean) return '';
    if (/^https?:\/\//i.test(clean)) return clean;
    if (/^[a-z0-9.-]+\.[a-z]{2,}(:\d+)?$/i.test(clean) && !/^\d+\.\d+\.\d+\.\d+/.test(clean)) {
      return clean.includes(':') ? `http://${clean}` : `https://${clean}`;
    }
    if (clean.includes(':')) return `http://${clean}`;
    return `http://${clean}:${defaultPort}`;
  }

  function getAdminPpobProxyHosts(overrideSettings = null) {
    const s = overrideSettings || state.ppobSettings || {};
    const port = Number(s.ppobPort || 3001) || 3001;
    const pubParts = String(s.ppobPublicIp || '').split(',').map(x => normalizeSinglePpobEndpoint(x, port)).filter(Boolean);
    const locParts = String(s.ppobLocalIp || '').split(',').map(x => normalizeSinglePpobEndpoint(x, port)).filter(Boolean);

    const httpsFirst = [...locParts, ...pubParts].filter(u => u.startsWith('https://'));
    const allCandidates = [
      ...httpsFirst,
      `http://127.0.0.1:${port}`,
      ...locParts,
      ...pubParts,
      `http://192.168.1.100:${port}`
    ];
    return [...new Set(allCandidates.filter(Boolean))];
  }

  window.fetchDigiflazzBalance = async () => {
    const elBal = $("digiflazzLiveBalance");
    const elTime = $("digiflazzBalanceTime");
    const elHomeBal = $("homeDigiBalance");
    const elHomeTime = $("homeDigiTime");
    const elBtn = $("btnCheckDigiBalance");
    const elHomeBtn = $("btnCheckHomeDigi");

    if (elBtn) {
      elBtn.disabled = true;
      elBtn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Mengecek...';
    }
    if (elHomeBtn) {
      elHomeBtn.disabled = true;
      elHomeBtn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Mengecek...';
    }

    try {
      let balance = null;
      let updatedAtMs = Date.now();
      let rc45Msg = "";

      // 1. Coba lewat daftar IP / Server Proxy yang disetting di Admin Only
      const proxyHosts = getAdminPpobProxyHosts();
      for (const h of proxyHosts) {
        if (balance !== null) break;
        try {
          const localRes = await fetch(`${h}/balance`, { headers: adminAuthHeaders(), signal: AbortSignal.timeout(3000) });
          if (localRes.ok) {
            const json = await localRes.json();
            const d = json?.data?.data || json?.data || {};
            if (typeof d.deposit === "number") {
              balance = d.deposit;
            } else if (String(d.rc || "") === "45" || String(d.message || "").toLowerCase().includes("ip anda")) {
              rc45Msg = String(d.message || "");
            }
          }
        } catch (eH) {}
      }

      // 2. Jika local proxy tidak terjangkau (misal buka dari HP luar), coba via worker
      if (balance === null && !rc45Msg) {
        try {
          const workerRes = await fetch(`${ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/ppob-balance`, { headers: adminAuthHeaders() });
          if (workerRes.ok) {
            const wJson = await workerRes.json();
            const wd = wJson?.data?.data || wJson?.data || {};
            if (typeof wd.deposit === "number") {
              balance = wd.deposit;
            }
          }
        } catch (e2) {}
      }

      if (rc45Msg) {
        toast(`⚠️ Digiflazz: ${rc45Msg}. Buka menu Setting IP untuk menyamakan IP!`, true);
      }

      // 3. Jika berhasil live, simpan snapshot ke Supabase
      if (balance !== null) {
        try {
          await setDoc(doc(db, "closings", "__ppob_balance"), {
            id: "__ppob_balance",
            deposit: balance,
            updatedAtMs: Date.now()
          }, { merge: true });
        } catch (eSave) {}
      } else {
        // 4. Fallback baca snapshot terakhir dari Supabase
        const snap = await getDocFromServer(doc(db, "closings", "__ppob_balance")).catch(() => null);
        if (snap && snap.exists()) {
          const d = snap.data() || {};
          if (typeof d.deposit === "number") {
            balance = d.deposit;
            updatedAtMs = Number(d.updatedAtMs || 0);
          }
        }
      }

      if (balance !== null) {
        state.digiflazzBalance = { deposit: balance, updatedAtMs };
        const rpStr = rp(balance);
        const timeStr = `Update: ${new Date(updatedAtMs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`;
        if (elBal) elBal.textContent = rpStr;
        if (elTime) elTime.textContent = timeStr;
        if (elHomeBal) elHomeBal.textContent = rpStr;
        if (elHomeTime) elHomeTime.textContent = timeStr;
        if (!rc45Msg) toast(`✓ Saldo Digiflazz: ${rpStr}`);
        return balance;
      } else if (!rc45Msg) {
        toast("Tidak dapat memuat saldo Digiflazz", true);
      }
    } catch (err) {
      console.error(err);
      toast("Gagal cek saldo: " + (err.message || err), true);
    } finally {
      if (elBtn) {
        elBtn.disabled = false;
        elBtn.innerHTML = '<i class="fas fa-rotate"></i> Cek Saldo';
      }
      if (elHomeBtn) {
        elHomeBtn.disabled = false;
        elHomeBtn.innerHTML = '<i class="fas fa-rotate"></i> Cek Saldo';
      }
    }
  };

  window.openPpobPriceModal = async () => {
    modal("ppobPriceModal");
    setBusy(true);
    try {
      const [prodSnap, setSnap, balSnap] = await Promise.all([
        getDocFromServer(doc(db, "closings", "__ppob_products")).catch(() => null),
        getDocFromServer(doc(db, "closings", "__ppob_settings")).catch(() => null),
        getDocFromServer(doc(db, "closings", "__ppob_balance")).catch(() => null)
      ]);

      if (balSnap && balSnap.exists() && typeof balSnap.data()?.deposit === 'number') {
        const bal = balSnap.data().deposit;
        state.digiflazzBalance = { deposit: bal, updatedAtMs: Number(balSnap.data().updatedAtMs || Date.now()) };
        const elBal = $("digiflazzLiveBalance");
        const elTime = $("digiflazzBalanceTime");
        if (elBal) elBal.textContent = rp(bal);
        if (elTime) elTime.textContent = `Update: ${new Date(state.digiflazzBalance.updatedAtMs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`;
      }

      if (prodSnap && prodSnap.exists() && prodSnap.data()?.products) {
        adminPpobPriceState.products = prodSnap.data().products;
      }
      if (setSnap && setSnap.exists()) {
        const s = setSnap.data() || {};
        state.ppobSettings = { ...state.ppobSettings, ...s };
        if (s.markup !== undefined) adminPpobPriceState.markup = Number(s.markup);
        if (s.roundUpTo !== undefined) adminPpobPriceState.roundUpTo = Number(s.roundUpTo);
        adminPpobPriceState.priceBaseMode = s.priceBaseMode === 'modal' ? 'modal' : 'nominal';
        if (s.customPrices) adminPpobPriceState.customPrices = { ...s.customPrices };
        adminPpobPriceState.visibleMenus = normalizeAdminVisibleMenus(s.visibleMenus, ADMIN_PPOB_MENU_ITEMS);
      } else {
        adminPpobPriceState.visibleMenus = normalizeAdminVisibleMenus(state.ppobSettings?.visibleMenus, ADMIN_PPOB_MENU_ITEMS);
      }
      renderAllAdminDigitalMenuGrids();

      const ipLbl = $("priceModalIpLabel");
      if (ipLbl) ipLbl.textContent = formatCompactDigiIpLabel(state.ppobSettings?.ppobPublicIp || "-");

      const markupInput = $("ppobSettingMarkup");
      const roundInput = $("ppobSettingRounding");
      const baseInput = $("ppobSettingBaseMode");
      if (markupInput) markupInput.value = adminPpobPriceState.markup || 1500;
      if (roundInput) roundInput.value = String(adminPpobPriceState.roundUpTo !== undefined ? adminPpobPriceState.roundUpTo : 1000);
      if (baseInput) baseInput.value = adminPpobPriceState.priceBaseMode || 'nominal';

      switchAdminPriceTab(adminPpobPriceState.tab || 'pulsa');
      setTimeout(() => fetchDigiflazzBalance(), 100);
    } catch (e) {
      console.error(e);
      toast("Gagal memuat harga PPOB: " + (e.message || e), true);
    } finally {
      setBusy(false);
    }
  };

  window.syncDigiflazzProducts = async () => {
    const btn = $("btnSyncDigi");
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menarik...';
    }
    setBusy(true);
    try {
      let result = null;
      let anyReachable = false;
      const hosts = getAdminPpobProxyHosts();
      for (const h of hosts) {
        if (result && (result.ok || String(result.rc || "") === "45" || result.error)) break;
        try {
          const ping = await fetch(`${h}/ip-info`, { headers: adminAuthHeaders(), signal: AbortSignal.timeout(1800) }).catch(() => null);
          if (!ping || !ping.ok) continue;
          anyReachable = true;
          const res = await fetch(`${h}/sync-products`, { headers: adminAuthHeaders(), signal: AbortSignal.timeout(22000) });
          if (res.ok) result = await res.json();
        } catch (errH) {}
      }

      if (result && result.ok) {
        toast(`✓ Berhasil menarik ${result.total} produk dari Digiflazz!`);
        await openPpobPriceModal();
      } else if (result && String(result.rc || "") === "45") {
        toast(`⚠️ ${result.error}. Samakan IP di menu Setting IP!`, true);
      } else if (result && result.error) {
        toast(result.error, true);
      } else if (!anyReachable) {
        toast("Proxy lokal PPOB (port 3001) tidak terjangkau dari browser ini. Pastikan node ppob_proxy.js aktif di PC toko & akses lewat PC/Wi-Fi toko.", true);
      } else {
        toast("Gagal sinkron produk dari Digiflazz (cek koneksi atau tunggu batas 1x per 5 menit)", true);
      }
    } catch (err) {
      console.error(err);
      toast("Gagal sinkron: " + (err.message || err), true);
    } finally {
      setBusy(false);
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-arrows-rotate"></i> Tarik Produk';
      }
    }
  };

  function formatRelativeIpTime(ms) {
    const n = Number(ms || 0);
    if (!n) return "Belum tercatat";
    const diffMin = Math.max(0, Math.floor((Date.now() - n) / 60000));
    const timeClock = new Date(n).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    if (diffMin < 2) return `Baru saja (${timeClock})`;
    if (diffMin < 60) return `${diffMin} mnt lalu (${timeClock})`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr} jam lalu (${timeClock})`;
    return formatConfigTime(n);
  }

  const TARGET_STAFF_APK_VERSION_NAME = "1.14";
  const TARGET_STAFF_APK_VERSION_CODE = 15;
  const STAFF_APK_RELEASE_DOC_ID = "__staff_apk_release";
  const STAFF_APK_GITHUB_REPO = "idhamkhalid24/Toko_Rocky_Apk";
  const STAFF_APK_RELEASES_URL = `https://github.com/${STAFF_APK_GITHUB_REPO}/releases`;
  const FALLBACK_STAFF_WEB_VERSION = "20261208_01";
  const STAFF_WEB_INDEX_URL = "https://idhamkhalid24.github.io/Aplikasi_KASIR_STAF_ROCKY/index.html";
  let latestStaffWebVersion = FALLBACK_STAFF_WEB_VERSION;
  let fetchedGithubApkChoices = [];

  function getTargetStaffApkMeta() {
    const rel = state.staffApkRelease || {};
    const code = Number(rel.versionCode || 0);
    const name = String(rel.versionName || "").trim();
    return {
      versionCode: code > 0 ? code : TARGET_STAFF_APK_VERSION_CODE,
      versionName: name || TARGET_STAFF_APK_VERSION_NAME,
      downloadUrl: String(rel.downloadUrl || "").trim(),
      releaseUrl: String(rel.releaseUrl || STAFF_APK_RELEASES_URL).trim() || STAFF_APK_RELEASES_URL,
      notes: String(rel.notes || "").trim(),
      mandatory: rel.mandatory === true,
      updatedAtMs: Number(rel.updatedAtMs || 0),
      updatedByName: String(rel.updatedByName || rel.updatedBy || "").trim(),
    };
  }

  async function fetchLatestStaffWebVersion() {
    try {
      const res = await fetch(`${STAFF_WEB_INDEX_URL}?_t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return latestStaffWebVersion;
      const html = await res.text();
      const m = html.match(/var\s+v\s*=\s*["']([^"']+)["']/);
      if (m && m[1]) {
        latestStaffWebVersion = String(m[1]).trim();
      }
    } catch (e) {}
    return latestStaffWebVersion;
  }

  function renderStaffIpListInModal() {
    const box = $("adminStaffIpList");
    if (!box) return;

    const getLastSeenMs = (u) => Math.max(Number(u.lastIpUpdatedAtMs || 0), Number(u.staffClientUpdatedAtMs || 0));
    const staffRows = (state.users || [])
      .filter(u => isActive(u) && !isDummyUser(u) && String(u.role || "").toLowerCase() !== "admin")
      .sort((a, b) => getLastSeenMs(b) - getLastSeenMs(a));

    if (!staffRows.length) {
      box.innerHTML = `<div style="font-size:11.5px;color:#52525b;text-align:center;padding:8px;">Belum ada akun staf aktif</div>`;
      return;
    }

    const cardsHtml = staffRows.map(u => {
      const ip = String(u.lastPublicIp || "").trim();
      const timeLbl = formatRelativeIpTime(getLastSeenMs(u));
      const net = String(u.lastIpNetworkType || "").toUpperCase();

      return `
        <div style="background:#fff;border:1px solid #d4d4d8;border-radius:10px;padding:8px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:12.5px;font-weight:800;color:#18181b;display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
              <span>${esc(u.name || u.username)}</span>
              ${net && net !== 'ONLINE' ? `<span class="chip" style="background:#f4f4f5;color:#18181b;font-size:8.5px;padding:1px 5px;">${esc(net)}</span>` : ''}
            </div>
            <div style="font-size:12px;font-weight:900;font-family:monospace;color:${ip ? '#18181b' : '#71717a'};margin-top:3px;">
              ${ip ? esc(ip) : 'Belum buka kasir terbaru'}
            </div>
            <div style="font-size:9.5px;color:#52525b;margin-top:1px;">${esc(timeLbl)}</div>
          </div>
          ${ip ? `
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button type="button" class="btn" style="background:#f4f4f5;border:1px solid #d4d4d8;color:#18181b;font-size:10.5px;font-weight:800;padding:5px 8px;border-radius:8px;" onclick="copySingleStaffIp('${esc(ip)}')" title="Salin IP">
                <i class="fas fa-copy"></i>
              </button>
              <button type="button" class="btn" style="background:#f4f4f5;border:1px solid #d4d4d8;color:#18181b;font-size:10.5px;font-weight:800;padding:5px 8px;border-radius:8px;" onclick="useSingleStaffIp('${esc(ip)}')">
                Pakai
              </button>
            </div>
          ` : ''}
        </div>
      `;
    }).join("");

    box.innerHTML = cardsHtml;
  }

  window.refreshStaffIpList = async (silent = false) => {
    const btn = $("btnRefreshStaffIps");
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    }
    try {
      const uSnap = await getDocs(query(collection(db, "users"), limit(80)));
      state.users = uSnap.docs.map(d => ({ id: d.id, username: cleanUser(d.data().username || d.id), ...d.data() }));
      renderStaffIpListInModal();
      if (!silent) toast("✓ Daftar IP staf diperbarui!");
    } catch (e) {
      if (!silent) toast("Gagal memuat daftar IP staff", true);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-rotate"></i> Refresh';
      }
    }
  };

  window.copySingleStaffIp = async (ip) => {
    const cleanIp = String(ip || "").trim();
    if (!cleanIp) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(cleanIp);
      toast(`✓ IP Staff disalin: ${cleanIp}`);
    } catch (e) {
      toast("Gagal menyalin IP", true);
    }
  };

  let selectedPpobMode = "stb";

  function inferPpobConnectionMode(s = {}) {
    const explicit = String(s?.ppobConnectionMode || "").trim().toLowerCase();
    if (explicit === "stb" || explicit === "manual") return explicit;
    const pub = String(s?.ppobPublicIp || "").toLowerCase();
    if (pub.includes("trycloudflare.com") || s?.ipUpdatedBy === "stb_openwrt") return "stb";
    return "manual";
  }

  window.selectPpobConnectionMode = (mode, opts = {}) => {
    const s = state.ppobSettings || {};
    selectedPpobMode = mode === "manual" ? "manual" : "stb";

    const btnStb = $("btnPpobModeStb");
    const btnMan = $("btnPpobModeManual");
    const pill = $("ppobModeStatusPill");
    const hint = $("ppobModeHint");

    if (btnStb) {
      const active = selectedPpobMode === "stb";
      btnStb.style.background = active ? "#059669" : "#fff";
      btnStb.style.color = active ? "#fff" : "#334155";
      btnStb.style.border = active ? "1.5px solid #059669" : "1.5px solid #cbd5e1";
    }
    if (btnMan) {
      const active = selectedPpobMode === "manual";
      btnMan.style.background = active ? "#2563eb" : "#fff";
      btnMan.style.color = active ? "#fff" : "#334155";
      btnMan.style.border = active ? "1.5px solid #2563eb" : "1.5px solid #cbd5e1";
    }
    if (pill) {
      pill.textContent = selectedPpobMode === "stb" ? "Mode STB Aktif" : "Mode IP Manual";
      pill.style.background = selectedPpobMode === "stb" ? "#dcfce7" : "#dbeafe";
      pill.style.color = selectedPpobMode === "stb" ? "#166534" : "#1d4ed8";
    }
    if (hint) {
      const stbIsp = String(s.stbPublicIp || lastDetectedPpobInfo.publicIp || "").trim();
      hint.innerHTML = selectedPpobMode === "stb"
        ? `<b>Mode STB OpenWrt:</b> Link tunnel STB diisi otomatis${stbIsp ? ` (IP internet STB untuk whitelist Digiflazz: <code>${esc(stbIsp)}</code>)` : ""}. Jika STB restart, URL otomatis diperbarui.`
        : `<b>Mode IP Manual:</b> Pakai IP PC/VPS/Hotspot. Walaupun STB masih menyala atau baru nyala lagi, STB <b>tidak akan menimpa</b> IP manual ini.`;
    }

    if (opts.keepInputs) return;
    const pubInput = $("ppobSettingPublicIp");
    const locInput = $("ppobSettingLocalIp");
    const portInput = $("ppobSettingPort");

    if (selectedPpobMode === "stb") {
      const curPub = String(pubInput?.value || "").trim();
      if (curPub && !curPub.includes("trycloudflare.com")) {
        state.ppobSettings.manualPublicIp = curPub;
      }
      const stbUrl = String(
        s.stbTunnelUrl ||
        (String(s.ppobPublicIp || "").includes("trycloudflare.com") ? s.ppobPublicIp : "") ||
        (String(lastDetectedPpobInfo.reachedHost || "").startsWith("https://") ? lastDetectedPpobInfo.reachedHost : "")
      ).trim();
      const stbLan = String(s.stbLanIp || (String(s.ppobPublicIp || "").includes("trycloudflare.com") ? s.ppobLocalIp : "") || lastDetectedPpobInfo.lanIp || "192.168.1.101").trim();
      if (pubInput) pubInput.value = stbUrl;
      if (locInput) locInput.value = stbLan;
      if (portInput) portInput.value = Number(s.ppobPort || 3001) || 3001;
    } else {
      const curPub = String(pubInput?.value || "").trim();
      if (curPub && curPub.includes("trycloudflare.com")) {
        state.ppobSettings.stbTunnelUrl = curPub;
      }
      const manPub = String(
        s.manualPublicIp ||
        (!String(s.ppobPublicIp || "").includes("trycloudflare.com") ? s.ppobPublicIp : "") ||
        lastDetectedPpobInfo.publicIp ||
        ""
      ).trim();
      const manLan = String(
        s.manualLocalIp ||
        (!String(s.ppobPublicIp || "").includes("trycloudflare.com") ? s.ppobLocalIp : "") ||
        "192.168.1.100"
      ).trim();
      if (pubInput) pubInput.value = manPub;
      if (locInput) locInput.value = manLan;
      if (portInput) portInput.value = Number(s.manualPort || s.ppobPort || 3001) || 3001;
    }
  };

  window.useSingleStaffIp = (ip) => {
    const cleanIp = String(ip || "").trim();
    if (!cleanIp) return;
    selectPpobConnectionMode("manual", { keepInputs: true });
    const pubInput = $("ppobSettingPublicIp");
    if (pubInput) pubInput.value = cleanIp;
    toast(`✓ IP Staff (${cleanIp}) dimasukkan ke Mode IP Manual!`);
  };

  window.copyCombinedDigiIps = async () => {
    const ipSet = new Set();
    const myDetected = String(lastDetectedPpobInfo.publicIp || "").trim();
    if (myDetected && /^\d{1,3}(\.\d{1,3}){3}$/.test(myDetected)) {
      ipSet.add(myDetected);
    }

    const currentField = String($("ppobSettingPublicIp")?.value || "").split(",").map(s => s.trim()).filter(s => /^\d{1,3}(\.\d{1,3}){3}$/.test(s));
    currentField.forEach(ip => ipSet.add(ip));

    (state.users || [])
      .filter(u => isActive(u) && !isDummyUser(u) && String(u.role || "").toLowerCase() !== "admin")
      .forEach(u => {
        const sip = String(u.lastPublicIp || "").trim();
        if (sip && /^\d{1,3}(\.\d{1,3}){3}$/.test(sip)) ipSet.add(sip);
      });

    const combined = [...ipSet].join(",");
    if (!combined) return toast("Belum ada IP yang terdeteksi", true);

    selectPpobConnectionMode("manual", { keepInputs: true });
    const pubInput = $("ppobSettingPublicIp");
    if (pubInput) pubInput.value = combined;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(combined);
      } else {
        const ta = document.createElement("textarea");
        ta.value = combined;
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      toast(`✓ Tersalin ke Mode Manual: ${combined} (Tempel di Digiflazz & klik Simpan IP!)`);
    } catch (e) {
      toast(`IP dimasukkan ke kolom: ${combined}`);
    }
  };

  function fillStaffApkReleaseForm() {
    const meta = getTargetStaffApkMeta();
    if ($("staffApkVerName")) $("staffApkVerName").value = meta.versionName || "";
    if ($("staffApkVerCode")) $("staffApkVerCode").value = meta.versionCode ? String(meta.versionCode) : "";
    if ($("staffApkDownloadUrl")) $("staffApkDownloadUrl").value = meta.downloadUrl || "";
    if ($("staffApkNotes")) $("staffApkNotes").value = meta.notes || "";
    if ($("staffApkMandatory")) $("staffApkMandatory").checked = meta.mandatory === true;
    const infoEl = $("staffApkLastSavedInfo");
    if (infoEl) {
      infoEl.textContent = meta.updatedAtMs && meta.downloadUrl
        ? `Aktif disebar ke staff: v${meta.versionName} (code ${meta.versionCode}) · Disimpan ${formatConfigTime(meta.updatedAtMs)}${meta.updatedByName ? " oleh " + meta.updatedByName : ""}`
        : "Belum disebar ke HP staff (klik Ambil GitHub setelah upload APK ke Releases Toko_Rocky_Apk)";
    }
  }

  function applyGithubApkChoice(choice) {
    if (!choice) return;
    const current = getTargetStaffApkMeta();
    const cleanTagVer = String(choice.tagName || "").replace(/^v/i, "").trim();
    if ($("staffApkVerName") && cleanTagVer) $("staffApkVerName").value = cleanTagVer;
    if ($("staffApkDownloadUrl")) $("staffApkDownloadUrl").value = choice.downloadUrl || "";
    if ($("staffApkNotes") && choice.notes) $("staffApkNotes").value = choice.notes;
    if ($("staffApkVerCode")) {
      const tagMatchesSaved = cleanTagVer && cleanTagVer === current.versionName;
      const suggestedCode = tagMatchesSaved
        ? current.versionCode
        : Math.max(TARGET_STAFF_APK_VERSION_CODE + 1, current.versionCode + (cleanTagVer !== current.versionName ? 1 : 0));
      $("staffApkVerCode").value = String(suggestedCode);
    }
  }

  window.onStaffApkGithubAssetPicked = () => {
    const sel = $("staffApkGithubAssetSelect");
    if (!sel) return;
    const choice = fetchedGithubApkChoices[Number(sel.value)] || null;
    applyGithubApkChoice(choice);
  };

  window.fetchGithubStaffApkReleases = async () => {
    const btn = $("btnFetchStaffApkReleases");
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Memuat...';
    }
    try {
      const res = await fetch(`https://api.github.com/repos/${STAFF_APK_GITHUB_REPO}/releases?per_page=8`, {
        headers: { Accept: "application/vnd.github+json" },
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`GitHub API HTTP ${res.status}`);
      const releases = await res.json();
      const choices = [];
      for (const rel of (Array.isArray(releases) ? releases : [])) {
        const tag = String(rel.tag_name || rel.name || "").trim();
        const notes = String(rel.body || "").replace(/\r?\n+/g, " ").trim().slice(0, 180);
        for (const asset of (Array.isArray(rel.assets) ? rel.assets : [])) {
          const fname = String(asset.name || "").trim();
          if (!fname.toLowerCase().endsWith(".apk")) continue;
          const lower = fname.toLowerCase();
          const staffScore = /(rockystaff|kasir|staff|trx)/i.test(lower) ? 2 : /(printer|remote|server|admin|bot)/i.test(lower) ? 0 : 1;
          choices.push({
            tagName: tag,
            fileName: fname,
            sizeMb: ((Number(asset.size || 0)) / (1024 * 1024)).toFixed(1),
            downloadUrl: String(asset.browser_download_url || "").trim(),
            releaseUrl: String(rel.html_url || STAFF_APK_RELEASES_URL).trim(),
            notes,
            staffScore,
          });
        }
      }
      if (!choices.length) {
        toast("Belum ada file .apk di GitHub Releases Toko_Rocky_Apk", true);
        return;
      }
      choices.sort((a, b) => b.staffScore - a.staffScore);
      fetchedGithubApkChoices = choices;
      const sel = $("staffApkGithubAssetSelect");
      const wrap = $("staffApkGithubPickerWrap");
      if (sel && wrap) {
        sel.innerHTML = choices.map((c, idx) =>
          `<option value="${idx}">${esc(c.tagName || "release")} · ${esc(c.fileName)} (${c.sizeMb} MB)</option>`
        ).join("");
        sel.value = "0";
        wrap.style.display = "block";
      }
      applyGithubApkChoice(choices[0]);
      toast(`✓ Ditemukan ${choices.length} file APK di Toko_Rocky_Apk. Periksa Version Code lalu Simpan.`);
    } catch (e) {
      toast("Gagal ambil release GitHub: " + (e?.message || e), true);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-cloud-arrow-down"></i> Ambil GitHub';
      }
    }
  };

  window.saveStaffApkRelease = async () => {
    const versionName = String($("staffApkVerName")?.value || "").trim().replace(/^v/i, "");
    const versionCode = Number($("staffApkVerCode")?.value || 0);
    const downloadUrl = String($("staffApkDownloadUrl")?.value || "").trim();
    const notes = String($("staffApkNotes")?.value || "").trim();
    const mandatory = $("staffApkMandatory")?.checked === true;
    const selIdx = Number($("staffApkGithubAssetSelect")?.value ?? -1);
    const pickedChoice = fetchedGithubApkChoices[selIdx] || null;
    const releaseUrl = pickedChoice?.releaseUrl || state.staffApkRelease?.releaseUrl || STAFF_APK_RELEASES_URL;

    if (!versionName) return toast("Versi APK wajib diisi (contoh: 1.15)", true);
    if (!Number.isFinite(versionCode) || versionCode < 1) return toast("Version Code wajib angka valid (contoh: 16)", true);
    if (!/^https:\/\//i.test(downloadUrl)) return toast("Link Download APK wajib dimulai dengan https://", true);

    const pin = await askPin(
      `Terbitkan info update APK Staff ke seluruh kasir?\n\n` +
      `- Versi Baru: v${versionName} (code ${versionCode})\n` +
      `- Wajib Update: ${mandatory ? "YA (Kunci)" : "Opsional"}\n` +
      `- Catatan: ${notes || "-"}\n\n` +
      `Masukkan PIN admin:`
    );
    if (!pin) return;
    if (!(await verifyAdminPinOnServer(pin))) return;

    setBusy(true);
    try {
      const payload = {
        id: STAFF_APK_RELEASE_DOC_ID,
        repo: STAFF_APK_GITHUB_REPO,
        versionName,
        versionCode: Math.round(versionCode),
        downloadUrl,
        releaseUrl,
        notes,
        mandatory,
        updatedAt: serverTimestamp(),
        updatedAtMs: Date.now(),
        updatedBy: state.user.username,
        updatedByName: state.user.name || state.user.username,
      };
      await setDoc(doc(db, "closings", STAFF_APK_RELEASE_DOC_ID), payload, { merge: true });
      state.staffApkRelease = payload;
      fillStaffApkReleaseForm();
      renderStaffIpListInModal();
      saveCachedAdminState();
      closeModal("staffApkReleaseModal");
      render();
      toast(`✓ Update APK v${versionName} (code ${payload.versionCode}) diterbitkan ke staff!`);
    } catch (e) {
      toast("Gagal simpan info APK: " + (e?.message || e), true);
    } finally {
      setBusy(false);
    }
  };

  function getStaffApkAdoptionStats() {
    const target = getTargetStaffApkMeta();
    const staffRows = (state.users || [])
      .filter(u => isActive(u) && !isDummyUser(u) && String(u.role || "").toLowerCase() !== "admin");
    let updatedCount = 0;
    for (const u of staffRows) {
      const apkCode = Number(u.staffApkVersionCode || 0);
      const apkName = String(u.staffApkVersionName || "").trim();
      if (apkCode >= target.versionCode || (apkName && apkName === target.versionName && apkCode === 0)) {
        updatedCount++;
      }
    }
    return { target, total: staffRows.length, updatedCount };
  }

  function renderStaffApkOpsModalSummary() {
    const el = $("staffApkOpsModalSummary");
    if (!el) return;
    const { target, total, updatedCount } = getStaffApkAdoptionStats();
    const modeTxt = target.downloadUrl
      ? (target.mandatory ? "Wajib Update" : "Opsional")
      : "Belum disebar";
    el.innerHTML = `
      <div><b>Target APK Saat Ini:</b> v${esc(target.versionName)} (code ${esc(String(target.versionCode))}) &bull; Status: <b>${esc(modeTxt)}</b></div>
      <div style="margin-top:2px;">Staf sudah pakai v${esc(target.versionName)}: <b>${updatedCount}/${total}</b> akun aktif</div>
    `;
  }

  function renderStaffApkOpsCard() {
    const { target, total, updatedCount } = getStaffApkAdoptionStats();
    const sub = target.downloadUrl
      ? `Aktif: v${target.versionName} (code ${target.versionCode}) · ${target.mandatory ? "Wajib" : "Opsional"} · ${updatedCount}/${total} staff`
      : `Target: v${target.versionName} (code ${target.versionCode}) · Belum disebar dari Toko_Rocky_Apk`;
    return `<div class="card pad mb"><div class="row" style="justify-content:space-between;gap:10px;align-items:center"><div style="min-width:0"><div class="title">Update APK Kasir Staff</div><div class="meta">${esc(sub)}</div></div><button class="btn primary" style="flex-shrink:0" onclick="openStaffApkReleaseModal()"><i class="fas fa-mobile-screen-button"></i> Atur APK</button></div></div>`;
  }

  window.openStaffApkReleaseModal = async () => {
    modal("staffApkReleaseModal");
    fillStaffApkReleaseForm();
    renderStaffApkOpsModalSummary();
    try {
      const [apkSnap, uSnap] = await Promise.all([
        getDocFromServer(doc(db, "closings", STAFF_APK_RELEASE_DOC_ID)).catch(() => null),
        getDocs(query(collection(db, "users"), limit(80))).catch(() => null),
      ]);
      if (apkSnap && apkSnap.exists()) {
        state.staffApkRelease = apkSnap.data() || null;
      }
      if (uSnap && Array.isArray(uSnap.docs)) {
        state.users = uSnap.docs.map(d => ({ id: d.id, username: cleanUser(d.data().username || d.id), ...d.data() }));
      }
    } catch (e) {}
    fillStaffApkReleaseForm();
    renderStaffApkOpsModalSummary();
  };

  window.openPpobIpModal = async () => {
    modal("ppobIpModal");
    renderStaffIpListInModal();
    try {
      const [setSnap, apkSnap] = await Promise.all([
        getDocFromServer(doc(db, "closings", "__ppob_settings")).catch(() => null),
        getDocFromServer(doc(db, "closings", STAFF_APK_RELEASE_DOC_ID)).catch(() => null),
      ]);
      if (setSnap && setSnap.exists()) {
        state.ppobSettings = { ...state.ppobSettings, ...(setSnap.data() || {}) };
      }
      if (apkSnap && apkSnap.exists()) {
        state.staffApkRelease = apkSnap.data() || null;
      }
    } catch (e) {}

    renderStaffIpListInModal();

    const s = state.ppobSettings || {};
    const detectedMode = inferPpobConnectionMode(s);
    selectPpobConnectionMode(detectedMode, { keepInputs: false });

    const infoEl = $("ppobIpLastSavedInfo");
    if (infoEl) {
      const updatedMs = Number(s.ipUpdatedAtMs || 0);
      const byName = s.ipUpdatedByName || s.ipUpdatedBy || "";
      infoEl.textContent = updatedMs
        ? `Terakhir disimpan: ${formatConfigTime(updatedMs)}${byName ? " oleh " + byName : ""} · Mode: ${detectedMode === "stb" ? "STB" : "Manual"}`
        : "IP proxy belum disimpan";
    }

    refreshStaffIpList(true);
    detectCurrentPpobIp(true);
  };

  window.detectCurrentPpobIp = async (silent = false) => {
    const btn = $("btnDetectPpobIp");
    const txtIp = $("detectedPublicIpText");
    const badge = $("ppobDigiConnBadge");

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Cek...';
    }
    if (txtIp) txtIp.textContent = "Mendeteksi...";
    if (badge) {
      badge.style.background = "#fff";
      badge.style.borderColor = "#bfdbfe";
      badge.style.color = "#334155";
      badge.innerHTML = '<i class="fas fa-circle-notch fa-spin" style="color:#2563eb;"></i> Mengecek IP publik & koneksi Digiflazz...';
    }

    try {
      let proxyInfo = null;
      const hosts = getAdminPpobProxyHosts();
      for (const h of hosts) {
        if (proxyInfo && proxyInfo.ok) break;
        try {
          const r = await fetch(`${h}/ip-info`, { headers: adminAuthHeaders(), signal: AbortSignal.timeout(3800) });
          if (r.ok) {
            const j = await r.json();
            if (j && j.ok) proxyInfo = { ...j, reachedHost: h };
          }
        } catch (eH) {}
      }

      if (proxyInfo) {
        const pubIp = proxyInfo.publicIp || proxyInfo.ispPublicIp || "";
        lastDetectedPpobInfo = {
          publicIp: pubIp,
          reachedHost: proxyInfo.reachedHost || "",
          lanIp: proxyInfo.lanIp || "",
          port: Number(proxyInfo.port || 3001)
        };
        if (txtIp) txtIp.textContent = pubIp || "Tidak terdeteksi";

        const savedPub = String($("ppobSettingPublicIp")?.value || state.ppobSettings?.ppobPublicIp || "").trim();
        const isSameAsSaved = pubIp && savedPub.includes(pubIp);

        if (proxyInfo.digiConnected) {
          if (badge) {
            badge.style.background = "#ecfdf5";
            badge.style.borderColor = "#86efac";
            badge.style.color = "#065f46";
            badge.innerHTML = `<i class="fas fa-circle-check" style="color:#059669;"></i> <b>TERHUBUNG KE DIGIFLAZZ!</b><br>IP Server Proxy (<code>${esc(pubIp)}</code>) sudah cocok di Digiflazz.${!isSameAsSaved ? '<br><span style="color:#b45309;">💡 Klik <b>Pakai IP Terdeteksi</b> & <b>Simpan IP</b> agar di Admin Only juga sama.</span>' : ''}`;
          }
          if (!silent) toast(`✓ Terhubung! IP Aktif: ${pubIp}`);
        } else {
          const digiIp = proxyInfo.detectedByDigiIp || pubIp;
          if (badge) {
            badge.style.background = "#fef2f2";
            badge.style.borderColor = "#fca5a5";
            badge.style.color = "#991b1b";
            badge.innerHTML = `<i class="fas fa-triangle-exclamation" style="color:#dc2626;"></i> <b>IP BERUBAH / BELUM DI-WHITELIST DIGIFLAZZ!</b><br>Pesan Digiflazz: <i>"${esc(proxyInfo.digiMessage)}"</i><br>👉 Klik <b>Salin IP</b> (<code>${esc(digiIp)}</code>) &rarr; tempel di Web Digiflazz &rarr; klik <b>Pakai IP Terdeteksi</b> lalu <b>Simpan IP</b>.`;
          }
          if (!silent) toast(`⚠️ IP berubah jadi ${digiIp}! Samakan di Digiflazz & Simpan`, true);
        }
        return;
      }

      // Fallback jika dibuka dari HP di luar jaringan PC (tidak terjangkau ke proxy lokal)
      let deviceIp = "";
      try {
        const ipRes = await fetch("https://api.ipify.org?format=json", { signal: AbortSignal.timeout(3500) });
        if (ipRes.ok) {
          const ipJson = await ipRes.json();
          deviceIp = String(ipJson?.ip || "").trim();
        }
      } catch (eIp) {}

      lastDetectedPpobInfo = {
        publicIp: deviceIp,
        lanIp: "",
        port: Number($("ppobSettingPort")?.value || 3001)
      };

      if (txtIp) txtIp.textContent = deviceIp || "Tidak terdeteksi";
      if (badge) {
        badge.style.background = "#fffbeb";
        badge.style.borderColor = "#fde68a";
        badge.style.color = "#92400e";
        badge.innerHTML = `<i class="fas fa-circle-info" style="color:#d97706;"></i> <b>Mode Jarak Jauh (HP):</b> IP jaringan perangkat ini adalah <code>${esc(deviceIp || "-")}</code>. Proxy lokal PC belum terjangkau langsung dari perangkat ini, tapi pengaturan IP yang kamu simpan di bawah tetap langsung tersinkron ke database pusat untuk semua Kasir & Admin.`;
      }
      if (!silent && deviceIp) toast(`IP perangkat saat ini: ${deviceIp}`);
    } catch (err) {
      if (txtIp) txtIp.textContent = "-";
      if (!silent) toast("Gagal mendeteksi IP: " + (err.message || err), true);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-arrows-rotate"></i> Cek Ulang';
      }
    }
  };

  window.copyDetectedPpobIp = async () => {
    const ip = String(lastDetectedPpobInfo.publicIp || $("ppobSettingPublicIp")?.value || "").trim();
    if (!ip || ip === "Mendeteksi..." || ip === "-") {
      return toast("Belum ada IP yang bisa disalin", true);
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(ip);
      } else {
        const ta = document.createElement("textarea");
        ta.value = ip;
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      toast(`✓ IP disalin: ${ip} (Silakan tempel di Digiflazz)`);
    } catch (e) {
      toast("Gagal menyalin IP", true);
    }
  };

  window.applyDetectedIpToForm = () => {
    const pubInput = $("ppobSettingPublicIp");
    const locInput = $("ppobSettingLocalIp");
    const portInput = $("ppobSettingPort");

    if (!lastDetectedPpobInfo.publicIp) {
      return toast("Klik Cek Ulang terlebih dahulu untuk mendeteksi IP!", true);
    }
    if (selectedPpobMode === "stb") {
      const stbUrl = String(
        (String(lastDetectedPpobInfo.reachedHost || "").startsWith("https://") ? lastDetectedPpobInfo.reachedHost : "") ||
        state.ppobSettings?.stbTunnelUrl ||
        pubInput?.value ||
        ""
      ).trim();
      if (pubInput && stbUrl) pubInput.value = stbUrl;
      if (locInput && lastDetectedPpobInfo.lanIp && lastDetectedPpobInfo.lanIp !== "127.0.0.1") {
        locInput.value = lastDetectedPpobInfo.lanIp;
      }
      toast(`✓ Jalur STB siap! Ingat: IP Digiflazz (${lastDetectedPpobInfo.publicIp}) disalin ke web Digiflazz ya.`);
      return;
    }
    const nextPubVal = lastDetectedPpobInfo.publicIp;
    if (pubInput) pubInput.value = nextPubVal;
    if (locInput && lastDetectedPpobInfo.lanIp && lastDetectedPpobInfo.lanIp !== "127.0.0.1") {
      locInput.value = lastDetectedPpobInfo.lanIp;
    }
    if (portInput && lastDetectedPpobInfo.port) {
      portInput.value = lastDetectedPpobInfo.port;
    }
    toast(`✓ IP Manual ${lastDetectedPpobInfo.publicIp} dimasukkan ke kolom! Klik Simpan IP untuk menyimpan.`);
  };

  window.testPpobIpConnection = async () => {
    const btn = $("btnTestPpobIp");
    const pubVal = String($("ppobSettingPublicIp")?.value || "").trim();
    const locVal = String($("ppobSettingLocalIp")?.value || "").trim();
    const portVal = Number($("ppobSettingPort")?.value || 3001) || 3001;

    if (!pubVal && !locVal) return toast("Isi alamat IP terlebih dahulu!", true);

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengetes...';
    }

    try {
      const testHosts = getAdminPpobProxyHosts({
        ppobPublicIp: pubVal,
        ppobLocalIp: locVal,
        ppobPort: portVal
      });

      let connectedProxy = null;
      let balanceResult = null;

      for (const h of testHosts) {
        try {
          const r = await fetch(`${h}/balance`, { headers: adminAuthHeaders(), signal: AbortSignal.timeout(3500) });
          if (r.ok) {
            const j = await r.json();
            connectedProxy = h;
            balanceResult = j;
            break;
          }
        } catch (e) {}
      }

      const badge = $("ppobDigiConnBadge");
      if (!connectedProxy) {
        if (badge) {
          badge.style.background = "#fffbeb";
          badge.style.borderColor = "#fde68a";
          badge.style.color = "#92400e";
          badge.innerHTML = `<i class="fas fa-circle-exclamation" style="color:#d97706;"></i> Server Proxy tidak terjangkau langsung dari browser ini (pastikan <code>node ppob_proxy.js</code> menyala atau satu jaringan). Kamu tetap bisa klik <b>Simpan IP</b> untuk menyamakan data IP.`;
        }
        return toast("Proxy belum terjangkau dari browser ini, pastikan proxy aktif", true);
      }

      const d = balanceResult?.data?.data || balanceResult?.data || {};
      if (typeof d.deposit === "number") {
        if (badge) {
          badge.style.background = "#ecfdf5";
          badge.style.borderColor = "#86efac";
          badge.style.color = "#065f46";
          badge.innerHTML = `<i class="fas fa-circle-check" style="color:#059669;"></i> <b>TES BERHASIL!</b> Proxy (${esc(connectedProxy)}) & Digiflazz terhubung normal. Saldo: <b>${rp(d.deposit)}</b>.`;
        }
        toast(`✓ Koneksi Sukses! Saldo Digiflazz: ${rp(d.deposit)}`);
      } else {
        const msg = String(d.message || "Gagal koneksi ke Digiflazz");
        if (badge) {
          badge.style.background = "#fef2f2";
          badge.style.borderColor = "#fca5a5";
          badge.style.color = "#991b1b";
          badge.innerHTML = `<i class="fas fa-triangle-exclamation" style="color:#dc2626;"></i> <b>Proxy aktif, tapi ditolak Digiflazz:</b><br><i>"${esc(msg)}"</i><br>Pastikan IP tersebut sudah ditambahkan pada menu IP Static di Digiflazz!`;
        }
        toast(`⚠️ Digiflazz menolak: ${msg}`, true);
      }
    } catch (err) {
      toast("Gagal tes koneksi: " + (err.message || err), true);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-plug-circle-check"></i> Tes Koneksi';
      }
    }
  };

  window.savePpobIpSettings = async () => {
    const ppobPublicIp = String($("ppobSettingPublicIp")?.value || "").trim();
    const ppobLocalIp = String($("ppobSettingLocalIp")?.value || "").trim();
    const ppobPort = Number($("ppobSettingPort")?.value || 3001) || 3001;
    const mode = selectedPpobMode === "manual" ? "manual" : "stb";

    if (!ppobPublicIp) {
      return toast(
        mode === "stb"
          ? "URL Tunnel STB belum terdeteksi! Pastikan STB menyala lalu buka lagi modal ini atau klik Cek Ulang."
          : "IP Utama / IP Digiflazz wajib diisi!",
        true
      );
    }

    const modeLabel = mode === "stb" ? "Pakai IP STB (Otomatis)" : "Pakai IP Manual";
    const pin = await askPin(
      `Simpan Pengaturan IP PPOB / Digiflazz?\n\n` +
      `- Jalur Aktif: ${modeLabel}\n` +
      `- Endpoint / IP Utama: ${ppobPublicIp}\n` +
      `- IP Lokal/Server: ${ppobLocalIp || "-"}\n` +
      `- Port Proxy: ${ppobPort}\n\n` +
      `Masukkan PIN admin:`
    );
    if (!pin) return;
    if (!(await verifyAdminPinOnServer(pin))) return;

    setBusy(true);
    try {
      const payload = {
        ppobConnectionMode: mode,
        ppobPublicIp,
        ppobLocalIp,
        ppobPort,
        ipUpdatedAt: serverTimestamp(),
        ipUpdatedAtMs: Date.now(),
        ipUpdatedBy: state.user.username,
        ipUpdatedByName: state.user.name || state.user.username
      };
      if (mode === "manual") {
        payload.manualPublicIp = ppobPublicIp;
        payload.manualLocalIp = ppobLocalIp;
        payload.manualPort = ppobPort;
      } else {
        if (ppobPublicIp.includes("trycloudflare.com")) payload.stbTunnelUrl = ppobPublicIp;
        if (ppobLocalIp) payload.stbLanIp = ppobLocalIp;
      }

      await setDoc(doc(db, "closings", "__ppob_settings"), payload, { merge: true });
      state.ppobSettings = { ...state.ppobSettings, ...payload };

      try {
        localStorage.setItem("rocky_ppob_ip_settings_v1", JSON.stringify({
          ppobConnectionMode: mode,
          ppobPublicIp,
          ppobLocalIp,
          ppobPort,
          ipUpdatedAtMs: payload.ipUpdatedAtMs,
          ipUpdatedByName: payload.ipUpdatedByName
        }));
      } catch (eLs) {}

      const homeIpEl = $("homeDigiIp");
      if (homeIpEl) homeIpEl.innerHTML = renderHomeDigiIpChipsHtml(ppobPublicIp);
      const priceIpEl = $("priceModalIpLabel");
      if (priceIpEl) priceIpEl.textContent = formatCompactDigiIpLabel(ppobPublicIp);

      finishLocalWrite();
      closeModal("ppobIpModal");
      render();
      toast(`✓ ${modeLabel} (${ppobPublicIp}) berhasil disimpan & disinkronkan!`);
    } catch (err) {
      console.error(err);
      toast("Gagal menyimpan IP PPOB: " + (err.message || err), true);
    } finally {
      setBusy(false);
    }
  };

  function getAdminPpobCategoryTab(p) {
    const cat = String(p?.category || "").toLowerCase().trim();
    const brand = String(p?.brand || "").toUpperCase().trim();
    if (cat === "pln" || cat.includes("pln") || cat.includes("listrik") || brand === "PLN") return "pln";
    if (cat === "e-money" || cat === "emoney" || cat.includes("money") || cat.includes("wallet")) return "emoney";
    if (cat === "data" || cat.includes("data") || cat.includes("kuota") || cat.includes("internet") || (cat.includes("paket") && !cat.includes("pulsa"))) return "data";
    if (cat === "pulsa" || cat.includes("pulsa")) return "pulsa";
    return "other";
  }

  window.switchAdminPriceTab = (tab) => {
    adminPpobPriceState.tab = tab;
    ['pulsa', 'data', 'pln', 'emoney'].forEach(t => {
      const btn = $(`btnPriceTab${t.charAt(0).toUpperCase() + t.slice(1)}`);
      if (btn) {
        if (t === tab) {
          btn.className = "btn primary";
          btn.style.background = "#059669";
          btn.style.color = "#fff";
          btn.style.border = "none";
        } else {
          btn.className = "btn";
          btn.style.background = "var(--card,#fff)";
          btn.style.color = "inherit";
          btn.style.border = "1px solid var(--line)";
        }
      }
    });
    renderAdminPpobPriceList();
  };

  function calculateAdminPreviewPrice(modalPrice, sku, item = null) {
    const custom = adminPpobPriceState.customPrices && Number(adminPpobPriceState.customPrices[sku] || 0);
    if (custom && custom > 0) return custom;

    const markup = Number($("ppobSettingMarkup")?.value !== undefined ? $("ppobSettingMarkup").value : adminPpobPriceState.markup);
    const roundTo = Number($("ppobSettingRounding")?.value !== undefined ? $("ppobSettingRounding").value : adminPpobPriceState.roundUpTo);
    const baseMode = String($("ppobSettingBaseMode")?.value || adminPpobPriceState.priceBaseMode || 'nominal');

    const prod = item || (adminPpobPriceState.products || []).find(x => x.sku === sku);
    const nom = baseMode === 'nominal' ? extractAdminPpobNominal(prod) : 0;
    const base = nom > 0 ? nom : Number(modalPrice || 0);
    let price = base + markup;
    if (roundTo > 0) {
      price = Math.ceil(price / roundTo) * roundTo;
    }
    return price;
  }

  window.recalcAdminPricePreview = () => {
    adminPpobPriceState.markup = Number($("ppobSettingMarkup")?.value || 1500);
    adminPpobPriceState.roundUpTo = Number($("ppobSettingRounding")?.value || 0);
    adminPpobPriceState.priceBaseMode = String($("ppobSettingBaseMode")?.value || 'nominal');
    renderAdminPpobPriceList();
  };

  window.handleAdminCustomPriceInput = (sku, val) => {
    const n = Math.abs(Number(String(val || "").replace(/[^0-9]/g, "")));
    if (!adminPpobPriceState.customPrices) adminPpobPriceState.customPrices = {};
    if (n > 0) {
      adminPpobPriceState.customPrices[sku] = n;
    } else {
      delete adminPpobPriceState.customPrices[sku];
    }
    const badge = $(`profitBadge_${sku}`);
    const modalEl = $(`modalPrice_${sku}`);
    if (badge && modalEl) {
      const modal = Number(modalEl.getAttribute("data-modal") || 0);
      const profit = n > 0 ? (n - modal) : (calculateAdminPreviewPrice(modal, sku) - modal);
      badge.textContent = `Untung: ${rp(profit)}`;
      badge.style.color = profit > 0 ? "#059669" : "#dc2626";
    }
  };

  const ADMIN_PPOB_TAB_LABELS = {
    pulsa: 'Pulsa',
    data: 'Paket Data',
    pln: 'Token PLN',
    emoney: 'E-Money'
  };

  function matchesAdminPpobSearch(p, q) {
    if (!q) return true;
    return (
      String(p?.name || "").toLowerCase().includes(q) ||
      String(p?.sku || "").toLowerCase().includes(q) ||
      String(p?.brand || "").toLowerCase().includes(q) ||
      String(p?.category || "").toLowerCase().includes(q) ||
      String(p?.desc || "").toLowerCase().includes(q)
    );
  }

  window.clearAdminPpobSearch = () => {
    const el = $("ppobAdminSearch");
    if (el) {
      el.value = "";
      el.focus();
    }
    renderAdminPpobPriceList();
  };

  function renderAdminPpobPriceList() {
    const listEl = $("ppobPriceList");
    if (!listEl) return;

    const rawQ = String($("ppobAdminSearch")?.value || "").trim();
    const q = rawQ.toLowerCase();
    const clearBtn = $("btnClearPpobAdminSearch");
    if (clearBtn) clearBtn.style.display = rawQ ? "inline-flex" : "none";

    const allProducts = adminPpobPriceState.products || [];
    const tab = adminPpobPriceState.tab;
    const tabItems = allProducts.filter(p => getAdminPpobCategoryTab(p) === tab);
    const items = tabItems
      .filter(p => matchesAdminPpobSearch(p, q))
      .sort((a, b) => Number(a.price || 0) - Number(b.price || 0));

    if (!items.length) {
      if (q) {
        const otherMatches = ['pulsa', 'data', 'pln', 'emoney']
          .filter(t => t !== tab)
          .map(t => ({
            tab: t,
            label: ADMIN_PPOB_TAB_LABELS[t] || t,
            count: allProducts.filter(p => getAdminPpobCategoryTab(p) === t && matchesAdminPpobSearch(p, q)).length
          }))
          .filter(m => m.count > 0);
        listEl.innerHTML = `<div class="empty"><div>Tidak ada produk di tab <b>${esc(ADMIN_PPOB_TAB_LABELS[tab] || tab)}</b> yang cocok dengan "<b>${esc(rawQ)}</b>"</div>${otherMatches.length ? `<div style="margin-top:8px;display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;"><span style="font-size:11px;color:var(--muted);">Ditemukan di tab lain:</span>${otherMatches.map(m => `<button type="button" class="btn" onclick="switchAdminPriceTab('${m.tab}')" style="font-size:11px;font-weight:800;padding:4px 9px;border-radius:8px;background:#ecfdf5;border:1px solid #86efac;color:#059669;">${esc(m.label)} (${m.count})</button>`).join('')}</div>` : ''}</div>`;
      } else {
        listEl.innerHTML = `<div class="empty">${tab === "data" ? 'Belum ada produk Paket Data. Klik tombol "Tarik Produk" di atas untuk menyinkronkan dari Digiflazz.' : 'Tidak ada produk dalam kategori ini'}</div>`;
      }
      return;
    }

    const headInfo = `<div style="font-size:11px;color:${q ? '#059669' : 'var(--muted)'};font-weight:700;padding:2px;">${q ? `Ditemukan ${items.length} dari ${tabItems.length} produk di tab ${esc(ADMIN_PPOB_TAB_LABELS[tab] || tab)}` : `Menampilkan ${items.length} produk`}</div>`;

    listEl.innerHTML = headInfo + items.map(p => {
      const modal = Number(p.price || 0);
      const custom = adminPpobPriceState.customPrices && adminPpobPriceState.customPrices[p.sku];
      const previewPrice = calculateAdminPreviewPrice(modal, p.sku, p);
      const profit = previewPrice - modal;

      return `
        <div style="background:var(--bg,#f8fafc);border:1.5px solid var(--line,#e2e8f0);border-radius:12px;padding:10px 12px;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:13px;font-weight:800;color:var(--text-main,#0f172a);">${esc(p.name)}</div>
            <div id="modalPrice_${esc(p.sku)}" data-modal="${modal}" style="font-size:11px;color:var(--muted);margin-top:2px;">
              ${esc(p.brand)} &bull; ${esc(p.sku)} &bull; Modal: <b style="color:#0f172a;">${rp(modal)}</b>
            </div>
            ${p.desc ? `<div style="font-size:10.5px;color:#475569;background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:5px 8px;margin-top:5px;white-space:pre-line;line-height:1.35;">${esc(p.desc)}</div>` : ''}
            <div id="profitBadge_${esc(p.sku)}" style="font-size:10.5px;font-weight:800;color:${profit > 0 ? '#059669' : '#dc2626'};margin-top:4px;">
              Untung: ${rp(profit)} ${custom ? '<span class="chip" style="font-size:9px;padding:1px 5px;background:#dbeafe;color:#1e40af;">Custom</span>' : '<span class="chip" style="font-size:9px;padding:1px 5px;background:#f1f5f9;color:#64748b;">Otomatis</span>'}
            </div>
          </div>
          <div style="width:130px;text-align:right;flex-shrink:0;">
            <label style="font-size:10px;font-weight:700;color:var(--muted);display:block;margin-bottom:2px;">Harga Jual (Rp)</label>
            <input type="number" class="input" style="font-size:13px;font-weight:800;text-align:right;padding:6px 8px;border-radius:10px;"
              value="${previewPrice}"
              placeholder="${previewPrice}"
              onchange="handleAdminCustomPriceInput('${esc(p.sku)}', this.value)">
          </div>
        </div>
      `;
    }).join("");
  }
  window.renderAdminPpobPriceList = renderAdminPpobPriceList;

  window.savePpobPriceSettings = async () => {
    const markup = Number($("ppobSettingMarkup")?.value || 1500);
    const roundUpTo = Number($("ppobSettingRounding")?.value || 0);
    const priceBaseMode = String($("ppobSettingBaseMode")?.value || adminPpobPriceState.priceBaseMode || 'nominal');
    const customPrices = adminPpobPriceState.customPrices || {};
    const visibleMenus = normalizeAdminVisibleMenus(adminPpobPriceState.visibleMenus, ADMIN_PPOB_MENU_ITEMS);
    const menuCount = ADMIN_PPOB_MENU_ITEMS.filter(it => visibleMenus[it.key]).length;

    const pin = await askPin(`Simpan Pengaturan Harga PPOB?\n\n- Basis: ${priceBaseMode === 'nominal' ? 'Nominal Produk' : 'Harga Modal'}\n- Margin: ${rp(markup)}\n- Pembulatan: ${roundUpTo > 0 ? 'Ke ' + rp(roundUpTo) : 'Tanpa pembulatan'}\n- Menu Tampil: ${menuCount}/${ADMIN_PPOB_MENU_ITEMS.length}\n- Produk Custom: ${Object.keys(customPrices).length} produk\n\nMasukkan PIN admin:`);
    if (!pin) return;
    if (!(await verifyAdminPinOnServer(pin))) return;

    setBusy(true);
    try {
      const payload = {
        markup,
        roundUpTo,
        priceBaseMode,
        customPrices,
        visibleMenus,
        updatedAt: serverTimestamp(),
        updatedAtMs: Date.now(),
        updatedBy: state.user.username,
        updatedByName: state.user.name || state.user.username
      };

      await setDoc(doc(db, "closings", "__ppob_settings"), payload, { merge: true });
      state.ppobSettings = { ...state.ppobSettings, ...payload };
      finishLocalWrite();
      closeModal("ppobPriceModal");
      toast("✓ Pengaturan harga PPOB berhasil disimpan!");
    } catch (e) {
      console.error(e);
      toast("Gagal simpan harga PPOB: " + (e.message || e), true);
    } finally {
      setBusy(false);
    }
  };

  // ===== ADMIN ZIDSTORE (PPOB & XL/AXIS AKRAB) MANAGEMENT =====
  let adminZidStoreState = {
    tab: 'akrab',
    markup: 1500,
    roundUpTo: 1000,
    priceBaseMode: 'nominal',
    kasirFilterMode: 'all',
    hiddenCodes: {},
    selectedCodes: {},
    customNames: {},
    visibleMenus: normalizeAdminVisibleMenus(null, ADMIN_ZIDSTORE_MENU_ITEMS),
    adminShowOnlyVisible: false,
    customPrices: {},
    products: [],
    akrabPackages: []
  };

  async function callAdminZidStoreBackend(path, method = 'GET', bodyObj = null) {
    const hosts = [...getAdminPpobProxyHosts(), ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL];
    const headers = adminAuthHeaders();
    if (bodyObj !== null) headers['Content-Type'] = 'application/json';
    let lastRes = null;
    for (const base of hosts) {
      try {
        const res = await fetch(`${base}${path}`, {
          method,
          headers,
          body: bodyObj !== null ? JSON.stringify(bodyObj) : undefined,
          signal: AbortSignal.timeout(path.includes('sync') ? 25000 : 7000)
        });
        if (res.ok) {
          const json = await res.json();
          if (json && (json.ok || json.error_code || json.error)) return json;
          lastRes = json;
        }
      } catch (e) {}
    }
    return lastRes;
  }

  window.fetchZidStoreBalance = async () => {
    const elBal = $("zidstoreLiveBalance");
    const elTime = $("zidstoreBalanceTime");
    const elHomeBal = $("homeZidBalance");
    const elHomeTime = $("homeZidTime");
    const elBtn = $("btnCheckZidBalance");
    const elHomeBtn = $("btnCheckHomeZid");

    if (elBtn) { elBtn.disabled = true; elBtn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Mengecek...'; }
    if (elHomeBtn) { elHomeBtn.disabled = true; elHomeBtn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Mengecek...'; }

    try {
      let balance = null;
      let updatedAtMs = Date.now();
      let username = "";
      const res = await callAdminZidStoreBackend('/zidstore-balance', 'POST', {});
      if (res && res.ok && res.data && typeof res.data.balance === 'number') {
        balance = Number(res.data.balance);
        username = String(res.data.username || "");
      } else {
        const snap = await getDocFromServer(doc(db, "closings", "__zidstore_balance")).catch(() => null);
        if (snap && snap.exists() && typeof snap.data()?.deposit === 'number') {
          balance = Number(snap.data().deposit);
          username = String(snap.data().username || "");
          updatedAtMs = Number(snap.data().updatedAtMs || Date.now());
        }
      }

      if (balance !== null) {
        state.zidstoreBalance = { deposit: balance, username, updatedAtMs };
        const rpStr = rp(balance);
        const timeStr = `Update: ${new Date(updatedAtMs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`;
        if (elBal) elBal.textContent = rpStr;
        if (elTime) elTime.textContent = timeStr;
        if (elHomeBal) elHomeBal.textContent = rpStr;
        if (elHomeTime) elHomeTime.textContent = timeStr;
        toast(`✓ Saldo ZidStore: ${rpStr}`);
        return balance;
      }
      toast(res?.error || "Tidak dapat memuat saldo ZidStore (pastikan proxy/worker aktif)", true);
    } catch (e) {
      toast("Gagal cek saldo ZidStore: " + (e.message || e), true);
    } finally {
      if (elBtn) { elBtn.disabled = false; elBtn.innerHTML = '<i class="fas fa-rotate"></i> Cek Saldo'; }
      if (elHomeBtn) { elHomeBtn.disabled = false; elHomeBtn.innerHTML = '<i class="fas fa-rotate"></i> Cek Saldo'; }
    }
  };

  window.openZidStoreAccessModal = () => {
    renderZidStoreAccessList();
    modal("zidstoreAccessModal");
  };

  function renderZidStoreAccessList() {
    const listEl = $("zidstoreAccessList");
    if (!listEl) return;
    const list = state.users.filter(u => String(u.role || "").toLowerCase() !== "admin");
    if (!list.length) {
      listEl.innerHTML = '<div class="empty">Belum ada user staff</div>';
      return;
    }
    listEl.innerHTML = list.map(u => {
      const has = u.zidstoreAccess === true;
      return `<div style="display:flex;align-items:center;justify-content:space-between;background:var(--bg,#f8fafc);border:1.5px solid var(--line,#e2e8f0);border-radius:14px;padding:12px 14px;gap:10px;"><div style="min-width:0;flex:1;"><div style="font-size:13.5px;font-weight:800;color:var(--text-main,#0f172a);display:flex;align-items:center;gap:6px;">${esc(u.name || u.username)} ${has ? '<span class="chip" style="background:#4f46e5;color:#fff;font-size:9.5px;padding:2px 6px;">ZIDSTORE ON</span>' : '<span class="chip bad" style="font-size:9.5px;padding:2px 6px;">OFF</span>'}</div><div style="font-size:11px;color:var(--muted,#64748b);margin-top:2px;">@${esc(u.username)} &bull; ${esc(u.role || "staff")}</div></div><button type="button" class="btn ${has ? 'red' : 'primary'}" style="background:${has ? '' : '#4f46e5'};padding:7px 12px;font-size:11.5px;font-weight:800;border-radius:10px;white-space:nowrap;display:flex;align-items:center;gap:6px;" onclick="toggleZidStoreAccess('${esc(u.username)}')"><i class="fas ${has ? 'fa-ban' : 'fa-store'}"></i> ${has ? 'Cabut Akses' : 'Beri Akses'}</button></div>`;
    }).join("");
  }

  window.toggleZidStoreAccess = async username => {
    const u = userBy(username);
    if (!u) return toast("User tidak ditemukan", true);
    const willEnable = !(u.zidstoreAccess === true);
    setBusy(true);
    try {
      const patch = { zidstoreAccess: willEnable, updatedAt: serverTimestamp(), updatedAtMs: Date.now() };
      await setDoc(doc(db, "users", username), patch, { merge: true });
      localMerge("users", username, patch);
      finishLocalWrite();
      toast(`✓ Akses ZidStore ${u.name || username} ${willEnable ? 'diaktifkan' : 'dinonaktifkan'}`);
      renderZidStoreAccessList();
      render();
    } catch (e) {
      toast("Gagal ubah akses ZidStore: " + (e.message || e), true);
    } finally {
      setBusy(false);
    }
  };

  function getAdminZidStoreCategoryTab(p) {
    const cat = String(p?.category || "").toLowerCase().trim();
    if (cat === "akrab" || p?.package_code) return "akrab";
    if (cat === "pulsa") return "pulsa";
    if (cat === "data" || cat.includes("kuota")) return "data";
    if (cat === "e-money" || cat === "emoney" || cat.includes("wallet")) return "emoney";
    if (cat === "digital" || cat.includes("game")) return "digital";
    return "lainnya";
  }

  function calculateAdminZidStorePreviewPrice(modalPrice, code, item = null) {
    const custom = adminZidStoreState.customPrices && Number(adminZidStoreState.customPrices[code] || 0);
    if (custom && custom > 0) return custom;
    const markup = Number($("zidstoreSettingMarkup")?.value !== undefined ? $("zidstoreSettingMarkup").value : adminZidStoreState.markup);
    const roundTo = Number($("zidstoreSettingRounding")?.value !== undefined ? $("zidstoreSettingRounding").value : adminZidStoreState.roundUpTo);
    const baseMode = String($("zidstoreSettingBaseMode")?.value || adminZidStoreState.priceBaseMode || 'nominal');
    const prod = item || (adminZidStoreState.akrabPackages || []).find(x => String(x.package_code || x.sku) === String(code)) || (adminZidStoreState.products || []).find(x => String(x.code || x.sku) === String(code));
    const nom = baseMode === 'nominal' ? extractAdminPpobNominal(prod) : 0;
    const base = nom > 0 ? nom : Number(modalPrice || 0);
    let price = base + markup;
    if (roundTo > 0) price = Math.ceil(price / roundTo) * roundTo;
    return price;
  }

  window.switchAdminZidStoreTab = (tab) => {
    adminZidStoreState.tab = tab;
    const ids = { akrab: 'Akrab', pulsa: 'Pulsa', data: 'Data', emoney: 'Emoney', digital: 'Digital', lainnya: 'Lainnya' };
    Object.keys(ids).forEach(k => {
      const btn = $(`btnZidTab${ids[k]}`);
      if (!btn) return;
      if (k === tab) {
        btn.className = "btn primary";
        btn.style.background = "#4f46e5";
        btn.style.color = "#fff";
        btn.style.border = "none";
      } else {
        btn.className = "btn";
        btn.style.background = "var(--card,#fff)";
        btn.style.color = "inherit";
        btn.style.border = "1px solid var(--line)";
      }
    });
    renderAdminZidStorePriceList();
  };

  window.recalcZidStorePricePreview = () => {
    adminZidStoreState.markup = Number($("zidstoreSettingMarkup")?.value || 1500);
    adminZidStoreState.roundUpTo = Number($("zidstoreSettingRounding")?.value || 0);
    adminZidStoreState.priceBaseMode = String($("zidstoreSettingBaseMode")?.value || 'nominal');
    renderAdminZidStorePriceList();
  };

  function isAdminZidStoreCodeVisible(code) {
    const c = String(code || "").trim();
    if (!c) return false;
    if (adminZidStoreState.kasirFilterMode === 'selected') {
      return Boolean(adminZidStoreState.selectedCodes && adminZidStoreState.selectedCodes[c]);
    }
    return !(adminZidStoreState.hiddenCodes && adminZidStoreState.hiddenCodes[c]);
  }

  function getFilteredAdminZidStoreItems() {
    const tab = adminZidStoreState.tab || 'akrab';
    const q = String($("zidstoreAdminSearch")?.value || "").trim().toLowerCase();
    let items = tab === 'akrab'
      ? (adminZidStoreState.akrabPackages || [])
      : (adminZidStoreState.products || []).filter(p => getAdminZidStoreCategoryTab(p) === tab);

    if (q) {
      items = items.filter(p => {
        const code = String(p.code || p.package_code || p.sku || "").trim();
        const customName = code && adminZidStoreState.customNames ? String(adminZidStoreState.customNames[code] || "") : "";
        return (
          String(p.name || "").toLowerCase().includes(q) ||
          customName.toLowerCase().includes(q) ||
          code.toLowerCase().includes(q) ||
          String(p.brand || "").toLowerCase().includes(q) ||
          String(p.sub_category || "").toLowerCase().includes(q) ||
          String(p.description || "").toLowerCase().includes(q)
        );
      });
    }
    return [...items].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
  }

  window.onAdminZidStoreKasirModeChange = () => {
    const mode = String($("zidstoreSettingKasirMode")?.value || 'all') === 'selected' ? 'selected' : 'all';
    adminZidStoreState.kasirFilterMode = mode;
    renderAdminZidStorePriceList();
  };

  window.setAdminZidStoreListFilter = (onlyVisible) => {
    adminZidStoreState.adminShowOnlyVisible = Boolean(onlyVisible);
    const btnAll = $("btnZidFilterAll");
    const btnVis = $("btnZidFilterVisible");
    if (btnAll && btnVis) {
      if (adminZidStoreState.adminShowOnlyVisible) {
        btnAll.style.background = "var(--card,#fff)"; btnAll.style.color = "inherit"; btnAll.style.border = "1px solid var(--line)";
        btnVis.style.background = "#4f46e5"; btnVis.style.color = "#fff"; btnVis.style.border = "none";
      } else {
        btnAll.style.background = "#4f46e5"; btnAll.style.color = "#fff"; btnAll.style.border = "none";
        btnVis.style.background = "var(--card,#fff)"; btnVis.style.color = "inherit"; btnVis.style.border = "1px solid var(--line)";
      }
    }
    renderAdminZidStorePriceList();
  };

  window.toggleAdminZidStoreVisible = (elOrCode) => {
    const code = typeof elOrCode === 'string' ? elOrCode : String(elOrCode?.getAttribute('data-code') || '').trim();
    if (!code) return;
    if (!adminZidStoreState.hiddenCodes) adminZidStoreState.hiddenCodes = {};
    if (!adminZidStoreState.selectedCodes) adminZidStoreState.selectedCodes = {};
    const nextVis = !isAdminZidStoreCodeVisible(code);
    if (adminZidStoreState.kasirFilterMode === 'selected') {
      if (nextVis) adminZidStoreState.selectedCodes[code] = true;
      else delete adminZidStoreState.selectedCodes[code];
    } else {
      if (nextVis) delete adminZidStoreState.hiddenCodes[code];
      else adminZidStoreState.hiddenCodes[code] = true;
    }
    renderAdminZidStorePriceList();
  };

  window.setAdminZidStoreTabVisibility = (showBool) => {
    const items = getFilteredAdminZidStoreItems();
    if (!items.length) return toast("Tidak ada produk pada filter ini", true);
    if (!adminZidStoreState.hiddenCodes) adminZidStoreState.hiddenCodes = {};
    if (!adminZidStoreState.selectedCodes) adminZidStoreState.selectedCodes = {};
    const mode = adminZidStoreState.kasirFilterMode || 'all';
    let count = 0;
    items.forEach(p => {
      const code = String(p.package_code || p.code || p.sku || "").trim();
      if (!code) return;
      if (mode === 'selected') {
        if (showBool) adminZidStoreState.selectedCodes[code] = true;
        else delete adminZidStoreState.selectedCodes[code];
      } else {
        if (showBool) delete adminZidStoreState.hiddenCodes[code];
        else adminZidStoreState.hiddenCodes[code] = true;
      }
      count++;
    });
    renderAdminZidStorePriceList();
    toast(`${count} produk di-set ${showBool ? 'TAMPIL' : 'SEMBUNYI'} di Kasir (klik Simpan untuk menerapkan)`);
  };

  window.handleAdminZidStoreCustomNameInput = (elOrCode, val) => {
    const code = typeof elOrCode === 'string' ? elOrCode : String(elOrCode?.getAttribute('data-code') || '').trim();
    if (!code) return;
    if (!adminZidStoreState.customNames) adminZidStoreState.customNames = {};
    const clean = String(val || "").trim();
    if (clean) adminZidStoreState.customNames[code] = clean;
    else delete adminZidStoreState.customNames[code];
  };

  window.handleAdminZidStoreCustomPriceInput = (elOrCode, val) => {
    const code = typeof elOrCode === 'string' ? elOrCode : String(elOrCode?.getAttribute('data-code') || '').trim();
    const n = Math.abs(Number(String(val || "").replace(/[^0-9]/g, "")));
    if (!adminZidStoreState.customPrices) adminZidStoreState.customPrices = {};
    if (n > 0) adminZidStoreState.customPrices[code] = n;
    else delete adminZidStoreState.customPrices[code];
    const badge = document.getElementById(`zidProfitBadge_${code}`);
    const modalEl = document.getElementById(`zidModalPrice_${code}`);
    if (badge && modalEl) {
      const modal = Number(modalEl.getAttribute("data-modal") || 0);
      const profit = n > 0 ? (n - modal) : (calculateAdminZidStorePreviewPrice(modal, code) - modal);
      badge.textContent = `Untung: ${rp(profit)}`;
      badge.style.color = profit > 0 ? "#4f46e5" : "#dc2626";
    }
  };

  window.renderAdminZidStorePriceList = () => {
    const listEl = $("zidstorePriceList");
    if (!listEl) return;
    const q = String($("zidstoreAdminSearch")?.value || "").trim();
    let items = getFilteredAdminZidStoreItems();
    const visibleCountInTab = items.filter(p => isAdminZidStoreCodeVisible(p.package_code || p.code || p.sku)).length;
    if ($("btnZidFilterVisible")) {
      $("btnZidFilterVisible").textContent = `Tampil di Kasir (${visibleCountInTab})`;
    }
    if (adminZidStoreState.adminShowOnlyVisible) {
      items = items.filter(p => isAdminZidStoreCodeVisible(p.package_code || p.code || p.sku));
    }

    const totalMatch = items.length;
    const sliced = items.slice(0, 120);

    if (!sliced.length) {
      listEl.innerHTML = `<div class="empty">${adminZidStoreState.adminShowOnlyVisible ? 'Belum ada produk yang di-ON-kan di tab ini' : (q ? 'Tidak ada produk ZidStore yang cocok dengan pencarian' : 'Belum ada data di kategori ini. Klik "Tarik Produk" di atas.')}</div>`;
      return;
    }

    const headInfo = totalMatch > 120
      ? `<div style="font-size:11px;color:#4f46e5;font-weight:700;padding:4px 2px;">Menampilkan 120 dari ${totalMatch} produk. Gunakan kotak pencarian di atas untuk hasil lebih spesifik.</div>`
      : `<div style="font-size:11px;color:var(--muted);font-weight:700;padding:2px;">Menampilkan ${totalMatch} produk (${visibleCountInTab} aktif di Kasir)</div>`;

    listEl.innerHTML = headInfo + sliced.map(p => {
      const code = String(p.package_code || p.code || p.sku || "");
      const modal = Number(p.price || 0);
      const custom = adminZidStoreState.customPrices && adminZidStoreState.customPrices[code];
      const customName = adminZidStoreState.customNames && adminZidStoreState.customNames[code] ? String(adminZidStoreState.customNames[code]) : '';
      const isVisible = isAdminZidStoreCodeVisible(code);
      const previewPrice = calculateAdminZidStorePreviewPrice(modal, code, p);
      const profit = previewPrice - modal;
      const stockInfo = p.package_code ? ` &bull; Stok: <b style="color:${Number(p.stock || 0) > 0 ? '#059669' : '#dc2626'}">${Number(p.stock || 0)}</b>` : '';
      const descText = String(p.description || "").trim();
      const descPreview = descText
        ? `<details style="margin-top:5px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:4px 8px;">
             <summary style="font-size:10.5px;font-weight:800;color:#4f46e5;cursor:pointer;">Keterangan Paket</summary>
             <div style="font-size:10.5px;color:#475569;margin-top:4px;white-space:pre-line;line-height:1.35;">${esc(descText)}</div>
           </details>`
        : `<div style="font-size:10px;color:#94a3b8;margin-top:3px;">Tidak ada keterangan dari pusat ZidStore</div>`;

      return `
        <div style="background:var(--bg,#f8fafc);border:1.5px solid ${isVisible ? '#c7d2fe' : 'var(--line,#e2e8f0)'};border-radius:12px;padding:10px 12px;opacity:${isVisible ? '1' : '0.72'};display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-size:13px;font-weight:800;color:var(--text-main,#0f172a);">${esc(p.name)}</span>
                ${customName ? `<span class="chip" style="font-size:9.5px;padding:1px 6px;background:#eef2ff;color:#4338ca;font-weight:800;">Kasir: ${esc(customName)}</span>` : ''}
              </div>
              <div id="zidModalPrice_${esc(code)}" data-modal="${modal}" style="font-size:11px;color:var(--muted);margin-top:2px;">
                ${esc(p.brand || p.sub_category || 'ZidStore')} &bull; ${esc(code)} &bull; Modal: <b style="color:#0f172a;">${rp(modal)}</b>${stockInfo}
              </div>
              <div id="zidProfitBadge_${esc(code)}" style="font-size:10.5px;font-weight:800;color:${profit > 0 ? '#4f46e5' : '#dc2626'};margin-top:2px;">
                Untung: ${rp(profit)} ${custom ? '<span class="chip" style="font-size:9px;padding:1px 5px;background:#dbeafe;color:#1e40af;">Custom</span>' : '<span class="chip" style="font-size:9px;padding:1px 5px;background:#f1f5f9;color:#64748b;">Otomatis</span>'}
              </div>
              ${descPreview}
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0;">
              <button type="button" data-code="${esc(code)}" onclick="toggleAdminZidStoreVisible(this)" style="font-size:10.5px;font-weight:800;padding:4px 9px;border-radius:999px;cursor:pointer;border:1px solid ${isVisible ? '#86efac' : '#cbd5e1'};background:${isVisible ? '#dcfce7' : '#f1f5f9'};color:${isVisible ? '#166534' : '#64748b'};white-space:nowrap;">
                ${isVisible ? 'Tampil Kasir: ON' : 'Tampil Kasir: OFF'}
              </button>
              <div style="width:125px;text-align:right;">
                <label style="font-size:10px;font-weight:700;color:var(--muted);display:block;margin-bottom:2px;">Harga Jual (Rp)</label>
                <input type="number" class="input" data-code="${esc(code)}" style="font-size:13px;font-weight:800;text-align:right;padding:6px 8px;border-radius:10px;" value="${previewPrice}" onchange="handleAdminZidStoreCustomPriceInput(this, this.value)">
              </div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <label style="font-size:10.5px;font-weight:700;color:var(--muted);white-space:nowrap;">Nama di Kasir:</label>
            <input type="text" class="input" data-code="${esc(code)}" value="${esc(customName)}" placeholder="${esc(p.name)}" onchange="handleAdminZidStoreCustomNameInput(this, this.value)" style="font-size:11.5px;font-weight:700;padding:5px 8px;border-radius:8px;flex:1;">
          </div>
        </div>
      `;
    }).join("");
  };

  window.openZidStorePriceModal = async () => {
    modal("zidstorePriceModal");
    setBusy(true);
    try {
      const [prodSnap, akrabSnap, setSnap, balSnap] = await Promise.all([
        getDocFromServer(doc(db, "closings", "__zidstore_products")).catch(() => null),
        getDocFromServer(doc(db, "closings", "__zidstore_akrab")).catch(() => null),
        getDocFromServer(doc(db, "closings", "__zidstore_settings")).catch(() => null),
        getDocFromServer(doc(db, "closings", "__zidstore_balance")).catch(() => null)
      ]);

      if (balSnap && balSnap.exists() && typeof balSnap.data()?.deposit === 'number') {
        const bal = Number(balSnap.data().deposit);
        const balMs = Number(balSnap.data().updatedAtMs || Date.now());
        state.zidstoreBalance = { deposit: bal, username: balSnap.data().username || "", updatedAtMs: balMs };
        if ($("zidstoreLiveBalance")) $("zidstoreLiveBalance").textContent = rp(bal);
        if ($("zidstoreBalanceTime")) $("zidstoreBalanceTime").textContent = `Update: ${new Date(balMs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`;
      }
      if (prodSnap && prodSnap.exists() && Array.isArray(prodSnap.data()?.products)) {
        adminZidStoreState.products = prodSnap.data().products;
      }
      if (akrabSnap && akrabSnap.exists() && Array.isArray(akrabSnap.data()?.packages)) {
        adminZidStoreState.akrabPackages = akrabSnap.data().packages;
      }
      if (setSnap && setSnap.exists()) {
        const s = setSnap.data() || {};
        state.zidstoreSettings = { ...(state.zidstoreSettings || {}), ...s };
        if (s.markup !== undefined) adminZidStoreState.markup = Number(s.markup);
        if (s.roundUpTo !== undefined) adminZidStoreState.roundUpTo = Number(s.roundUpTo);
        adminZidStoreState.priceBaseMode = s.priceBaseMode === 'modal' ? 'modal' : 'nominal';
        adminZidStoreState.kasirFilterMode = s.kasirFilterMode === 'selected' ? 'selected' : 'all';
        adminZidStoreState.hiddenCodes = s.hiddenCodes && typeof s.hiddenCodes === 'object' ? { ...s.hiddenCodes } : {};
        adminZidStoreState.selectedCodes = s.selectedCodes && typeof s.selectedCodes === 'object' ? { ...s.selectedCodes } : {};
        adminZidStoreState.customNames = s.customNames && typeof s.customNames === 'object' ? { ...s.customNames } : {};
        adminZidStoreState.visibleMenus = normalizeAdminVisibleMenus(s.visibleMenus, ADMIN_ZIDSTORE_MENU_ITEMS);
        if (s.customPrices) adminZidStoreState.customPrices = { ...s.customPrices };
      } else {
        adminZidStoreState.visibleMenus = normalizeAdminVisibleMenus(state.zidstoreSettings?.visibleMenus, ADMIN_ZIDSTORE_MENU_ITEMS);
      }
      renderAllAdminDigitalMenuGrids();

      if ($("zidstoreSettingMarkup")) $("zidstoreSettingMarkup").value = adminZidStoreState.markup;
      if ($("zidstoreSettingRounding")) $("zidstoreSettingRounding").value = String(adminZidStoreState.roundUpTo !== undefined ? adminZidStoreState.roundUpTo : 1000);
      if ($("zidstoreSettingBaseMode")) $("zidstoreSettingBaseMode").value = adminZidStoreState.priceBaseMode || 'nominal';
      if ($("zidstoreSettingKasirMode")) $("zidstoreSettingKasirMode").value = adminZidStoreState.kasirFilterMode || 'all';
      setAdminZidStoreListFilter(Boolean(adminZidStoreState.adminShowOnlyVisible));

      switchAdminZidStoreTab(adminZidStoreState.tab || 'akrab');
      setTimeout(() => fetchZidStoreBalance(), 120);
    } catch (e) {
      toast("Gagal memuat katalog ZidStore: " + (e.message || e), true);
    } finally {
      setBusy(false);
    }
  };

  window.syncZidStoreProducts = async () => {
    const btn = $("btnSyncZidStore");
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menarik...'; }
    setBusy(true);
    try {
      const res = await callAdminZidStoreBackend('/zidstore-sync', 'POST', {});
      if (res && res.ok) {
        toast(`✓ ZidStore tersinkron: ${res.total} produk PPOB & ${res.akrab_total || 0} paket Akrab!`);
        await openZidStorePriceModal();
      } else {
        toast(res?.error || "Gagal menarik produk ZidStore (pastikan proxy/worker aktif)", true);
      }
    } catch (e) {
      toast("Gagal sinkron ZidStore: " + (e.message || e), true);
    } finally {
      setBusy(false);
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-arrows-rotate"></i> Tarik Produk'; }
    }
  };

  window.saveZidStorePriceSettings = async () => {
    const markup = Number($("zidstoreSettingMarkup")?.value || 1500);
    const roundUpTo = Number($("zidstoreSettingRounding")?.value || 0);
    const priceBaseMode = String($("zidstoreSettingBaseMode")?.value || adminZidStoreState.priceBaseMode || 'nominal');
    const kasirFilterMode = String($("zidstoreSettingKasirMode")?.value || adminZidStoreState.kasirFilterMode || 'all') === 'selected' ? 'selected' : 'all';
    const hiddenCodes = adminZidStoreState.hiddenCodes || {};
    const selectedCodes = adminZidStoreState.selectedCodes || {};
    const customNames = adminZidStoreState.customNames || {};
    const customPrices = adminZidStoreState.customPrices || {};
    const visibleMenus = normalizeAdminVisibleMenus(adminZidStoreState.visibleMenus, ADMIN_ZIDSTORE_MENU_ITEMS);
    const menuCount = ADMIN_ZIDSTORE_MENU_ITEMS.filter(it => visibleMenus[it.key]).length;
    const visSummary = kasirFilterMode === 'selected'
      ? `Hanya ${Object.keys(selectedCodes).length} produk terpilih`
      : `Semua kecuali ${Object.keys(hiddenCodes).length} produk disembunyikan`;
    const pin = await askPin(`Simpan Pengaturan ZidStore?\n\n- Basis: ${priceBaseMode === 'nominal' ? 'Nominal Produk' : 'Harga Modal'}\n- Margin: ${rp(markup)}\n- Pembulatan: ${roundUpTo > 0 ? 'Ke ' + rp(roundUpTo) : 'Tanpa pembulatan'}\n- Menu Tampil: ${menuCount}/${ADMIN_ZIDSTORE_MENU_ITEMS.length}\n- Tampil di Kasir: ${visSummary}\n- Nama Custom: ${Object.keys(customNames).length} produk\n- Harga Custom: ${Object.keys(customPrices).length} produk\n\nMasukkan PIN admin:`);
    if (!pin) return;
    if (!(await verifyAdminPinOnServer(pin))) return;
    setBusy(true);
    try {
      const payload = {
        markup,
        roundUpTo,
        priceBaseMode,
        kasirFilterMode,
        hiddenCodes,
        selectedCodes,
        customNames,
        customPrices,
        visibleMenus,
        updatedAt: serverTimestamp(),
        updatedAtMs: Date.now(),
        updatedBy: state.user.username,
        updatedByName: state.user.name || state.user.username
      };
      await setDoc(doc(db, "closings", "__zidstore_settings"), payload, { merge: true });
      state.zidstoreSettings = { ...(state.zidstoreSettings || {}), ...payload };
      finishLocalWrite();
      closeModal("zidstorePriceModal");
      toast("✓ Pengaturan harga & tampilan Kasir ZidStore berhasil disimpan!");
    } catch (e) {
      toast("Gagal simpan harga ZidStore: " + (e.message || e), true);
    } finally {
      setBusy(false);
    }
  };

  function getAdminDigitalMenuConfig(provider) {
    const isPpob = provider === 'ppob';
    return {
      isPpob,
      items: isPpob ? ADMIN_PPOB_MENU_ITEMS : ADMIN_ZIDSTORE_MENU_ITEMS,
      stateObj: isPpob ? adminPpobPriceState : adminZidStoreState,
      accentBg: isPpob ? '#059669' : '#4f46e5',
      softBg: isPpob ? '#dcfce7' : '#e0e7ff',
      softBorder: isPpob ? '#4ade80' : '#818cf8',
      softText: isPpob ? '#065f46' : '#312e81'
    };
  }

  function renderAdminMenuToggleGrid(containerId, provider) {
    const el = $(containerId);
    if (!el) return;
    const cfg = getAdminDigitalMenuConfig(provider);
    const map = normalizeAdminVisibleMenus(cfg.stateObj.visibleMenus, cfg.items);
    cfg.stateObj.visibleMenus = map;
    el.innerHTML = cfg.items.map(it => {
      const on = map[it.key] !== false;
      return `
        <button type="button" onclick="toggleAdminDigitalMenu('${provider}','${it.key}')" style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:9px 10px;border-radius:11px;cursor:pointer;font-size:11.5px;font-weight:800;text-align:left;background:${on ? '#fff' : '#f8fafc'};color:${on ? cfg.softText : '#94a3b8'};border:1.5px solid ${on ? cfg.softBorder : '#e2e8f0'};opacity:${on ? '1' : '0.78'};">
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.label)}</span>
          <span style="flex-shrink:0;font-size:10px;font-weight:900;padding:2px 7px;border-radius:999px;background:${on ? cfg.accentBg : '#e2e8f0'};color:${on ? '#fff' : '#64748b'};">${on ? 'ON' : 'OFF'}</span>
        </button>
      `;
    }).join("");
  }

  function renderAllAdminDigitalMenuGrids() {
    renderAdminMenuToggleGrid('digitalMenuPpobGrid', 'ppob');
    renderAdminMenuToggleGrid('ppobPriceMenuGrid', 'ppob');
    renderAdminMenuToggleGrid('digitalMenuZidGrid', 'zidstore');
    renderAdminMenuToggleGrid('zidPriceMenuGrid', 'zidstore');
  }

  window.toggleAdminDigitalMenu = (provider, menuKey) => {
    const cfg = getAdminDigitalMenuConfig(provider);
    const map = normalizeAdminVisibleMenus(cfg.stateObj.visibleMenus, cfg.items);
    map[menuKey] = !map[menuKey];
    cfg.stateObj.visibleMenus = map;
    renderAllAdminDigitalMenuGrids();
  };

  window.setAllAdminDigitalMenus = (provider, enabledBool = true) => {
    const cfg = getAdminDigitalMenuConfig(provider);
    const next = {};
    cfg.items.forEach(it => { next[it.key] = Boolean(enabledBool); });
    cfg.stateObj.visibleMenus = next;
    renderAllAdminDigitalMenuGrids();
  };

  window.openDigitalMenuModal = async (focusProvider = '') => {
    adminPpobPriceState.visibleMenus = normalizeAdminVisibleMenus(state.ppobSettings?.visibleMenus, ADMIN_PPOB_MENU_ITEMS);
    adminZidStoreState.visibleMenus = normalizeAdminVisibleMenus(state.zidstoreSettings?.visibleMenus, ADMIN_ZIDSTORE_MENU_ITEMS);
    renderAllAdminDigitalMenuGrids();
    modal("digitalMenuModal");
    if (focusProvider === 'ppob' || focusProvider === 'zidstore') {
      const targetEl = $(focusProvider === 'ppob' ? 'digitalMenuPpobSection' : 'digitalMenuZidSection');
      if (targetEl && typeof targetEl.scrollIntoView === 'function') {
        setTimeout(() => targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
      }
    }
    try {
      const [ppobSnap, zidSnap] = await Promise.all([
        getDocFromServer(doc(db, "closings", "__ppob_settings")).catch(() => null),
        getDocFromServer(doc(db, "closings", "__zidstore_settings")).catch(() => null)
      ]);
      if (ppobSnap && ppobSnap.exists()) {
        const s = ppobSnap.data() || {};
        state.ppobSettings = { ...(state.ppobSettings || {}), ...s };
        adminPpobPriceState.visibleMenus = normalizeAdminVisibleMenus(s.visibleMenus, ADMIN_PPOB_MENU_ITEMS);
      }
      if (zidSnap && zidSnap.exists()) {
        const s = zidSnap.data() || {};
        state.zidstoreSettings = { ...(state.zidstoreSettings || {}), ...s };
        adminZidStoreState.visibleMenus = normalizeAdminVisibleMenus(s.visibleMenus, ADMIN_ZIDSTORE_MENU_ITEMS);
      }
      renderAllAdminDigitalMenuGrids();
    } catch (e) {}
  };

  window.saveDigitalMenuSettings = async () => {
    const ppobMenus = normalizeAdminVisibleMenus(adminPpobPriceState.visibleMenus, ADMIN_PPOB_MENU_ITEMS);
    const zidMenus = normalizeAdminVisibleMenus(adminZidStoreState.visibleMenus, ADMIN_ZIDSTORE_MENU_ITEMS);
    const nowMs = Date.now();
    const meta = {
      updatedAt: serverTimestamp(),
      updatedAtMs: nowMs,
      menuUpdatedAtMs: nowMs,
      menuUpdatedBy: state.user.username,
      menuUpdatedByName: state.user.name || state.user.username
    };
    setBusy(true);
    try {
      const ppobPayload = { visibleMenus: ppobMenus, ...meta };
      const zidPayload = { visibleMenus: zidMenus, ...meta };
      await Promise.all([
        setDoc(doc(db, "closings", "__ppob_settings"), ppobPayload, { merge: true }),
        setDoc(doc(db, "closings", "__zidstore_settings"), zidPayload, { merge: true })
      ]);
      state.ppobSettings = { ...(state.ppobSettings || {}), ...ppobPayload };
      state.zidstoreSettings = { ...(state.zidstoreSettings || {}), ...zidPayload };
      finishLocalWrite();
      closeModal("digitalMenuModal");
      toast("✓ Menu PPOB & ZidStore di staf berhasil diperbarui!");
    } catch (e) {
      toast("Gagal menyimpan menu staf: " + (e.message || e), true);
    } finally {
      setBusy(false);
    }
  };

  window.checkAdminDigitalOrderStatus = async (txId, { silent = false } = {}) => {
    const t = findTxById(txId);
    if (!t) {
      if (!silent) toast("Transaksi tidak ditemukan", true);
      return null;
    }
    const isZid = isAdminZidStoreTx(t);
    const prevStatus = getAdminDigitalStatus(t);
    if (!silent) setBusy(true);
    try {
      let mapped = prevStatus;
      let nextSn = String(t.sn || "");
      let nextMsg = String(t.message || "");
      let nextModal = Number(t.price_modal || 0);

      if (isZid) {
        const identifier = String(t.zidstoreOrderId || t.ref_id || t.id || "").trim();
        const kind = isAdminZidStoreAkrabTx(t) ? 'akrab' : 'ppob';
        const res = await callAdminZidStoreBackend('/zidstore-order-status', 'POST', { kind, identifier });
        if (!res || !res.ok || !res.data) {
          if (!silent) toast(res?.error || "Gagal cek status order ZidStore", true);
          return null;
        }
        const d = res.data;
        const stLower = String(d.status || "").toLowerCase();
        mapped = stLower === 'success' ? 'Sukses' : (stLower === 'failed' ? 'Gagal' : 'Pending');
        nextSn = String(d.sn || t.sn || "");
        nextMsg = String(d.message || t.message || "");
        if (Number(d.price || 0) > 0) nextModal = Number(d.price);
      } else {
        const sku = String(t.buyer_sku_code || t.sku || "").trim();
        const customerNo = String(t.customer_no || "").trim();
        const refId = String(t.ref_id || t.id || "").trim();
        if (!sku || !customerNo || !refId) {
          if (!silent) toast("Data ref_id / SKU / tujuan Digiflazz tidak lengkap", true);
          return null;
        }
        const hosts = [...getAdminPpobProxyHosts(), ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL];
        const payload = { buyer_sku_code: sku, customer_no: customerNo, ref_id: refId, testing: Boolean(t.is_testing) };
        let res = null;
        for (const base of hosts) {
          try {
            const path = '/ppob-order-status';
            const r = await fetch(`${base}${path}`, {
              method: 'POST',
              headers: adminAuthHeaders({ 'Content-Type': 'application/json' }),
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(8000)
            });
            if (r.ok) {
              const j = await r.json();
              if (j && (j.data || j.mapped_status || j.ok)) { res = j; break; }
            }
          } catch (e) {}
        }
        if (!res || !res.data) {
          if (!silent) toast("Gagal cek status order Digiflazz (proxy/worker tidak merespons)", true);
          return null;
        }
        const d = res.data?.data || res.data || {};
        const stLower = String(d.status || "").toLowerCase().trim();
        const rc = String(d.rc || "").trim();
        mapped = res.mapped_status || ((stLower === 'sukses' || stLower === 'success' || rc === '00')
          ? 'Sukses'
          : ((stLower === 'gagal' || stLower === 'failed' || stLower === 'error' || (rc !== '' && rc !== '00' && rc !== '03')) ? 'Gagal' : 'Pending'));
        nextSn = String(d.sn || t.sn || "");
        nextMsg = String(d.message || t.message || "");
        if (Number(d.price || 0) > 0) nextModal = Number(d.price);
        if (typeof d.buyer_last_saldo === 'number') {
          state.digiflazzBalance = { deposit: Number(d.buyer_last_saldo), updatedAtMs: Date.now() };
          setDoc(doc(db, "closings", "__ppob_balance"), { id: "__ppob_balance", deposit: Number(d.buyer_last_saldo), updatedAtMs: Date.now() }, { merge: true }).catch(() => {});
        }
      }

      const sell = Number(t.price_sell || t.amount || 0);
      const nextProfit = nextModal > 0 && sell > 0 ? Math.max(0, sell - nextModal) : Number(t.profit || 0);
      const patch = {
        status: mapped,
        sn: nextSn,
        message: nextMsg,
        price_modal: nextModal || Number(t.price_modal || 0),
        profit: nextProfit,
        settledAtMs: mapped === 'Sukses' ? Number(t.settledAtMs || Date.now()) : (t.settledAtMs || null),
        updatedAtMs: Date.now()
      };
      await setDoc(doc(db, "transactions", String(t.id)), patch, { merge: true, localDoc: t });
      supabase.from("ppob_transactions").update({ status: mapped, sn: nextSn, message: nextMsg, price_modal: patch.price_modal, profit: nextProfit }).eq("ref_id", String(t.ref_id || t.id)).then(() => {}).catch(() => {});
      localMerge("tx", String(t.id), patch);
      Object.keys(state.trxDateCache || {}).forEach(dk => {
        if (Array.isArray(state.trxDateCache[dk])) {
          state.trxDateCache[dk] = state.trxDateCache[dk].map(x => String(x.id) === String(t.id) ? { ...x, ...patch } : x);
        }
      });
      Object.keys(state.trxMonthCache || {}).forEach(mk => {
        if (Array.isArray(state.trxMonthCache[mk])) {
          state.trxMonthCache[mk] = state.trxMonthCache[mk].map(x => String(x.id) === String(t.id) ? { ...x, ...patch } : x);
        }
      });
      finishLocalWrite();
      if (!silent) {
        toast(`Status ${isZid ? 'ZidStore' : 'Digiflazz'}: ${mapped}${nextSn ? ' • SN: ' + nextSn : ''}`, mapped === 'Gagal');
        if ($("adminLiteTxDetailModal")?.classList.contains("show")) openAdminLiteTxDetail(String(t.id));
        else render();
      }
      return { mapped, patch };
    } catch (e) {
      if (!silent) toast("Gagal cek status: " + (e.message || e), true);
      return null;
    } finally {
      if (!silent) setBusy(false);
    }
  };
  window.checkAdminZidStoreOrderStatus = (txId) => window.checkAdminDigitalOrderStatus(txId);

  let _adminLastPendingCheckAt = 0;
  window.checkAllAdminPendingDigitalOrders = async (silent = false) => {
    if (silent && Date.now() - _adminLastPendingCheckAt < 20000) return;
    _adminLastPendingCheckAt = Date.now();
    const pendingList = todayTx().filter(t => (isAdminPpobTx(t) || isAdminZidStoreTx(t)) && getAdminDigitalStatus(t) === 'Pending');
    if (!pendingList.length) {
      if (!silent) toast("Tidak ada transaksi digital Pending hari ini");
      return;
    }
    if (!silent) setBusy(true);
    let updatedCount = 0;
    try {
      for (const t of pendingList.slice(0, 15)) {
        const res = await window.checkAdminDigitalOrderStatus(t.id, { silent: true });
        if (res && res.mapped !== 'Pending') updatedCount++;
      }
      if (!silent) {
        toast(updatedCount ? `✓ ${updatedCount} transaksi Pending terupdate!` : `Masih Pending (${pendingList.length} transaksi)`, false);
      }
      if (updatedCount || !silent) render();
    } finally {
      if (!silent) setBusy(false);
    }
  };
  function renderClosingStatusList(){const global=getTodayGlobalClosing(),globalSelected=state.closingTarget==="global",users=realActiveUsers().filter(u=>String(u.role||"").toLowerCase()!=="admin");const globalRow=`<div class="closing-option-row ${globalSelected?"selected":""}" onclick="setClosingTarget('global')"><div class="grow"><div class="closing-title">Semua / Global</div><div class="closing-meta">${global?"SUDAH CLOSING":"PILIH UNTUK CLOSING SEMUA USER VALID"}</div></div><div class="closing-right"><span class="chip ${global?"ok":"warn"}">${global?"Sudah Closing":"Global"}</span><span class="closing-radio ${globalSelected?"on":""}"></span></div></div>`;const userRows=users.map(u=>{const selected=cleanUser(state.closingTarget)===cleanUser(u.username),status=closingStatusLabelForUser(u),chip=closingStatusChipClass(u);return`<div class="closing-option-row ${selected?"selected":""}" onclick="setClosingTarget('${esc(u.username)}')"><div class="grow"><div class="closing-title">${esc(u.name||u.username)} (@${esc(u.username)})</div><div class="closing-meta">${esc(status)}</div></div><div class="closing-right"><span class="chip ${chip}">${esc(status.replace("HARIAN - ",""))}</span><span class="closing-radio ${selected?"on":""}"></span></div></div>`}).join("");return`<div class="closing-status-list">${globalRow}${userRows||`<div class="empty">Belum ada user closing</div>`}</div>`}
  function renderOps(){
    const target=closingTargetUser(),targetUsername=target?cleanUser(target.username):null,userClosing=targetUsername?getTodayUserClosing(targetUsername):null,globalClosing=getTodayGlobalClosing(),lockedByGlobal=!!(targetUsername&&!userClosing&&globalClosing&&!isClosingCanceledForUser(globalClosing,targetUsername)),activeClosing=targetUsername?(userClosing||(lockedByGlobal?globalClosing:null)):globalClosing,deadlineSnapshot=getClosingDeadlineSnapshot(),delay=activeClosing?Number(activeClosing.delayMinutes||0):closingDelayMinutes(now(),deadlineSnapshot),built=activeClosing?buildClosingBonusByUserForEdit(activeClosing,delay,targetUsername):buildClosingBonusByUser(delay,targetUsername),attList=state.att.filter(a=>!isDeleted(a)&&!isTrialRecord(a)&&extractDateKey(a)===state.attendanceDate),deadlineText=activeClosing?`Deadline snapshot data ini: ${formatClosingDeadline(activeClosing)}`:`Deadline closing baru: ${deadlineSnapshot.deadline}`;
    return`<div class="wrap">${header("Ops","Closing & absen seperti admin")}${renderClosingDeadlineSettingsCard()}<div class="card pad mb"><div class="row" style="justify-content:space-between;gap:10px;align-items:center"><div style="min-width:0"><div class="title">Remote Display &amp; TV</div><div class="meta">Layar DeX/HP (Wi-Fi/BT) &amp; TV via Infrared</div></div><div class="row" style="gap:6px;flex-shrink:0"><button class="btn primary" onclick="openAdminRemoteSamsung()"><i class="fas fa-desktop"></i> Remote</button><button class="btn" style="background:#7c3aed;color:#fff" onclick="openAdminMousePad()"><i class="fas fa-mouse"></i> Mouse</button><button class="btn" style="background:#18181b;color:#fff" onclick="openAdminIrTvModal()"><i class="fas fa-power-off"></i> IR TV</button></div></div></div><div class="card pad mb"><div class="row" style="justify-content:space-between"><div><div class="title">Akses Oprasional</div><div class="meta">Beri akses menu Ops & QRIS hari ini</div></div><button class="btn primary" onclick="openOpsAccessModal()"><i class="fas fa-key"></i> Beri Akses</button></div></div><div class="card pad mb"><div class="row" style="justify-content:space-between"><div><div class="title">Tarik Uang Laci</div><div class="meta">Catat uang ditarik & kembalian laci</div></div><button class="btn green" onclick="openDrawerWithdrawalModal()"><i class="fas fa-money-bill-wave"></i> Tarik Uang</button></div></div>${renderStaffApkOpsCard()}<div class="card pad mb"><div class="row" style="justify-content:space-between"><div><div class="title">Closing</div><div class="meta">Target bisa Global / per user</div></div><span class="chip ${activeClosing?"ok":"warn"}">${activeClosing?"Sudah Closing":"Belum Closing"}</span></div><div class="sep"></div><select class="input mb" onchange="setClosingTarget(this.value)">${optionClosingUsers()}</select><div class="meta" style="margin:-4px 0 10px">${deadlineText}</div><div class="ops-hero mb"><div class="grid3"><div><div class="tiny">Lewat</div><div class="amt num">${delay} mnt</div></div><div><div class="tiny">Target</div><div class="amt num">${built.targetUsers.length}</div></div><div><div class="tiny">Bonus</div><div class="amt num">${rp(activeClosing?.totalBonus??built.totalBonus)}</div></div></div><div class="meta" style="margin-top:8px">${targetUsername?`Target: ${esc(target?.name||targetUsername)}${lockedByGlobal?" - terkunci global":""}`:"Global: staff yang sudah absen + harian"}</div></div><div class="grid2 mb"><button class="btn primary full" ${activeClosing?"disabled":""} onclick="handleClosingToday()"><i class="fas fa-lock"></i> Closing</button><button class="btn amber full" ${activeClosing?"":"disabled"} onclick="handleEditClosingTime()"><i class="fas fa-clock"></i> Edit Jam</button></div><button class="btn red full" ${activeClosing?"":"disabled"} onclick="handleCancelClosingToday()"><i class="fas fa-unlock"></i> Batal Closing</button></div><div class="card pad"><div class="row" style="justify-content:space-between"><div><div class="title">Absen</div><div class="meta">Tambah, edit, hapus absen pakai PIN</div></div><button class="btn green" onclick="openAdminAttendanceModal()"><i class="fas fa-plus"></i> Tambah</button></div><div class="sep"></div><div class="filter-row mb"><input class="input" type="date" value="${esc(state.attendanceDate)}" onchange="setAttendanceDate(this.value)"><button class="btn" onclick="setAttendanceDate('${dateKey()}')">Hari Ini</button></div>${renderAttendanceList(attList)}</div></div>`
  }
  window.openAdminRemoteSamsung=()=>{const bridge=[window.RockyAndroid,window.Android,window.AndroidPrinter,window.AndroidPrinterBridge].find(b=>b&&(typeof b.openRemoteSamsung==="function"||typeof b.openRemoteScreen==="function"));if(bridge){if(typeof bridge.openRemoteSamsung==="function")bridge.openRemoteSamsung();else bridge.openRemoteScreen();return}toast("Fitur Remote Samsung hanya tersedia di APK AdminLite terbaru",true)};
  window.openAdminMousePad=()=>{if(typeof window.openSamdexMousePad==="function")return window.openSamdexMousePad();toast("Modul Mouse belum termuat, coba buka ulang aplikasi",true)};
  window.openAdminIrTvModal=()=>{if(typeof window.openSamdexIrTvModal==="function")return window.openSamdexIrTvModal();toast("Modul Remote IR TV belum termuat, coba buka ulang aplikasi",true)};
  window.setClosingTarget=val=>{state.closingTarget=val||"global";render()};window.setAttendanceDate=val=>{const dk=String(val||dateKey()).slice(0,10);state.attendanceDate=dk;loadAttendanceForDate(dk)};
  
  window.openOpsAccessModal=async()=>{
    $("opsAccessUser").innerHTML=optionUsers();
    modal("opsAccessModal");
    await renderOpsAccessList();
  };

  async function renderOpsAccessList(){
    const listEl=$("opsAccessList");
    if(!listEl)return;
    listEl.innerHTML=`<div style="color:var(--muted);font-size:13px;">Memuat...</div>`;
    try{
      const snap=await getDocs(query(collection(db,"ops_access"),where("granted","==",true)));
      const rows=[];
      snap.forEach(d=>rows.push(d.data()));
      if(!rows.length){listEl.innerHTML=`<div style="color:var(--muted);font-size:13px;">Belum ada staff yang memiliki akses</div>`;return;}
      listEl.innerHTML=rows.map(r=>`<div style="display:flex;align-items:center;justify-content:space-between;background:#f4f4f5;border:1px solid var(--line);border-radius:10px;padding:10px 12px;"><div><div style="font-size:13px;font-weight:700;">${esc(r.name||r.user)}</div><div style="font-size:11px;color:var(--muted);">@${esc(r.user)} &bull; Oleh: ${esc(r.grantedByName||r.grantedBy||'-')}</div></div><button class="btn red" style="font-size:12px;padding:6px 10px;" onclick="revokeOpsAccess('${esc(r.user)}','${esc(r.name||r.user)}')"><i class="fas fa-ban"></i> Cabut</button></div>`).join('');
    }catch(e){listEl.innerHTML=`<div style="color:red;font-size:13px;">Gagal memuat: ${esc(e.message)}</div>`;}
  }

  window.grantOpsAccess=async()=>{
    const username=cleanUser($("opsAccessUser").value),u=userBy(username);
    if(!username||!u)return toast("User tidak valid",true);
    const pin=await askPin(`Berikan akses operasional permanen (Ops & QRIS) untuk ${u.name||username}?\n\nMasukkan PIN admin:`);
    if(!pin)return;
    if (!(await verifyAdminPinOnServer(pin))) return;
    setBusy(true);
    try{
      const docId=`ops_access_${username}`;
      const payload={id:docId,user:username,name:u.name||username,granted:true,grantedAt:serverTimestamp(),grantedAtMs:Date.now(),grantedBy:state.user.username,grantedByName:state.user.name||state.user.username};
      await setDoc(doc(db,"ops_access",docId),payload,{merge:true});
      toast(`Akses operasional diberikan ke ${u.name||username}`);
      await renderOpsAccessList();
    }catch(e){toast(e.message||"Gagal memberikan akses",true)}finally{setBusy(false)}
  };

  window.revokeOpsAccess=async(username,name)=>{
    const pin=await askPin(`Cabut akses operasional untuk ${name||username}?\n\nMasukkan PIN admin:`);
    if(!pin)return;
    if (!(await verifyAdminPinOnServer(pin))) return;
    setBusy(true);
    try{
      const docId=`ops_access_${username}`;
      await setDoc(doc(db,"ops_access",docId),{granted:false,revokedAt:serverTimestamp(),revokedAtMs:Date.now(),revokedBy:state.user.username,revokedByName:state.user.name||state.user.username},{merge:true});
      toast(`Akses ${name||username} berhasil dicabut`);
      await renderOpsAccessList();
    }catch(e){toast(e.message||"Gagal mencabut akses",true)}finally{setBusy(false)}
  };
  
  function renderAttendanceList(list){if(!list.length)return`<div class="empty">Belum ada absen di tanggal ini</div>`;return`<div class="list">${list.map(a=>`<div class="item"><div class="ico"><i class="fas fa-user-clock"></i></div><div class="grow"><div class="name">${esc(a.name||userName(a.user))}</div><div class="meta">@${esc(a.user||"")} - ${extractDateKey(a)} - ${formatAttendanceTime(a)} WIB ${a.manual?"- manual":""}</div></div><div class="att-actions"><button class="btn" onclick="openAdminAttendanceModal('${esc(a.id)}')"><i class="fas fa-pen"></i></button><button class="btn red" onclick="deleteAdminAttendance('${esc(a.id)}')"><i class="fas fa-trash"></i></button></div></div>`).join("")}</div>`}window.openAdminAttendanceModal=(id="")=>{const rec=id?state.att.find(a=>String(a.id)===String(id)):null;$("attTitle").textContent=rec?"Edit Absen":"Tambah Absen";$("attId").value=rec?.id||"";$("attUser").innerHTML=optionUsers(rec?.user||state.user?.username);$("attDate").value=rec?extractDateKey(rec):state.attendanceDate||dateKey();$("attTime").value=rec?formatAttendanceTime(rec):currentWibTimeLabel();modal("attendanceModal")};window.saveAdminAttendance=async()=>{const id=String($("attId").value||""),username=cleanUser($("attUser").value),u=userBy(username),dk=String($("attDate").value||"").slice(0,10),tm=String($("attTime").value||"").slice(0,5);if(!username||!u)return toast("User tidak valid",true);if(!/^\d{4}-\d{2}-\d{2}$/.test(dk))return toast("Tanggal tidak valid",true);if(!/^\d{2}:\d{2}$/.test(tm))return toast("Jam tidak valid",true);const pin=await askPin(`${id?"Simpan edit":"Tambah"} absen untuk ${u.name||username}?\n${dk} ${tm} WIB\n\nMasukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;const createdAtMs=Date.parse(`${dk}T${tm}:00+07:00`);if(!Number.isFinite(createdAtMs))return toast("Jam absen tidak valid",true);const docId=id||getAttendanceDocId(username,dk),payload={...trialFlagsForUser(u),user:username,name:u.name||username,dateKey:dk,monthKey:dk.slice(0,7),createdAt:Timestamp.fromMillis(createdAtMs),createdAtMs,manual:true,deleted:false,updatedAt:serverTimestamp(),updatedAtMs:Date.now(),updatedBy:state.user.username,updatedByName:state.user.name||state.user.username};if(!id){payload.createdBy=state.user.username;payload.createdByName=state.user.name||state.user.username}setBusy(true);try{await setDoc(doc(db,"attendance",docId),payload,{merge:true});localUpsert("att",{id:docId,...payload});closeModal("attendanceModal");state.attendanceDate=dk;finishLocalWrite();toast("Absen tersimpan")}catch(e){toast(e.message||"Gagal simpan absen",true)}finally{setBusy(false)}};window.deleteAdminAttendance=async id=>{const rec=state.att.find(a=>String(a.id)===String(id));if(!rec)return toast("Data absen tidak ditemukan",true);const pin=await askPin(`Hapus absen ${rec.name||rec.user||""}?\n${extractDateKey(rec)} ${formatAttendanceTime(rec)} WIB\n\nMasukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;setBusy(true);try{const patch={deleted:true,deletedAt:serverTimestamp(),deletedAtMs:Date.now(),deletedBy:state.user.username,deletedByName:state.user.name};await setDoc(doc(db,"attendance",id),patch,{merge:true});localMerge("att",id,patch);finishLocalWrite();toast("Absen dihapus")}catch(e){toast(e.message||"Gagal hapus absen",true)}finally{setBusy(false)}};
  window.handleClosingToday=async()=>{const target=closingTargetUser(),targetUsername=target?cleanUser(target.username):null,today=dateKey(),existingUser=targetUsername?getTodayUserClosing(targetUsername):null,existingGlobal=getTodayGlobalClosing(),existing=targetUsername?(existingUser||(existingGlobal&&!isClosingCanceledForUser(existingGlobal,targetUsername)?existingGlobal:null)):existingGlobal;if(existing)return toast(targetUsername?"User ini sudah closing / terkunci global hari ini":"Global hari ini sudah closing",true);const pin=await askPin(`Closing transaksi ${targetUsername?"untuk "+(target.name||targetUsername):"SEMUA USER"} tanggal ${today}?\n${targetUsername?"Hanya user ini yang terkunci.":"Hanya user yang sudah absen atau karyawan harian yang masuk target closing."}\nMasukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;const currentClosingTime=currentWibTimeLabel(),deadlineSnapshot=getClosingDeadlineSnapshot(),delay=closingDelayMinutes(now(),deadlineSnapshot),built=buildClosingBonusByUser(delay,targetUsername);if(targetUsername&&!built.targetUsers.length)return toast("User belum absen / bukan harian, jadi tidak perlu closing",true);if(!targetUsername&&!built.targetUsers.length)return toast("Belum ada user yang sudah absen atau karyawan harian untuk closing",true);if(!confirm(`Yakin closing ${targetUsername?(target.name||targetUsername):"SEMUA USER"} sekarang?\nDeadline: ${deadlineSnapshot.deadline}\nLewat deadline: ${delay} menit\nTarget closing valid: ${built.targetUsers.length}\nTotal bonus closing: ${rp(built.totalBonus)}`))return;setBusy(true);try{const docId=getClosingDocId(today,targetUsername),payload={id:docId,closed:true,scope:targetUsername?"user":"global",user:targetUsername||null,name:target?.name||null,dateKey:today,monthKey:monthKey(),closedAt:serverTimestamp(),closedAtMs:Date.now(),closedBy:state.user.username,closedByName:state.user.name,actualClosingTime:currentClosingTime,closingTime:currentClosingTime,manualClosingTime:currentClosingTime,canceled:false,canceledAtMs:null,editedAtMs:null,...deadlineSnapshot,delayMinutes:delay,bonusPerMinute:state.bonusSettings.closingBonusPerMinute,bonusPerMinuteByUser:built.bonusPerMinuteByUser,bonusPerUser:built.bonusPerUser,bonusByUser:built.bonusByUser,bonusLogicVersion:3,totalUsers:built.targetUsers.length,totalBonus:built.totalBonus};await setDoc(doc(db,"closings",docId),payload,{merge:true});localUpsert("closing",payload);finishLocalWrite();toast(delay?`Closing berhasil - bonus ${rp(built.totalBonus)}`:"Closing berhasil")}catch(e){toast(e.message||"Gagal closing",true)}finally{setBusy(false)}};window.handleEditClosingTime=async()=>{const target=closingTargetUser(),targetUsername=target?cleanUser(target.username):null,closing=targetUsername?getTodayUserClosing(targetUsername):getTodayGlobalClosing();if(!closing)return toast(targetUsername?"User ini belum closing hari ini":"Closing global hari ini belum ada",true);const current=closing.manualClosingTime||closing.closingTime||currentWibTimeLabel(),input=prompt(`Edit jam closing tanggal ${closing.dateKey||dateKey()}\nFormat HH:MM WIB. Contoh 18:10`,current);if(!input)return;const clean=String(input).trim().replace(".",":").slice(0,5);if(!/^\d{1,2}:\d{2}$/.test(clean))return toast("Format jam tidak valid",true);const delay=delayFromTimeLabel(clean,closing);if(delay===null)return toast("Format jam tidak valid",true);const pin=await askPin("Masukkan PIN admin untuk simpan edit jam closing:");if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;const built=buildClosingBonusByUserForEdit(closing,delay,targetUsername);if(!confirm(`Simpan jam closing ${clean} WIB?\nDeadline snapshot data ini: ${formatClosingDeadline(closing)}\nLewat deadline: ${delay} menit\nTotal user: ${built.targetUsers.length}\nTotal bonus closing: ${rp(built.totalBonus)}`))return;setBusy(true);try{const docId=closing.id||getClosingDocId(closing.dateKey||dateKey(),targetUsername);const patch={manualClosingTime:clean,closingTime:clean,delayMinutes:delay,bonusPerMinute:state.bonusSettings.closingBonusPerMinute,bonusPerMinuteByUser:built.bonusPerMinuteByUser,bonusPerUser:built.bonusPerUser,bonusByUser:built.bonusByUser,bonusLogicVersion:3,totalUsers:built.targetUsers.length,totalBonus:built.totalBonus,editedAt:serverTimestamp(),editedAtMs:Date.now(),editedBy:state.user.username,editedByName:state.user.name};await setDoc(doc(db,"closings",docId),patch,{merge:true});localMerge("closing",docId,patch);finishLocalWrite();toast("Jam closing diperbarui")}catch(e){toast(e.message||"Gagal edit jam closing",true)}finally{setBusy(false)}};window.handleCancelClosingToday=async()=>{const target=closingTargetUser(),targetUsername=target?cleanUser(target.username):null,userClosing=targetUsername?getTodayUserClosing(targetUsername):null,globalClosing=getTodayGlobalClosing(),lockedByGlobal=!!(targetUsername&&!userClosing&&globalClosing&&!isClosingCanceledForUser(globalClosing,targetUsername)),closing=targetUsername?(userClosing||(lockedByGlobal?globalClosing:null)):globalClosing;if(!closing)return toast(targetUsername?"User ini belum closing hari ini":"Belum ada closing global hari ini",true);const dk=closing.dateKey||dateKey(),pin=await askPin(`Batal closing ${targetUsername?"untuk "+(target?.name||targetUsername):"GLOBAL"} tanggal ${dk}?\n${lockedByGlobal?"User ini akan dibuka dari closing global. User lain tetap terkunci.":"Bonus closing target ini tidak akan dihitung."}\nMasukkan PIN admin:`);if(!pin)return;if (!(await verifyAdminPinOnServer(pin))) return;if(!confirm(`Yakin batal closing ${targetUsername?(target?.name||targetUsername):"GLOBAL"}?`))return;setBusy(true);try{const docId=closing.id||getClosingDocId(dk,targetUsername);if(lockedByGlobal){const canceledUsers={...(closing.canceledUsers||{}),[targetUsername]:true};const patch={canceledUsers,editedAt:serverTimestamp(),editedAtMs:Date.now(),editedBy:state.user.username,editedByName:state.user.name};await setDoc(doc(db,"closings",docId),patch,{merge:true});localMerge("closing",docId,patch)}else{const patch={closed:false,canceled:true,canceledAt:serverTimestamp(),canceledAtMs:Date.now(),canceledBy:state.user.username,canceledByName:state.user.name};await setDoc(doc(db,"closings",docId),patch,{merge:true});localMerge("closing",docId,patch)}finishLocalWrite();toast("Closing dibatalkan")}catch(e){toast(e.message||"Gagal batal closing",true)}finally{setBusy(false)}};
  let adminLiteProductItems=[];
  function adminLiteProductName(value){return String(value||"").replace(/\s+/g," ").trim().toUpperCase()}
  function forceAdminLiteUppercaseInput(el){if(!el)return;const oldValue=String(el.value||""),nextValue=oldValue.toUpperCase();if(oldValue===nextValue)return;const start=el.selectionStart,end=el.selectionEnd;el.value=nextValue;try{if(typeof start==="number"&&typeof end==="number")el.setSelectionRange(start,end)}catch(e){}}
  function adminLiteProductItemsFromText(text,fallback="Transaksi"){const rows=String(text||"").split(/\r?\n/).map(adminLiteProductName).filter(Boolean);return rows.length?rows:[fallback]}
  function adminLiteProductText(){const pending=adminLiteProductName($("adminTrxProductInput")?.value||"");let qty=parseInt($("adminTrxProductQty")?.value||"1")||1;const rows=adminLiteProductItems.map(adminLiteProductName).filter(Boolean);if(pending)rows.push(pending+(qty>1?` qty ${qty}`:""));return rows.length?rows.join("\n"):"Transaksi"}
  function renderAdminLiteProductItems(){const input=$("adminTrxProductInput"),add=$("adminTrxProductAddBtn"),list=$("adminTrxProductList"),hidden=$("trxNote");forceAdminLiteUppercaseInput(input);if(add)add.disabled=!String(input?.value||"").trim();if(hidden)hidden.value=adminLiteProductText();if(!list)return;
  const label = list.previousElementSibling;
if(!adminLiteProductItems.length){list.innerHTML='';if(label&&label.textContent.includes('Daftar Barang'))label.style.display='none';return}
if(label)label.style.display='';
list.innerHTML=adminLiteProductItems.map((item,i)=>{const parts=item.split(" qty "),namePart=parts[0]||item,qtyPart=parts[1]||"";return `<div class="admin-trx-product-row" style="grid-template-columns:minmax(0,1fr) 50px auto !important;padding-left:8px"><span class="admin-trx-product-name">${esc(namePart)}</span><span style="text-align:center;font-weight:700;color:var(--primary)">${qtyPart?esc(qtyPart):''}</span><button type="button" class="admin-trx-product-remove" onclick="removeAdminLiteProductItem(${i})">Hapus</button></div>`}).join("")}
function resetAdminLiteProductItems(note=""){const text=String(note||"").trim();adminLiteProductItems=text&&text!=="Transaksi"?adminLiteProductItemsFromText(text,"Transaksi"):[];const pendingInput=$("adminTrxProductInput"),pendingQty=$("adminTrxProductQty");if(pendingInput)pendingInput.value="";if(pendingQty)pendingQty.value="1";hideAdminTrxProductSuggest();renderAdminLiteProductItems()}
function updateAdminLiteProductAddButton(){renderAdminLiteProductItems();showAdminTrxProductSuggest($("adminTrxProductInput")?.value||"")}
function addAdminLiteProductItem(){const input=$("adminTrxProductInput"),qtyInput=$("adminTrxProductQty"),value=adminLiteProductName(input?.value||""),qty=parseInt(qtyInput?.value||"1")||1;if(!value){renderAdminLiteProductItems();input?.focus?.();return}adminLiteProductItems.push(`${value} qty ${qty}`);if(input)input.value="";if(qtyInput)qtyInput.value="1";hideAdminTrxProductSuggest();renderAdminLiteProductItems();setTimeout(()=>input?.focus?.(),0)}
function removeAdminLiteProductItem(index){const i=Number(index);if(Number.isInteger(i)&&i>=0&&i<adminLiteProductItems.length)adminLiteProductItems.splice(i,1);renderAdminLiteProductItems();setTimeout(()=>$("adminTrxProductInput")?.focus?.(),0)}
function handleAdminLiteProductKey(e){if(e?.key==="Enter"||e?.keyCode===13){e.preventDefault();if(adminTrxProductSuggestActiveIndex>=0&&adminTrxProductSuggestItems[adminTrxProductSuggestActiveIndex]){pickAdminTrxProductSuggest(adminTrxProductSuggestActiveIndex);return}addAdminLiteProductItem()}else if(e?.key==="ArrowDown"){if(adminTrxProductSuggestItems.length){e.preventDefault();moveAdminTrxProductSuggestActive(1)}}else if(e?.key==="ArrowUp"){if(adminTrxProductSuggestItems.length){e.preventDefault();moveAdminTrxProductSuggestActive(-1)}}}
let adminTrxProductSuggestItems=[];let adminTrxProductSuggestActiveIndex=-1;let adminTrxProductSuggestTouching=false;
function showAdminTrxProductSuggest(query){const q=String(query||"").trim().toLowerCase(),list=$("adminTrxProductSuggest");if(!list)return;if(!q){hideAdminTrxProductSuggest();return}if(!state.adminProducts||!state.adminProducts.length){hideAdminTrxProductSuggest();return}const all=state.adminProducts.map(p=>p.nama_produk).filter(Boolean);let matches=all.filter(x=>x.toLowerCase().includes(q));if(!matches.length){hideAdminTrxProductSuggest();return}matches=matches.slice(0,50);adminTrxProductSuggestItems=matches;adminTrxProductSuggestActiveIndex=-1;list.innerHTML=matches.map((name,i)=>`<div class="admin-trx-product-suggest-item" onclick="pickAdminTrxProductSuggest(${i});event.preventDefault();event.stopPropagation()"><div style="flex:1">${esc(name)}</div></div>`).join("");list.style.display="block"}
function hideAdminTrxProductSuggest(){const list=$("adminTrxProductSuggest");if(list){list.style.display="none";list.innerHTML=""}adminTrxProductSuggestItems=[];adminTrxProductSuggestActiveIndex=-1}
function pickAdminTrxProductSuggest(index){adminTrxProductSuggestTouching=false;const name=adminTrxProductSuggestItems[Number(index)],input=$("adminTrxProductInput"),qtyInput=$("adminTrxProductQty");if(!name||!input)return;adminTrxProductSuggestItems=[];adminTrxProductSuggestActiveIndex=-1;hideAdminTrxProductSuggest();const val=adminLiteProductName(name);if(val){input.value=val;renderAdminLiteProductItems()}setTimeout(()=>{if(qtyInput){qtyInput.focus();qtyInput.select()}},0)}
function moveAdminTrxProductSuggestActive(dir){if(!adminTrxProductSuggestItems.length)return;const max=adminTrxProductSuggestItems.length-1;adminTrxProductSuggestActiveIndex+=dir;if(adminTrxProductSuggestActiveIndex<0)adminTrxProductSuggestActiveIndex=max;if(adminTrxProductSuggestActiveIndex>max)adminTrxProductSuggestActiveIndex=0;const list=$("adminTrxProductSuggest");if(!list)return;const items=list.querySelectorAll(".admin-trx-product-suggest-item");items.forEach(el=>el.classList.remove("active"));const active=items[adminTrxProductSuggestActiveIndex];if(active){active.classList.add("active");active.scrollIntoView({block:"nearest"})}}
function adminLiteProductReceiptHtml(items){const rows=(Array.isArray(items)?items:[]).map(x=>String(x||"").trim()).filter(Boolean),safeRows=rows.length?rows:["Transaksi"],sep=receiptLine();return`<div class="tx-product-receipt-list">${safeRows.map(x=>`<div class="tx-product-receipt-row">${esc("> "+x)}</div><div class="tx-product-receipt-sep">${sep}</div>`).join("")}</div>`}
function adminLiteProductHtml(note){const items=adminLiteProductItemsFromText(note,"Transaksi");return items.length===1?esc(items[0]):adminLiteProductReceiptHtml(items)}
function adminLiteProductDetailHtml(note){return adminLiteProductReceiptHtml(receiptProductItems(note))}
function receiptProductItems(note){return adminLiteProductItemsFromText(note,"Transaksi").map(x=>String(x||"").slice(0,32))}
function receiptProductNumbered(note,indent=""){const sep=receiptLine();return receiptProductItems(note).flatMap(x=>[`${indent}> ${x}`,`${indent}${sep}`]).join("\n")}
function receiptSummaryLine(label,value,indent=""){const s=String(label||"-").slice(0,12).padEnd(11," ");return`${indent}${s} : ${String(value??"").trim()}`}
receiptTextForTx=function(t){const kasir=t?.name||userName(t?.user)||state.user?.name||state.user?.username||"-",pay=txPaymentLabel(t);return`ROCKY HIJAB\n${receiptLine()}\nTanggal : ${dateId(String(t?.dateKey||dateKey()).slice(0,10))} ${txTimeLabel(t)}\nKasir   : ${kasir}\nProduk:\n${receiptProductNumbered(t.note)}\n\n${receiptSummaryLine("Total Bayar",rp(t?.amount||0))}\n${receiptSummaryLine("Bayar",pay)}\n${receiptLine()}\nTerima kasih\n\n\n`};
receiptTextForTodayTransactions=function(){const items=[...todayTx()].filter(t=>!isAdminDigitalUnsettled(t)).sort((a,b)=>txTimeMs(a)-txTimeMs(b)),total=items.reduce((s,t)=>s+Number(t.amount||0),0),rows=items.map((t,i)=>`${String(i+1).padStart(2,"0")}. ${txTimeLabel(t)} - ${String(t.name||userName(t.user)||"-")}\n    Produk:\n${receiptProductNumbered(t.note,"    ")}\n${receiptSummaryLine("Total Bayar",rp(t.amount),"    ")}\n${receiptSummaryLine("Bayar",txPaymentLabel(t),"    ")}`).join("\n\n");return`ROCKY HIJAB\nTRANSAKSI HARI INI\n${receiptLine()}\nTanggal : ${dateId(dateKey())}\nAdmin   : ${state.user?.name||state.user?.username||"-"}\nJumlah  : ${items.length} trx\n${receiptLine()}\n${rows}\n${receiptLine()}\n${receiptSummaryLine("TOTAL BAYAR",rp(total))}\n${receiptLine()}\nTerima kasih\n\n\n`};

/* === TRANSAKSI PER TANGGAL & BULAN ROCKY ADMIN === */
const INDO_DAYS = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
const INDO_MONTHS = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const INDO_MONTHS_SHORT = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];

function formatIndoDateLong(dk){
  if(!dk) return "-";
  const parts = String(dk).slice(0,10).split("-").map(Number);
  if(parts.length < 3 || isNaN(parts[0])) return dk;
  const dt = new Date(parts[0], parts[1]-1, parts[2]);
  const dayName = INDO_DAYS[dt.getDay()] || "";
  const monthName = INDO_MONTHS[parts[1]-1] || "";
  return dayName + ", " + parts[2] + " " + monthName + " " + parts[0];
}

function formatIndoDateShort(dk){
  if(!dk) return "-";
  const parts = String(dk).slice(0,10).split("-").map(Number);
  if(parts.length < 3 || isNaN(parts[0])) return dk;
  const monthName = INDO_MONTHS_SHORT[parts[1]-1] || "";
  return parts[2] + " " + monthName + " " + parts[0];
}

function formatIndoMonthYear(mk){
  if(!mk) return "-";
  const parts = String(mk).slice(0,7).split("-").map(Number);
  if(parts.length < 2 || isNaN(parts[0])) return mk;
  const monthName = INDO_MONTHS[parts[1]-1] || "";
  return monthName + " " + parts[0];
}

function findTxById(id){
  const sid = String(id);
  let t = (state.tx||[]).find(x => String(x.id) === sid);
  if(t) return t;
  t = (state.txForDrawerDate||[]).find(x => String(x.id) === sid);
  if(t) return t;
  for(const cacheObj of [state.trxDateCache, state.trxMonthCache, state.trxYearCache, state.trxCustomCache]){
    for(const k in (cacheObj||{})){
      t = (cacheObj[k]||[]).find(x => String(x.id) === sid);
      if(t) return t;
    }
  }
  return null;
}

function syncSavedTxToCaches(savedTx){
  if(!savedTx||!savedTx.id) return;
  const dk = String(savedTx.dateKey||dateKey()).slice(0,10);
  const mk = String(savedTx.monthKey||monthKey()).slice(0,7);
  const yr = mk.slice(0,4);
  const patchBucket = (arr) => {
    if(!Array.isArray(arr)) return;
    const idx = arr.findIndex(x => String(x.id) === String(savedTx.id));
    if(idx >= 0) arr[idx] = {...arr[idx], ...savedTx};
    else arr.unshift(savedTx);
    arr.sort((a,b) => txTimeMs(b) - txTimeMs(a));
  };
  if(String(state.drawerDate||"").slice(0,10) === dk && Array.isArray(state.txForDrawerDate)){
    patchBucket(state.txForDrawerDate);
  }
  patchBucket(state.trxDateCache[dk]);
  patchBucket(state.trxMonthCache[mk]);
  patchBucket(state.trxYearCache[yr]);
  for(const k in (state.trxCustomCache||{})){
    const [s, e] = String(k).split("__");
    if(s && e && dk >= s && dk <= e) patchBucket(state.trxCustomCache[k]);
  }
}

function syncDeletedTxToCaches(id, patch){
  const sid = String(id);
  if(Array.isArray(state.txForDrawerDate)){
    const idx = state.txForDrawerDate.findIndex(x => String(x.id) === sid);
    if(idx >= 0){
      if(patch) state.txForDrawerDate[idx] = {...state.txForDrawerDate[idx], ...patch};
      else state.txForDrawerDate.splice(idx, 1);
    }
  }
  for(const cacheObj of [state.trxDateCache, state.trxMonthCache, state.trxYearCache, state.trxCustomCache]){
    for(const k in (cacheObj||{})){
      const arr = cacheObj[k]||[];
      const idx = arr.findIndex(x => String(x.id) === sid);
      if(idx >= 0){
        if(patch) arr[idx] = {...arr[idx], ...patch};
        else arr.splice(idx, 1);
      }
    }
  }
}

let trxLoadingDate = false;
let trxLoadingMonth = false;
let trxLoadingYear = false;
let trxLoadingCustom = false;

function dedupeMergeById(aRows = [], bRows = []) {
  if (window.SamsungArchive) return window.SamsungArchive.mergeRows(aRows, bRows, 'id');
  const m = new Map();
  [...(aRows || []), ...(bRows || [])].forEach(r => { if (r && r.id != null) m.set(String(r.id), r); });
  return Array.from(m.values());
}

async function loadCashRowsForRange(dateFrom, dateTo) {
  const curMk = currentAdminMonthKeyWib();
  const fromMk = String(dateFrom || '').slice(0, 7);
  const toMk = String(dateTo || '').slice(0, 7);
  const kasArch = getAdminKasArchiveClient();
  const archPromise = (kasArch && fromMk < curMk)
    ? kasArch.fetchRecords('transactions', { dateFrom, dateTo, lockedOnly: true, limit: 25000 }).catch(() => ({ rows: [] }))
    : Promise.resolve({ rows: [] });
  const livePromise = (toMk >= curMk || !kasArch)
    ? (async () => {
        const out = [];
        let from = 0;
        const pageSize = 1000;
        while (out.length < 15000) {
          const { data, error } = await cashDb
            .from("transactions")
            .select("id,date,description,amount,type,category_id,category_name,created_at")
            .eq("owner_id", CASH_FISIK_OWNER_ID)
            .gte("date", dateFrom)
            .lte("date", dateTo)
            .order("id", { ascending: false })
            .range(from, from + pageSize - 1);
          if (error) break;
          if (data && data.length) out.push(...data);
          if (!data || data.length < pageSize) break;
          from += pageSize;
        }
        return out;
      })().catch(() => [])
    : Promise.resolve([]);
  const [archRes, liveRows] = await Promise.all([archPromise, livePromise]);
  const archRows = Array.isArray(archRes?.rows) ? archRes.rows : [];
  let merged = dedupeMergeById(archRows, liveRows);
  if (dateFrom <= dateKey() && dateTo >= dateKey() && Array.isArray(state.cashRows) && state.cashRows.length) {
    merged = dedupeMergeById(merged, state.cashRows.filter(r => {
      const d = String(r?.date || '').slice(0, 10);
      return d >= dateFrom && d <= dateTo;
    }));
  }
  return merged.filter(r => {
    const d = String(r?.date || r?.dateKey || '').slice(0, 10);
    return d >= dateFrom && d <= dateTo;
  });
}

async function loadPeriodExtrasForRange(dateFrom, dateTo) {
  const toRows = (snap) => (snap?.docs || []).map(d => ({ id: d.id, ...d.data() }));
  const [closingSnap, manualSnap, attSnap, dwSnap, cashRows] = await Promise.all([
    getDocs(query(collection(db, "closings"), where("dateKey", ">=", dateFrom), where("dateKey", "<=", dateTo), limit(4000))).catch(() => ({ docs: [] })),
    getDocs(query(collection(db, "manualBonuses"), where("dateKey", ">=", dateFrom), where("dateKey", "<=", dateTo), limit(6000))).catch(() => ({ docs: [] })),
    getDocs(query(collection(db, "attendance"), where("dateKey", ">=", dateFrom), where("dateKey", "<=", dateTo), limit(6000))).catch(() => ({ docs: [] })),
    getDocs(query(collection(db, "drawer_withdrawals"), where("dateKey", ">=", dateFrom), where("dateKey", "<=", dateTo), limit(4000))).catch(() => ({ docs: [] })),
    loadCashRowsForRange(dateFrom, dateTo).catch(() => [])
  ]);

  let closings = toRows(closingSnap).filter(r => isRealClosingDoc(r) && !isDeleted(r));
  let manualBonuses = toRows(manualSnap).filter(r => !isDeleted(r));
  let attendance = toRows(attSnap).filter(r => !isDeleted(r) && !isTrialRecord(r));
  let drawerWithdrawals = toRows(dwSnap).filter(r => !isDeleted(r));

  const today = dateKey();
  if (dateFrom <= today && dateTo >= today) {
    const inRange = (r) => {
      const dk = extractDateKey(r);
      return dk >= dateFrom && dk <= dateTo;
    };
    closings = dedupeMergeById(closings, (state.closing || []).filter(r => isRealClosingDoc(r) && !isDeleted(r) && inRange(r)));
    manualBonuses = dedupeMergeById(manualBonuses, (state.manual || []).filter(r => !isDeleted(r) && inRange(r)));
    attendance = dedupeMergeById(attendance, (state.att || []).filter(r => !isDeleted(r) && !isTrialRecord(r) && inRange(r)));
    drawerWithdrawals = dedupeMergeById(drawerWithdrawals, (state.drawerWithdrawals || []).filter(r => !isDeleted(r) && inRange(r)));
  }

  return { closings, manualBonuses, attendance, drawerWithdrawals, cashRows };
}

window.fetchAndShowTrxDate = async function(dk, force=false){
  if(!dk) dk = state.trxSelectedDate || dateKey();
  state.trxVisibleListLimit = 80;
  trxLoadingDate = true;
  render();
  try{
    await loadTrxForDate(dk, force);
    state.trxDateLoaded[dk] = true;
  }catch(e){
    toast("Gagal memuat transaksi: " + (e.message||e), true);
  }finally{
    trxLoadingDate = false;
    render();
  }
};

window.fetchAndShowTrxMonth = async function(mk, force=false){
  if(!mk) mk = state.trxSelectedMonth || monthKey();
  state.trxVisibleListLimit = 80;
  trxLoadingMonth = true;
  render();
  try{
    await loadTrxForMonth(mk, force);
    state.trxMonthLoaded[mk] = true;
  }catch(e){
    toast("Gagal memuat rekap bulanan: " + (e.message||e), true);
  }finally{
    trxLoadingMonth = false;
    render();
  }
};

window.fetchAndShowTrxYear = async function(yr, force=false){
  const cleanYr = String(yr || state.trxSelectedYear || monthKey().slice(0,4)).slice(0,4);
  if(!/^\d{4}$/.test(cleanYr)) return toast("Tahun tidak valid", true);
  state.trxSelectedYear = cleanYr;
  state.trxVisibleListLimit = 80;
  trxLoadingYear = true;
  render();
  try{
    await loadTrxForYear(cleanYr, force);
    state.trxYearLoaded[cleanYr] = true;
  }catch(e){
    toast("Gagal memuat laporan tahunan: " + (e.message||e), true);
  }finally{
    trxLoadingYear = false;
    render();
  }
};

window.fetchAndShowTrxCustom = async function(force=true){
  let s = String(state.trxCustomStart || `${monthKey()}-01`).slice(0,10);
  let e = String(state.trxCustomEnd || dateKey()).slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e)){
    return toast("Pilih tanggal awal & akhir yang valid", true);
  }
  if(s > e){ [s, e] = [e, s]; state.trxCustomStart = s; state.trxCustomEnd = e; }
  state.trxVisibleListLimit = 80;
  trxLoadingCustom = true;
  render();
  try{
    await loadTrxForCustomRange(s, e, force);
    state.trxCustomLoaded[`${s}__${e}`] = true;
  }catch(err){
    toast("Gagal memuat laporan custom: " + (err.message||err), true);
  }finally{
    trxLoadingCustom = false;
    render();
  }
};

async function loadTrxForDate(dk, force=false){
  if(!dk) dk = dateKey();
  if(!force && state.trxDateCache[dk] && state.trxDateExtrasCache[dk]) return state.trxDateCache[dk];
  setBusy(true);
  try{
    const q = query(collection(db, "transactions"), where("dateKey", "==", dk), limit(2500));
    const [snap, extras] = await Promise.all([
      getDocs(q),
      loadPeriodExtrasForRange(dk, dk)
    ]);
    const rows = [];
    snap.forEach(docSnap => {
      const d = { id: docSnap.id, ...docSnap.data() };
      if(!isDeleted(d) && !isTrialRecord(d)) rows.push(d);
    });
    if(dk === dateKey()){
      const map = new Map();
      rows.forEach(r => map.set(String(r.id), r));
      (todayTx()||[]).forEach(r => map.set(String(r.id), r));
      rows.length = 0;
      map.forEach(v => rows.push(v));
    }
    rows.sort((a,b) => txTimeMs(b) - txTimeMs(a));
    state.trxDateCache[dk] = rows;
    state.trxDateExtrasCache[dk] = extras;
    state.trxDateLoaded[dk] = true;
    return rows;
  }catch(e){
    console.error("loadTrxForDate error", e);
    toast("Gagal memuat transaksi: " + (e.message||e), true);
    return state.trxDateCache[dk] || [];
  }finally{
    setBusy(false);
  }
}
window.loadTrxForDate = loadTrxForDate;

async function loadTrxForMonth(mk, force=false){
  if(!mk) mk = monthKey();
  if(!force && state.trxMonthCache[mk] && state.trxMonthExtrasCache[mk]) return state.trxMonthCache[mk];
  setBusy(true);
  try{
    const q = query(collection(db, "transactions"), where("monthKey", "==", mk), limit(4000));
    const [snap, extras] = await Promise.all([
      getDocs(q),
      loadPeriodExtrasForRange(`${mk}-01`, `${mk}-31`)
    ]);
    const rows = [];
    snap.forEach(docSnap => {
      const d = { id: docSnap.id, ...docSnap.data() };
      if(!isDeleted(d) && !isTrialRecord(d)) rows.push(d);
    });
    if(mk === monthKey()){
      const localToday = (visibleTx()||[]).filter(t => (t.monthKey || extractDateKey(t).slice(0,7)) === mk);
      const map = new Map();
      rows.forEach(r => map.set(String(r.id), r));
      localToday.forEach(r => map.set(String(r.id), r));
      rows.length = 0;
      map.forEach(v => rows.push(v));
    }
    rows.sort((a,b) => txTimeMs(b) - txTimeMs(a));
    state.trxMonthCache[mk] = rows;
    state.trxMonthExtrasCache[mk] = extras;
    state.trxMonthLoaded[mk] = true;
    const byDate = {};
    rows.forEach(r => {
      const dk = extractDateKey(r);
      if(dk){
        if(!byDate[dk]) byDate[dk] = [];
        byDate[dk].push(r);
      }
    });
    for(const d in byDate){
      state.trxDateCache[d] = byDate[d];
      state.trxDateLoaded[d] = true;
    }
    return rows;
  }catch(e){
    console.error("loadTrxForMonth error", e);
    toast("Gagal memuat transaksi bulanan: " + (e.message||e), true);
    return state.trxMonthCache[mk] || [];
  }finally{
    setBusy(false);
  }
}
window.loadTrxForMonth = loadTrxForMonth;

async function loadTrxForRange(dateFrom, dateTo, cacheKey, txCache, loadedMap, extrasCache, force=false){
  if(!force && txCache[cacheKey] && extrasCache[cacheKey]) return txCache[cacheKey];
  setBusy(true);
  try{
    const q = query(
      collection(db, "transactions"),
      where("dateKey", ">=", dateFrom),
      where("dateKey", "<=", dateTo),
      limit(25000)
    );
    const [snap, extras] = await Promise.all([
      getDocs(q),
      loadPeriodExtrasForRange(dateFrom, dateTo)
    ]);
    const rows = [];
    snap.forEach(docSnap => {
      const d = { id: docSnap.id, ...docSnap.data() };
      if(!isDeleted(d) && !isTrialRecord(d)) rows.push(d);
    });
    if(dateFrom <= dateKey() && dateTo >= dateKey()){
      const localRows = (visibleTx()||[]).filter(t => {
        const dk = extractDateKey(t);
        return dk >= dateFrom && dk <= dateTo;
      });
      const map = new Map();
      rows.forEach(r => map.set(String(r.id), r));
      localRows.forEach(r => map.set(String(r.id), r));
      rows.length = 0;
      map.forEach(v => rows.push(v));
    }
    rows.sort((a,b) => txTimeMs(b) - txTimeMs(a));
    txCache[cacheKey] = rows;
    extrasCache[cacheKey] = extras;
    loadedMap[cacheKey] = true;
    return rows;
  }catch(e){
    console.error("loadTrxForRange error", e);
    toast("Gagal memuat transaksi periode: " + (e.message||e), true);
    return txCache[cacheKey] || [];
  }finally{
    setBusy(false);
  }
}

async function loadTrxForYear(yr, force=false){
  const y = String(yr || monthKey().slice(0,4)).slice(0,4);
  return loadTrxForRange(`${y}-01-01`, `${y}-12-31`, y, state.trxYearCache, state.trxYearLoaded, state.trxYearExtrasCache, force);
}
window.loadTrxForYear = loadTrxForYear;

async function loadTrxForCustomRange(startDk, endDk, force=false){
  let s = String(startDk || `${monthKey()}-01`).slice(0,10);
  let e = String(endDk || dateKey()).slice(0,10);
  if(s > e) [s, e] = [e, s];
  return loadTrxForRange(s, e, `${s}__${e}`, state.trxCustomCache, state.trxCustomLoaded, state.trxCustomExtrasCache, force);
}
window.loadTrxForCustomRange = loadTrxForCustomRange;

function filterTrxList(list){
  return (list||[]).filter(t => {
    if(isDeleted(t) || isTrialRecord(t)) return false;
    if(state.trxUserFilter && state.trxUserFilter !== "all"){
      if(cleanUser(t.user) !== cleanUser(state.trxUserFilter)) return false;
    }
    if(state.trxPaymentFilter && state.trxPaymentFilter !== "all"){
      const pay = String(t.paymentMethod||"").toLowerCase();
      const isQris = pay.includes("qris") || pay.includes("transfer") || t.isNonCashPayment === true;
      if(state.trxPaymentFilter === "cash" && isQris) return false;
      if(state.trxPaymentFilter === "qris_transfer" && !isQris) return false;
    }
    return true;
  });
}

function getActiveTrxDateList(){
  const dk = state.trxSelectedDate || dateKey();
  return filterTrxList(state.trxDateCache[dk] || []);
}

function getActiveTrxMonthList(){
  const mk = state.trxSelectedMonth || monthKey();
  return filterTrxList(state.trxMonthCache[mk] || []);
}

function getActiveTrxYearList(){
  const yr = String(state.trxSelectedYear || monthKey().slice(0,4)).slice(0,4);
  return filterTrxList(state.trxYearCache[yr] || []);
}

function getCustomRangeKey(){
  let s = String(state.trxCustomStart || `${monthKey()}-01`).slice(0,10);
  let e = String(state.trxCustomEnd || dateKey()).slice(0,10);
  if(s > e) [s, e] = [e, s];
  return `${s}__${e}`;
}

function getActiveTrxCustomList(){
  return filterTrxList(state.trxCustomCache[getCustomRangeKey()] || []);
}

function openAdminLiteTxDetail(id){
  const t = findTxById(id);
  if(!t) return toast("Transaksi tidak ditemukan", true);
  const name = String(t.name||userName(t.user)||"-"),
        isZid = isAdminZidStoreTx(t),
        isAkrab = isAdminZidStoreAkrabTx(t),
        isPpob = isAdminPpobTx(t),
        isDigital = isPpob || isZid,
        items = receiptProductItems(t.note),
        pay = isAkrab ? "ZidStore Akrab" : (isZid ? "ZidStore PPOB" : (isPpob ? "PPOB" : txPaymentLabel(t))),
        dateStr = formatIndoDateLong(extractDateKey(t));
  const stDigital = isDigital ? getAdminDigitalStatus(t) : "";
  const stColor = stDigital === "Sukses" ? "#059669" : (stDigital === "Gagal" ? "#dc2626" : "#d97706");
  const detailContent = isDigital
    ? '<div class="tiny" style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><span>Detail ' + (isZid ? 'ZidStore' : 'PPOB Digiflazz') + '</span>' + adminDigitalStatusChip(t) + '</div>' +
      '<div style="font-size:13.5px;font-weight:800;color:var(--text-main);margin-top:4px">' + esc(String(t.product_name || t.note || "Produk Digital").replace(/^\[(PPOB|ZIDSTORE|AKRAB)\]\s*/i, "")) + '</div>' +
      '<div class="meta" style="margin-top:4px">No Tujuan: <b>' + esc(t.customer_no || "-") + '</b></div>' +
      '<div class="meta" style="margin-top:2px">Status Pusat: <b style="color:' + stColor + '">' + esc(stDigital) + '</b>' + (stDigital !== "Sukses" ? ' <span style="font-size:10px;color:#b45309;">(Belum masuk omset/laci)</span>' : '') + '</div>' +
      '<div class="meta" style="margin-top:2px">SN / Token: <b style="color:#059669;word-break:break-all">' + esc(t.sn || "-") + '</b></div>' +
      (t.message ? '<div class="meta" style="margin-top:2px">Info Server: <b>' + esc(t.message) + '</b></div>' : '') +
      (stDigital !== "Sukses" ? '<div style="margin-top:10px"><button type="button" class="btn primary full" style="background:' + (isZid ? '#4f46e5' : '#059669') + '" onclick="checkAdminDigitalOrderStatus(\'' + esc(t.id) + '\')"><i class="fas fa-rotate"></i> Cek Status / SN ' + (isZid ? 'ZidStore' : 'Digiflazz') + '</button></div>' : '')
    : '<div class="tiny">Daftar Barang</div>' + adminLiteProductDetailHtml(t.note||"Transaksi");
  const body = '<div class="card pad mb" style="box-shadow:none">' +
    '<div class="tiny">Total Bayar</div>' +
    '<div class="amt num">' + rp(t.amount) + '</div>' +
    '<div class="meta" style="margin-top:6px">' + esc(name) + ' - ' + txTimeLabel(t) + ' (' + dateStr + ') - ' + esc(pay) + '</div>' +
  '</div>' +
  '<div class="card pad" style="box-shadow:none">' + detailContent + '</div>';
  const footer = '<button class="btn full" onclick="closeDynamicSheet(\'adminLiteTxDetailModal\')"><i class="fas fa-arrow-left"></i> Kembali</button>';
  openDynamicSheet("adminLiteTxDetailModal", "Detail Transaksi", name + " - " + txTimeLabel(t) + (isDigital ? " - " + pay : " - " + items.length + " item"), body, footer);
}
window.openAdminLiteTxDetail = openAdminLiteTxDetail;

function getAdminTxTotalQty(note){
  const noteLines = String(note||"").split("\n").map(x=>x.trim()).filter(Boolean);
  let totalQty = 0;
  if(noteLines.length > 0 && noteLines[0] !== "Transaksi" && noteLines[0] !== "-"){
    for(const item of noteLines){
      const lower = item.toLowerCase();
      if(lower.includes(" qty ")){
        const q = parseInt(lower.split(" qty ")[1], 10);
        totalQty += isNaN(q) ? 1 : q;
      } else {
        totalQty += 1;
      }
    }
  }
  return totalQty;
}

renderTxList = function(list, withActions=true){
  if(!list.length) return '<div class="empty">Belum ada transaksi</div>';
  return '<div class="list">' + list.map(t=>{
    const isZid = isAdminZidStoreTx(t);
    const isPpob = isAdminPpobTx(t);
    const isDigital = isPpob || isZid;
    const awaitingPay = isAdminDigitalAwaitingPay(t);
    const unsettled = isAdminDigitalUnsettled(t);
    const stDig = isDigital ? getAdminDigitalStatus(t) : "";
    const isQrisCard = txPaymentMethod(t) === "qris_transfer";
    const datePrefix = state.page === "rekapTrx" && t.dateKey ? formatIndoDateShort(extractDateKey(t)) + ' ' : '';
    const ppobProdName = isDigital ? String(t.product_name || t.note || "Produk Digital").replace(/^\[(PPOB|ZIDSTORE|AKRAB)\]\s*/i, "").trim() : "";
    const amtStyle = unsettled ? 'text-decoration:line-through;opacity:0.6;' : '';
    const borderStyle = isTxAfterLatestWithdrawal(t) ? 'border:1.5px solid #18181b !important;' : '';

    const provTag = 'PPOB';
    const provBg = '#2563eb';
    const provBadge = '<span class="chip" style="background:' + provBg + ';color:#fff;border:none;padding:1px 6px;font-size:9px;font-weight:800;line-height:1.35;border-radius:999px;letter-spacing:0;flex-shrink:0;">' + provTag + '</span>';
    const chLower = String(t.paymentChannel || '').toLowerCase();
    const pmLower = String(t.paymentMethod || '').toLowerCase();
    const payShort = (chLower === 'qris_barcode' || t.qrisOrderId) ? 'QRIS' : ((chLower === 'edc' || pmLower === 'transfer') ? 'EDC' : 'Tunai');
    const digStatusText = awaitingPay ? 'BELUM BAYAR' : stDig.toUpperCase();
    const digStatusColor = isQrisCard
      ? '#fef08a'
      : (awaitingPay || stDig === "Pending" ? '#d97706' : (stDig === "Gagal" ? '#dc2626' : '#16a34a'));

    const nameHtml = isDigital
      ? '<div class="name" onclick="openAdminLiteTxDetail(\'' + esc(t.id) + '\')" style="font-size:13px;display:flex;align-items:center;gap:5px;min-width:0;cursor:pointer;" title="' + esc(ppobProdName) + '"><span style="flex-shrink:0;">' + esc(t.name||userName(t.user)) + '</span>' + provBadge + '<span style="font-weight:600;font-size:11.5px;opacity:0.82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;">' + esc(ppobProdName) + '</span></div>'
      : '<div class="name" style="font-size:13px">' + esc(t.name||userName(t.user)) + '</div>';

    const metaHtml = isDigital
      ? '<div class="meta" onclick="openAdminLiteTxDetail(\'' + esc(t.id) + '\')" style="font-size:11px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;">' + datePrefix + txTimeLabel(t) + ' - ' + payShort + ' - <b style="color:' + digStatusColor + ';">' + digStatusText + '</b></div>'
      : '<div class="meta" style="font-size:11px;margin-top:2px">' + datePrefix + txTimeLabel(t) + ' - ' + receiptProductItems(t.note).length + ' item - ' + txPaymentLabel(t) + '</div>';

    const detailBtnHtml = isDigital
      ? (stDig === "Pending"
        ? '<button class="btn amber" style="min-height:32px;padding:0 7px;font-size:11px;border-radius:9px" onclick="checkAdminDigitalOrderStatus(\'' + esc(t.id) + '\')" title="Cek Status"><i class="fas fa-rotate"></i></button>'
        : '<button class="btn" style="min-height:32px;padding:0 7px;font-size:12px;border-radius:9px" onclick="openAdminLiteTxDetail(\'' + esc(t.id) + '\')" title="Detail"><i class="fas fa-list"></i></button>')
      : '<button class="btn" style="min-height:32px;padding:0 7px;font-size:12px;border-radius:9px" onclick="openAdminLiteTxDetail(\'' + esc(t.id) + '\')" title="Detail">' + (()=>{const tq=getAdminTxTotalQty(t.note);return tq>0?('<span style="font-weight:900;font-size:12.5px">' + tq + '</span>'):'<i class="fas fa-list"></i>'})() + '</button>';

    const printBtnHtml = (!isDigital || (stDig === "Sukses" && !awaitingPay))
      ? '<button class="btn green" style="min-height:32px;padding:0 7px;font-size:12px;border-radius:9px" onclick="printReceiptFromTx(\'' + esc(t.id) + '\')" title="Cetak"><i class="fas fa-print"></i></button>'
      : '';

    const actionsHtml = withActions
      ? ('<div class="amt num" style="font-size:13px;font-weight:800;white-space:nowrap;min-width:0;' + amtStyle + '">' + rp(t.amount) + '</div><div class="tx-row-actions" style="display:flex;align-items:center;gap:4px;flex-shrink:0">' + detailBtnHtml + printBtnHtml + '<button class="btn" style="min-height:32px;padding:0 7px;font-size:12px;border-radius:9px" onclick="editTransaction(\'' + esc(t.id) + '\')" title="Edit"><i class="fas fa-pen"></i></button><button class="btn red" style="min-height:32px;padding:0 7px;font-size:12px;border-radius:9px" onclick="deleteTransaction(\'' + esc(t.id) + '\')" title="Hapus"><i class="fas fa-trash"></i></button></div>')
      : ('<div class="amt num" style="font-size:13.5px;font-weight:800;white-space:nowrap;' + amtStyle + '">' + rp(t.amount) + '</div>');

    return '<div class="item tx-row-card ' + (isQrisCard ? "item-qris" : "") + '" style="align-items:center;padding:11px 12px;' + borderStyle + '"><div class="ico" style="width:28px;height:28px;flex:0 0 28px;font-size:16px;border-radius:0"><i class="fas fa-receipt"></i></div><div class="grow" style="min-width:0">' + nameHtml + metaHtml + '</div><div style="display:flex;align-items:center;gap:6px;flex-shrink:0">' + actionsHtml + '</div></div>';
  }).join("") + '</div>';
};

window.printReceiptFromTx = function(id){
  const t = findTxById(id);
  if(!t) return toast("Transaksi tidak ditemukan", true);
  const isDig = isAdminPpobTx(t) || isAdminZidStoreTx(t);
  if (isDig && getAdminDigitalStatus(t) === "Gagal") {
    return toast("Transaksi digital GAGAL — tidak dapat dicetak sebagai struk berhasil", true);
  }
  const text = isDig ? receiptTextForPpob(t) : receiptTextForTx(t);
  openReceiptPreview(text, "Struk - " + dateId(extractDateKey(t)));
};

function receiptTextForDateTransactions(list, dk){
  const items = [...list].filter(t => !isAdminDigitalUnsettled(t)).sort((a,b)=>txTimeMs(a)-txTimeMs(b));
  const total = items.reduce((s,t)=>s+Number(t.amount||0),0);
  const totalCash = items.reduce((s,t)=>{
    const isQ = txPaymentMethod(t)==="qris_transfer" || t.isNonCashPayment===true;
    return s + (isQ ? 0 : Number(t.amount||0));
  }, 0);
  const totalQris = total - totalCash;
  const totalQty = items.reduce((s,t)=>s+getAdminTxTotalQty(t.note), 0);
  const rows = items.map((t,i)=>String(i+1).padStart(2,"0") + ". " + txTimeLabel(t) + " - " + String(t.name||userName(t.user)||"-") + "\n    Produk:\n" + receiptProductNumbered(t.note,"    ") + "\n" + receiptSummaryLine("Total Bayar",rp(t.amount),"    ") + "\n" + receiptSummaryLine("Bayar",txPaymentLabel(t),"    ")).join("\n\n");
  return "ROCKY HIJAB\nTRANSAKSI " + formatIndoDateShort(dk).toUpperCase() + "\n" + receiptLine() + "\nTanggal : " + dateId(dk) + "\nAdmin   : " + (state.user?.name||state.user?.username||"-") + "\nJumlah  : " + items.length + " trx (" + totalQty + " pcs)\n" + receiptLine() + "\n" + rows + "\n" + receiptLine() + "\n" + receiptSummaryLine("TOTAL CASH",rp(totalCash)) + "\n" + receiptSummaryLine("TOTAL QRIS",rp(totalQris)) + "\n" + receiptLine() + "\n" + receiptSummaryLine("TOTAL",rp(total)) + "\n" + receiptLine() + "\nTerima kasih\n\n\n";
}

window.printFilteredDateTransactions = function(){
  const list = getActiveTrxDateList();
  if(!list.length) return toast("Tidak ada transaksi untuk dicetak", true);
  openReceiptPreview(receiptTextForDateTransactions(list, state.trxSelectedDate||dateKey()), "Struk Trx - " + (state.trxSelectedDate||dateKey()));
};

window.printTodayTransactions = function(){
  const dk = (typeof activeTrxPageDateKey === "function") ? activeTrxPageDateKey() : dateKey();
  const baseList = (typeof activeTrxPageList === "function") ? activeTrxPageList() : todayTx();
  const items = [...baseList].sort((a,b)=>txTimeMs(a)-txTimeMs(b));
  if(!items.length) return toast(dk === dateKey() ? "Belum ada transaksi hari ini" : ("Belum ada transaksi tanggal " + formatIndoDateShort(dk)), true);
  if(dk === dateKey()){
    openReceiptPreview(receiptTextForTodayTransactions(), "Struk Transaksi Hari Ini");
  } else {
    openReceiptPreview(receiptTextForDateTransactions(items, dk), "Struk Trx - " + dk);
  }
};

function receiptTextForMonthSummary(monthList, mk){
  const settled = monthList.filter(t => !isAdminDigitalUnsettled(t));
  const total = settled.reduce((s,t)=>s+Number(t.amount||0),0);
  const totalCash = settled.reduce((s,t)=>{
    const isQ = txPaymentMethod(t)==="qris_transfer" || t.isNonCashPayment===true;
    return s + (isQ ? 0 : Number(t.amount||0));
  }, 0);
  const totalQris = total - totalCash;
  const totalQty = settled.reduce((s,t)=>s+getAdminTxTotalQty(t.note), 0);
  
  const dayMap = {};
  settled.forEach(t => {
    const dk = extractDateKey(t);
    if(!dayMap[dk]) dayMap[dk] = { dateKey: dk, total: 0, count: 0, qty: 0, cash: 0, qris: 0 };
    const amt = Number(t.amount||0);
    const isQ = txPaymentMethod(t)==="qris_transfer" || t.isNonCashPayment===true;
    dayMap[dk].total += amt;
    dayMap[dk].count += 1;
    dayMap[dk].qty += getAdminTxTotalQty(t.note);
    if(isQ) dayMap[dk].qris += amt;
    else dayMap[dk].cash += amt;
  });
  const days = Object.values(dayMap).sort((a,b)=>b.dateKey.localeCompare(a.dateKey));
  const dayRows = days.map(d => d.dateKey.slice(8,10) + " " + formatIndoDateShort(d.dateKey).slice(3,6) + " : " + String(d.count).padStart(2) + " trx | " + rp(d.total)).join("\n");
  
  return "ROCKY HIJAB\nREKAP BULANAN\n" + formatIndoMonthYear(mk).toUpperCase() + "\n" + receiptLine() + "\nPeriode : " + formatIndoMonthYear(mk) + "\nAdmin   : " + (state.user?.name||state.user?.username||"-") + "\nHari Aktif: " + days.length + " hari\nJumlah  : " + monthList.length + " trx (" + totalQty + " pcs)\n" + receiptLine() + "\nRINCIAN HARIAN:\n" + dayRows + "\n" + receiptLine() + "\n" + receiptSummaryLine("TOTAL CASH",rp(totalCash)) + "\n" + receiptSummaryLine("TOTAL QRIS",rp(totalQris)) + "\n" + receiptLine() + "\n" + receiptSummaryLine("TOTAL OMZET",rp(total)) + "\n" + receiptLine() + "\nTerima kasih\n\n\n";
}

window.printFilteredMonthSummary = function(){
  const list = getActiveTrxMonthList();
  if(!list.length) return toast("Tidak ada data transaksi untuk dicetak", true);
  openReceiptPreview(receiptTextForMonthSummary(list, state.trxSelectedMonth||monthKey()), "Rekap Bulanan - " + (state.trxSelectedMonth||monthKey()));
};

function computeTrxPeriodMetrics(filteredTxList, extras = {}, userFilter = state.trxUserFilter){
  const settled = (filteredTxList || []).filter(t => !isAdminDigitalUnsettled(t));
  const totalOmzet = settled.reduce((s,t) => s + Number(t.amount||0), 0);
  const totalCash = settled.reduce((s,t) => {
    const isQ = txPaymentMethod(t) === "qris_transfer" || t.isNonCashPayment === true;
    return s + (isQ ? 0 : Number(t.amount||0));
  }, 0);
  const totalQris = totalOmzet - totalCash;
  const totalQty = settled.reduce((s,t) => s + getAdminTxTotalQty(t.note), 0);

  const ppobList = settled.filter(t => isAdminPpobTx(t));
  const ppob = {
    count: ppobList.length,
    omset: ppobList.reduce((s,t) => s + Number(t.amount||t.price_sell||0), 0),
    modal: ppobList.reduce((s,t) => s + Number(t.price_modal||0), 0),
    profit: ppobList.reduce((s,t) => s + Number(t.profit||Math.max(0, (t.amount||t.price_sell||0) - (t.price_modal||0))), 0),
  };

  const zidList = settled.filter(t => isAdminZidStoreTx(t));
  const zid = {
    count: zidList.length,
    omset: zidList.reduce((s,t) => s + Number(t.amount||t.price_sell||0), 0),
    modal: zidList.reduce((s,t) => s + Number(t.price_modal||0), 0),
    profit: zidList.reduce((s,t) => s + Number(t.profit||Math.max(0, (t.amount||t.price_sell||0) - (t.price_modal||0))), 0),
  };

  const selectedU = (userFilter && userFilter !== "all") ? cleanUser(userFilter) : "";
  const closingsAll = (extras.closings || []).filter(c => isRealClosingDoc(c) && !isDeleted(c) && c.closed === true && c.canceled !== true);
  const manualsAll = (extras.manualBonuses || []).filter(b => !isDeleted(b) && !isTrialRecord(b));
  const attAll = (extras.attendance || []).filter(a => !isDeleted(a) && !isTrialRecord(a));
  const dwAll = (extras.drawerWithdrawals || []).filter(w => !isDeleted(w));
  const cashAll = extras.cashRows || [];

  const staffMeta = new Map();
  const ensureStaff = (rawU) => {
    const uname = cleanUser(rawU);
    if(!uname) return null;
    const uObj = userBy(uname);
    if(uObj && String(uObj.role || "").toLowerCase() === "admin") return null;
    if(!staffMeta.has(uname)){
      staffMeta.set(uname, {
        username: uname,
        name: uObj?.name || uname,
        role: uObj?.role || "staff",
        isDailyUser: Boolean(uObj && isDaily(uObj)),
        omzet: 0,
        trxCount: 0,
        qty: 0,
        hadirDates: new Set(),
        bonusTrx: 0,
        gajiHarian: 0,
        bonusClosing: 0,
        bonusManual: 0,
        bonusTarget: 0,
        bonusManualAdd: 0,
        bonusManualSub: 0,
        diambil: 0,
        totalBonus: 0,
        sisaBonus: 0,
      });
    }
    return staffMeta.get(uname);
  };

  if(!selectedU){
    realActiveUsers().filter(u => String(u.role||"").toLowerCase() !== "admin").forEach(u => ensureStaff(u.username));
  } else {
    ensureStaff(selectedU);
  }

  const dayMap = {};
  const monthMap = {};
  const ensureDay = (dk) => {
    if(!dayMap[dk]) dayMap[dk] = { dateKey: dk, total: 0, count: 0, qty: 0, cash: 0, qris: 0, bonusTrx: 0, opsTotal: 0 };
    return dayMap[dk];
  };
  const ensureMonth = (mk) => {
    if(!monthMap[mk]) monthMap[mk] = { monthKey: mk, total: 0, count: 0, qty: 0, cash: 0, qris: 0, ppobProfit: 0, bonusTotal: 0, diambil: 0, opsTotal: 0, closingCount: 0, days: new Set() };
    return monthMap[mk];
  };

  settled.forEach(t => {
    const dk = extractDateKey(t);
    const mk = dk ? dk.slice(0, 7) : "";
    const amt = Number(t.amount || 0);
    const isQ = txPaymentMethod(t) === "qris_transfer" || t.isNonCashPayment === true;
    const qty = getAdminTxTotalQty(t.note);
    const bAmt = txBonusAmount(t);

    if(dk){
      const d = ensureDay(dk);
      d.total += amt; d.count += 1; d.qty += qty; d.bonusTrx += bAmt;
      if(isQ) d.qris += amt; else d.cash += amt;
    }
    if(mk){
      const m = ensureMonth(mk);
      m.total += amt; m.count += 1; m.qty += qty; m.bonusTotal += bAmt;
      if(dk) m.days.add(dk);
      if(isQ) m.qris += amt; else m.cash += amt;
      if(isAdminPpobTx(t) || isAdminZidStoreTx(t)){
        m.ppobProfit += Number(t.profit || Math.max(0, (t.amount||t.price_sell||0) - (t.price_modal||0)));
      }
    }

    const row = ensureStaff(t.user || t.username || t.createdBy);
    if(row){
      row.omzet += amt;
      row.trxCount += 1;
      row.qty += qty;
      if(txIsDaily(t)) row.gajiHarian += bAmt;
      else row.bonusTrx += bAmt;
    }
  });

  // Collect any non-admin usernames appearing in closings / manuals / attendance when All selected
  if(!selectedU){
    closingsAll.forEach(c => {
      if(c.user) ensureStaff(c.user);
      Object.keys(c.bonusByUser || {}).forEach(k => ensureStaff(k));
    });
    manualsAll.forEach(b => ensureStaff(b.user || b.username));
    attAll.forEach(a => ensureStaff(a.user || a.username));
  }

  let closingCount = 0;
  closingsAll.forEach(c => {
    const dk = extractDateKey(c);
    const mk = dk ? dk.slice(0, 7) : "";
    let countedForFilter = !selectedU;
    let cBonusSum = 0;
    for(const [uname, row] of staffMeta.entries()){
      if(row.isDailyUser) continue;
      const val = closingBonusStoredValueForUser(c, uname);
      if(val > 0 || (selectedU && cleanUser(c.user) === uname) || (selectedU && c.scope === "global" && !isClosingCanceledForUser(c, uname))){
        countedForFilter = true;
      }
      row.bonusClosing += val;
      cBonusSum += val;
    }
    if(countedForFilter){
      closingCount += 1;
      if(mk){
        const m = ensureMonth(mk);
        m.closingCount += 1;
        m.bonusTotal += cBonusSum;
      }
    }
  });

  attAll.forEach(a => {
    const uname = cleanUser(a.user || a.username);
    if(selectedU && uname !== selectedU) return;
    const dk = extractDateKey(a);
    const row = ensureStaff(uname);
    if(row && dk) row.hadirDates.add(dk);
  });

  manualsAll.forEach(b => {
    const uname = cleanUser(b.user || b.username);
    if(selectedU && uname !== selectedU) return;
    const row = ensureStaff(uname);
    const dk = extractDateKey(b);
    const mk = dk ? dk.slice(0, 7) : "";
    if(isBonusWithdrawalRow(b)){
      const st = String(b.status || "").toLowerCase();
      if(st === "approved" || st === "success" || (!st && b.source === BONUS_WITHDRAWAL_TYPE)){
        const wdAmt = bonusWithdrawalAmount(b);
        if(row) row.diambil += wdAmt;
        if(mk) ensureMonth(mk).diambil += wdAmt;
      }
    } else {
      const amt = Number(b.amount || 0);
      if(row){
        row.bonusManual += amt;
        if(isTargetAutoBonusRow(b)) row.bonusTarget += amt;
        else if(amt >= 0) row.bonusManualAdd += amt;
        else row.bonusManualSub += Math.abs(amt);
      }
      if(mk) ensureMonth(mk).bonusTotal += amt;
    }
  });

  const staffRows = Array.from(staffMeta.values()).map(r => {
    const totalBonus = moneyValue(r.bonusTrx + r.gajiHarian + r.bonusClosing + r.bonusManual);
    const diambil = moneyValue(r.diambil);
    const sisaBonus = Math.max(0, moneyValue(totalBonus - diambil));
    return {
      ...r,
      hadirDays: r.hadirDates.size,
      totalBonus,
      diambil,
      sisaBonus,
    };
  }).filter(r => selectedU ? true : (r.omzet > 0 || r.trxCount > 0 || r.totalBonus !== 0 || r.diambil > 0 || r.hadirDays > 0))
    .sort((a,b) => b.omzet - a.omzet || b.totalBonus - a.totalBonus || String(a.name).localeCompare(String(b.name)));

  const bonusTrx = staffRows.reduce((s,r) => s + r.bonusTrx, 0);
  const gajiHarian = staffRows.reduce((s,r) => s + r.gajiHarian, 0);
  const bonusClosing = staffRows.reduce((s,r) => s + r.bonusClosing, 0);
  const bonusManual = staffRows.reduce((s,r) => s + r.bonusManual, 0);
  const bonusTarget = staffRows.reduce((s,r) => s + r.bonusTarget, 0);
  const bonusManualPure = bonusManual - bonusTarget;
  const totalBonusHak = staffRows.reduce((s,r) => s + r.totalBonus, 0);
  const bonusDiambil = staffRows.reduce((s,r) => s + r.diambil, 0);
  const sisaBonus = Math.max(0, totalBonusHak - bonusDiambil);
  const hadirCount = staffRows.reduce((s,r) => s + r.hadirDays, 0);

  let opsTotal = 0, cashoutBonus = 0, cashoutTabungan = 0, cashoutManualQris = 0, cashoutLainnya = 0;
  cashAll.forEach(r => {
    const desc = String(r?.description || "");
    const amt = Math.abs(Number(r?.amount || 0));
    const type = String(r?.type || "").toLowerCase();
    const dk = String(r?.date || r?.dateKey || "").slice(0, 10);
    const mk = dk ? dk.slice(0, 7) : "";
    if(isAdminCashDrawerAdjustmentTx(r)) return;
    if(type === "expense" && desc.startsWith(OPS_PREFIX)){
      opsTotal += amt;
      if(dk) ensureDay(dk).opsTotal += amt;
      if(mk) ensureMonth(mk).opsTotal += amt;
    } else if(type === "expense" && isAdminLaciFundedDesc(desc)){
      cashoutLainnya += amt;
    }
    if(type === "expense" && desc.startsWith(CASHOUT_PREFIX)){
      const ct = cashOutType(r);
      const isAutoQris = desc.includes('[AUTO-QRIS:') || /QRIS\s+otomatis\s+kasir/i.test(desc);
      if(ct === "qris"){ if(!isAutoQris) cashoutManualQris += amt; }
      else if(ct === "tabungan") cashoutTabungan += amt;
      else if(ct === "bonus") cashoutBonus += amt;
      else cashoutLainnya += amt;
    }
  });
  const tarikLaciTotal = dwAll.reduce((s,w) => s + Math.abs(Number(w?.amount || 0)), 0);

  const days = Object.values(dayMap).sort((a,b) => b.dateKey.localeCompare(a.dateKey));
  const months = Object.values(monthMap).map(m => ({ ...m, activeDays: m.days.size })).sort((a,b) => b.monthKey.localeCompare(a.monthKey));

  return {
    settled,
    rawCount: (filteredTxList || []).length,
    totalOmzet,
    totalCash,
    totalQris,
    totalQty,
    ppob,
    zid,
    bonusTrx,
    gajiHarian,
    bonusClosing,
    bonusTarget,
    bonusManualPure,
    bonusManual,
    totalBonusHak,
    bonusDiambil,
    sisaBonus,
    hadirCount,
    closingCount,
    opsTotal,
    cashoutBonus,
    cashoutTabungan,
    cashoutManualQris,
    cashoutLainnya,
    tarikLaciTotal,
    staffRows,
    days,
    months,
  };
}

function receiptTextForPeriodMetrics(m, periodLabel, breakdownMode = "day"){
  const rows = (breakdownMode === "month")
    ? m.months.map(x => `${formatIndoMonthYear(x.monthKey).padEnd(14).slice(0,14)} : ${String(x.count).padStart(3)} trx | ${rp(x.total)}`)
    : m.days.map(d => `${d.dateKey.slice(8,10)} ${formatIndoDateShort(d.dateKey).slice(3,6)} : ${String(d.count).padStart(3)} trx | ${rp(d.total)}`);
  return "ROCKY HIJAB\nREKAP " + String(periodLabel || "").toUpperCase() + "\n" + receiptLine() +
    "\nPeriode  : " + periodLabel +
    "\nAdmin    : " + (state.user?.name || state.user?.username || "-") +
    "\nTransaksi: " + m.settled.length + " trx (" + m.totalQty + " pcs)" +
    "\n" + receiptLine() +
    "\n" + (rows.length ? rows.join("\n") : "-") +
    "\n" + receiptLine() +
    "\n" + receiptSummaryLine("TOTAL CASH", rp(m.totalCash)) +
    "\n" + receiptSummaryLine("TOTAL QRIS", rp(m.totalQris)) +
    "\n" + receiptSummaryLine("TOTAL OMZET", rp(m.totalOmzet)) +
    "\n" + receiptSummaryLine("TOTAL BONUS", rp(m.totalBonusHak)) +
    "\n" + receiptSummaryLine("SUDAH AMBIL", rp(m.bonusDiambil)) +
    "\n" + receiptSummaryLine("SISA BONUS", rp(m.sisaBonus)) +
    "\n" + receiptSummaryLine("OPS [OPS]", rp(m.opsTotal)) +
    "\n" + receiptSummaryLine("TARIK LACI", rp(m.tarikLaciTotal)) +
    (m.ppob.count ? ("\n" + receiptSummaryLine("LABA PPOB", rp(m.ppob.profit))) : "") +
    "\n" + receiptLine() + "\nTerima kasih\n\n\n";
}

window.printTrxYearSummary = function(){
  const list = getActiveTrxYearList();
  const extras = state.trxYearExtrasCache[String(state.trxSelectedYear)] || {};
  const m = computeTrxPeriodMetrics(list, extras);
  if(!list.length && !m.totalBonusHak && !m.opsTotal) return toast("Tidak ada data untuk dicetak", true);
  openReceiptPreview(receiptTextForPeriodMetrics(m, "TAHUN " + state.trxSelectedYear, "month"), "Rekap Tahun " + state.trxSelectedYear);
};

window.printTrxCustomSummary = function(){
  const list = getActiveTrxCustomList();
  const extras = state.trxCustomExtrasCache[getCustomRangeKey()] || {};
  const m = computeTrxPeriodMetrics(list, extras);
  if(!list.length && !m.totalBonusHak && !m.opsTotal) return toast("Tidak ada data untuk dicetak", true);
  const label = `${state.trxCustomStart} s/d ${state.trxCustomEnd}`;
  openReceiptPreview(receiptTextForPeriodMetrics(m, label, m.months.length > 2 ? "month" : "day"), "Rekap Custom " + label);
};

window.exportCurrentTrxPeriodXls = async function(mode){
  const mMode = mode || state.trxViewMode || "month";
  let periodTitle = "", fileTag = "", list = [], extras = {};
  if(mMode === "date"){
    const dk = state.trxSelectedDate || dateKey();
    periodTitle = formatIndoDateLong(dk); fileTag = dk;
    list = getActiveTrxDateList(); extras = state.trxDateExtrasCache[dk] || {};
  } else if(mMode === "year"){
    const yr = String(state.trxSelectedYear || monthKey().slice(0,4)).slice(0,4);
    periodTitle = "Tahun " + yr; fileTag = "tahun_" + yr;
    list = getActiveTrxYearList(); extras = state.trxYearExtrasCache[yr] || {};
  } else if(mMode === "custom"){
    const rk = getCustomRangeKey();
    const [s, e] = rk.split("__");
    periodTitle = `${s} s/d ${e}`; fileTag = `custom_${s}_${e}`;
    list = getActiveTrxCustomList(); extras = state.trxCustomExtrasCache[rk] || {};
  } else {
    const mk = state.trxSelectedMonth || monthKey();
    periodTitle = formatIndoMonthYear(mk); fileTag = mk;
    list = getActiveTrxMonthList(); extras = state.trxMonthExtrasCache[mk] || {};
  }
  const m = computeTrxPeriodMetrics(list, extras);
  setBusy(true);
  try{
    toast("Menyiapkan Excel Rekap...");
    const hasSheetJs = await ensureSheetJsLoaded();
    if(hasSheetJs && window.XLSX){
      const wb = XLSX.utils.book_new();
      const ringkasanRows = [
        { "Keterangan": "Periode", "Nilai": periodTitle },
        { "Keterangan": "Filter Kasir", "Nilai": state.trxUserFilter === "all" ? "Semua Kasir" : state.trxUserFilter },
        { "Keterangan": "Total Transaksi (Sukses)", "Nilai": m.settled.length },
        { "Keterangan": "Total Qty (pcs)", "Nilai": m.totalQty },
        { "Keterangan": "Total Omzet (Rp)", "Nilai": m.totalOmzet },
        { "Keterangan": "Cash (Rp)", "Nilai": m.totalCash },
        { "Keterangan": "QRIS / Transfer (Rp)", "Nilai": m.totalQris },
        { "Keterangan": "PPOB Omzet (Rp)", "Nilai": m.ppob.omset },
        { "Keterangan": "PPOB Modal (Rp)", "Nilai": m.ppob.modal },
        { "Keterangan": "PPOB Laba (Rp)", "Nilai": m.ppob.profit },
        { "Keterangan": "Total Bonus Hak (Rp)", "Nilai": m.totalBonusHak },
        { "Keterangan": "Bonus Transaksi Staff (Rp)", "Nilai": m.bonusTrx },
        { "Keterangan": "Gaji / Bonus Harian (Rp)", "Nilai": m.gajiHarian },
        { "Keterangan": "Bonus Closing (Rp)", "Nilai": m.bonusClosing },
        { "Keterangan": "Bonus Target Otomatis (Rp)", "Nilai": m.bonusTarget },
        { "Keterangan": "Bonus Manual (+/-) (Rp)", "Nilai": m.bonusManualPure },
        { "Keterangan": "Bonus Sudah Diambil (Rp)", "Nilai": m.bonusDiambil },
        { "Keterangan": "Sisa Bonus Belum Diambil (Rp)", "Nilai": m.sisaBonus },
        { "Keterangan": "Total Closing Tercatat", "Nilai": m.closingCount },
        { "Keterangan": "Total Absen Hadir (hari-user)", "Nilai": m.hadirCount },
        { "Keterangan": "Operasional Toko [OPS] (Rp)", "Nilai": m.opsTotal },
        { "Keterangan": "Tarik Laci (Rp)", "Nilai": m.tarikLaciTotal },
        { "Keterangan": "Cashout Tabungan (Rp)", "Nilai": m.cashoutTabungan },
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ringkasanRows), "Ringkasan");

      const staffSheetRows = m.staffRows.map(r => ({
        "Username": r.username,
        "Nama": r.name,
        "Role": r.role,
        "Hadir (Hari)": r.hadirDays,
        "Jumlah Trx": r.trxCount,
        "Qty (pcs)": r.qty,
        "Omzet (Rp)": r.omzet,
        "Bonus Trx (Rp)": r.bonusTrx,
        "Harian (Rp)": r.gajiHarian,
        "Bonus Closing (Rp)": r.bonusClosing,
        "Bonus Manual/Target (Rp)": r.bonusManual,
        "Total Hak Bonus (Rp)": r.totalBonus,
        "Sudah Diambil (Rp)": r.diambil,
        "Sisa Bonus (Rp)": r.sisaBonus,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(staffSheetRows.length ? staffSheetRows : [{ "Info": "Tidak ada data staff" }]), "Per Staff & Bonus");

      const monthSheetRows = m.months.map(x => ({
        "Bulan": x.monthKey,
        "Hari Aktif": x.activeDays,
        "Jumlah Trx": x.count,
        "Qty (pcs)": x.qty,
        "Total Omzet (Rp)": x.total,
        "Cash (Rp)": x.cash,
        "QRIS (Rp)": x.qris,
        "Total Bonus (Rp)": x.bonusTotal,
        "Operasional [OPS] (Rp)": x.opsTotal,
        "Laba Digital/PPOB (Rp)": x.ppobProfit,
      }));
      if(monthSheetRows.length){
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(monthSheetRows), "Per Bulan");
      }

      const daySheetRows = m.days.map(d => ({
        "Tanggal": d.dateKey,
        "Jumlah Trx": d.count,
        "Qty (pcs)": d.qty,
        "Total Omzet (Rp)": d.total,
        "Cash (Rp)": d.cash,
        "QRIS (Rp)": d.qris,
        "Bonus Trx (Rp)": d.bonusTrx,
        "Operasional [OPS] (Rp)": d.opsTotal,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(daySheetRows.length ? daySheetRows : [{ "Info": "Tidak ada rincian harian" }]), "Per Hari");

      const txSheetRows = list.map(t => ({
        "ID": t.id || "",
        "Tanggal": extractDateKey(t),
        "Waktu": txTimeLabel(t),
        "Kasir": t.name || userName(t.user) || "",
        "Produk / Keterangan": t.note || "",
        "Nominal (Rp)": Number(t.amount || 0),
        "Bonus Trx (Rp)": txBonusAmount(t),
        "Metode": formatBackupTxPayment(t),
        "Status": formatBackupTxStatus(t),
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(txSheetRows.length ? txSheetRows : [{ "Info": "Tidak ada transaksi" }]), "Transaksi");

      const opsSheetRows = (extras.cashRows || []).filter(r => !isAdminCashDrawerAdjustmentTx(r)).map(r => ({
        "Tanggal": String(r.date || r.dateKey || "").slice(0,10),
        "Tipe": r.type || "",
        "Kategori": r.category_name || "",
        "Nominal (Rp)": Number(r.amount || 0),
        "Keterangan": r.description || "",
      }));
      if(opsSheetRows.length){
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(opsSheetRows), "Ops & Kas Laci");
      }

      XLSX.writeFile(wb, `rekap_rocky_hijab_${fileTag}.xlsx`);
      toast("File Excel Rekap berhasil diunduh!");
    } else {
      generateFallbackHtmlXls({ transactions: list });
      toast("File Excel (.xls) berhasil diunduh!");
    }
  }catch(err){
    toast("Gagal export Excel: " + (err?.message || err), true);
  }finally{
    setBusy(false);
  }
};

window.setTrxMode = function(mode){
  state.trxViewMode = mode;
  state.trxVisibleListLimit = 80;
  render();
};

window.showMoreTrxItems = function(){
  state.trxVisibleListLimit = Number(state.trxVisibleListLimit || 80) + 100;
  render();
};

window.changeTrxDate = function(val){
  if(!val) return;
  state.trxSelectedDate = String(val).slice(0,10);
  render();
};

window.shiftTrxDate = function(delta){
  const current = state.trxSelectedDate || dateKey();
  const parts = current.split("-").map(Number);
  const dt = new Date(parts[0], parts[1]-1, parts[2]);
  dt.setDate(dt.getDate() + delta);
  state.trxSelectedDate = dateKey(dt);
  render();
};

window.setTrxDateToday = function(){
  state.trxSelectedDate = dateKey();
  render();
};

window.changeTrxMonth = function(val){
  if(!val) return;
  state.trxSelectedMonth = String(val).slice(0,7);
  render();
};

window.shiftTrxMonth = function(delta){
  const current = state.trxSelectedMonth || monthKey();
  const parts = current.split("-").map(Number);
  const dt = new Date(parts[0], parts[1]-1+delta, 1);
  state.trxSelectedMonth = monthKey(dt);
  render();
};

window.setTrxMonthCurrent = function(){
  state.trxSelectedMonth = monthKey();
  render();
};

window.changeTrxYear = function(val){
  const clean = String(val || "").replace(/\D/g, "").slice(0,4);
  if(clean.length === 4){
    state.trxSelectedYear = clean;
    render();
  }
};

window.shiftTrxYear = function(delta){
  const cur = Number(state.trxSelectedYear || monthKey().slice(0,4)) || new Date().getFullYear();
  state.trxSelectedYear = String(cur + delta);
  render();
};

window.setTrxYearCurrent = function(){
  state.trxSelectedYear = monthKey().slice(0,4);
  render();
};

window.changeTrxCustomRange = function(startVal, endVal){
  if(startVal) state.trxCustomStart = String(startVal).slice(0,10);
  if(endVal) state.trxCustomEnd = String(endVal).slice(0,10);
  render();
};

window.applyCustomQuickPreset = function(preset){
  const todayDk = dateKey();
  const parts = todayDk.split("-").map(Number);
  const dt = new Date(parts[0], parts[1]-1, parts[2]);
  let s = todayDk, e = todayDk;
  if(preset === "today"){
    s = todayDk; e = todayDk;
  } else if(preset === "7d"){
    const d7 = new Date(dt); d7.setDate(d7.getDate() - 6);
    s = dateKey(d7); e = todayDk;
  } else if(preset === "30d"){
    const d30 = new Date(dt); d30.setDate(d30.getDate() - 29);
    s = dateKey(d30); e = todayDk;
  } else if(preset === "this_month"){
    s = `${todayDk.slice(0,7)}-01`; e = todayDk;
  } else if(preset === "this_year"){
    s = `${todayDk.slice(0,4)}-01-01`; e = todayDk;
  } else if(preset === "last_year"){
    const ly = String((Number(todayDk.slice(0,4)) || 2027) - 1);
    s = `${ly}-01-01`; e = `${ly}-12-31`;
  }
  state.trxCustomStart = s;
  state.trxCustomEnd = e;
  fetchAndShowTrxCustom(false);
};

window.changeTrxUserFilter = function(val){
  state.trxUserFilter = val || "all";
  render();
};

window.changeTrxPaymentFilter = function(val){
  state.trxPaymentFilter = val || "all";
  render();
};

window.setTrxDateTab = function(tab){
  state.trxDateTab = tab || "semua";
  render();
};

window.setTrxMonthTab = function(tab){
  state.trxMonthTab = tab || "rekap";
  render();
};

window.setTrxYearTab = function(tab){
  state.trxYearTab = tab || "rekap";
  render();
};

window.setTrxCustomTab = function(tab){
  state.trxCustomTab = tab || "rekap";
  render();
};

window.viewTrxMonthFromYear = function(mk){
  if(!mk) return;
  state.trxSelectedMonth = String(mk).slice(0,7);
  state.trxViewMode = "month";
  state.trxMonthTab = "rekap";
  state.page = "rekapTrx";
  fetchAndShowTrxMonth(state.trxSelectedMonth, false);
  try{ window.scrollTo({top: 0, behavior: "smooth"}); }catch(e){}
};

window.viewTrxDateFromMonth = function(dk){
  state.trxSelectedDate = dk;
  state.trxViewMode = "date";
  state.trxDateTab = "semua";
  state.page = "rekapTrx";
  if(state.trxDateLoaded?.[dk] && state.trxDateExtrasCache?.[dk]){
    render();
  } else {
    fetchAndShowTrxDate(dk, false);
  }
  try{ window.scrollTo({top: 0, behavior: "smooth"}); }catch(e){}
};

function renderTrxModeToggle(activeMode){
  const modes = [
    ["date", "fa-calendar-day", "Per Tanggal"],
    ["month", "fa-calendar-alt", "Per Bulan"],
    ["year", "fa-calendar", "Per Tahun"],
    ["custom", "fa-sliders", "Custom"],
  ];
  return '<div class="trx-mode-toggle mb">' +
    modes.map(([k, ico, lbl]) =>
      `<button class="trx-mode-btn ${activeMode===k?"active":""}" onclick="setTrxMode('${k}')"><i class="fas ${ico}"></i><span>${lbl}</span></button>`
    ).join("") +
  '</div>';
}

function renderTrxStaffBonusList(m){
  if(!m.staffRows.length) return '<div class="empty">Belum ada data staff / bonus pada periode ini</div>';
  return m.staffRows.map(r =>
    '<div class="trx-staff-card">' +
      '<div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px">' +
        '<div class="grow">' +
          '<div style="font-size:13.5px;font-weight:850;color:var(--text-main)">' + esc(r.name) + ' <span class="meta" style="font-weight:600">(@' + esc(r.username) + ' · ' + esc(r.role) + ')</span></div>' +
          '<div class="meta" style="font-size:11px;margin-top:2px">Hadir: <b>' + r.hadirDays + ' hari</b> · <b>' + r.trxCount + ' trx</b> (' + r.qty + ' pcs) · Omzet: <b>' + rp(r.omzet) + '</b></div>' +
        '</div>' +
        '<div style="text-align:right;flex-shrink:0">' +
          '<div class="tiny">Sisa Bonus</div>' +
          '<div class="amt num" style="font-size:14px;color:var(--primary)">' + rp(r.sisaBonus) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="trx-kpi-mini-grid">' +
        '<div class="trx-kpi-mini"><div class="tiny">Bonus Trx</div><b class="num" style="font-size:12px">' + rp(r.bonusTrx + r.gajiHarian) + '</b></div>' +
        '<div class="trx-kpi-mini"><div class="tiny">Closing</div><b class="num" style="font-size:12px">' + rp(r.bonusClosing) + '</b></div>' +
        '<div class="trx-kpi-mini"><div class="tiny">Manual/Target</div><b class="num" style="font-size:12px">' + rp(r.bonusManual) + '</b></div>' +
        '<div class="trx-kpi-mini"><div class="tiny">Total Hak</div><b class="num" style="font-size:12px;color:var(--success)">' + rp(r.totalBonus) + '</b></div>' +
        '<div class="trx-kpi-mini"><div class="tiny">Diambil</div><b class="num" style="font-size:12px;color:#b45309">' + rp(r.diambil) + '</b></div>' +
        '<div class="trx-kpi-mini"><div class="tiny">Sisa</div><b class="num" style="font-size:12px;color:var(--primary)">' + rp(r.sisaBonus) + '</b></div>' +
      '</div>' +
    '</div>'
  ).join("");
}

function renderTrxDigitalCardsHtml(m, periodSuffix){
  const ppobCard = m.ppob.count ? ('<div class="card pad mb" style="background:#f0fdf4;border:1.5px solid #bbf7d0;border-radius:16px;">' +
    '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
        '<div style="width:30px;height:30px;border-radius:8px;background:#16a34a;color:#fff;display:flex;align-items:center;justify-content:center;"><i class="fas fa-bolt"></i></div>' +
        '<div><div style="font-weight:800;font-size:13px;color:#166534;">PRODUK DIGITAL (PPOB) ' + esc(periodSuffix) + '</div>' +
        '<div class="meta" style="font-size:11px;">' + m.ppob.count + ' transaksi sukses · Non-bonus staf</div></div>' +
      '</div><span class="chip ok" style="font-size:10px;">Laba Bersih</span>' +
    '</div>' +
    '<div class="grid3" style="gap:8px;text-align:center;">' +
      '<div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #dcfce7;"><div class="tiny" style="color:var(--muted);">Omzet PPOB</div><div class="amt num" style="font-size:13.5px;color:var(--text-main);">' + rp(m.ppob.omset) + '</div></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #dcfce7;"><div class="tiny" style="color:var(--muted);">Modal Digiflazz</div><div class="amt num" style="font-size:13.5px;color:#dc2626;">' + rp(m.ppob.modal) + '</div></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #dcfce7;"><div class="tiny" style="color:var(--muted);">Keuntungan</div><div class="amt num" style="font-size:13.5px;color:#16a34a;font-weight:900;">' + rp(m.ppob.profit) + '</div></div>' +
    '</div></div>') : "";

  const zidCard = m.zid.count ? ('<div class="card pad mb" style="background:#eef2ff;border:1.5px solid #c7d2fe;border-radius:16px;">' +
    '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
        '<div style="width:30px;height:30px;border-radius:8px;background:#4f46e5;color:#fff;display:flex;align-items:center;justify-content:center;"><i class="fas fa-store"></i></div>' +
        '<div><div style="font-weight:800;font-size:13px;color:#312e81;">ZIDSTORE ' + esc(periodSuffix) + '</div>' +
        '<div class="meta" style="font-size:11px;">' + m.zid.count + ' transaksi sukses</div></div>' +
      '</div><span class="chip" style="background:#4f46e5;color:#fff;font-size:10px;">Laba Bersih</span>' +
    '</div>' +
    '<div class="grid3" style="gap:8px;text-align:center;">' +
      '<div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #e0e7ff;"><div class="tiny" style="color:var(--muted);">Omzet</div><div class="amt num" style="font-size:13.5px;color:var(--text-main);">' + rp(m.zid.omset) + '</div></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #e0e7ff;"><div class="tiny" style="color:var(--muted);">Modal</div><div class="amt num" style="font-size:13.5px;color:#dc2626;">' + rp(m.zid.modal) + '</div></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #e0e7ff;"><div class="tiny" style="color:var(--muted);">Keuntungan</div><div class="amt num" style="font-size:13.5px;color:#4f46e5;font-weight:900;">' + rp(m.zid.profit) + '</div></div>' +
    '</div></div>') : "";

  return ppobCard + zidCard;
}

function renderTrxSummaryCardsHtml(m, opts = {}){
  const { mode, periodSuffix, printAction, printLabel } = opts;
  const omzetCard = '<div class="card pad mb">' +
    '<div class="grid2">' +
      '<div><div class="tiny">Total Omzet ' + esc(periodSuffix) + '</div><div class="amt num" style="color:var(--primary)">' + rp(m.totalOmzet) + '</div></div>' +
      '<div><div class="tiny">Transaksi &amp; Barang</div><div class="amt num">' + m.settled.length + ' trx (' + m.totalQty + ' pcs)</div></div>' +
      '<div><div class="tiny">Cash</div><div class="amt num" style="font-size:13px;color:var(--success)">' + rp(m.totalCash) + '</div></div>' +
      '<div><div class="tiny">QRIS / Transfer</div><div class="amt num" style="font-size:13px;color:var(--primary)">' + rp(m.totalQris) + '</div></div>' +
    '</div>' +
  '</div>';

  const bonusCard = '<div class="card pad mb" style="border-color:rgba(16,185,129,.35)">' +
    '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px">' +
      '<div><div class="tiny" style="color:var(--success)"><i class="fas fa-gift"></i> Ringkasan Bonus &amp; Absensi</div>' +
      '<div class="amt num" style="color:var(--success);font-size:17px">' + rp(m.totalBonusHak) + '</div></div>' +
      '<div style="text-align:right"><div class="tiny">Sisa Belum Diambil</div><div class="amt num" style="font-size:14px;color:var(--primary)">' + rp(m.sisaBonus) + '</div></div>' +
    '</div>' +
    '<div class="trx-kpi-mini-grid">' +
      '<div class="trx-kpi-mini"><div class="tiny">Bonus Trx</div><b class="num" style="font-size:12px">' + rp(m.bonusTrx) + '</b></div>' +
      '<div class="trx-kpi-mini"><div class="tiny">Bonus Closing</div><b class="num" style="font-size:12px">' + rp(m.bonusClosing) + '</b></div>' +
      '<div class="trx-kpi-mini"><div class="tiny">Manual / Target</div><b class="num" style="font-size:12px">' + rp(m.bonusManual) + '</b></div>' +
      '<div class="trx-kpi-mini"><div class="tiny">Gaji Harian</div><b class="num" style="font-size:12px">' + rp(m.gajiHarian) + '</b></div>' +
      '<div class="trx-kpi-mini"><div class="tiny">Sudah Diambil</div><b class="num" style="font-size:12px;color:#b45309">' + rp(m.bonusDiambil) + '</b></div>' +
      '<div class="trx-kpi-mini"><div class="tiny">Absen / Closing</div><b class="num" style="font-size:12px">' + m.hadirCount + ' hr · ' + m.closingCount + ' cl</b></div>' +
    '</div>' +
  '</div>';

  const opsCard = '<div class="card pad mb">' +
    '<div class="tiny" style="margin-bottom:6px"><i class="fas fa-receipt"></i> Operasional &amp; Arus Laci</div>' +
    '<div class="trx-kpi-mini-grid">' +
      '<div class="trx-kpi-mini"><div class="tiny">Operasional [OPS]</div><b class="num" style="font-size:12px;color:#dc2626">' + rp(m.opsTotal) + '</b></div>' +
      '<div class="trx-kpi-mini"><div class="tiny">Tarik Laci</div><b class="num" style="font-size:12px">' + rp(m.tarikLaciTotal) + '</b></div>' +
      '<div class="trx-kpi-mini"><div class="tiny">Cashout Tabungan</div><b class="num" style="font-size:12px">' + rp(m.cashoutTabungan) + '</b></div>' +
    '</div>' +
  '</div>';

  const actionCard = '<div class="card pad mb trx-print-card">' +
    '<div class="grid2" style="gap:8px">' +
      '<button class="btn primary full" onclick="' + printAction + '"><i class="fas fa-print"></i> ' + esc(printLabel) + '</button>' +
      '<button class="btn green full" onclick="exportCurrentTrxPeriodXls(\'' + esc(mode) + '\')"><i class="fas fa-file-excel"></i> Download Excel</button>' +
    '</div>' +
  '</div>';

  return omzetCard + bonusCard + opsCard + renderTrxDigitalCardsHtml(m, periodSuffix) + actionCard;
}

function renderPaginatedTxListHtml(list){
  const cap = Number(state.trxVisibleListLimit || 80);
  const shown = list.slice(0, cap);
  const rem = list.length - shown.length;
  return renderTxList(shown, true) + (rem > 0
    ? ('<button class="btn full" style="margin-top:8px" onclick="showMoreTrxItems()"><i class="fas fa-chevron-down"></i> Tampilkan 100 Berikutnya (tersisa ' + rem + ' trx)</button>')
    : '');
}

function renderTrxFilterBar(){
  const staffUsers = (state.users||[]).filter(u => cleanUser(u.username) && !isDeleted(u));
  const kasirOptions = '<option value="all"' + (state.trxUserFilter==="all"?" selected":"") + '>-- Semua Kasir --</option>' +
    staffUsers.map(u => '<option value="' + esc(u.username) + '"' + (cleanUser(state.trxUserFilter)===cleanUser(u.username)?" selected":"") + '>' + esc(u.name||u.username) + '</option>').join("");
  
  return '<div class="card pad mb" style="padding:10px 12px;margin-bottom:10px">' +
    '<div style="font-size:11px;font-weight:700;color:var(--text-soft);text-transform:uppercase;letter-spacing:.03em;margin-bottom:8px">' +
      '<i class="fas fa-filter"></i> Filter Transaksi' +
    '</div>' +
    '<div class="grid2" style="gap:8px">' +
      '<div>' +
        '<label style="font-size:10.5px;font-weight:600;color:var(--text-muted);display:block;margin-bottom:3px">Kasir / User</label>' +
        '<select class="input" style="height:36px;min-height:36px;font-size:12px;padding:4px 8px;border-radius:10px" onchange="changeTrxUserFilter(this.value)">' +
          kasirOptions +
        '</select>' +
      '</div>' +
      '<div>' +
        '<label style="font-size:10.5px;font-weight:600;color:var(--text-muted);display:block;margin-bottom:3px">Pembayaran</label>' +
        '<select class="input" style="height:36px;min-height:36px;font-size:12px;padding:4px 8px;border-radius:10px" onchange="changeTrxPaymentFilter(this.value)">' +
          '<option value="all"' + (state.trxPaymentFilter==="all"?" selected":"") + '>Semua Metode</option>' +
          '<option value="cash"' + (state.trxPaymentFilter==="cash"?" selected":"") + '>Hanya Cash</option>' +
          '<option value="qris_transfer"' + (state.trxPaymentFilter==="qris_transfer"?" selected":"") + '>Hanya QRIS / Transfer</option>' +
        '</select>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function renderTrxDayCardsHtml(days){
  if(!days.length) return '<div class="empty">Belum ada transaksi di periode ini</div>';
  return days.map(day =>
    '<div class="trx-day-card">' +
      '<div class="trx-day-card-head">' +
        '<div style="min-width:0;flex:1">' +
          '<div class="trx-day-date">' + formatIndoDateLong(day.dateKey) + '</div>' +
          '<div class="trx-day-meta">' +
            '<span><i class="fas fa-receipt" style="color:var(--text-muted)"></i> <b>' + day.count + '</b> trx</span>' +
            '<span><i class="fas fa-shirt" style="color:var(--text-muted)"></i> <b>' + day.qty + '</b> pcs</span>' +
            '<span><i class="fas fa-money-bill-wave" style="color:var(--success)"></i> ' + rp(day.cash) + '</span>' +
            '<span><i class="fas fa-qrcode" style="color:var(--primary)"></i> ' + rp(day.qris) + '</span>' +
          '</div>' +
        '</div>' +
        '<div style="text-align:right;flex-shrink:0">' +
          '<div class="trx-day-amt">' + rp(day.total) + '</div>' +
          '<button class="btn" style="min-height:28px;padding:3px 9px;font-size:11px;font-weight:700;border-radius:8px;margin-top:6px" onclick="viewTrxDateFromMonth(\'' + day.dateKey + '\')">' +
            '<i class="fas fa-arrow-right"></i> Lihat Trx' +
          '</button>' +
        '</div>' +
      '</div>' +
    '</div>'
  ).join("");
}

function renderTrxMonthCardsHtml(months){
  if(!months.length) return '<div class="empty">Belum ada transaksi pada tahun / periode ini</div>';
  return months.map(mon =>
    '<div class="trx-day-card">' +
      '<div class="trx-day-card-head">' +
        '<div style="min-width:0;flex:1">' +
          '<div class="trx-day-date">' + formatIndoMonthYear(mon.monthKey) + '</div>' +
          '<div class="trx-day-meta">' +
            '<span><b>' + mon.activeDays + '</b> hari aktif · <b>' + mon.count + '</b> trx</span>' +
            '<span><i class="fas fa-money-bill-wave" style="color:var(--success)"></i> ' + rp(mon.cash) + '</span>' +
            '<span><i class="fas fa-qrcode" style="color:var(--primary)"></i> ' + rp(mon.qris) + '</span>' +
          '</div>' +
          '<div class="trx-day-meta" style="margin-top:4px">' +
            '<span style="color:var(--success)">Bonus: <b>' + rp(mon.bonusTotal) + '</b></span>' +
            (mon.diambil ? '<span style="color:#b45309">Ambil: <b>' + rp(mon.diambil) + '</b></span>' : '') +
            '<span style="color:#dc2626">Ops: <b>' + rp(mon.opsTotal) + '</b></span>' +
          '</div>' +
        '</div>' +
        '<div style="text-align:right;flex-shrink:0">' +
          '<div class="trx-day-amt">' + rp(mon.total) + '</div>' +
          '<button class="btn" style="min-height:28px;padding:3px 9px;font-size:11px;font-weight:700;border-radius:8px;margin-top:6px" onclick="viewTrxMonthFromYear(\'' + mon.monthKey + '\')">' +
            '<i class="fas fa-arrow-right"></i> Buka Bulan' +
          '</button>' +
        '</div>' +
      '</div>' +
    '</div>'
  ).join("");
}

function renderTrxDateView(){
  const dk = state.trxSelectedDate || dateKey();
  const isToday = dk === dateKey();
  const isLoaded = Boolean(state.trxDateLoaded && state.trxDateLoaded[dk] && state.trxDateExtrasCache?.[dk]);

  const navBar = renderTrxModeToggle('date') +
  '<div class="trx-nav-bar">' +
    '<button class="trx-nav-btn" onclick="shiftTrxDate(-1)" title="Hari Sebelumnya"><i class="fas fa-chevron-left"></i></button>' +
    '<div style="display:flex;align-items:center;gap:6px">' +
      '<input type="date" class="input" style="flex:1;height:40px;min-height:40px;font-size:13px;font-weight:700;text-align:center;padding:4px 8px;border-radius:11px" value="' + state.trxSelectedDate + '" onchange="changeTrxDate(this.value)">' +
      (isToday ? '' : '<button class="btn" style="min-height:40px;padding:0 10px;font-size:11px;font-weight:700;border-radius:10px;white-space:nowrap" onclick="setTrxDateToday()">Hari Ini</button>') +
    '</div>' +
    '<button class="trx-nav-btn" onclick="shiftTrxDate(1)" title="Hari Berikutnya"><i class="fas fa-chevron-right"></i></button>' +
  '</div>' +
  '<div style="text-align:center;font-size:13px;font-weight:750;color:var(--text-main);margin:-4px 0 10px">' +
    formatIndoDateLong(dk) + (isToday ? ' <span class="chip" style="font-size:10px;padding:2px 7px;background:var(--primary-soft);color:var(--primary);margin-left:4px">Hari Ini</span>' : '') +
  '</div>';

  if(trxLoadingDate){
    return navBar + '<div class="card pad mb" style="text-align:center;padding:34px 16px;border-radius:16px">' +
      '<i class="fas fa-circle-notch fa-spin" style="font-size:26px;color:var(--primary);margin-bottom:8px"></i>' +
      '<div style="font-size:13.5px;font-weight:750;color:var(--text-main)">Memuat data tanggal ' + formatIndoDateShort(dk) + '...</div>' +
    '</div>';
  }

  if(!isLoaded){
    return navBar + '<div class="card pad mb read-saver-card" style="text-align:center;padding:28px 16px;border-radius:18px">' +
      '<div style="width:48px;height:48px;border-radius:14px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;font-size:22px;margin:0 auto 12px">' +
        '<i class="fas fa-calendar-day"></i>' +
      '</div>' +
      '<div style="font-weight:800;font-size:14.5px;color:var(--text-main);margin-bottom:4px">Transaksi ' + formatIndoDateLong(dk) + '</div>' +
      '<div class="meta" style="font-size:11.5px;max-width:320px;margin:0 auto 16px">Data transaksi, bonus &amp; operasional ditarik dari server arsip &amp; Supabase saat dibuka.</div>' +
      '<button class="btn primary" style="min-height:44px;padding:0 24px;font-size:13px;font-weight:800;border-radius:12px;display:inline-flex;align-items:center;gap:8px" onclick="fetchAndShowTrxDate(\'' + dk + '\')">' +
        '<i class="fas fa-cloud-arrow-down"></i> Tampilkan Data Tanggal Ini' +
      '</button>' +
    '</div>';
  }

  const list = getActiveTrxDateList();
  const extras = state.trxDateExtrasCache[dk] || {};
  const m = computeTrxPeriodMetrics(list, extras);

  const statusBar = '<div style="display:flex;align-items:center;justify-content:space-between;margin:0 2px 8px">' +
    '<div class="meta" style="font-size:11px;font-weight:700;color:var(--success)">' +
      '<i class="fas fa-check-circle"></i> ' + formatIndoDateShort(dk) + ': ' + m.settled.length + ' trx · Bonus ' + rp(m.totalBonusHak) +
    '</div>' +
    '<button class="btn" style="min-height:28px;padding:2px 8px;font-size:10.5px;font-weight:700;border-radius:8px" onclick="fetchAndShowTrxDate(\'' + dk + '\', true)">' +
      '<i class="fas fa-rotate"></i> Muat Ulang' +
    '</button>' +
  '</div>';

  const curTab = state.trxDateTab === "staff" ? "staff" : "semua";
  const subTabs = '<div class="trx-subtab-bar">' +
    '<button class="trx-subtab-btn ' + (curTab==="semua"?"active":"") + '" onclick="setTrxDateTab(\'semua\')"><i class="fas fa-list"></i> Transaksi (' + list.length + ')</button>' +
    '<button class="trx-subtab-btn ' + (curTab==="staff"?"active":"") + '" onclick="setTrxDateTab(\'staff\')"><i class="fas fa-users"></i> Per Staff &amp; Bonus (' + m.staffRows.length + ')</button>' +
  '</div>';

  const tabBody = curTab === "staff" ? renderTrxStaffBonusList(m) : renderPaginatedTxListHtml(list);

  return navBar +
    statusBar +
    renderTrxFilterBar() +
    renderTrxSummaryCardsHtml(m, {
      mode: "date",
      periodSuffix: formatIndoDateShort(dk),
      printAction: "printFilteredDateTransactions()",
      printLabel: "Cetak Struk (" + list.length + ")"
    }) +
    subTabs +
    tabBody;
}

function renderTrxMonthView(){
  const mk = state.trxSelectedMonth || monthKey();
  const isCurrentMonth = mk === monthKey();
  const isLoaded = Boolean(state.trxMonthLoaded && state.trxMonthLoaded[mk] && state.trxMonthExtrasCache?.[mk]);

  const navBar = renderTrxModeToggle('month') +
  '<div class="trx-nav-bar">' +
    '<button class="trx-nav-btn" onclick="shiftTrxMonth(-1)" title="Bulan Lalu"><i class="fas fa-chevron-left"></i></button>' +
    '<div style="display:flex;align-items:center;gap:6px">' +
      '<input type="month" class="input" style="flex:1;height:40px;min-height:40px;font-size:13px;font-weight:700;text-align:center;padding:4px 8px;border-radius:11px" value="' + state.trxSelectedMonth + '" onchange="changeTrxMonth(this.value)">' +
      (isCurrentMonth ? '' : '<button class="btn" style="min-height:40px;padding:0 10px;font-size:11px;font-weight:700;border-radius:10px;white-space:nowrap" onclick="setTrxMonthCurrent()">Bulan Ini</button>') +
    '</div>' +
    '<button class="trx-nav-btn" onclick="shiftTrxMonth(1)" title="Bulan Depan"><i class="fas fa-chevron-right"></i></button>' +
  '</div>' +
  '<div style="text-align:center;font-size:13px;font-weight:750;color:var(--text-main);margin:-4px 0 10px">' +
    formatIndoMonthYear(mk) + (isCurrentMonth ? ' <span class="chip" style="font-size:10px;padding:2px 7px;background:var(--primary-soft);color:var(--primary);margin-left:4px">Bulan Berjalan</span>' : '') +
  '</div>';

  if(trxLoadingMonth){
    return navBar + '<div class="card pad mb" style="text-align:center;padding:34px 16px;border-radius:16px">' +
      '<i class="fas fa-circle-notch fa-spin" style="font-size:26px;color:var(--primary);margin-bottom:8px"></i>' +
      '<div style="font-size:13.5px;font-weight:750;color:var(--text-main)">Memuat rekap bulan ' + formatIndoMonthYear(mk) + '...</div>' +
    '</div>';
  }

  if(!isLoaded){
    return navBar + '<div class="card pad mb read-saver-card" style="text-align:center;padding:28px 16px;border-radius:18px">' +
      '<div style="width:48px;height:48px;border-radius:14px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;font-size:22px;margin:0 auto 12px">' +
        '<i class="fas fa-calendar-alt"></i>' +
      '</div>' +
      '<div style="font-weight:800;font-size:14.5px;color:var(--text-main);margin-bottom:4px">Rekap Bulan ' + formatIndoMonthYear(mk) + '</div>' +
      '<div class="meta" style="font-size:11.5px;max-width:320px;margin:0 auto 16px">Data omzet, bonus, absen, closing &amp; operasional bulan ini ditarik dari STB Arsip + Supabase.</div>' +
      '<button class="btn primary" style="min-height:44px;padding:0 24px;font-size:13px;font-weight:800;border-radius:12px;display:inline-flex;align-items:center;gap:8px" onclick="fetchAndShowTrxMonth(\'' + mk + '\')">' +
        '<i class="fas fa-cloud-arrow-down"></i> Tampilkan Rekap Bulanan' +
      '</button>' +
    '</div>';
  }

  const monthList = getActiveTrxMonthList();
  const extras = state.trxMonthExtrasCache[mk] || {};
  const m = computeTrxPeriodMetrics(monthList, extras);
  const activeDays = m.days.length;

  const statusBar = '<div style="display:flex;align-items:center;justify-content:space-between;margin:0 2px 8px">' +
    '<div class="meta" style="font-size:11px;font-weight:700;color:var(--success)">' +
      '<i class="fas fa-check-circle"></i> ' + formatIndoMonthYear(mk) + ': ' + m.settled.length + ' trx (' + activeDays + ' hr) · Bonus ' + rp(m.totalBonusHak) +
    '</div>' +
    '<button class="btn" style="min-height:28px;padding:2px 8px;font-size:10.5px;font-weight:700;border-radius:8px" onclick="fetchAndShowTrxMonth(\'' + mk + '\', true)">' +
      '<i class="fas fa-rotate"></i> Muat Ulang' +
    '</button>' +
  '</div>';

  const curTab = ["rekap", "staff", "semua"].includes(state.trxMonthTab) ? state.trxMonthTab : "rekap";
  const subTabs = '<div class="trx-subtab-bar-3">' +
    '<button class="trx-subtab-btn ' + (curTab==="rekap"?"active":"") + '" onclick="setTrxMonthTab(\'rekap\')"><i class="fas fa-layer-group"></i> Harian (' + activeDays + ')</button>' +
    '<button class="trx-subtab-btn ' + (curTab==="staff"?"active":"") + '" onclick="setTrxMonthTab(\'staff\')"><i class="fas fa-users"></i> Staff &amp; Bonus</button>' +
    '<button class="trx-subtab-btn ' + (curTab==="semua"?"active":"") + '" onclick="setTrxMonthTab(\'semua\')"><i class="fas fa-list"></i> Trx (' + monthList.length + ')</button>' +
  '</div>';

  const tabContent = curTab === "semua"
    ? renderPaginatedTxListHtml(monthList)
    : (curTab === "staff" ? renderTrxStaffBonusList(m) : renderTrxDayCardsHtml(m.days));

  return navBar +
    statusBar +
    renderTrxFilterBar() +
    renderTrxSummaryCardsHtml(m, {
      mode: "month",
      periodSuffix: formatIndoMonthYear(mk).toUpperCase(),
      printAction: "printFilteredMonthSummary()",
      printLabel: "Cetak Rekap Bulan"
    }) +
    subTabs +
    tabContent;
}

function renderTrxYearView(){
  const curYear = monthKey().slice(0,4);
  const yr = String(state.trxSelectedYear || curYear).slice(0,4);
  const isCurrentYear = yr === curYear;
  const isLoaded = Boolean(state.trxYearLoaded && state.trxYearLoaded[yr] && state.trxYearExtrasCache?.[yr]);

  const navBar = renderTrxModeToggle('year') +
  '<div class="trx-nav-bar">' +
    '<button class="trx-nav-btn" onclick="shiftTrxYear(-1)" title="Tahun Lalu"><i class="fas fa-chevron-left"></i></button>' +
    '<div style="display:flex;align-items:center;gap:6px">' +
      '<input type="number" min="2024" max="2035" class="input" style="flex:1;height:40px;min-height:40px;font-size:14px;font-weight:800;text-align:center;padding:4px 8px;border-radius:11px" value="' + esc(yr) + '" onchange="changeTrxYear(this.value)">' +
      (isCurrentYear ? '' : '<button class="btn" style="min-height:40px;padding:0 10px;font-size:11px;font-weight:700;border-radius:10px;white-space:nowrap" onclick="setTrxYearCurrent()">Tahun Ini</button>') +
    '</div>' +
    '<button class="trx-nav-btn" onclick="shiftTrxYear(1)" title="Tahun Depan"><i class="fas fa-chevron-right"></i></button>' +
  '</div>' +
  '<div style="text-align:center;font-size:13px;font-weight:750;color:var(--text-main);margin:-4px 0 10px">' +
    'Laporan Tahun ' + esc(yr) + (isCurrentYear ? ' <span class="chip" style="font-size:10px;padding:2px 7px;background:var(--primary-soft);color:var(--primary);margin-left:4px">Tahun Berjalan</span>' : '') +
  '</div>';

  if(trxLoadingYear){
    return navBar + '<div class="card pad mb" style="text-align:center;padding:34px 16px;border-radius:16px">' +
      '<i class="fas fa-circle-notch fa-spin" style="font-size:26px;color:var(--primary);margin-bottom:8px"></i>' +
      '<div style="font-size:13.5px;font-weight:750;color:var(--text-main)">Memuat laporan penuh tahun ' + esc(yr) + '...</div>' +
    '</div>';
  }

  if(!isLoaded){
    return navBar + '<div class="card pad mb read-saver-card" style="text-align:center;padding:28px 16px;border-radius:18px">' +
      '<div style="width:48px;height:48px;border-radius:14px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;font-size:22px;margin:0 auto 12px">' +
        '<i class="fas fa-calendar"></i>' +
      '</div>' +
      '<div style="font-weight:800;font-size:14.5px;color:var(--text-main);margin-bottom:4px">Laporan Tahunan ' + esc(yr) + '</div>' +
      '<div class="meta" style="font-size:11.5px;max-width:320px;margin:0 auto 16px">Menggabungkan omzet, PPOB, bonus staff, absensi, closing &amp; operasional Januari–Desember ' + esc(yr) + ' dari arsip STB + Supabase.</div>' +
      '<button class="btn primary" style="min-height:44px;padding:0 24px;font-size:13px;font-weight:800;border-radius:12px;display:inline-flex;align-items:center;gap:8px" onclick="fetchAndShowTrxYear(\'' + esc(yr) + '\')">' +
        '<i class="fas fa-cloud-arrow-down"></i> Tampilkan Laporan Tahun ' + esc(yr) +
      '</button>' +
    '</div>';
  }

  const yearList = getActiveTrxYearList();
  const extras = state.trxYearExtrasCache[yr] || {};
  const m = computeTrxPeriodMetrics(yearList, extras);

  const statusBar = '<div style="display:flex;align-items:center;justify-content:space-between;margin:0 2px 8px">' +
    '<div class="meta" style="font-size:11px;font-weight:700;color:var(--success)">' +
      '<i class="fas fa-check-circle"></i> Tahun ' + esc(yr) + ': ' + m.months.length + ' bln · ' + m.settled.length + ' trx · Bonus ' + rp(m.totalBonusHak) +
    '</div>' +
    '<button class="btn" style="min-height:28px;padding:2px 8px;font-size:10.5px;font-weight:700;border-radius:8px" onclick="fetchAndShowTrxYear(\'' + esc(yr) + '\', true)">' +
      '<i class="fas fa-rotate"></i> Muat Ulang' +
    '</button>' +
  '</div>';

  const curTab = ["rekap", "staff", "semua"].includes(state.trxYearTab) ? state.trxYearTab : "rekap";
  const subTabs = '<div class="trx-subtab-bar-3">' +
    '<button class="trx-subtab-btn ' + (curTab==="rekap"?"active":"") + '" onclick="setTrxYearTab(\'rekap\')"><i class="fas fa-layer-group"></i> Per Bulan (' + m.months.length + ')</button>' +
    '<button class="trx-subtab-btn ' + (curTab==="staff"?"active":"") + '" onclick="setTrxYearTab(\'staff\')"><i class="fas fa-users"></i> Staff &amp; Bonus</button>' +
    '<button class="trx-subtab-btn ' + (curTab==="semua"?"active":"") + '" onclick="setTrxYearTab(\'semua\')"><i class="fas fa-list"></i> Trx (' + yearList.length + ')</button>' +
  '</div>';

  const tabContent = curTab === "semua"
    ? renderPaginatedTxListHtml(yearList)
    : (curTab === "staff" ? renderTrxStaffBonusList(m) : renderTrxMonthCardsHtml(m.months));

  return navBar +
    statusBar +
    renderTrxFilterBar() +
    renderTrxSummaryCardsHtml(m, {
      mode: "year",
      periodSuffix: "TAHUN " + yr,
      printAction: "printTrxYearSummary()",
      printLabel: "Cetak Rekap Tahun"
    }) +
    subTabs +
    tabContent;
}

function renderTrxCustomView(){
  const rk = getCustomRangeKey();
  const [s, e] = rk.split("__");
  const isLoaded = Boolean(state.trxCustomLoaded && state.trxCustomLoaded[rk] && state.trxCustomExtrasCache?.[rk]);
  const prevYear = String((Number(monthKey().slice(0,4)) || 2027) - 1);

  const presets = [
    ["today", "Hari Ini"],
    ["7d", "7 Hari"],
    ["30d", "30 Hari"],
    ["this_month", "Bulan Ini"],
    ["this_year", "Tahun Ini"],
    ["last_year", "Tahun " + prevYear],
  ];

  const navBar = renderTrxModeToggle('custom') +
  '<div class="card pad mb" style="padding:10px 12px;margin-bottom:10px">' +
    '<div class="trx-quick-chips">' +
      presets.map(([k, lbl]) => `<button type="button" class="trx-quick-chip" onclick="applyCustomQuickPreset('${k}')">${lbl}</button>`).join("") +
    '</div>' +
    '<div class="trx-range-grid">' +
      '<div><label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px">Dari Tanggal</label>' +
      '<input type="date" class="input" style="height:38px;min-height:38px;font-size:12px;font-weight:700;padding:4px 8px;border-radius:10px" value="' + esc(s) + '" onchange="changeTrxCustomRange(this.value, null)"></div>' +
      '<div><label style="font-size:10.5px;font-weight:700;color:var(--text-muted);display:block;margin-bottom:3px">Sampai Tanggal</label>' +
      '<input type="date" class="input" style="height:38px;min-height:38px;font-size:12px;font-weight:700;padding:4px 8px;border-radius:10px" value="' + esc(e) + '" onchange="changeTrxCustomRange(null, this.value)"></div>' +
    '</div>' +
    '<button class="btn primary full" style="min-height:40px;font-size:12.5px;font-weight:800;border-radius:11px" onclick="fetchAndShowTrxCustom(true)">' +
      '<i class="fas fa-magnifying-glass-chart"></i> Tampilkan Laporan Custom' +
    '</button>' +
  '</div>';

  if(trxLoadingCustom){
    return navBar + '<div class="card pad mb" style="text-align:center;padding:34px 16px;border-radius:16px">' +
      '<i class="fas fa-circle-notch fa-spin" style="font-size:26px;color:var(--primary);margin-bottom:8px"></i>' +
      '<div style="font-size:13.5px;font-weight:750;color:var(--text-main)">Memuat rentang ' + esc(s) + ' s/d ' + esc(e) + '...</div>' +
    '</div>';
  }

  if(!isLoaded){
    return navBar + '<div class="card pad mb read-saver-card" style="text-align:center;padding:24px 16px;border-radius:18px">' +
      '<div style="font-weight:800;font-size:14px;color:var(--text-main);margin-bottom:4px">Pilih Tanggal &amp; Cek Semua Data</div>' +
      '<div class="meta" style="font-size:11.5px;max-width:320px;margin:0 auto">Klik salah satu tombol cepat di atas atau pilih tanggal bebas lalu klik <b>Tampilkan Laporan Custom</b>.</div>' +
    '</div>';
  }

  const customList = getActiveTrxCustomList();
  const extras = state.trxCustomExtrasCache[rk] || {};
  const m = computeTrxPeriodMetrics(customList, extras);
  const useMonthlyBreakdown = m.days.length > 45 && m.months.length > 1;

  const statusBar = '<div style="display:flex;align-items:center;justify-content:space-between;margin:0 2px 8px">' +
    '<div class="meta" style="font-size:11px;font-weight:700;color:var(--success)">' +
      '<i class="fas fa-check-circle"></i> ' + formatIndoDateShort(s) + ' – ' + formatIndoDateShort(e) + ': ' + m.settled.length + ' trx · Bonus ' + rp(m.totalBonusHak) +
    '</div>' +
    '<button class="btn" style="min-height:28px;padding:2px 8px;font-size:10.5px;font-weight:700;border-radius:8px" onclick="fetchAndShowTrxCustom(true)">' +
      '<i class="fas fa-rotate"></i> Muat Ulang' +
    '</button>' +
  '</div>';

  const curTab = ["rekap", "staff", "semua"].includes(state.trxCustomTab) ? state.trxCustomTab : "rekap";
  const subTabs = '<div class="trx-subtab-bar-3">' +
    '<button class="trx-subtab-btn ' + (curTab==="rekap"?"active":"") + '" onclick="setTrxCustomTab(\'rekap\')"><i class="fas fa-layer-group"></i> ' + (useMonthlyBreakdown ? ('Bulanan (' + m.months.length + ')') : ('Harian (' + m.days.length + ')')) + '</button>' +
    '<button class="trx-subtab-btn ' + (curTab==="staff"?"active":"") + '" onclick="setTrxCustomTab(\'staff\')"><i class="fas fa-users"></i> Staff &amp; Bonus</button>' +
    '<button class="trx-subtab-btn ' + (curTab==="semua"?"active":"") + '" onclick="setTrxCustomTab(\'semua\')"><i class="fas fa-list"></i> Trx (' + customList.length + ')</button>' +
  '</div>';

  const tabContent = curTab === "semua"
    ? renderPaginatedTxListHtml(customList)
    : (curTab === "staff"
      ? renderTrxStaffBonusList(m)
      : (useMonthlyBreakdown ? renderTrxMonthCardsHtml(m.months) : renderTrxDayCardsHtml(m.days)));

  return navBar +
    statusBar +
    renderTrxFilterBar() +
    renderTrxSummaryCardsHtml(m, {
      mode: "custom",
      periodSuffix: formatIndoDateShort(s) + " – " + formatIndoDateShort(e),
      printAction: "printTrxCustomSummary()",
      printLabel: "Cetak Rekap Custom"
    }) +
    subTabs +
    tabContent;
}

window.activeTrxPageDateKey = function(){
  return String(state.drawerDate || state.txDate || dateKey()).slice(0, 10);
};

window.activeTrxPageList = function(){
  const dk = activeTrxPageDateKey();
  if(dk === dateKey()){
    return todayTx();
  }
  return (state.txForDrawerDate || [])
    .filter(t => !isDeleted(t) && !isTrialRecord(t) && String(t.dateKey || extractDateKey(t) || "").slice(0, 10) === dk)
    .sort((a, b) => Number(b.createdAtMs || b.updatedAtMs || 0) - Number(a.createdAtMs || a.updatedAtMs || 0));
};

renderTrx = function(){
  const dk = activeTrxPageDateKey();
  const isToday = dk === dateKey();
  const dateLabel = isToday ? "Hari Ini" : formatIndoDateShort(dk);
  const dateUpper = isToday ? "HARI INI" : formatIndoDateShort(dk).toUpperCase();
  const drawerCard = (typeof window.renderDrawerWithdrawalCard === 'function') ? window.renderDrawerWithdrawalCard() : '';

  if(!isToday && !state.drawerDateLoading && state.drawerDateLoadedKey !== dk && typeof setDrawerDate === 'function'){
    setTimeout(() => {
      if(activeTrxPageDateKey() === dk && !state.drawerDateLoading && state.drawerDateLoadedKey !== dk){
        setDrawerDate(dk);
      }
    }, 0);
  }

  if(!isToday && (state.drawerDateLoading || state.drawerDateLoadedKey !== dk)){
    const loadingCard = `<div class="card pad mb" style="text-align:center;padding:24px 16px"><i class="fas fa-circle-notch fa-spin" style="font-size:22px;color:var(--primary);margin-bottom:6px"></i><div style="font-size:13px;font-weight:700;color:var(--text-main)">Memuat transaksi tanggal ${esc(dateLabel)}...</div></div>`;
    return `<div class="wrap">${header("Transaksi","Riwayat transaksi - cetak simpan batal")}${drawerCard}${loadingCard}</div>`;
  }

  const list = activeTrxPageList(),
        settledList = list.filter(t => !isAdminDigitalUnsettled(t)),
        total = settledList.reduce((s,t) => s + Number(t.amount||0), 0);
  const pendingDigital = list.filter(t => (isAdminPpobTx(t) || isAdminZidStoreTx(t)) && getAdminDigitalStatus(t) === "Pending");
  const pendingBanner = pendingDigital.length ? `<div class="card pad mb" style="background:#fffbeb;border:1.5px solid #fcd34d;border-radius:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;"><div style="min-width:0;"><div style="font-size:12px;font-weight:900;color:#92400e;">⏳ ${pendingDigital.length} Transaksi Digital Masih PENDING</div><div style="font-size:11px;color:#b45309;margin-top:2px;">Belum masuk ke omset &amp; hitungan laci sebelum status Sukses.</div></div>${isToday ? `<button type="button" class="btn amber" style="font-size:11px;font-weight:800;padding:8px 10px;white-space:nowrap;" onclick="checkAllAdminPendingDigitalOrders(false)"><i class="fas fa-rotate"></i> Cek Semua</button>` : ""}</div>` : "";
  const ppobList = settledList.filter(t => isAdminPpobTx(t));
  const ppobOmset = ppobList.reduce((s,t) => s + Number(t.amount||t.price_sell||0), 0);
  const ppobModal = ppobList.reduce((s,t) => s + Number(t.price_modal||0), 0);
  const ppobProfit = ppobList.reduce((s,t) => s + Number(t.profit||Math.max(0, (t.amount||t.price_sell||0) - (t.price_modal||0))), 0);
  const ppobCard = ppobList.length ? `<div class="card pad mb" style="background:#f0fdf4;border:1.5px solid #bbf7d0;border-radius:16px;"><div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;"><div style="display:flex;align-items:center;gap:8px;"><div style="width:30px;height:30px;border-radius:8px;background:#16a34a;color:#fff;display:flex;align-items:center;justify-content:center;"><i class="fas fa-bolt"></i></div><div><div style="font-weight:800;font-size:13px;color:#166534;">DIGIFLAZZ PPOB ${esc(dateUpper)}</div><div class="meta" style="font-size:11px;">${ppobList.length} transaksi sukses • Non-bonus staf</div></div></div><span class="chip ok" style="font-size:10px;">Laba Bersih</span></div><div class="grid3" style="gap:8px;text-align:center;"><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #dcfce7;"><div class="tiny" style="color:var(--muted);">Omzet PPOB</div><div class="amt num" style="font-size:13.5px;color:var(--text-main);">${rp(ppobOmset)}</div></div><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #dcfce7;"><div class="tiny" style="color:var(--muted);">Modal Digiflazz</div><div class="amt num" style="font-size:13.5px;color:#dc2626;">${rp(ppobModal)}</div></div><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #dcfce7;"><div class="tiny" style="color:var(--muted);">Keuntungan</div><div class="amt num" style="font-size:13.5px;color:#16a34a;font-weight:900;">${rp(ppobProfit)}</div></div></div></div>` : "";
  const zidList = settledList.filter(t => isAdminZidStoreTx(t));
  const zidOmset = zidList.reduce((s,t) => s + Number(t.amount||t.price_sell||0), 0);
  const zidModal = zidList.reduce((s,t) => s + Number(t.price_modal||0), 0);
  const zidProfit = zidList.reduce((s,t) => s + Number(t.profit||Math.max(0, (t.amount||t.price_sell||0) - (t.price_modal||0))), 0);
  const zidCard = zidList.length ? `<div class="card pad mb" style="background:#eef2ff;border:1.5px solid #c7d2fe;border-radius:16px;"><div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;"><div style="display:flex;align-items:center;gap:8px;"><div style="width:30px;height:30px;border-radius:8px;background:#4f46e5;color:#fff;display:flex;align-items:center;justify-content:center;"><i class="fas fa-store"></i></div><div><div style="font-weight:800;font-size:13px;color:#312e81;">ZIDSTORE (PPOB &amp; AKRAB) ${esc(dateUpper)}</div><div class="meta" style="font-size:11px;">${zidList.length} transaksi sukses • Non-bonus staf</div></div></div><span class="chip" style="background:#4f46e5;color:#fff;font-size:10px;">Laba Bersih</span></div><div class="grid3" style="gap:8px;text-align:center;"><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #e0e7ff;"><div class="tiny" style="color:var(--muted);">Omzet ZidStore</div><div class="amt num" style="font-size:13.5px;color:var(--text-main);">${rp(zidOmset)}</div></div><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #e0e7ff;"><div class="tiny" style="color:var(--muted);">Modal ZidStore</div><div class="amt num" style="font-size:13.5px;color:#dc2626;">${rp(zidModal)}</div></div><div style="background:#fff;border-radius:10px;padding:8px 6px;border:1px solid #e0e7ff;"><div class="tiny" style="color:var(--muted);">Keuntungan</div><div class="amt num" style="font-size:13.5px;color:#4f46e5;font-weight:900;">${rp(zidProfit)}</div></div></div></div>` : "";
  const printAll = settledList.length ? `<div class="card pad mb trx-print-card"><button class="btn primary full" onclick="printTodayTransactions()"><i class="fas fa-print"></i> Cetak Semua Transaksi ${esc(dateLabel)}</button><div class="meta" style="margin-top:6px">Cetak ${settledList.length} transaksi lunas/sukses ${isToday ? "hari ini" : ("tanggal " + esc(dateLabel))} dalam 1 struk.</div></div>` : "";
  return `<div class="wrap">${header("Transaksi","Riwayat transaksi - cetak simpan batal")}${drawerCard}${pendingBanner}<div class="card pad mb"><div class="grid2"><div><div class="tiny">Total ${esc(dateLabel)}</div><div class="amt num">${rp(total)}</div></div><div><div class="tiny">Jumlah Sukses / Data</div><div class="amt num">${settledList.length} / ${list.length}</div></div></div></div>${ppobCard}${zidCard}${printAll}${renderTxList(list,true)}</div>`;
};

function renderTrxReportPage(){
  let subView = "";
  if(state.trxViewMode === 'month') subView = renderTrxMonthView();
  else if(state.trxViewMode === 'year') subView = renderTrxYearView();
  else if(state.trxViewMode === 'custom') subView = renderTrxCustomView();
  else subView = renderTrxDateView();
  return '<div class="wrap">' + header("Rekap & Laporan","Omzet, bonus, absensi & kas per periode") + subView + '</div>';
}
window.renderTrxReportPage = renderTrxReportPage;

window.openTransactionModal = () => {
  $("trxTitle").textContent = "Tambah Transaksi";
  $("trxId").value = "";
  $("trxAmount").value = "";
  $("trxUser").innerHTML = optionUsers(state.user?.username);
  resetAdminLiteProductItems("");
  modal("trxModal");
  setTimeout(() => $("adminTrxProductInput")?.focus?.(), 80);
};

window.editTransaction = id => {
  const t = findTxById(id);
  if(!t) return toast("Transaksi tidak ditemukan", true);
  $("trxTitle").textContent = "Edit Transaksi";
  $("trxId").value = t.id;
  $("trxUser").innerHTML = optionUsers(t.user);
  resetAdminLiteProductItems(t.note || "");
  $("trxAmount").value = rupiah(t.amount);
  modal("trxModal");
  setTimeout(() => $("adminTrxProductInput")?.focus?.(), 80);
};

window.saveTransaction = async(printAfterSave=false, paymentMethod="") => {
  const id = $("trxId").value,
        username = cleanUser($("trxUser").value),
        u = userBy(username),
        amount = parseMoney($("trxAmount").value),
        note = adminLiteProductText();
  if(!username || !u) return toast("Pilih user", true);
  if(amount <= 0) return toast("Nominal wajib lebih dari 0", true);
  if(!paymentMethod){
    adminLitePendingTxDraft = { id, username, amount, note, printAfterSave: Boolean(printAfterSave) };
    return openAdminLitePaymentModal(adminLitePendingTxDraft);
  }
  const payment = normalizeAdminLitePaymentMethod(paymentMethod);
  if(!payment) return toast("Pilih Cash atau QRIS / Transfer", true);
  const paymentText = adminLitePaymentLabel(payment);
  setBusy(true);
  try{
    const old = id ? findTxById(id) : null,
          createdAtMs = id ? Number(old?.createdAtMs || Date.now()) : Date.now(),
          targetDateKey = old?.dateKey || dateKey(),
          targetMonthKey = old?.monthKey || monthKey(),
          payload = {
            ...trialFlagsForUser(u),
            user: username,
            name: u.name || username,
            note,
            amount,
            paymentMethod: payment,
            paymentLabel: paymentText,
            paymentStatus: "success",
            paymentCashOutType: payment === "qris_transfer" ? "qris" : "",
            isNonCashPayment: payment === "qris_transfer",
            paymentConfirmed: true,
            paymentConfirmedAtMs: Date.now(),
            dateKey: targetDateKey,
            monthKey: targetMonthKey,
            userRole: u.role || "staff",
            role: u.role || "staff",
            bonusGroup: isDaily(u) ? "harian" : "staff",
            bonusRate: getUserRate(u),
            bonusPercent: Number((getUserRate(u)*100).toFixed(3)),
            transactionBonusRate: getUserRate(u),
            transactionBonusPercent: Number((getUserRate(u)*100).toFixed(3)),
            bonusLogicVersion: 3,
            source: old?.source || "admin_lite_manual",
            deleted: false,
            updatedAt: serverTimestamp(),
            updatedAtMs: Date.now(),
            updatedBy: state.user.username,
            updatedByName: state.user.name
          };
    let savedId = id;
    if(id){
      await setDoc(doc(db, "transactions", id), payload, { merge: true, localDoc: old });
    } else {
      const ref = await addDoc(collection(db, "transactions"), { ...payload, createdAt: serverTimestamp(), createdAtMs, createdBy: state.user.username });
      savedId = ref.id;
    }
    const savedTx = { id: savedId, ...(old||{}), ...payload, createdAtMs };
    localUpsert("tx", savedTx);
    syncSavedTxToCaches(savedTx);
    closeDynamicSheet("adminLitePaymentModal");
    closeModal("trxModal");
    adminLitePendingTxDraft = null;
    finishLocalWrite();
    if(state.page === 'trx' || state.page === 'rekapTrx') render();
    if(printAfterSave){
      toast("Transaksi tersimpan, mencetak struk");
      setTimeout(() => directPrintReceiptText(receiptTextForTx(savedTx), "Struk Transaksi Baru"), 120);
    } else {
      toast("Transaksi tersimpan - " + paymentText);
    }
  }catch(e){
    toast(e.message || "Gagal simpan transaksi", true);
  }finally{
    setBusy(false);
  }
};

window.addAdminLiteProductItem = addAdminLiteProductItem;
window.removeAdminLiteProductItem = removeAdminLiteProductItem;
window.handleAdminLiteProductKey = handleAdminLiteProductKey;
window.updateAdminLiteProductAddButton = updateAdminLiteProductAddButton;
window.pickAdminTrxProductSuggest = pickAdminTrxProductSuggest;
window.hideAdminTrxProductSuggest = hideAdminTrxProductSuggest;

const deleteManualBonusOriginalForTargetReset = window.deleteManualBonus;
window.deleteManualBonus = async id => {
  const row = state.manual.find(x => String(x.id) === String(id));
  if(!row || !isTargetAutoBonusRow(row)) return deleteManualBonusOriginalForTargetReset(id);
  if(isDeleted(row)) return toast("Bonus target otomatis tidak ditemukan", true);
  const pin = await askPin("Reset bonus target otomatis untuk " + userName(row.user) + "?\nNominal: " + rp(Math.abs(Number(row.amount||0))) + "\n\nMasukkan PIN admin:");
  if(!pin) return;
  if (!(await verifyAdminPinOnServer(pin))) return;
  setBusy(true);
  try{
    const patch = { deleted: true, status: "deleted", deletedAt: serverTimestamp(), deletedAtMs: Date.now(), deletedBy: state.user.username, deletedByName: state.user.name };
    await setDoc(doc(db, "manualBonuses", id), patch, { merge: true });
    await resetAdminTargetAutoBonusAfterDelete(row);
    localMerge("manual", id, patch);
    finishLocalWrite();
    toast("Bonus target otomatis direset");
  }catch(e){
    toast(e.message || "Gagal reset bonus target", true);
  }finally{
    setBusy(false);
  }
};
window.deleteTargetAutoBonus = window.deleteManualBonus;

window.deleteTransaction = async id => {
  const t = findTxById(id);
  if(!t) return toast("Transaksi tidak ditemukan", true);
  const pin = await askPin("Hapus transaksi ini?\n" + (t.name||userName(t.user)||"-") + " - " + rp(t.amount) + "\n" + String(t.note||"Transaksi").trim() + "\n\nMasukkan PIN admin:");
  if(!pin) return;
  if (!(await verifyAdminPinOnServer(pin))) return;
  if(!confirm("Yakin hapus transaksi ini? Data dibuat soft-delete.")) return;
  setBusy(true);
  try{
    const patch = { deleted: true, deletedAt: serverTimestamp(), deletedAtMs: Date.now(), deletedBy: state.user.username, deletedByName: state.user.name };
    await setDoc(doc(db, "transactions", id), patch, { merge: true, localDoc: t });
    localMerge("tx", id, patch);
    syncDeletedTxToCaches(id, patch);
    finishLocalWrite();
    if(state.page === 'trx' || state.page === 'rekapTrx') render();
    toast("Transaksi dihapus");
    adminApplyDailyTarget().catch(e => console.warn("cek target setelah hapus gagal", e?.code||e?.message||e));
  }catch(e){
    toast(e.message || "Gagal hapus", true);
  }finally{
    setBusy(false);
  }
};

/* === KASMINI STYLE HOME MENU OVERRIDE - ROCKY ADMIN === */
header=(title,subtitle)=>`<div class="ks-page-head"><button class="ks-page-back" onclick="go('home')" title="Kembali"><i class="fas fa-chevron-left"></i></button><div class="ks-page-title"><h1>${esc(title)}</h1><div class="sub">${esc(subtitle||'')}</div></div><button class="ks-page-action" onclick="refreshFromHeader()" title="Refresh"><i class="fas fa-rotate"></i></button></div>`;
showLogin=function(){
  $("tabs").classList.add("hide");
  $("fab").classList.add("hide");
  const wavePath="M0,0 L390,0 L390,30 C376,20 356,22 344,44 C332,68 310,82 288,74 C266,66 260,34 242,30 C222,26 216,58 194,54 C174,50 166,22 146,28 C126,34 126,76 102,78 C78,80 68,42 46,38 C26,34 14,50 0,46 Z";
  $("view").innerHTML=`<section class="ks-login ks-login-wave">
    <div class="ks-wave-shell">
      <div class="ks-wave-hero">
        <div class="ks-wave-hero-inner">
          <h1 class="ks-wave-title">Sign In</h1>
        </div>
        <svg class="ks-wave-svg" viewBox="0 0 390 92" preserveAspectRatio="none" aria-hidden="true">
          <path fill="currentColor" opacity="0.1" transform="translate(0,6)" d="${wavePath}"/>
          <path fill="currentColor" d="${wavePath}"/>
        </svg>
      </div>
      <div class="ks-wave-body">
        <h2 class="ks-wave-welcome">Welcome Back!</h2>
        <div class="ks-wave-sub">Admin Only &middot; Rocky Hijab</div>
        <div class="ks-wave-form">
          <label class="ks-wave-field" for="loginUser">
            <svg class="ks-wave-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>
            <input id="loginUser" class="ks-wave-input" placeholder="Username admin" autocomplete="username" onkeydown="if(event.key==='Enter'){event.preventDefault();document.getElementById('loginPin')?.focus();}">
          </label>
          <label class="ks-wave-field" for="loginPin">
            <svg class="ks-wave-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
            <input id="loginPin" class="ks-wave-input" type="password" inputmode="numeric" placeholder="PIN" autocomplete="current-password" onkeydown="if(event.key==='Enter'){event.preventDefault();login();}">
            <button type="button" class="ks-wave-eye" aria-label="Lihat PIN" onclick="const i=document.getElementById('loginPin');if(!i)return;const s=i.type==='password';i.type=s?'text':'password';this.setAttribute('aria-label',s?'Sembunyikan PIN':'Lihat PIN');this.classList.toggle('is-open',s);">
              <svg class="eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.58 10.58a2 2 0 1 0 2.83 2.83"/><path d="M9.88 4.24A10.9 10.9 0 0 1 12 4c5 0 9.27 3.11 11 8-1 2.74-2.8 4.94-5.13 6.26"/><path d="M6.61 6.61A13.5 13.5 0 0 0 1 12c1.73 4.89 6 8 11 8 1.54 0 3-.3 4.35-.84"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
              <svg class="eye-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
          </label>
          <button type="button" class="ks-wave-submit" onclick="login()">Masuk</button>
          <div class="ks-wave-note">Koleksi Terbaik Untuk Muslimah Hebat</div>
        </div>
      </div>
    </div>
  </section>`;
  syncThemeUi();
};
const KS_ARC_SVG_PATHS = {
  'fa-box': '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  'fa-unlock-keyhole': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
  'fa-receipt': '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/>',
  'fa-gift': '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  'fa-list-check': '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  'fa-wallet': '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  'fa-users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  'fa-cash-register': '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><path d="M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h8"/>',
  'fa-clipboard-list': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
  'fa-money-bill-transfer': '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
  'fa-print': '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  'fa-calendar-days': '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  'fa-sliders': '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  'fa-calendar-alt': '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>',
  'fa-database': '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  'fa-right-from-bracket': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  'fa-bell': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  'fa-bars': '<line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/>',
  'fa-rotate': '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  'fa-motorcycle': '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h2.5l2 5"/><path d="M9 17.5h5l3-6H8.5l-2 6"/><path d="M10 11.5V9h3"/>',
  'fa-bolt': '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  'fa-pen-to-square': '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4Z"/>'
};
const KS_MENU_COLOR_THEMES = {
  'Produk':        { fg: '#7c3aed', darkFg: '#c4b5fd' },
  'Buka Fitur':    { fg: '#d97706', darkFg: '#fcd34d' },
  'Order':         { fg: '#059669', darkFg: '#6ee7b7' },
  'Riwayat':       { fg: '#2563eb', darkFg: '#93c5fd' },
  'Bonus':         { fg: '#db2777', darkFg: '#f9a8d4' },
  'Ops':           { fg: '#0d9488', darkFg: '#5eead4' },
  'Gajian':        { fg: '#16a34a', darkFg: '#86efac' },
  'User':          { fg: '#4f46e5', darkFg: '#a5b4fc' },
  'PPOB':          { fg: '#ea580c', darkFg: '#fdba74' },
  'Catatan':       { fg: '#ca8a04', darkFg: '#fde047' },
  'Transfer':      { fg: '#0284c7', darkFg: '#7dd3fc' },
  'Printer':       { fg: '#475569', darkFg: '#cbd5e1' },
  'Rekap':         { fg: '#0891b2', darkFg: '#67e8f9' },
  'Atur Target':   { fg: '#e11d48', darkFg: '#fda4af' },
  'Jadwal Target': { fg: '#9333ea', darkFg: '#d8b4fe' },
  'Backup':        { fg: '#1d4ed8', darkFg: '#93c5fd' }
};
function ksArcIcon(icon, size = 23){
  const body = KS_ARC_SVG_PATHS[icon];
  if(!body) return `<i class="fas ${icon}"></i>`;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
function ksMenu(label,sub,icon,action){
  const t = KS_MENU_COLOR_THEMES[label];
  const vars = t ? ` style="--m-fg:${t.fg};--m-dfg:${t.darkFg}"` : '';
  return `<button class="ks-menu-card"${vars} onclick="${action}"><div class="ks-menu-ico">${ksArcIcon(icon, 24)}</div><strong>${label}</strong>${sub?`<small>${sub}</small>`:""}</button>`;
}
function confirmAdminLogout(){
  if(confirm('Keluar dari akun Admin Only?'))logout();
}
window.confirmAdminLogout=confirmAdminLogout;
function openKasminiMenu(){
  const loaded=state.monthlyLoaded;
  const body=`<div class="ks-quick-grid"><button class="btn primary" onclick="closeDynamicSheet('kasminiQuickMenu');refreshFromHeader()"><i class="fas fa-rotate"></i> Refresh</button><button class="btn amber" onclick="closeDynamicSheet('kasminiQuickMenu');loadMonthlyLite(${loaded?'true':'false'})"><i class="fas fa-cloud-arrow-down"></i> ${loaded?'Reload':'Load'} Bulanan</button><button class="btn green" onclick="closeDynamicSheet('kasminiQuickMenu');openProductReportModal()"><i class="fas fa-chart-pie"></i> Produk Terlaris</button><button class="btn red" onclick="closeDynamicSheet('kasminiQuickMenu');confirmAdminLogout()"><i class="fas fa-right-from-bracket"></i> Keluar</button></div>`;
  openDynamicSheet('kasminiQuickMenu','Menu Admin','Aksi cepat Rocky Admin',body);
}
window.openKasminiMenu=openKasminiMenu;

window.openProductReportModal = function() {
  const mk = monthKey();
  const d = new Date();
  const todayStr = dateKey(d);
  const firstDayStr = `${mk}-01`;
  const sd = $('prStartDate'), ed = $('prEndDate'), c = $('prChartContainer');
  if (sd) sd.value = firstDayStr;
  if (ed) ed.value = todayStr;
  if (c) c.innerHTML = '';
  openModal('productReportModal');
};

window.loadProductReport = async function() {
  const sd = $('prStartDate')?.value;
  const ed = $('prEndDate')?.value;
  if (!sd || !ed) return toast('Harap pilih tanggal mulai dan akhir');
  if (sd > ed) return toast('Tanggal akhir harus lebih besar atau sama dengan tanggal mulai');
  
  const c = $('prChartContainer');
  if (c) c.innerHTML = '<div style="color:var(--muted);text-align:center;font-size:13px;padding:20px"><div class="spin" style="margin:0 auto 10px;display:block"></div>Memuat data transaksi...</div>';
  
  try {
    const txQ = query(collection(db, "transactions"), where("dateKey", ">=", sd), where("dateKey", "<=", ed), limit(10000));
    const txSnap = await getDocs(txQ);
    const txs = txSnap.docs.map(d=>d.data());
    
    const productCounts = new Map();
    for (const t of txs) {
      if(t.deleted) continue;
      const noteLines = String(t.note||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
      for (const line of noteLines) {
        if(line==='Transaksi' || line==='-') continue;
        let pName = line;
        let qty = 1;
        const lower = line.toLowerCase();
        if (lower.includes(' qty ')) {
          const parts = line.split(/ qty /i);
          pName = parts[0].trim();
          const parsedQty = parseInt(parts[1], 10);
          if (!isNaN(parsedQty)) qty = parsedQty;
        }
        if(pName) {
          const norm = adminLiteProductName(pName) || pName;
          productCounts.set(norm, (productCounts.get(norm)||0) + qty);
        }
      }
    }
    
    let arr = Array.from(productCounts.entries()).map(([name, qty])=>({name, qty}));
    arr.sort((a,b)=>b.qty - a.qty);
    
    if(!arr.length) {
      if(c) c.innerHTML = '<div style="color:var(--muted);text-align:center;font-size:13px;padding:20px">Tidak ada data penjualan pada rentang tanggal tersebut.</div>';
      return;
    }
    
    const maxQty = arr[0].qty;
    let html = `<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Menampilkan penjualan dari ${arr.length} macam produk:</div>`;
    
    html += arr.map((item, i) => {
      const pct = maxQty > 0 ? (item.qty / maxQty) * 100 : 0;
      const medal = i===0?'🥇':i===1?'🥈':i===2?'🥉':'';
      return `
        <div style="display:flex;flex-direction:column;gap:4px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:700;">
            <span style="color:var(--text-main);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${medal} ${esc(item.name)}</span>
            <span style="color:var(--primary);flex-shrink:0;margin-left:8px;">${item.qty} pcs</span>
          </div>
          <div style="width:100%;background:rgba(244,114,182,0.15);border-radius:6px;height:14px;overflow:hidden;">
            <div style="width:${pct}%;background:var(--primary);height:100%;border-radius:6px;transition:width 0.5s ease;"></div>
          </div>
        </div>
      `;
    }).join('');
    
    if(c) c.innerHTML = html;
  } catch (err) {
    console.error(err);
    if(c) c.innerHTML = '<div style="color:var(--red);text-align:center;font-size:13px;padding:20px">Gagal memuat data: '+esc(err.message||err)+'</div>';
  }
};

renderHome=function(){
  const tToday=todayTx(),settledToday=tToday.filter(t=>!isAdminDigitalUnsettled(t)),totalToday=settledToday.reduce((sum,t)=>sum+adminSettledTxAmount(t),0),ded=financeDeductions(),cashFisik=Math.max(0,adminRoundRp(totalToday-ded.total));
  const ydKeyToday=adminYesterdayKey(state.txDate||dateKey());
  const ydLoaded=Boolean(state.adminYdDrawerData&&(!state.adminYdDrawerData.dk||state.adminYdDrawerData.dk===ydKeyToday));
  const ydNominal=ydLoaded?Math.max(0,computeAdminYesterdayDrawerNominal(state.adminYdDrawerData)):0;
  const ydSalesTotal=ydLoaded?Math.max(0,computeAdminYesterdaySalesTotal(state.adminYdDrawerData)):0;
  const isBelowYesterday=ydLoaded&&ydSalesTotal>0&&totalToday<ydSalesTotal;
  const isAboveYesterday=ydLoaded&&ydSalesTotal>0&&totalToday>ydSalesTotal;
  const topBgStyle=' style="background:linear-gradient(135deg,#7c3aed,#5b21b6)!important;color:#ffffff!important;border:1px solid #6d28d9!important;box-shadow:none!important"';
  const topPrimaryColor='#ffffff';
  const topSubColor='rgba(255,255,255,.80)';
  const topDividerColor='rgba(255,255,255,.18)';
  const topPillBg='rgba(255,255,255,.18)';
  const topPillColor='#ffffff';
  const topNegativeColor='#fca5a5';
  const hasYdCash=ydLoaded&&ydNominal>0;
  const activeDk=String(state.txDate||dateKey()).slice(0,10);
  const reserveToday=(state.adminChangeReserve&&!state.adminChangeReserve.deleted&&String(state.adminChangeReserve.date_key||'').slice(0,10)===activeDk)?state.adminChangeReserve:null;
  const rowStyle=`display:flex;justify-content:space-between;align-items:baseline;gap:10px;line-height:1.35;color:${topPrimaryColor}`;
  const subRowStyle=`display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:11px;color:${topSubColor};line-height:1.4;padding-left:10px`;
  const dividerStyle=`border-top:1px solid ${topDividerColor};margin:6px 0`;
  const amtStyle="white-space:nowrap;font-variant-numeric:tabular-nums";
  let totalKembalian=0;
  let reserveRowsHtml='';
  if(reserveToday){
    const reserveBase=Number(reserveToday.amount||0);
    const reserveTime=Number(reserveToday.created_at_ms||0);
    const cashAfterReserve=settledToday.reduce((sum,t)=>{
      if(Number(t.createdAtMs||0)<=reserveTime)return sum;
      const pm=String(t.paymentMethod||t.paymentLabel||t.payment||'').toLowerCase();
      return(!pm.includes('qris')&&!pm.includes('transfer'))?sum+adminSettledTxAmount(t):sum;
    },0);
    const cashExpAfterReserve=sumAdminPostCloseLaciDeductions(state.cashRows||[],reserveTime);
    totalKembalian=reserveBase+cashAfterReserve-cashExpAfterReserve;
    const totalLaciNow=cashFisik+(hasYdCash?ydNominal:0);
    const siapSetor=totalLaciNow-totalKembalian;
    const setorLabel=siapSetor<0?'Kurang':'Siap setor';
    const setorColor=siapSetor<0?topNegativeColor:topPrimaryColor;
    reserveRowsHtml=`<div style="${dividerStyle}"></div><div style="${subRowStyle}"><span>Kembalian besok</span><b style="${amtStyle};color:${topNegativeColor};font-weight:700">-${rp(totalKembalian)}</b></div><div style="${subRowStyle};color:${topPrimaryColor}"><span>${setorLabel}</span><b style="${amtStyle};color:${setorColor};font-size:12px;font-weight:800">${rp(Math.abs(siapSetor))}</b></div>`;
  }
  const totalLaciAll=cashFisik+(hasYdCash?ydNominal:0);
  const siapSetorAll=totalLaciAll-totalKembalian;
  const topSetorLabel=siapSetorAll<0?'Kurang':'Siap setor';
  const topSetorColor=siapSetorAll<0?topNegativeColor:topPrimaryColor;
  const salesDiff=totalToday-ydSalesTotal;
  const salesDiffText=salesDiff>0?`▲ +${rp(salesDiff)}`:(salesDiff<0?`▼ -${rp(Math.abs(salesDiff))}`:'sama');
  const salesDiffColor=salesDiff<0?topNegativeColor:topPrimaryColor;
  const ydCompareRowHtml=(ydLoaded&&ydSalesTotal>0)
    ? `<div style="${subRowStyle};margin-top:2px"><span>vs kemarin (${rp(ydSalesTotal)})</span><b style="${amtStyle};color:${salesDiffColor};font-weight:700">${salesDiffText}</b></div>`
    : '';
  const isReportOpen=state.homeReportOpen===true;
  const reportBodyHtml=isReportOpen
    ? `<div style="${rowStyle};font-size:12.5px"><span style="white-space:nowrap;color:${topSubColor}">Penjualan</span><b style="${amtStyle};font-size:13.5px;color:${topPrimaryColor};font-weight:800">${rp(totalToday)}</b></div>${ydCompareRowHtml}${hasYdCash
      ? `<div style="${dividerStyle};margin-bottom:0;padding-top:6px"><div style="${rowStyle};font-size:12.5px"><span style="white-space:nowrap;color:${topSubColor}">Total Laci</span><b style="${amtStyle};font-size:14px;color:${topPrimaryColor};font-weight:800">${rp(totalLaciAll)}</b></div><div style="${subRowStyle};margin-top:3px"><span>Cash hari ini</span><b style="${amtStyle};color:${topPrimaryColor};font-weight:600">${rp(cashFisik)}</b></div><div style="${subRowStyle}"><span>+ Kemarin</span><b style="${amtStyle};color:${topSubColor};font-weight:600">${rp(ydNominal)}</b></div>${reserveRowsHtml}</div>`
      : `<div style="margin-top:3px"><div style="${rowStyle};font-size:12.5px"><span style="white-space:nowrap;color:${topSubColor}">Cash Fisik</span><b style="${amtStyle};font-size:13.5px;color:${topPrimaryColor};font-weight:800">${rp(cashFisik)}</b></div>${reserveRowsHtml}</div>`}`
    : `<div style="${rowStyle};font-size:12.5px"><span style="white-space:nowrap;color:${topSubColor}">${topSetorLabel}</span><b style="${amtStyle};font-size:18px;color:${topSetorColor};font-weight:800">${rp(Math.abs(siapSetorAll))}</b></div>`;
  const bonus=dailyBonusSummary();
  const loaded=state.monthlyLoaded;
  const userLabel=state.user?.name||state.user?.username||'Admin';
  const monthRows=loaded?visibleTx().filter(t=>String(t.monthKey||String(t.dateKey||"").slice(0,7))===monthKey()):[];
  const totalMonth=monthRows.reduce((sum,t)=>sum+adminSettledTxAmount(t),0);
  const onlineUnread=onlineOrdersUnreadCount();
  const unlockPending=pendingUnlockCount();
  const unlockTotal=unlockRequestRows().length;
  const menus=[
    ['Buka Fitur',unlockPending?`${unlockPending} menunggu`:(unlockTotal?`${unlockTotal} riwayat`:'Riwayat'),'fa-unlock-keyhole',"go('unlockRequests')"],
    ['Order',instantOrderActiveCount()?`${instantOrderActiveCount()} aktif`:'Instan','fa-motorcycle',"go('instantOrder')"],
    ['Riwayat','Transaksi','fa-receipt',"go('trx')"],
    ['Bonus','Rekap','fa-gift',"go('bonus')"],
    ['Ops','Closing','fa-list-check',"go('ops')"],
    ['Gajian','Staff','fa-wallet',"go('gajian')"],
    ['User','Admin','fa-users',"go('team')"],
    ['PPOB','Digital','fa-bolt',"go('ppob')"],
    ['Catatan','Home Staff','fa-clipboard-list',"go('control')"],
    ['Transfer','EDC & QRIS','fa-money-bill-transfer',"go('transfer')"],
    ['Printer','Pengaturan','fa-print',"openPrinterSettingsModal()"],
    ['Rekap','Laporan','fa-calendar-days',"go('rekapTrx')"],
    ['Atur Target','Harian','fa-sliders',"openAdminDailyTargetSettings()"],
    ['Jadwal Target','Harian','fa-calendar-alt',"openAdminTargetScheduleModal()"],
    ['Backup','Data','fa-database',"go('backupData')"]
  ];
  const isQuickPanelOpen=state.adminHomeCardsPanelOpen===true;
  return `<section class="ks-home"><div class="ks-top"${topBgStyle}><div class="ks-today"><div onclick="toggleHomeReport()" style="cursor:pointer;-webkit-tap-highlight-color:transparent" title="Tap untuk buka/tutup rincian"><div class="ks-today-title" style="justify-content:space-between;align-items:center;gap:6px;width:100%;margin-bottom:${isReportOpen?'8px':'4px'};color:${topPrimaryColor}"><span style="white-space:nowrap;display:inline-flex;align-items:center;gap:6px">Laporan Hari Ini${isBelowYesterday?`<span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:#dc2626;color:#ffffff">▼ Turun</span>`:''}</span><span style="display:inline-flex;align-items:center;gap:6px;flex-shrink:0">${!isReportOpen?`<b style="${amtStyle};font-size:12.5px;color:${topPrimaryColor};font-weight:800">${rp(totalToday)}</b>`:''}<span style="display:inline-flex;align-items:center;gap:4px;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;background:${topPillBg};color:${topPillColor};white-space:nowrap">${isReportOpen?'Tutup ▴':'Detail ▾'}</span></span></div>${reportBodyHtml}</div></div></div><div class="ks-content"><div class="ks-outlet" onclick="toggleAdminHomeQuickPanel()" style="cursor:pointer;-webkit-tap-highlight-color:transparent" title="Tap untuk buka/tutup Target"><div class="ks-outlet-info"><h2 style="display:flex;align-items:center;gap:6px">Rocky Hijab <span style="font-size:12px;opacity:.55;font-weight:700">${isQuickPanelOpen?'▴':'▾'}</span></h2><p><i class="fas fa-location-dot"></i><span>${esc(userLabel)} - ${dateKey()}</span></p></div><div class="ks-outlet-actions"><button class="ks-menu-btn" id="homeRefreshIcon" onclick="event.stopPropagation();homeRefresh()" title="Tap untuk refresh data">${ksArcIcon('fa-rotate', 18)}</button><button class="ks-menu-btn" onclick="event.stopPropagation();openKasminiMenu()" title="Menu">${ksArcIcon('fa-bars', 20)}</button><button class="ks-edit" onclick="event.stopPropagation();go('team')" title="User">${ksArcIcon('fa-pen-to-square', 20)}</button><button class="ks-menu-btn ks-logout-btn" onclick="event.stopPropagation();confirmAdminLogout()" title="Keluar Akun" aria-label="Keluar Akun">${ksArcIcon('fa-right-from-bracket', 18)}</button></div></div><div class="ks-deduction-grid"><div class="ks-deduction-card"><div class="ks-deduction-label">OPRASIONAL</div><div class="ks-deduction-val num">${rp(ded.ops)}</div></div><div class="ks-deduction-card"><div class="ks-deduction-label">QRIS</div><div class="ks-deduction-val num">${rp(ded.qris)}</div></div><div class="ks-deduction-card"><div class="ks-deduction-label">TABUNGAN</div><div class="ks-deduction-val num">${rp(ded.tabungan)}</div></div></div><div class="ks-menu-grid">${menus.map(m=>ksMenu(m[0],m[1],m[2],m[3])).join('')}</div><div class="card pad" style="margin-top:18px;border-radius:24px"><div class="grid3"><div><div class="tiny">Bonus Hari Ini</div><div class="amt num">${rp(bonus.total)}</div></div><div><div class="tiny">Trx Hari Ini</div><div class="amt num">${settledToday.length}</div></div><div><div class="tiny">Bulan Ini</div><div class="amt num">${loaded?rp(totalMonth):'Manual'}</div></div></div></div></div><button class="ks-bottom-transaction" onclick="openTransactionModal()">${ksArcIcon('fa-cash-register', 22)}<span>Transaksi</span></button></section>`;
};
render=function(){
  if(!state.user)return showLogin();
  $("tabs").classList.add("hide");
  $("fab").classList.add("hide");
  const map={home:renderHome,trx:renderTrx,rekapTrx:renderTrxReportPage,backupData:renderBackupDataPage,bonus:renderBonus,gajian:renderPayroll,team:renderTeam,ops:renderOps,cashier:renderCashier,ppob:renderPpobPage,instantOrder:renderInstantOrderPage,control:renderControlPage,transfer:renderTransferPage,unlockRequests:renderUnlockRequestsPage,products:renderProductsPage};
  $("view").innerHTML=map[state.page]?.()||renderHome();
  syncUserSelects();
  syncThemeUi();
};




/* === PESANAN ONLINE V7: badge notif hilang setelah dibaca + detail auto read === */
state.onlineOrders = Array.isArray(state.onlineOrders) ? state.onlineOrders : [];
state.onlineOrderFilter = state.onlineOrderFilter || 'all';
state.onlineOrderError = '';
state.onlineOrdersLoadedAt = state.onlineOrdersLoadedAt || 0;
let onlineRealtimeChannel = null;

function onlineSafeArray(v){ return Array.isArray(v) ? v : []; }
function onlineOrderPaymentStatus(o){ return String(o?.payment_status || o?.paymentStatus || o?.status_pembayaran || o?.status || 'PENDING').toUpperCase(); }
function onlineOrderStatus(o){ return String(o?.order_status || o?.orderStatus || o?.status_pesanan || 'NEW').toUpperCase(); }
function onlineIsPaid(o){ const s=onlineOrderPaymentStatus(o); return s==='PAID' || s==='SETTLEMENT' || s==='CAPTURE'; }
function onlineIsPending(o){ const s=onlineOrderPaymentStatus(o); return s==='PENDING' || s==='WAITING' || s==='UNPAID' || s==='CHALLENGE'; }
function onlineIsDone(o){ const s=onlineOrderStatus(o); return s==='DONE' || s==='SELESAI' || s==='SHIPPED'; }
function onlineIsNew(o){
  // Kalau kolom is_new sudah ada, jadikan itu sumber utama.
  // Bug sebelumnya: is_new sudah false tapi admin_read_at kosong masih dihitung unread.
  if(o && Object.prototype.hasOwnProperty.call(o, 'is_new')) return o.is_new === true;
  return !o?.admin_read_at && onlineOrderStatus(o)==='NEW';
}
function onlineOrdersUnreadCount(){ return onlineSafeArray(state.onlineOrders).filter(o=>!o?.deleted_at && onlineIsNew(o)).length; }
function onlineOrderTotal(o){ return Number(o?.total_amount ?? o?.total ?? o?.amount ?? o?.gross_amount ?? 0) || 0; }
function onlineOrderCustomerName(o){ return String(o?.customer_name || o?.nama_customer || o?.name || o?.nama || '-'); }
function onlineOrderPhone(o){ return String(o?.customer_phone || o?.phone || o?.no_wa || o?.wa || o?.whatsapp || ''); }
function onlineOrderAddress(o){ return String(o?.customer_address || o?.address || o?.alamat || '-'); }
function onlineOrderNote(o){ return String(o?.customer_note || o?.note || o?.catatan || o?.description || ''); }
function onlineOrderCreated(o){
  const raw=o?.created_at || o?.createdAt || o?.createdAtMs || o?.date;
  const d=typeof raw==='number'?new Date(raw):new Date(raw || Date.now());
  if(!Number.isFinite(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID',{day:'2-digit',month:'short'})+', '+d.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
}
function onlineOrderItemsText(o){
  const rows = onlineSafeArray(o?.online_order_items || o?.items || o?.order_items);
  if(rows.length){
    return rows.map(it=>`${it.product_name || it.name || it.title || 'Produk'} x ${it.qty || it.quantity || 1}`).join(', ');
  }
  return String(o?.product_name || o?.produk || o?.product || 'Pembayaran Order WhatsApp x 1');
}
function onlinePaymentClass(o){
  const s=onlineOrderPaymentStatus(o).toLowerCase();
  if(s.includes('paid')||s.includes('settlement')||s.includes('capture')) return 'paid';
  if(s.includes('fail')||s.includes('cancel')||s.includes('expire')||s.includes('deny')) return s.includes('expire')?'expired':(s.includes('cancel')?'cancelled':'failed');
  return 'pending';
}
function onlinePaymentLabel(o){ const s=onlineOrderPaymentStatus(o); return (s==='SETTLEMENT'||s==='CAPTURE')?'PAID':s; }
function onlineStatusLabel(o){ const s=onlineOrderStatus(o); if(s==='DONE'||s==='SELESAI'||s==='SHIPPED')return'SELESAI'; if(s==='PROCESSING')return'PROSES'; return s==='NEW'?'BARU':s; }
function onlineVisibleOrders(){
  const f=state.onlineOrderFilter || 'all';
  return onlineSafeArray(state.onlineOrders).filter(o=>{
    if(o?.deleted_at) return false;
    if(f==='new') return onlineIsNew(o);
    if(f==='paid') return onlineIsPaid(o);
    if(f==='pending') return onlineIsPending(o);
    if(f==='done') return onlineIsDone(o);
    return true;
  });
}
async function tryOnlineOrderQuery({withItems=true, filterDeleted=true}={}){
  let select = withItems ? '*, online_order_items(*)' : '*';
  let q = supabase.from('online_orders').select(select);
  if(filterDeleted) q = q.is('deleted_at', null);
  return await q.order('created_at', { ascending:false }).limit(150);
}
async function loadOnlineOrders(showToast=false){
  try{
    state.onlineOrderError='';
    const attempts=[
      {withItems:true, filterDeleted:true},
      {withItems:false, filterDeleted:true},
      {withItems:true, filterDeleted:false},
      {withItems:false, filterDeleted:false}
    ];
    let data=[], lastError=null;
    for(const a of attempts){
      const {data:d,error:e}=await tryOnlineOrderQuery(a);
      if(!e){ data=d||[]; lastError=null; break; }
      lastError=e;
      const msg=String(e.message||e.details||'');
      if(!/(deleted_at|online_order_items|relationship|foreign key|column|schema cache|Could not find)/i.test(msg)) break;
    }
    if(lastError) throw lastError;
    state.onlineOrders = onlineSafeArray(data).filter(o=>!o?.deleted_at).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
    state.onlineOrdersLoadedAt = Date.now();
    if(showToast) toast(state.onlineOrders.length ? 'Pesanan online diperbarui' : 'Belum ada pesanan. Kalau di Supabase ada data, jalankan SQL policy fix.', !state.onlineOrders.length);
  }catch(e){
    console.warn('load online orders gagal', e);
    state.onlineOrderError = e.message || 'Gagal memuat pesanan online. Cek RLS/policy Supabase.';
    if(showToast) toast(state.onlineOrderError, true);
  }
}
function startOnlineOrderRealtime(){
  if(onlineRealtimeChannel || !supabase?.channel) return;
  try{
    onlineRealtimeChannel = supabase
      .channel('rocky_admin_online_orders_v6')
      .on('postgres_changes',{event:'*',schema:'public',table:'online_orders'}, async payload=>{
        const wasUnread=onlineOrdersUnreadCount();
        await loadOnlineOrders(false);
        if(state.page==='onlineOrders'||state.page==='home') render();
        if(payload?.eventType==='INSERT' && onlineOrdersUnreadCount()>wasUnread) toast('Pesanan online baru masuk');
      })
      .subscribe();
  }catch(e){ console.warn('Realtime online_orders belum aktif', e); }
}
window.loadOnlineOrders = async function(showToast=true){ setBusy(true); try{ await loadOnlineOrders(showToast); render(); } finally{ setBusy(false); } };
window.setOnlineOrderFilter=function(filter){ state.onlineOrderFilter=filter||'all'; render(); };
window.markAllOnlineOrdersRead=async function(silent=false){
  const unreadOrders = onlineSafeArray(state.onlineOrders).filter(o=>!o?.deleted_at && onlineIsNew(o));
  if(!unreadOrders.length){ if(!silent) toast('Tidak ada notifikasi baru'); return 0; }
  const ids = unreadOrders.map(o=>o.id).filter(Boolean);
  const patch = { is_new:false, admin_read_at:new Date().toISOString() };
  try{
    if(ids.length){
      const { error } = await supabase.from('online_orders').update(patch).in('id', ids);
      if(error) throw error;
    }
    unreadOrders.forEach(o=>Object.assign(o, patch));
    if(!silent) toast(`${unreadOrders.length} notifikasi ditandai dibaca`);
    render();
    return unreadOrders.length;
  }catch(e){
    if(!silent) toast(e.message || 'Gagal tandai semua notifikasi dibaca. Cek policy update.', true);
    return 0;
  }
};
window.openOnlineNotif=async function(){
  const n=onlineOrdersUnreadCount();
  if(!n){ state.onlineOrderFilter='all'; render(); toast('Tidak ada notifikasi baru'); return; }
  // Klik lonceng = notifikasi sudah dibaca, badge langsung hilang.
  state.onlineOrderFilter='all';
  await markAllOnlineOrdersRead(false);
};
window.markOnlineOrderRead=async function(id, silent=false){
  const order=state.onlineOrders.find(o=>String(o.id)===String(id));
  if(!order) return;
  try{
    const patch={is_new:false, admin_read_at:new Date().toISOString()};
    const { error } = await supabase.from('online_orders').update(patch).eq('id', id);
    if(error) throw error;
    Object.assign(order, patch);
    if(!silent) toast('Pesanan ditandai dibaca');
    render();
  }catch(e){ if(!silent) toast(e.message||'Gagal tandai dibaca. Cek policy update.', true); }
};
window.setOnlineOrderStatus=async function(id,status){
  const order=state.onlineOrders.find(o=>String(o.id)===String(id));
  if(!order) return toast('Order tidak ditemukan', true);
  const label=status==='DONE'?'selesai':status.toLowerCase();
  if(!confirm(`Ubah status order ${order.order_id || id} menjadi ${label}?`)) return;
  setBusy(true);
  try{
    const patch={order_status:status, is_new:false, admin_read_at:new Date().toISOString()};
    const { error } = await supabase.from('online_orders').update(patch).eq('id', id);
    if(error) throw error;
    Object.assign(order, patch);
    toast('Status pesanan diperbarui');
    render();
  }catch(e){ toast(e.message||'Gagal update status. Cek policy update.', true); }
  finally{ setBusy(false); }
};
window.deleteOnlineOrderById=async function(id){
  const order=state.onlineOrders.find(o=>String(o.id)===String(id));
  if(!order) return toast('Order tidak ditemukan', true);
  const paid=onlineIsPaid(order);
  const msg=paid
    ? `Order ${order.order_id || id} sudah PAID. Data akan diarsipkan dari tampilan, bukan dihapus permanen. Lanjut?`
    : `Hapus order ${order.order_id || id} dari aplikasi?`;
  if(!confirm(msg)) return;
  setBusy(true);
  try{
    const patch={deleted_at:new Date().toISOString(), deleted_by:state.user?.username || 'admin', is_new:false, admin_read_at:new Date().toISOString()};
    let { error } = await supabase.from('online_orders').update(patch).eq('id', id);
    if(error && !paid){
      const del = await supabase.from('online_orders').delete().eq('id', id);
      error = del.error;
    }
    if(error) throw error;
    state.onlineOrders = state.onlineOrders.filter(o=>String(o.id)!==String(id));
    toast(paid?'Pesanan PAID diarsipkan':'Pesanan dihapus');
    render();
  }catch(e){ toast(e.message||'Gagal menghapus pesanan. Cek policy/RLS Supabase.', true); }
  finally{ setBusy(false); }
};
window.openOnlineOrderDetail=async function(id){
  const o=state.onlineOrders.find(x=>String(x.id)===String(id));
  if(!o) return toast('Order tidak ditemukan', true);
  // Membuka detail dianggap sudah membaca notifikasi.
  if(onlineIsNew(o)){
    const patch={is_new:false, admin_read_at:new Date().toISOString()};
    Object.assign(o, patch);
    supabase.from('online_orders').update(patch).eq('id', id).then(({error})=>{
      if(error) console.warn('Gagal update dibaca:', error);
    });
  }
  const body=`
    <div class="online-detail-box"><div class="row"><div><div class="tiny">Order ID</div><div class="amt">${esc(o.order_id || o.id)}</div></div><div class="amt num" style="color:var(--success)">${rp(onlineOrderTotal(o))}</div></div></div>
    <div class="online-detail-box"><div class="tiny">Customer</div><div class="meta"><b>${esc(onlineOrderCustomerName(o))}</b><br>${esc(onlineOrderPhone(o) || '-')}<br>${esc(onlineOrderAddress(o))}</div></div>
    <div class="online-detail-box"><div class="tiny">Item</div><div class="meta">${esc(onlineOrderItemsText(o))}</div></div>
    <div class="online-detail-box"><div class="tiny">Catatan</div><div class="meta">${esc(onlineOrderNote(o) || '-')}</div></div>
    <div class="grid2" style="margin-top:12px">
      <button class="btn green" onclick="setOnlineOrderStatus('${esc(o.id)}','PROCESSING');closeDynamicSheet('onlineOrderDetailModal')"><i class="fas fa-box-open"></i> Proses</button>
      <button class="btn primary" onclick="setOnlineOrderStatus('${esc(o.id)}','DONE');closeDynamicSheet('onlineOrderDetailModal')"><i class="fas fa-check"></i> Selesai</button>
      <button class="btn amber" onclick="markOnlineOrderRead('${esc(o.id)}')"><i class="fas fa-eye"></i> Dibaca</button>
      <button class="btn red" onclick="deleteOnlineOrderById('${esc(o.id)}');closeDynamicSheet('onlineOrderDetailModal')"><i class="fas fa-trash"></i> Hapus</button>
    </div>`;
  openDynamicSheet('onlineOrderDetailModal','Detail Pesanan Online',onlineOrderCreated(o),body);
  render();
};
function onlineWhatsappLink(o){
  const phone=onlineOrderPhone(o).replace(/[^0-9]/g,'');
  const to=phone? (phone.startsWith('0')?'62'+phone.slice(1):phone) : '';
  const text=`Halo ${onlineOrderCustomerName(o)}, pesanan kamu ${o.order_id || ''} sudah kami terima. Total ${rp(onlineOrderTotal(o))}.`;
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}
function onlineOrderCard(o){
  const payCls=onlinePaymentClass(o), unread=onlineIsNew(o), done=onlineIsDone(o);
  return `<div class="online-card ${unread?'is-new':''}">
    <div class="online-card-top"><div class="grow"><div class="online-order-id">${esc(o.order_id || o.id)}</div><div class="online-meta-line"><i class="fas fa-clock"></i><span>${esc(onlineOrderCreated(o))} - ${esc(onlineOrderCustomerName(o))} - ${esc(onlineOrderPhone(o) || '-')}</span></div><div class="online-meta-line"><i class="fas fa-location-dot"></i><span>${esc(onlineOrderAddress(o))}</span></div><div class="online-meta-line"><i class="fas fa-message"></i><span>${esc(onlineOrderNote(o) || '-')}</span></div></div><div class="online-total num">${rp(onlineOrderTotal(o))}</div></div>
    <div class="online-pill-row"><span class="online-pill ${payCls}"><i class="fas ${payCls==='paid'?'fa-credit-card':'fa-wallet'}"></i> ${esc(onlinePaymentLabel(o))}</span><span class="online-pill ${done?'done':'new'}"><i class="fas ${done?'fa-check':'fa-calendar'}"></i> ${esc(onlineStatusLabel(o))}</span>${unread?`<span class="online-pill new"><i class="fas fa-bell"></i> BELUM DIBACA</span>`:''}</div>
    <div class="online-items-label">${esc(onlineOrderItemsText(o))}</div>
    <div class="online-action-grid"><a class="btn green" href="${esc(onlineWhatsappLink(o))}" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i> WA</a><button class="btn" onclick="openOnlineOrderDetail('${esc(o.id)}')"><i class="fas fa-info-circle"></i> Detail</button><button class="btn online-danger-soft" onclick="deleteOnlineOrderById('${esc(o.id)}')"><i class="fas fa-trash"></i> Hapus</button></div>
  </div>`;
}
function renderOnlineOrders(){
  const orders=onlineSafeArray(state.onlineOrders).filter(o=>!o?.deleted_at);
  const unread=onlineOrdersUnreadCount(), paid=orders.filter(onlineIsPaid).length, pending=orders.filter(onlineIsPending).length, visible=onlineVisibleOrders();
  const filter=state.onlineOrderFilter||'all';
  const filters=[['all','Semua'],['new','Baru'],['paid','PAID'],['pending','Pending'],['done','Selesai']].map(([k,l])=>`<button class="online-filter ${filter===k?'active':''}" onclick="setOnlineOrderFilter('${k}')">${l}</button>`).join('');
  const emptyMsg = state.onlineOrdersLoadedAt ? 'Belum ada pesanan untuk filter ini.' : 'Belum ada pesanan. Klik Refresh. Kalau data ada di Supabase tapi tidak muncul, jalankan SQL policy fix.';
  return `<section class="online-page">
    <div class="online-header"><div class="online-header-row"><button class="online-back" onclick="go('home')" title="Kembali"><i class="fas fa-chevron-left"></i></button><div class="online-title"><h1>Pesanan Online</h1><div class="sub">${unread} baru - ${paid} paid - ${pending} pending</div></div><button class="online-head-action notify" onclick="openOnlineNotif()" title="Notifikasi belum dibaca"><i class="fas fa-bell"></i>${unread?`<span class="online-badge">${unread>99?'99+':unread}</span>`:''}</button><button class="online-head-action refresh" onclick="loadOnlineOrders(true)" title="Refresh"><i class="fas fa-rotate"></i></button></div></div>
    <div class="online-content"><div class="online-summary"><div class="online-summary-grid"><div><div class="tiny">Baru</div><div class="amt num">${unread}</div></div><div><div class="tiny">Paid</div><div class="amt num">${paid}</div></div><div><div class="tiny">Pending</div><div class="amt num">${pending}</div></div></div><button class="btn primary full" onclick="loadOnlineOrders(true)"><i class="fas fa-rotate"></i> Refresh Pesanan Online</button></div><div class="online-filter-row">${filters}</div>${state.onlineOrderError?`<div class="card pad mb" style="border-color:rgba(239,68,68,.28);color:var(--danger)"><b>Gagal load:</b> ${esc(state.onlineOrderError)}</div>`:''}<div class="online-list">${visible.length?visible.map(onlineOrderCard).join(''):`<div class="empty">${emptyMsg}</div>`}</div></div>
  </section>`;
}
function staffTxTodayRows(){
  const me=cleanUser(state.user?.username||'');
  return todayTx().filter(t=>!isDeleted(t) && !isAdminDigitalUnsettled(t) && cleanUser(t.user||'') && cleanUser(t.user)!==me);
}
function renderStaffTrxNotifCard(){
  const rows=staffTxTodayRows();
  if(!rows.length) return '';
  const total=rows.reduce((s,t)=>s+Number(t.amount||0),0);
  const last=rows[0];
  return `<button class="staff-trx-notif" onclick="openStaffTxHistory()" title="Buka Riwayat Transaksi"><span class="staff-trx-ico">${ksArcIcon('fa-bell', 18)}<span class="staff-trx-badge">${rows.length>99?'99+':rows.length}</span></span><span><b>${rows.length} transaksi dari staff</b><small>Terakhir: ${esc(last.name||userName(last.user))} - ${txTimeLabel(last)} - tap buka Riwayat</small></span><span class="staff-trx-total num">${rp(total)}</span></button>`;
}
window.openStaffTxHistory=function(){ state.page='trx'; setAppPage('trx',{push:true}); };
const __baseRenderHomeV6 = renderHome;
renderHome=function(){
  let html=__baseRenderHomeV6();
  const notif=renderStaffTrxNotifCard();
  if(notif && html.includes('<div class="ks-menu-grid">')) html=html.replace('<div class="ks-menu-grid">', `${notif}<div class="ks-menu-grid">`);
  html=html.replace('<div class="card pad" style="margin-top:18px;border-radius:24px"><div class="grid3">','<div class="card pad home-trx-summary" onclick="go(\'trx\')" title="Buka Riwayat Transaksi" style="margin-top:18px;border-radius:24px"><div class="grid3">');
  return html;
};

let txRealtimeChannel = null;
let cashRealtimeChannel = null;
let txRealtimeDebounceTimer = null;
function startTransactionsRealtime(){
  if(txRealtimeChannel || !supabase?.channel) return;
  try {
    txRealtimeChannel = supabase
      .channel('rocky_admin_tx_realtime_v1')
      .on('postgres_changes',{event:'*',schema:'public',table:'transactions'}, payload=>{
         clearTimeout(txRealtimeDebounceTimer);
         txRealtimeDebounceTimer = setTimeout(()=>{ refreshAll(true, true); }, 1500);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'drawer_withdrawals'}, payload=>{
         clearTimeout(txRealtimeDebounceTimer);
         txRealtimeDebounceTimer = setTimeout(()=>{ refreshAll(true, true); }, 1500);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'staff_change_reserve'}, payload=>{
         clearTimeout(txRealtimeDebounceTimer);
         txRealtimeDebounceTimer = setTimeout(()=>{
           if (typeof setDrawerDate === 'function' && state.drawerDate) {
             setDrawerDate(state.drawerDate);
           }
           refreshAll(true, true);
         }, 800);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'qris_payments'}, payload=>{
         clearTimeout(txRealtimeDebounceTimer);
         txRealtimeDebounceTimer = setTimeout(()=>{
           if (typeof loadTransferData === 'function' && (state.page === 'transfer' || state.transferQrisDateLoaded?.[dateKey()])) {
             loadTransferData(true, { silent: true });
           }
         }, 1200);
      })
      .subscribe();
      
    if (typeof cashDb !== 'undefined' && cashDb.channel) {
      cashRealtimeChannel = cashDb
        .channel('rocky_admin_cash_realtime_v1')
        .on('postgres_changes',{event:'*',schema:'public',table:'transactions'}, payload=>{
           clearTimeout(txRealtimeDebounceTimer);
           txRealtimeDebounceTimer = setTimeout(()=>{
             if (typeof setDrawerDate === 'function' && state.drawerDate && state.drawerDate !== dateKey()) {
               setDrawerDate(state.drawerDate);
             }
             refreshAll(true, true);
           }, 1500);
        })
        .on('postgres_changes',{event:'*',schema:'public',table:'cash_drawer_audits'}, payload=>{
           clearTimeout(txRealtimeDebounceTimer);
           txRealtimeDebounceTimer = setTimeout(()=>{ refreshAll(true, true); }, 1500);
        })
        .subscribe();
    }
  }catch(e){ console.warn('Realtime tx belum aktif', e); }
}

const __oldRefreshAllForOnlineOrdersV6 = refreshAll;
refreshAll = async function(force=false){
  await __oldRefreshAllForOnlineOrdersV6(force);
  startOnlineOrderRealtime();
  startTransactionsRealtime();
  await loadOnlineOrders(false);
  if (typeof window.checkAllAdminPendingDigitalOrders === 'function') {
    setTimeout(() => window.checkAllAdminPendingDigitalOrders(true), 500);
  }
};
window.refreshAll = refreshAll;

/* === PATCH: Tombol Refresh di Home + Badge Notif Hanya Belum Dibuka === */

// ---- Simpan set ID transaksi staff yg sudah pernah "dibuka" ----
const SEEN_TRX_KEY = 'admin_seen_staff_trx_' + (dateKey ? dateKey() : new Date().toISOString().slice(0,10));
function getSeenTrxIds(){
  try{ const raw=localStorage.getItem(SEEN_TRX_KEY); return new Set(raw?JSON.parse(raw):[]); }catch(e){ return new Set(); }
}
function markTrxAsSeen(ids){
  try{
    const seen=getSeenTrxIds();
    ids.forEach(id=>seen.add(id));
    localStorage.setItem(SEEN_TRX_KEY, JSON.stringify([...seen]));
  }catch(e){}
}
// Bersihkan key lama (hari sebelumnya) supaya tidak numpuk
(function cleanOldSeenKeys(){
  try{
    const today = dateKey ? dateKey() : new Date().toISOString().slice(0,10);
    Object.keys(localStorage).filter(k=>k.startsWith('admin_seen_staff_trx_')&&!k.endsWith(today)).forEach(k=>localStorage.removeItem(k));
  }catch(e){}
})();

// === FIX: Auto Refresh Saat APK Dibuka Kembali (Foreground) ===
let resumeDebounceTimer = null;
function handleAppResume() {
  // Di-disable sesuai permintaan agar tidak auto-refresh pas masuk aplikasi
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) handleAppResume();
});
window.addEventListener("focus", handleAppResume);

// Override staffTxTodayRows agar hanya kembalikan yg BELUM dilihat untuk badge
function staffTxUnseenRows(){
  const seen = getSeenTrxIds();
  return staffTxTodayRows().filter(t=>!seen.has(String(t.id)));
}

// Override renderStaffTrxNotifCard: badge pakai unseen count, tapi card tetap tampil jika ada trx apapun
const __origRenderStaffTrxNotifCard = renderStaffTrxNotifCard;
renderStaffTrxNotifCard = function(){
  const rows = staffTxTodayRows();
  if(!rows.length) return '';
  const total = rows.reduce((s,t)=>s+adminSettledTxAmount(t),0);
  const last = rows[0];
  const unseen = staffTxUnseenRows();
  const badgeCount = unseen.length;
  return `<button class="staff-trx-notif" onclick="openStaffTxHistory()" title="Buka Riwayat Transaksi"><span class="staff-trx-ico">${ksArcIcon('fa-bell', 18)}${badgeCount>0?`<span class="staff-trx-badge">${badgeCount>99?'99+':badgeCount}</span>`:''}</span><span><b>${rows.length} transaksi dari staff</b><small>Terakhir: ${esc(last.name||userName(last.user))} - ${txTimeLabel(last)} - tap buka Riwayat</small></span><span class="staff-trx-total num">${rp(total)}</span></button>`;
};

// Saat buka riwayat transaksi, tandai semua sebagai sudah dilihat
const __origOpenStaffTxHistory = window.openStaffTxHistory;
window.openStaffTxHistory = function(){
  const ids = staffTxTodayRows().map(t=>String(t.id));
  markTrxAsSeen(ids);
  if(typeof __origOpenStaffTxHistory === 'function') __origOpenStaffTxHistory();
  else { state.page='trx'; setAppPage('trx',{push:true}); }
};

// ---- Tombol Refresh di halaman Transaksi (Riwayat) ----
window.trxPageRefresh = async function(){
  const icon = document.getElementById("trxRefreshIcon");
  if(icon){ icon.style.transition="transform 0.6s ease"; icon.style.transform="rotate(360deg)"; setTimeout(()=>{ icon.style.transition="none"; icon.style.transform=""; },650); }
  toast("Memuat ulang transaksi...");
  try{
    if(state.page === "rekapTrx"){
      if(state.trxViewMode === "month"){
        await loadTrxForMonth(state.trxSelectedMonth, true);
      } else {
        await loadTrxForDate(state.trxSelectedDate, true);
      }
      toast("Data rekap berhasil dimuat ulang");
    } else {
      await refreshAll(true);
      toast("Transaksi hari ini berhasil dimuat ulang");
    }
    render();
  }catch(e){ toast(e.message||"Gagal refresh",true); }
};

// ---- Tombol Refresh di Home ----
const __baseRenderHomeRefreshPatch = renderHome;
renderHome = function(){
  let html = __baseRenderHomeRefreshPatch();
  // Inject tombol refresh ke dalam .ks-top jika ada, atau header wrap
  const refreshBtn = `<button class="btn icon home-refresh-btn" onclick="homeRefresh()" title="Refresh data hari ini" style="position:absolute;right:20px;bottom:20px;z-index:10;background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.2);color:#ecfaf5;border-radius:13px;width:38px;height:38px;min-height:38px;font-size:15px;box-shadow:none;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)"><i class="fas fa-rotate" id="homeRefreshIcon"></i></button>`;
  if(html.includes('class="ks-top')) {
    html = html.replace(/(<div[^>]*class="ks-top[^"]*"[^>]*>)/, `$1${refreshBtn}`);
  }
  return html;
};
window.toggleHomeReport = function() {
  state.homeReportOpen = !state.homeReportOpen;
  if (typeof render === 'function') render();
};

window.homeRefresh = async function(){
  const icon = document.getElementById('homeRefreshIcon');
  if(icon){ icon.style.transition='transform 0.6s ease'; icon.style.transform='rotate(360deg)'; setTimeout(()=>{ icon.style.transition='none'; icon.style.transform=''; },650); }
  toast('Memuat ulang data...');
  try{ await refreshAll(true); }catch(e){ toast(e.message||'Gagal refresh',true); }
};

render = function(){
  if(!state.user) return showLogin();
  $("tabs").classList.add("hide");
  $("fab").classList.add("hide");
  const map={home:renderHome,trx:renderTrx,rekapTrx:renderTrxReportPage,backupData:renderBackupDataPage,bonus:renderBonus,gajian:renderPayroll,team:renderTeam,ops:renderOps,cashier:renderCashier,ppob:renderPpobPage,instantOrder:renderInstantOrderPage,control:renderControlPage,transfer:renderTransferPage,unlockRequests:renderUnlockRequestsPage,onlineOrders:renderOnlineOrders,products:renderProductsPage};
  $("view").innerHTML=map[state.page]?.()||renderHome();
  syncUserSelects();
  syncThemeUi();
};

/* === DAILY TARGET OMZET GABUNGAN === */
const ADMIN_DAILY_TARGET_AMOUNT=2500000;
const ADMIN_BONUS_TARGET_AMOUNT=10000;
const ADMIN_TARGET_SETTINGS_TABLE='targetSettings';
const ADMIN_DAILY_TARGETS_TABLE='dailyTargets';
const ADMIN_TARGET_REWARDS_TABLE='targetBonusRewards';
const ADMIN_TARGET_NOTIFICATIONS_TABLE='targetNotifications';
const ADMIN_NOTIFY_TARGET_URL=ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL+'/notify-target-achieved';
let adminTargetApplying=false;

function adminTargetDocId(dk=dateKey()){return`daily_target_${String(dk||dateKey()).slice(0,10)}`}
function adminTargetSettingDocId(dk=dateKey()){return`daily_target_${String(dk||dateKey()).slice(0,10)}`}
function adminTargetBonusId(dk,username){return`targetbonus_${String(dk||dateKey()).slice(0,10)}_${cleanUser(username)}`}
function adminTargetRewardId(dk,username){return`targetreward_${String(dk||dateKey()).slice(0,10)}_${cleanUser(username)}`}
function adminTargetNotifId(dk=dateKey()){return`targetnotif_${String(dk||dateKey()).slice(0,10)}`}
function adminNormalizeTargetDateKey(value,fallback=dateKey()){const raw=String(value||'').trim();if(/^\d{4}-\d{2}-\d{2}$/.test(raw.slice(0,10)))return raw.slice(0,10);let m=raw.match(/^(\d{1,2})$/);if(m){const day=Number(m[1]);if(day>=1&&day<=31){const base=dateKey().slice(0,7);return`${base}-${String(day).padStart(2,'0')}`}}m=raw.match(/^(\d{1,2})[\/-](\d{1,2})$/);if(m){const day=Number(m[1]),month=Number(m[2]);if(day>=1&&day<=31&&month>=1&&month<=12){const year=dateKey().slice(0,4);return`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`}}return fallback}
function adminTargetSettingDate(row={}){const idDate=String(row.id||'').match(/^daily_target_(\d{4}-\d{2}-\d{2})$/);return adminNormalizeTargetDateKey(row.effectiveDate||row.dateKey||row.startDate||row.targetDate||(idDate?idDate[1]:''),'')}
function adminIsDailyTargetSettingRow(row={}){const id=String(row.id||'');return id==='daily_target'||id==='__daily_target'||id==='default'||id.startsWith('daily_target_')||String(row.type||'')==='daily_target_setting'||String(row.targetSettingType||'')==='daily_target'}
async function resetAdminTargetAutoBonusAfterDelete(row={}){
  if(!isTargetAutoBonusRow(row))return;
  const username=cleanUser(row.user||row.targetUsername||row.username||''),dk=String(row.dateKey||extractDateKey(row)||dateKey()).slice(0,10);
  if(!username||!dk)return;
  const nowMs=Date.now(),rewardId=adminTargetRewardId(dk,username),targetId=adminTargetDocId(dk);
  await setDoc(doc(db,ADMIN_TARGET_REWARDS_TABLE,rewardId),{deleted:true,resetAt:serverTimestamp(),resetAtMs:nowMs,resetBy:state.user?.username||'admin',resetByName:state.user?.name||'Admin',staffNotificationSent:false,staffNotificationStatus:'reset',staffNotifiedAtMs:0,updatedAt:serverTimestamp(),updatedAtMs:nowMs},{merge:true}).catch(()=>{});
  const current=String(state.dailyTarget?.dateKey||'')===dk?(state.dailyTarget||{}):{},rewardedUsers=(current.rewardedUsers||[]).map(cleanUser).filter(u=>u&&u!==username),patch={bonusApplied:false,rewardedUsers,resetAt:serverTimestamp(),resetAtMs:nowMs,resetBy:state.user?.username||'admin',resetByName:state.user?.name||'Admin',updatedAt:serverTimestamp(),updatedAtMs:nowMs};
  await setDoc(doc(db,ADMIN_DAILY_TARGETS_TABLE,targetId),patch,{merge:true}).catch(()=>{});
  if(String(state.dailyTarget?.dateKey||'')===dk)state.dailyTarget={...state.dailyTarget,...patch};
}
function mergeAdminTargetUsers(...groups){const set=new Set();groups.flat().forEach(u=>{const k=cleanUser(u);if(k)set.add(k)});return[...set]}
async function revokeAdminDailyTargetBonuses(summary,plan,previous={}){
  const dk=String(summary?.dateKey||dateKey()).slice(0,10),nowMs=Date.now(),users=mergeAdminTargetUsers(plan?.rewardedUsers||[],previous?.rewardedUsers||[],state.dailyTarget?.rewardedUsers||[],(plan?.users||[]).map(u=>u?.username||u?.id));
  for(const username of users){
    const bonusId=adminTargetBonusId(dk,username),rewardId=adminTargetRewardId(dk,username);
    try{
      const snap=await getDocFromServer(doc(db,'manualBonuses',bonusId)).catch(()=>null),row=snap?.exists()?{id:bonusId,...(snap.data()||{})}:null;
      if(row&&!isDeleted(row)&&isTargetAutoBonusRow(row)){
        const patch={deleted:true,status:'deleted',deletedAt:serverTimestamp(),deletedAtMs:nowMs,deletedBy:'target_auto',deletedByName:'Target Otomatis Rocky',deleteReason:'Omzet turun di bawah target harian',updatedAt:serverTimestamp(),updatedAtMs:nowMs};
        await setDoc(doc(db,'manualBonuses',bonusId),patch,{merge:true});
        localMerge('manual',bonusId,patch);
      }
      await setDoc(doc(db,ADMIN_TARGET_REWARDS_TABLE,rewardId),{deleted:true,resetAt:serverTimestamp(),resetAtMs:nowMs,resetBy:'target_auto',resetByName:'Target Otomatis Rocky',resetReason:'Omzet turun di bawah target harian',staffNotificationSent:false,staffNotificationStatus:'reset',staffNotifiedAtMs:0,updatedAt:serverTimestamp(),updatedAtMs:nowMs},{merge:true}).catch(()=>{});
    }catch(e){console.warn('rollback bonus target admin gagal',username,e?.code||e?.message||e)}
  }
  await deleteDoc(doc(db,ADMIN_TARGET_NOTIFICATIONS_TABLE,adminTargetNotifId(dk))).catch(()=>{});
  state.targetNotification=null;
  await adminSaveTargetStatus(summary,plan,{bonusApplied:false,rewardedUsers:[]});
}
function adminTargetNumber(data,keys,fallback){for(const k of keys){const n=Number(data?.[k]);if(Number.isFinite(n)&&n>=0)return n}return fallback}
function adminNormalizeTargetSettings(data={},fallbackDate=dateKey()){const activeDate=adminTargetSettingDate(data)||adminNormalizeTargetDateKey(fallbackDate,dateKey());return{id:String(data.id||''),dateKey:activeDate,effectiveDate:activeDate,targetAmount:adminTargetNumber(data,['targetAmount','dailyTargetAmount','dailyOmzetTarget','omzetTarget'],ADMIN_DAILY_TARGET_AMOUNT),bonusAmount:adminTargetNumber(data,['bonusAmount','bonusTargetAmount','dailyTargetBonusAmount','targetBonusAmount','BONUS_TARGET_AMOUNT'],ADMIN_BONUS_TARGET_AMOUNT),updatedAtMs:Number(data.updatedAtMs||0)}}
function adminPickTargetSettings(rows=[],dk=dateKey()){const targetDate=adminNormalizeTargetDateKey(dk,dateKey());let best=null,bestDate='',bestUpdated=0;rows.filter(adminIsDailyTargetSettingRow).forEach(row=>{const rowDate=adminTargetSettingDate(row);if(rowDate&&rowDate>targetDate)return;const scoreDate=rowDate||'0000-00-00',updated=Number(row.updatedAtMs||0);if(!best||scoreDate>bestDate||(scoreDate===bestDate&&updated>=bestUpdated)){best=row;bestDate=scoreDate;bestUpdated=updated}});return best?adminNormalizeTargetSettings(best,targetDate):null}
function adminTargetScheduleRows(){const map=new Map();(state.targetSettingRows||[]).filter(adminIsDailyTargetSettingRow).forEach(row=>{const normalized=adminNormalizeTargetSettings(row,adminTargetSettingDate(row)||dateKey()),dk=normalized.effectiveDate||normalized.dateKey;if(!dk)return;const old=map.get(dk);if(!old||old.id==='daily_target'||(normalized.id!=='daily_target'&&Number(normalized.updatedAtMs||0)>=Number(old.updatedAtMs||0)))map.set(dk,normalized)});return[...map.values()].sort((a,b)=>String(b.effectiveDate||b.dateKey).localeCompare(String(a.effectiveDate||a.dateKey)))}
function renderAdminTargetScheduleList(){const rows=adminTargetScheduleRows().slice(0,12);if(!rows.length)return`<div class="card pad" style="box-shadow:none"><div class="tiny">Jadwal Target Tersimpan</div><div class="meta" style="margin-top:6px">Belum ada jadwal target bertanggal.</div></div>`;return`<div class="card pad" style="box-shadow:none"><div class="tiny">Jadwal Target Tersimpan</div><div style="display:grid;gap:7px;margin-top:8px">${rows.map(r=>{const dk=adminNormalizeTargetDateKey(r.effectiveDate||r.dateKey,''),rowId=String(r.id||adminTargetSettingDocId(dk)).replace(/[^a-zA-Z0-9_-]/g,'');return`<div style="display:grid;grid-template-columns:minmax(62px,.75fr) minmax(0,1fr) minmax(0,1fr) auto auto;gap:6px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:8px;background:var(--surface)"><b style="font-size:11px;white-space:nowrap">${displayDateKey(dk)}</b><span class="meta" style="margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px">Target ${rp(r.targetAmount)}</span><span class="meta" style="margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px">Bonus ${rp(r.bonusAmount)}</span><button class="btn" style="min-height:34px;width:34px;height:34px;padding:0;border-radius:10px;flex-shrink:0" title="Edit target tanggal ini" onclick="editAdminTargetSchedule('${dk}')"><i class="fas fa-pen"></i></button><button class="btn red" style="min-height:34px;width:34px;height:34px;padding:0;border-radius:10px;flex-shrink:0" title="Hapus target tanggal ini" onclick="deleteAdminTargetSchedule('${dk}','${rowId}')"><i class="fas fa-trash"></i></button></div>`}).join('')}</div><div class="meta" style="margin-top:7px">Tanggal yang belum diset akan memakai target terakhir sebelumnya.</div></div>`}

function adminTargetSettings(dk=dateKey()){const d=state.targetSettings||{};return adminNormalizeTargetSettings(d,dk)}
function adminTargetTxRows(dk=dateKey()){const d=String(dk||dateKey()).slice(0,10),activeSet=new Set(realActiveUsers().filter(u=>String(u.role||'').toLowerCase()!=='admin').map(u=>cleanUser(u.username||u.id)).filter(Boolean));return todayTx().filter(t=>!isDeleted(t)&&!isTrialRecord(t)&&!isAdminDigitalUnsettled(t)&&String(t.dateKey||'').slice(0,10)===d&&(!activeSet.size||activeSet.has(cleanUser(t.user))))}
function adminDailyTargetSummary(dk=dateKey()){const d=String(dk||dateKey()).slice(0,10),settings=adminTargetSettings(d),targetAmount=Math.max(1,Number(settings.targetAmount||ADMIN_DAILY_TARGET_AMOUNT)),rows=adminTargetTxRows(d),totalAmount=rows.reduce((s,t)=>s+Number(t.amount||0),0),progressPercent=Number(((totalAmount/targetAmount)*100).toFixed(2));return{dateKey:d,targetSettingDate:settings.effectiveDate||settings.dateKey||d,targetAmount,totalAmount,progressPercent,reached:totalAmount>=targetAmount,remainingAmount:Math.max(0,targetAmount-totalAmount),bonusAmount:Number(settings.bonusAmount||0)}}
function adminTargetRewardPlan(dk=dateKey()){
  const d=String(dk||dateKey()).slice(0,10),attUsers=new Set(state.att.filter(a=>!isDeleted(a)&&!isTrialRecord(a)&&extractDateKey(a)===d).map(a=>cleanUser(a.user)).filter(Boolean));
  const users=realActiveUsers().filter(u=>String(u.role||'').toLowerCase()!=='admin').map(u=>({...u,username:cleanUser(u.username||u.id)})).filter(u=>u.username);
  const hasRismaTx=adminTargetTxRows(d).some(t=>cleanUser(t.user||t.username||t.kasir||t.createdBy||'')==='risma'&&Number(t.amount||0)>0);
  const active=users.map(u=>u.username),rewarded=users.filter(u=>u.username==='risma'?hasRismaTx:(!isDaily(u)&&attUsers.has(u.username))).map(u=>u.username),map=new Map(users.map(u=>[u.username,u]));
  return{activeUsers:active,rewardedUsers:rewarded,users:rewarded.map(u=>map.get(u)).filter(Boolean)};
}
async function adminLoadTargetSettings(dk=dateKey()){
  const targetDate=adminNormalizeTargetDateKey(dk,dateKey());
  try{
    const snap=await getDocs(query(collection(db,ADMIN_TARGET_SETTINGS_TABLE),limit(1000)));
    const rows=snap.docs.map(x=>({id:x.id,...x.data()}));
    state.targetSettingRows=rows.filter(adminIsDailyTargetSettingRow);
    const picked=adminPickTargetSettings(rows,targetDate);
    if(picked){state.targetSettings=picked;return}
  }catch(e){console.warn('jadwal target admin belum terbaca',e?.code||e?.message||e)}
  for(const id of['daily_target','__daily_target','default']){
    try{const snap=await getDocFromServer(doc(db,ADMIN_TARGET_SETTINGS_TABLE,id));if(snap.exists()){const data={id:snap.id,...(snap.data()||{})};state.targetSettingRows=[...(state.targetSettingRows||[]).filter(r=>String(r.id)!==String(data.id)),data];const rowDate=adminTargetSettingDate(data);if(!rowDate||rowDate<=targetDate){state.targetSettings=adminNormalizeTargetSettings(data,targetDate);return}}}catch(e){break}
  }
}
async function adminInsertIfAbsent(table,id,payload){
  try{const{error}=await supabase.from(table).insert({id,data:deepCloneCompat(payload||{})});if(error){if(error.code==='23505'||/duplicate/i.test(error.message||''))return false;throw error}return true}catch(e){console.warn(`${table} insert dilewati`,e?.code||e?.message||e);return false}
}
async function adminNotifyTarget(summary,plan){
  try{if(!getAdminSessionToken())return;await fetch(ADMIN_NOTIFY_TARGET_URL,{method:'POST',headers:adminAuthHeaders({'Content-Type':'application/json'}),body:JSON.stringify({dedupeKey:`target_achieved:${summary.dateKey}:${summary.targetAmount}`,dateKey:summary.dateKey,targetAmount:summary.targetAmount,totalAmount:summary.totalAmount,bonusAmount:summary.bonusAmount,activeUsers:plan.activeUsers,rewardedUsers:plan.rewardedUsers})})}catch(e){console.warn('notify target admin gagal',e?.message||e)}
}
async function adminEnsureStaffTargetBonusNotification(summary,user,amount){
  const username=cleanUser(user?.username||user?.id||'');
  if(!username||Number(amount||0)<=0)return false;
  const bonusId=adminTargetBonusId(summary.dateKey,username),rewardId=adminTargetRewardId(summary.dateKey,username);
  try{
    const rewardSnap=await getDocFromServer(doc(db,ADMIN_TARGET_REWARDS_TABLE,rewardId)).catch(()=>null),reward=rewardSnap?.exists()?rewardSnap.data()||{}:{};
    if(reward.staffNotificationSent===true||Number(reward.staffNotifiedAtMs||0)>0)return false;
    const fallback={id:bonusId,user:username,targetUsername:username,name:user.name||username,userRole:user.role||'staff',role:user.role||'staff',bonusGroup:'staff',amount,dateKey:summary.dateKey,monthKey:summary.dateKey.slice(0,7),type:'daily_target_bonus',source:'daily_target',note:'Bonus target omzet harian tercapai',description:'Bonus otomatis karena target omzet harian gabungan tercapai',action:'add',deleted:false};
    const bonusSnap=await getDocFromServer(doc(db,'manualBonuses',bonusId)).catch(()=>null),row=bonusSnap?.exists()?{...fallback,...(bonusSnap.data()||{}),id:bonusId,docId:bonusId}:fallback;
    const notifyResult=await notifyStaffManualBonus(row),sent=!!notifyResult&&notifyResult.ok!==false;
    if(!sent)return false;
    await setDoc(doc(db,ADMIN_TARGET_REWARDS_TABLE,rewardId),{id:rewardId,dateKey:summary.dateKey,user:username,targetUsername:username,amount,manualBonusId:bonusId,type:'daily_target_bonus',source:'daily_target',staffNotificationSent:true,staffNotificationStatus:'sent',staffNotifiedAt:serverTimestamp(),staffNotifiedAtMs:Date.now()},{merge:true}).catch(()=>{});
    return true;
  }catch(e){console.warn('ensure notif bonus target admin gagal',e?.code||e?.message||e);return false}
}
async function adminEnsureStaffTargetBonusNotifications(summary,plan,amount){
  const rewarded=[];
  if(Number(amount||0)<=0)return rewarded;
  for(const user of plan.users||[]){
    const username=cleanUser(user?.username||user?.id||'');
    if(!username)continue;
    const bonusId=adminTargetBonusId(summary.dateKey,username),rewardId=adminTargetRewardId(summary.dateKey,username);
    const existing=await getDocFromServer(doc(db,'manualBonuses',bonusId)).catch(()=>null),existingData=existing?.exists()?existing.data()||{}:null,existingActive=!!existingData&&!isDeleted(existingData);
    let staffNotificationSent=false;
    const payload={user:username,targetUsername:username,name:user.name||username,userRole:user.role||'staff',role:user.role||'staff',bonusGroup:'staff',amount,dateKey:summary.dateKey,monthKey:summary.dateKey.slice(0,7),type:'daily_target_bonus',source:'daily_target',note:'Bonus target omzet harian tercapai',description:'Bonus otomatis karena target omzet harian gabungan tercapai',action:'add',deleted:false,createdAt:serverTimestamp(),createdAtMs:Date.now()};
    if(!existingActive){await setDoc(doc(db,'manualBonuses',bonusId),payload,{merge:false});localUpsert('manual',{id:bonusId,...payload});const notifyResult=await notifyStaffManualBonus({id:bonusId,docId:bonusId,...payload});staffNotificationSent=!!notifyResult&&notifyResult.ok!==false}else{const repair={targetUsername:username,dateKey:summary.dateKey,monthKey:summary.dateKey.slice(0,7),type:'daily_target_bonus',source:'daily_target',action:'add',deleted:false,amount};await setDoc(doc(db,'manualBonuses',bonusId),repair,{merge:true}).catch(()=>{});localUpsert('manual',{id:bonusId,...existingData,...repair});staffNotificationSent=await adminEnsureStaffTargetBonusNotification(summary,user,amount)}
    rewarded.push(username);
    await setDoc(doc(db,ADMIN_TARGET_REWARDS_TABLE,rewardId),{id:rewardId,dateKey:summary.dateKey,user:username,targetUsername:username,amount,manualBonusId:bonusId,type:'daily_target_bonus',source:'daily_target',rewardedAt:serverTimestamp(),rewardedAtMs:Date.now(),...(staffNotificationSent?{staffNotificationSent:true,staffNotificationStatus:'sent',staffNotifiedAt:serverTimestamp(),staffNotifiedAtMs:Date.now()}: {})},{merge:true}).catch(()=>{});
  }
  return rewarded;
}
async function adminSaveTargetStatus(summary,plan,extra={}){
  const current=state.dailyTarget||{},payload={dateKey:summary.dateKey,targetAmount:summary.targetAmount,totalAmount:summary.totalAmount,progressPercent:summary.progressPercent,reached:summary.reached,reachedAt:summary.reached?(current.reachedAt||serverTimestamp()):null,reachedAtMs:summary.reached?Number(current.reachedAtMs||Date.now()):0,bonusApplied:summary.reached?Boolean(extra.bonusApplied??current.bonusApplied):false,bonusAppliedAt:extra.bonusApplied?(current.bonusAppliedAt||serverTimestamp()):(current.bonusAppliedAt||null),bonusAppliedAtMs:extra.bonusApplied?Number(current.bonusAppliedAtMs||Date.now()):Number(current.bonusAppliedAtMs||0),activeUsers:plan.activeUsers,rewardedUsers:extra.rewardedUsers||current.rewardedUsers||[],updatedAt:serverTimestamp(),updatedAtMs:Date.now()};
  state.dailyTarget={...current,...payload};
  try{await setDoc(doc(db,ADMIN_DAILY_TARGETS_TABLE,adminTargetDocId(summary.dateKey)),payload,{merge:true})}catch(e){console.warn('daily target admin gagal',e?.code||e?.message||e)}
}
async function adminEnsureTargetNotification(summary,plan){
  const payload={dateKey:summary.dateKey,type:'daily_target_reached',title:'Target omzet harian tercapai',message:`Target omzet harian sudah tercapai. Bonus target ${rp(summary.bonusAmount)} otomatis masuk.`,targetAmount:summary.targetAmount,totalAmount:summary.totalAmount,bonusAmount:summary.bonusAmount,reachedAt:serverTimestamp(),reachedAtMs:Date.now(),read:false,createdAt:serverTimestamp(),createdAtMs:Date.now()};
  const inserted=await adminInsertIfAbsent(ADMIN_TARGET_NOTIFICATIONS_TABLE,adminTargetNotifId(summary.dateKey),payload);
  if(inserted){state.targetNotification={id:adminTargetNotifId(summary.dateKey),...payload};await adminNotifyTarget(summary,plan)}
}
async function adminReevaluateDailyTarget(d) {
  if (!state.user) return;
  try {
    const [txSnap, attSnap, targetSnap] = await Promise.all([
      getDocs(query(collection(db,'transactions'),where('dateKey','==',d),limit(500))),
      getDocs(query(collection(db,'attendance'),where('dateKey','==',d),limit(100))),
      getDocFromServer(doc(db,ADMIN_DAILY_TARGETS_TABLE,adminTargetDocId(d))).catch(()=>null)
    ]);
    const tx = txSnap.docs.map(x=>({id:x.id,...x.data()}));
    const att = attSnap.docs.map(x=>({id:x.id,...x.data()}));
    
    const activeSet = new Set(realActiveUsers().filter(u=>String(u.role||'').toLowerCase()!=='admin').map(u=>cleanUser(u.username||u.id)).filter(Boolean));
    const validTx = tx.filter(t=>!isDeleted(t)&&!isTrialRecord(t)&&!isAdminDigitalUnsettled(t)&&String(t.dateKey||'').slice(0,10)===d&&(!activeSet.size||activeSet.has(cleanUser(t.user))));
    const totalAmount = validTx.reduce((sum,t)=>sum+Number(t.amount||0),0);
    
    const settings = adminNormalizeTargetSettings(state.targetSettingRows?.find(r=>r.effectiveDate===d||r.dateKey===d)||adminPickTargetSettings(state.targetSettingRows||[],d)||{}, d);
    const targetAmount = Math.max(1,Number(settings.targetAmount||ADMIN_DAILY_TARGET_AMOUNT));
    const bonusAmount = Number(settings.bonusAmount||0);
    const reached = totalAmount >= targetAmount;
    
    const summary = {dateKey:d,targetSettingDate:settings.effectiveDate||settings.dateKey||d,targetAmount,totalAmount,progressPercent:Number(((totalAmount/targetAmount)*100).toFixed(2)),reached,remainingAmount:Math.max(0,targetAmount-totalAmount),bonusAmount};
    
    const attUsers = new Set(att.filter(a=>!isDeleted(a)&&!isTrialRecord(a)&&extractDateKey(a)===d).map(a=>cleanUser(a.user)).filter(Boolean));
    const users = realActiveUsers().filter(u=>String(u.role||'').toLowerCase()!=='admin').map(u=>({...u,username:cleanUser(u.username||u.id)})).filter(u=>u.username);
    const hasRismaTx = validTx.some(t=>cleanUser(t.user||t.username||t.kasir||t.createdBy||'')==='risma'&&Number(t.amount||0)>0);
    const active = users.map(u=>u.username);
    const rewarded = users.filter(u=>u.username==='risma'?hasRismaTx:(!isDaily(u)&&attUsers.has(u.username))).map(u=>u.username);
    const map = new Map(users.map(u=>[u.username,u]));
    const plan = {activeUsers:active,rewardedUsers:rewarded,users:rewarded.map(u=>map.get(u)).filter(Boolean)};
    
    const currentTarget = targetSnap?.exists()?{...(targetSnap.data()||{})}:{};
    
    if(!summary.reached){
      await revokeAdminDailyTargetBonuses(summary,plan,currentTarget);
      return;
    }
    
    // Cek apakah ada user yang harusnya dapat bonus tapi rewardnya sudah di-revoke/deleted
    // Ini fix bug 'harus edit 2x': saat bonusApplied=true tapi reward sudah dicabut, harus grant ulang
    let needsRegrant = false;
    if(currentTarget.bonusApplied===true && summary.bonusAmount>0 && plan.users.length>0){
      for(const user of plan.users){
        const username=cleanUser(user?.username||user?.id||'');
        if(!username) continue;
        const bonusId=adminTargetBonusId(d,username);
        const snap=await getDocFromServer(doc(db,'manualBonuses',bonusId)).catch(()=>null);
        const data=snap?.exists()?snap.data()||{}:null;
        if(!data||isDeleted(data)){needsRegrant=true;break;} // bonus sudah deleted â†’ perlu grant ulang
      }
    }
    
    if(currentTarget.bonusApplied===true && !needsRegrant){
      const rw = await adminEnsureStaffTargetBonusNotifications(summary,plan,summary.bonusAmount);
      await adminSaveTargetStatus(summary,plan,{bonusApplied:true,rewardedUsers:[...new Set([...(currentTarget.rewardedUsers||[]).map(cleanUser),...rw.map(cleanUser)].filter(Boolean))]});
      return;
    }
    
    // Grant (atau re-grant setelah revoke)
    await adminSaveTargetStatus(summary,plan,{bonusApplied:false});
    if(summary.bonusAmount<=0)return;
    const rw2 = await adminEnsureStaffTargetBonusNotifications(summary,plan,summary.bonusAmount);
    await adminSaveTargetStatus(summary,plan,{bonusApplied:true,rewardedUsers:rw2});
    await adminEnsureTargetNotification(summary,{...plan,rewardedUsers:rw2});
  } catch(e) {
    console.warn('adminReevaluateDailyTarget error', e);
  }
}
async function adminApplyDailyTarget(){
  if(adminTargetApplying||!state.user)return;
  adminTargetApplying=true;
  try{
    await adminLoadTargetSettings();
    const summary=adminDailyTargetSummary(),plan=adminTargetRewardPlan(summary.dateKey);
    const [targetSnap,notifSnap]=await Promise.all([getDocFromServer(doc(db,ADMIN_DAILY_TARGETS_TABLE,adminTargetDocId(summary.dateKey))).catch(()=>null),getDocFromServer(doc(db,ADMIN_TARGET_NOTIFICATIONS_TABLE,adminTargetNotifId(summary.dateKey))).catch(()=>null)]);
    if(targetSnap?.exists())state.dailyTarget={...(targetSnap.data()||{})};
    if(notifSnap?.exists())state.targetNotification={id:notifSnap.id,...(notifSnap.data()||{})};
    if(!summary.reached){
      const hasApplied = !!(state.dailyTarget?.bonusApplied || (state.manual||[]).some(b=>isTargetAutoBonusRow(b)&&!isDeleted(b)&&explicitRecordDateKey(b)===summary.dateKey));
      if(hasApplied){
        await revokeAdminDailyTargetBonuses(summary,plan,state.dailyTarget||{});
      }
      return;
    }
    const amount=Number(summary.bonusAmount||0);
    if(state.dailyTarget?.bonusApplied===true){const rewarded=await adminEnsureStaffTargetBonusNotifications(summary,plan,amount);await adminSaveTargetStatus(summary,plan,{bonusApplied:true,rewardedUsers:[...new Set([...(state.dailyTarget.rewardedUsers||[]).map(cleanUser),...rewarded.map(cleanUser)].filter(Boolean))]});return}
    await adminSaveTargetStatus(summary,plan,{});
    if(amount<=0)return;
    const rewarded=await adminEnsureStaffTargetBonusNotifications(summary,plan,amount);
    await adminSaveTargetStatus(summary,plan,{bonusApplied:true,rewardedUsers:rewarded});
    await adminEnsureTargetNotification(summary,{...plan,rewardedUsers:rewarded});
  }catch(e){console.warn('admin target harian gagal',e?.code||e?.message||e)}
  finally{adminTargetApplying=false}
}
function renderAdminDailyTargetCard(){
  const s=adminDailyTargetSummary(),pct=Math.max(0,Math.min(100,s.progressPercent||0)),pctText=(Math.round((s.progressPercent||0)*10)/10).toLocaleString('id-ID'),reached=!!s.reached,unread=reached&&state.targetNotification?.read===false;
  return`<div class="card pad admin-target-card" style="margin:14px 0 18px;padding:14px 14px;border-color:${reached?'rgba(16,185,129,.32)':'rgba(79,124,255,.28)'};background:linear-gradient(135deg,${reached?'rgba(16,185,129,.14)':'rgba(79,124,255,.12)'},var(--surface));border-radius:20px"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px"><div class="grow"><div class="tiny">${reached?'Target omzet harian tercapai':'Target omzet harian'}</div><div class="amt num" style="margin-top:6px">${rp(s.totalAmount)}</div><div class="meta" style="margin-top:6px;line-height:1.35">Target ${rp(s.targetAmount)} - Berlaku sejak ${displayDateKey(s.targetSettingDate)} - ${reached?'status tercapai':'sisa '+rp(s.remainingAmount)}</div></div><span class="chip ${reached?'ok':'warn'}">${unread?'Baru':(reached?'Tercapai':pctText+'%')}</span></div><div style="height:9px;border-radius:999px;background:rgba(148,163,184,.24);overflow:hidden;margin-top:14px"><span style="display:block;height:100%;width:${pct}%;border-radius:999px;background:linear-gradient(90deg,var(--primary),var(--success))"></span></div>${unread?`<button class="btn green full" style="margin-top:12px" onclick="markAdminDailyTargetRead()"><i class="fas fa-check"></i> Tandai dibaca</button>`:''}</div>`;
}
window.markAdminDailyTargetRead=async function(){
  const dk=dateKey(),id=adminTargetNotifId(dk);
  try{await setDoc(doc(db,ADMIN_TARGET_NOTIFICATIONS_TABLE,id),{read:true,readAt:serverTimestamp(),readAtMs:Date.now(),readBy:state.user?.username||'admin'},{merge:true});state.targetNotification={...(state.targetNotification||{}),read:true};render()}catch(e){toast(e.message||'Gagal tandai notif',true)}
};
window.openAdminDailyTargetSettings=async function(){
  await adminLoadTargetSettings().catch(e=>console.warn('refresh jadwal target gagal',e?.code||e?.message||e));
  const s=adminDailyTargetSummary();
  const body=`<div class="card pad mb" style="box-shadow:none">
    <div class="tiny">Tanggal Berlaku</div>
    <input id="adminTargetEffectiveDate" class="input" value="${esc(dateKey())}" placeholder="Contoh: 21 atau ${esc(dateKey())}" inputmode="numeric">
    <div class="meta" style="margin-top:6px">Isi 21 untuk tanggal 21 bulan ini. Kalau tanggal belum tiba, target hari ini tetap memakai setting terakhir.</div>
  </div>
  <div class="card pad mb" style="box-shadow:none">
    <div class="tiny">Target Omzet</div>
    <input id="adminTargetAmountInput" class="input" value="${rupiah(s.targetAmount)}" inputmode="numeric" placeholder="Target omzet">
  </div>
  <div class="card pad mb" style="box-shadow:none">
    <div class="tiny">Bonus per Staff Hadir</div>
    <input id="adminTargetBonusInput" class="input" value="${rupiah(s.bonusAmount)}" inputmode="numeric" placeholder="Bonus target">
  </div>`;
  const footer=`<div class="grid2"><button class="btn" onclick="closeDynamicSheet('adminDailyTargetSettingsModal')"><i class="fas fa-xmark"></i> Batal</button><button class="btn primary" onclick="saveAdminDailyTargetSettingsFromForm()"><i class="fas fa-check"></i> Simpan</button></div>`;
  openDynamicSheet('adminDailyTargetSettingsModal','Atur Target Harian','Bisa dijadwalkan untuk tanggal tertentu',body,footer);
  setTimeout(()=>$("adminTargetEffectiveDate")?.focus?.(),80);
};
window.saveAdminDailyTargetSettingsFromForm=async function(){
  const s=adminDailyTargetSummary();
  const effectiveRaw=$("adminTargetEffectiveDate")?.value||dateKey();
  const effectiveDate=adminNormalizeTargetDateKey(effectiveRaw,'');
  if(!effectiveDate)return toast('Tanggal target tidak valid',true);
  const targetRaw=$("adminTargetAmountInput")?.value||s.targetAmount;
  const bonusRaw=$("adminTargetBonusInput")?.value||s.bonusAmount;
  const targetAmount=parseMoney(targetRaw),bonusAmount=parseMoney(bonusRaw);
  if(targetAmount<=0)return toast('Target harus lebih dari 0',true);
  if(bonusAmount<0)return toast('Bonus tidak boleh minus',true);
  const today=dateKey(),future=effectiveDate>today;
  const pin=await askPin(`Simpan target untuk ${effectiveDate}?\nTarget: ${rp(targetAmount)}\nBonus staff hadir: ${rp(bonusAmount)}\n${future?'\nTarget hari ini tetap memakai setting terakhir sampai tanggal itu tiba.':''}\n\nMasukkan PIN admin:`);
  if(!pin)return;
  if (!(await verifyAdminPinOnServer(pin))) return;
  setBusy(true);
  try{
    const scheduleId=adminTargetSettingDocId(effectiveDate);
    const payload={id:scheduleId,type:'daily_target_setting',targetSettingType:'daily_target',dateKey:effectiveDate,effectiveDate,targetAmount,bonusAmount,updatedAt:serverTimestamp(),updatedAtMs:Date.now(),updatedBy:state.user?.username||'admin',updatedByName:state.user?.name||state.user?.username||'Admin'};
    await setDoc(doc(db,ADMIN_TARGET_SETTINGS_TABLE,scheduleId),payload,{merge:true});
    if(effectiveDate===today)await setDoc(doc(db,ADMIN_TARGET_SETTINGS_TABLE,'daily_target'),{...payload,id:'daily_target'},{merge:true});
    state.dailyTarget=null;
    const idx = (state.targetSettingRows||[]).findIndex(r=>r.id===scheduleId);
    if(idx>=0) state.targetSettingRows[idx] = payload;
    else state.targetSettingRows = [...(state.targetSettingRows||[]), payload];
    await adminReevaluateDailyTarget(effectiveDate);
    if(effectiveDate===today) await adminApplyDailyTarget();
    closeDynamicSheet('adminDailyTargetSettingsModal');
    render();
    toast(future?`Target dijadwalkan untuk ${effectiveDate}`:'Target dan bonus dievaluasi & disimpan');
  }catch(e){toast(e.message||'Gagal simpan target',true)}
  finally{setBusy(false)}
};
window.editAdminTargetSchedule=function(dk){
  const el=$('adminTargetEffectiveDate');
  if(el)el.value=dk;
  const row=(state.targetSettingRows||[]).find(r=>adminNormalizeTargetDateKey(r.effectiveDate||r.dateKey,'')===dk);
  if(row){
    const ta=$('adminTargetAmountInput');
    const ba=$('adminTargetBonusInput');
    if(ta)ta.value=rp(row.targetAmount);
    if(ba)ba.value=rp(row.bonusAmount);
  }
  $('adminTargetEffectiveDate')?.scrollIntoView?.({behavior:'smooth',block:'nearest'});
};
window.deleteAdminTargetSchedule=async function(rawDate,rawId=''){

  const effectiveDate=adminNormalizeTargetDateKey(rawDate,'');
  if(!effectiveDate)return toast('Tanggal target tidak valid',true);
  const scheduleId=adminTargetSettingDocId(effectiveDate);
  const rowId=String(rawId||'').replace(/[^a-zA-Z0-9_-]/g,'');
  const pin=await askPin(`Hapus target untuk ${effectiveDate}?\nTanggal ini akan kembali mengikuti target terakhir sebelumnya.\n\nMasukkan PIN admin:`);
  if(!pin)return;
  if (!(await verifyAdminPinOnServer(pin))) return;
  setBusy(true);
  try{
    const ids=new Set([scheduleId]);
    if(rowId)ids.add(rowId);
    try{
      const snap=await getDocFromServer(doc(db,ADMIN_TARGET_SETTINGS_TABLE,'daily_target'));
      if(snap?.exists()){
        const legacy={id:'daily_target',...(snap.data()||{})},legacyDate=adminTargetSettingDate(legacy);
        if(rowId==='daily_target'||legacyDate===effectiveDate||(!legacyDate&&effectiveDate===dateKey()))ids.add('daily_target');
      }
    }catch(e){}
    for(const id of ids){if(id)await deleteDoc(doc(db,ADMIN_TARGET_SETTINGS_TABLE,id))}
    state.targetSettingRows=(state.targetSettingRows||[]).filter(r=>!ids.has(String(r.id||'')));
    state.targetSettings={};
    state.dailyTarget=null;
    await adminLoadTargetSettings();
    const todayKey=dateKey(),active=adminPickTargetSettings(state.targetSettingRows||[],todayKey);
    if(active){
      const legacy={...active,id:'daily_target',updatedAt:serverTimestamp(),updatedAtMs:Date.now(),updatedBy:state.user?.username||'admin',updatedByName:state.user?.name||state.user?.username||'Admin'};
      await setDoc(doc(db,ADMIN_TARGET_SETTINGS_TABLE,'daily_target'),legacy,{merge:true});
      state.targetSettings=active;
    }else{
      await deleteDoc(doc(db,ADMIN_TARGET_SETTINGS_TABLE,'daily_target')).catch(()=>{});
      state.targetSettings={};
    }
    await adminReevaluateDailyTarget(effectiveDate);
    if(effectiveDate===todayKey) await adminApplyDailyTarget();
    closeDynamicSheet('adminDailyTargetSettingsModal');
    render();
    toast(`Target tanggal ${effectiveDate} dihapus dan dievaluasi ulang`);
  }catch(e){toast(e.message||'Gagal hapus target',true)}
  finally{setBusy(false)}
};
renderAdminDailyTargetCard=function(){
  const s=adminDailyTargetSummary(),pct=Math.max(0,Math.min(100,s.progressPercent||0)),pctText=(Math.round((s.progressPercent||0)*10)/10).toLocaleString('id-ID'),reached=!!s.reached,unread=reached&&state.targetNotification?.read===false;
  const isOpen = Boolean(state.adminHomeCardOpen?.target);
  if (!isOpen) {
    return `<div class="card pad admin-target-card" onclick="toggleAdminHomeCard('target')" style="margin:8px 0;padding:10px 13px;border-color:${reached?'rgba(16,185,129,.32)':'rgba(79,124,255,.28)'};background:linear-gradient(135deg,${reached?'rgba(16,185,129,.12)':'rgba(79,124,255,.10)'},var(--surface));border-radius:16px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;"><div style="min-width:0;flex:1;"><div style="font-size:9.5px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:0.4px;">${reached?'Target Omzet Harian Tercapai':'Target Omzet Harian'}</div><div class="amt num" style="font-size:15px;font-weight:900;margin-top:1px;">${rp(s.totalAmount)} <span style="font-size:11px;font-weight:800;color:${reached?'#18181b':'#18181b'};">(${pctText}%)</span></div></div><span class="chip" style="background:#fff;border:1px solid rgba(79,124,255,.28);color:#18181b;font-size:10px;font-weight:800;padding:4px 9px;display:inline-flex;align-items:center;gap:4px;flex-shrink:0;">Buka <i class="fas fa-chevron-down"></i></span></div>`;
  }
  return`<div class="card pad admin-target-card" onclick="toggleAdminHomeCard('target')" style="margin:8px 0;padding:14px 14px;cursor:pointer;border-color:${reached?'rgba(16,185,129,.32)':'rgba(79,124,255,.28)'};background:linear-gradient(135deg,${reached?'rgba(16,185,129,.14)':'rgba(79,124,255,.12)'},var(--surface));border-radius:20px"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px"><div class="grow"><div class="tiny">${reached?'Target omzet harian tercapai':'Target omzet harian'}</div><div class="amt num" style="margin-top:6px">${rp(s.totalAmount)}</div><div class="meta" style="margin-top:6px;line-height:1.35">Target ${rp(s.targetAmount)} - Bonus ${rp(s.bonusAmount)} - Berlaku sejak ${displayDateKey(s.targetSettingDate)} - ${reached?'status tercapai':'sisa '+rp(s.remainingAmount)}</div></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px"><span class="chip" style="background:#fff;border:1px solid rgba(79,124,255,.28);color:#18181b;font-size:9.5px;font-weight:800;padding:3px 7px;display:inline-flex;align-items:center;gap:4px;">Tutup <i class="fas fa-chevron-up"></i></span><span class="chip ${reached?'ok':'warn'}">${unread?'Baru':(reached?'Tercapai':pctText+'%')}</span>${unread?`<button class="btn green" style="padding:4px 8px;min-height:0;border-radius:6px;font-size:10px" onclick="event.stopPropagation(); markAdminDailyTargetRead()"><i class="fas fa-check"></i> Baca</button>`:''}</div></div><div style="height:9px;border-radius:999px;background:rgba(148,163,184,.24);overflow:hidden;margin-top:14px"><span style="display:block;height:100%;width:${pct}%;border-radius:999px;background:linear-gradient(90deg,var(--primary),var(--success))"></span></div></div>`;
};
try {
  const savedCards = JSON.parse(localStorage.getItem('rocky_admin_home_each_card_v1') || '{}');
  state.adminHomeCardOpen = {
    target: savedCards?.target === true,
    digi: savedCards?.digi === true,
    zid: savedCards?.zid === true
  };
} catch (e) {
  state.adminHomeCardOpen = { target: false, digi: false, zid: false };
}
window.toggleAdminHomeCard = (key) => {
  if (!state.adminHomeCardOpen || typeof state.adminHomeCardOpen !== 'object') {
    state.adminHomeCardOpen = { target: false, digi: false, zid: false };
  }
  state.adminHomeCardOpen[key] = !state.adminHomeCardOpen[key];
  try {
    localStorage.setItem('rocky_admin_home_each_card_v1', JSON.stringify(state.adminHomeCardOpen));
  } catch (e) {}
  render();
};

window.toggleAdminHomeQuickPanel = () => {
  state.adminHomeCardsPanelOpen = !(state.adminHomeCardsPanelOpen === true);
  render();
};

const __baseRenderHomeDailyTargetPatch=renderHome;
renderHome=function(){
  let html=__baseRenderHomeDailyTargetPatch();
  if(state.adminHomeCardsPanelOpen!==true) return html;
  const card=renderAdminDailyTargetCard();
  const combinedCards=`<div style="margin:10px 0 14px;">${card}</div>`;
  if(html.includes('<div class="ks-deduction-grid">'))html=html.replace('<div class="ks-deduction-grid">',`${combinedCards}<div class="ks-deduction-grid">`);
  else if(html.includes('<div class="ks-menu-grid">'))html=html.replace('<div class="ks-menu-grid">',`${combinedCards}<div class="ks-menu-grid">`);
  return html;
};
const __baseRefreshAllDailyTargetPatch=refreshAll;
refreshAll=async function(force=false, isBackground=false){
  await __baseRefreshAllDailyTargetPatch(force, isBackground);
  await adminApplyDailyTarget();
  if(state.page==='home')render();
};
window.refreshAll=refreshAll;

const PENDING_NOTIF_ROUTE_STORAGE_KEY="__rocky_admin_pending_notif_route_v1";
const NOTIF_ROUTE_PAGE_ALIASES={
  home:"home",
  trx:"trx",
  riwayat:"trx",
  transaction:"trx",
  transactions:"trx",
  staff_transaction:"trx",
  transaction_delete:"trx",
  new_transaction:"trx",
  delete_transaction:"trx",
  rekap:"rekapTrx",
  rekaptrx:"rekapTrx",
  backup:"backupData",
  backupdata:"backupData",
  bonus:"bonus",
  withdraw:"bonus",
  bonus_withdrawal:"bonus",
  bonus_withdrawal_request:"bonus",
  staff_bonus_withdrawal:"bonus",
  manual_bonus:"bonus",
  daily_target_bonus:"bonus",
  target_achieved:"bonus",
  gajian:"gajian",
  payroll:"gajian",
  team:"team",
  user:"team",
  users:"team",
  ops:"ops",
  attendance:"ops",
  closing:"ops",
  kembalian:"ops",
  kembalian_besok:"ops",
  cash_drawer_status:"ops",
  cashier:"cashier",
  ppob:"ppob",
  ppob_success:"ppob",
  ppob_failed:"ppob",
  zidstore:"ppob",
  zidstore_success:"ppob",
  zidstore_failed:"ppob",
  instantorder:"instantOrder",
  instant_order:"instantOrder",
  instant_order_dispatch:"instantOrder",
  instant_order_delivered:"instantOrder",
  control:"control",
  staff_home_note:"control",
  admin_staff_home_note:"control",
  transfer:"transfer",
  unlock:"unlockRequests",
  unlockrequests:"unlockRequests",
  feature_unlock_request:"unlockRequests",
  feature_unlock_review:"unlockRequests",
  onlineorders:"onlineOrders",
  online_order:"onlineOrders",
  online_order_paid:"onlineOrders",
  products:"products"
};

function parseAdminNotificationPayload(raw){
  if(!raw)return null;
  if(typeof raw==="string"){
    const trimmed=raw.trim();
    if(!trimmed||trimmed==="null"||trimmed==="undefined")return null;
    try{
      const parsed=JSON.parse(trimmed);
      return parsed&&typeof parsed==="object"?parsed:null;
    }catch(e){
      return {page:trimmed,type:trimmed};
    }
  }
  return typeof raw==="object"?raw:null;
}

function resolveAdminNotificationTargetPage(rawPayload){
  const payload=parseAdminNotificationPayload(rawPayload);
  if(!payload)return "home";
  const directCandidates=[payload.targetPage,payload.page]
    .map(v=>String(v||"").trim())
    .filter(Boolean);
  for(const cand of directCandidates){
    if(APP_PAGES.has(cand))return cand;
    const alias=NOTIF_ROUTE_PAGE_ALIASES[cand.toLowerCase()];
    if(alias&&APP_PAGES.has(alias))return alias;
  }

  const type=String(payload.type||"").trim().toLowerCase();
  const source=String(payload.source||"").trim().toLowerCase();
  const reqKind=String(payload.requestKind||"").trim().toLowerCase();
  const combined=`${String(payload.title||"")} ${String(payload.body||"")}`.toLowerCase();

  for(const key of [type,source,reqKind]){
    if(key&&NOTIF_ROUTE_PAGE_ALIASES[key]&&APP_PAGES.has(NOTIF_ROUTE_PAGE_ALIASES[key])){
      return NOTIF_ROUTE_PAGE_ALIASES[key];
    }
  }

  if(type.includes("unlock")||reqKind.includes("unlock")||combined.includes("buka fitur")||combined.includes("unlock")){
    return "unlockRequests";
  }
  if(type.includes("withdraw")||type.includes("bonus")||type.includes("target")||source.includes("withdraw")||source.includes("bonus")||source.includes("target")||combined.includes("withdraw")||combined.includes("tarik bonus")||combined.includes("request penarikan")||combined.includes("ambil uang laci")||combined.includes("bonus")||combined.includes("target omzet")||combined.includes("target hari ini tercapai")){
    return "bonus";
  }
  if(type.startsWith("instant_order")||source.includes("instant_order")||combined.includes("order instan")||combined.includes("gojek")||combined.includes("gosend")||combined.includes("grab")||combined.includes("lalamove")||combined.includes("kurir")){
    return "instantOrder";
  }
  if(type.startsWith("online_order")||source.includes("online_order")||combined.includes("pesanan online")){
    return "onlineOrders";
  }
  if(type.includes("ppob")||type.includes("zidstore")||source.includes("ppob")||source.includes("zidstore")||combined.includes("ppob")||combined.includes("zidstore")||combined.includes("digiflazz")){
    return "ppob";
  }
  if(type.includes("staff_home_note")||source.includes("staff_home_note")||combined.includes("catatan home")){
    return "control";
  }
  if(type.includes("attendance")||type.includes("closing")||type.includes("kembalian")||type.includes("cash_drawer")||source.includes("staff_cashier")||combined.includes("absen")||combined.includes("closing")||combined.includes("kembalian")||combined.includes("cash fisik")){
    return "ops";
  }
  if(type.includes("transaction")||source.includes("transaction")||combined.includes("transaksi")){
    return "trx";
  }
  if(type.includes("investor")||source.includes("investor")){
    return "home";
  }
  return "home";
}

function readPendingAdminNotifPayloadFromStorage(){
  try{
    if(window.__pendingAdminNotifRoute){
      const parsed=parseAdminNotificationPayload(window.__pendingAdminNotifRoute);
      if(parsed)return parsed;
    }
    const raw=sessionStorage.getItem(PENDING_NOTIF_ROUTE_STORAGE_KEY);
    return parseAdminNotificationPayload(raw);
  }catch(e){
    return null;
  }
}

function storePendingAdminNotifPayload(payload){
  if(!payload)return;
  window.__pendingAdminNotifRoute=payload;
  try{sessionStorage.setItem(PENDING_NOTIF_ROUTE_STORAGE_KEY,JSON.stringify(payload));}catch(e){}
}

function clearPendingAdminNotifPayload(){
  window.__pendingAdminNotifRoute=null;
  try{sessionStorage.removeItem(PENDING_NOTIF_ROUTE_STORAGE_KEY);}catch(e){}
}

function pullNotificationRouteFromNativeOrUrl(){
  try{
    const bridge=[window.RockyAndroid,window.Android,window.AndroidPrinter,window.AndroidPrinterBridge]
      .find(b=>b&&typeof b.consumePendingNotificationRoute==="function");
    if(bridge){
      const raw=bridge.consumePendingNotificationRoute();
      const parsed=parseAdminNotificationPayload(raw);
      if(parsed){
        storePendingAdminNotifPayload(parsed);
        return parsed;
      }
    }
  }catch(e){}
  try{
    const qs=new URLSearchParams(location.search||"");
    const notifPage=qs.get("notifPage")||qs.get("page")||"";
    const notifType=qs.get("notifType")||qs.get("type")||"";
    const notifSource=qs.get("notifSource")||qs.get("source")||"";
    if(notifPage||notifType||notifSource){
      const parsed={
        id:"url_"+Date.now(),
        page:notifPage,
        type:notifType,
        source:notifSource,
        title:qs.get("notifTitle")||"",
        body:qs.get("notifBody")||"",
        ts:Date.now()
      };
      storePendingAdminNotifPayload(parsed);
      return parsed;
    }
  }catch(e){}
  return readPendingAdminNotifPayloadFromStorage();
}

function refreshDataForNotificationRoute(targetPage){
  try{
    if(targetPage==="instantOrder"&&typeof window.ensureInstantOrdersLoaded==="function"){
      window.ensureInstantOrdersLoaded(true);
    }else if(targetPage==="onlineOrders"&&typeof window.loadOnlineOrders==="function"){
      window.loadOnlineOrders(false);
    }else if(targetPage==="transfer"&&typeof window.ensureTransferLoaded==="function"){
      window.ensureTransferLoaded();
    }
    const nowMs=Date.now();
    const lastQuick=Number(window.__lastNotifRouteRefreshAtMs||0);
    if(state.user&&(nowMs-lastQuick>2000)){
      window.__lastNotifRouteRefreshAtMs=nowMs;
      refreshAll(true,true).catch(()=>{});
    }
  }catch(e){}
}

function closeStaleModalsForNotificationRoute(){
  try{
    document.querySelectorAll(".modal.show").forEach(el=>{
      if(!el||!el.id||el.id==="pinModal")return;
      if(typeof closeModal==="function")closeModal(el.id);
      else el.classList.remove("show");
    });
  }catch(e){}
}

function consumePendingAdminNotificationPage(){
  const payload=pullNotificationRouteFromNativeOrUrl();
  if(!payload)return "";
  clearPendingAdminNotifPayload();
  const dedupeKey=payload.id?`${payload.id}:${payload.ts||""}`:"";
  if(dedupeKey)window.__lastHandledAdminNotifKey=dedupeKey;
  return resolveAdminNotificationTargetPage(payload);
}
window.consumePendingAdminNotificationPage=consumePendingAdminNotificationPage;

window.openAdminNotificationRoute=function(rawPayload){
  try{
    const bridge=[window.RockyAndroid,window.Android,window.AndroidPrinter,window.AndroidPrinterBridge]
      .find(b=>b&&typeof b.consumePendingNotificationRoute==="function");
    if(bridge)bridge.consumePendingNotificationRoute();
  }catch(e){}
  const payload=parseAdminNotificationPayload(rawPayload);
  if(!payload)return "home";
  const dedupeKey=payload.id?`${payload.id}:${payload.ts||""}`:"";
  const targetPage=resolveAdminNotificationTargetPage(payload);
  if(!state.user){
    storePendingAdminNotifPayload(payload);
    return targetPage;
  }
  clearPendingAdminNotifPayload();
  if(dedupeKey&&window.__lastHandledAdminNotifKey===dedupeKey){
    return targetPage;
  }
  if(dedupeKey)window.__lastHandledAdminNotifKey=dedupeKey;
  closeStaleModalsForNotificationRoute();
  if(state.page!==targetPage){
    setAppPage(targetPage,{push:true});
  }else{
    render();
  }
  refreshDataForNotificationRoute(targetPage);
  try{window.scrollTo({top:0,behavior:"smooth"});}catch(e){window.scrollTo(0,0);}
  return targetPage;
};

  async function boot(){
    applyTheme(initialTheme());
    pullNotificationRouteFromNativeOrUrl();
    if(window.__APP_VERSION__ && location.protocol!=="file:"){
      fetch("index.html?_t="+Date.now(),{cache:"no-store"}).then(r=>r.text()).then(html=>{
        const matches=[...html.matchAll(/var v = "([^"]+)"/g)];
        const latestVer=matches.length?matches[matches.length-1][1]:"";
        if(latestVer&&latestVer===window.__APP_VERSION__){
          sessionStorage.removeItem("upd_tried");
          return;
        }
        if(latestVer&&latestVer!==window.__APP_VERSION__){
          if(sessionStorage.getItem("upd_tried")){
            toast("Pembaruan tersedia. Hapus data aplikasi untuk update.", true);
            return;
          }
          sessionStorage.setItem("upd_tried","1");
          toast("Mendownload pembaruan...");
          setTimeout(()=>location.replace(location.pathname+"?_upd="+Date.now()),1000);
        }
      }).catch(()=>{});
    }
    const saved=localStorage.getItem(SESSION_KEY);
    if(saved){
      try{
        const parsedSession=JSON.parse(saved);
        if(!parsedSession||!parsedSession.sessionToken){
          localStorage.removeItem(SESSION_KEY);
          showLogin();
          syncThemeUi();
          return;
        }
        if(parsedSession.pin!==undefined)delete parsedSession.pin;
        state.user=parsedSession;
        localStorage.setItem(SESSION_KEY,JSON.stringify(state.user));
        const startupPage=consumePendingAdminNotificationPage()||"home";
        const hasCache = loadCachedAdminState();
        if(hasCache){
          // Buka LANGSUNG tanpa jeda! (Instant Startup < 50ms)
          setAppPage(startupPage,{push:true});
          syncThemeUi();
          // Segarkan data di latar belakang tanpa memblokir layar
          refreshAll(true, true).then(()=>{
            saveCachedAdminState();
            if(state.page!=="home")render();
          }).catch(()=>{});
          return;
        }
        // Jika belum ada cache sama sekali (pertama kali buka): render shell langsung
        setAppPage(startupPage,{push:true});
        syncThemeUi();
        await refreshAll(true, false);
        saveCachedAdminState();
        if(state.page!=="home")render();
        return;
      }catch(e){
        localStorage.removeItem(SESSION_KEY);
      }
    }
    showLogin();
    syncThemeUi();
  }
  boot();



  function receiptCleanLine(value, fallback = '', max = 42) {
    const out = String(value ?? '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
    if (!out) return fallback;
    return String(out || '').slice(0, max);
  }
  function receiptCleanMultiline(value, fallback = '', maxLines = 4, maxEach = 42) {
    const lines = String(value ?? '').split(/\r?\n/).map(v => receiptCleanLine(v, '', maxEach)).filter(Boolean).slice(0, maxLines);
    return lines.length ? lines.join('\n') : fallback;
  }
  function normalizeReceiptTextSettings(raw = {}) {
    const merged = { ...DEFAULT_RECEIPT_TEXT_SETTINGS, ...(raw || {}) };
    const feed = Math.round(Number(merged.bottomFeedLines ?? DEFAULT_RECEIPT_TEXT_SETTINGS.bottomFeedLines));
    const bottomFeedLines = Math.max(0, Math.min(20, Number.isFinite(feed) ? feed : DEFAULT_RECEIPT_TEXT_SETTINGS.bottomFeedLines));
    return {
      id: RECEIPT_TEXT_DOC_ID,
      storeName: receiptCleanLine(merged.storeName, DEFAULT_RECEIPT_TEXT_SETTINGS.storeName),
      storeSubtext: receiptCleanMultiline(merged.storeSubtext, '', 4),
      dailyTitle: receiptCleanLine(merged.dailyTitle, DEFAULT_RECEIPT_TEXT_SETTINGS.dailyTitle),
      dateLabel: receiptCleanLine(merged.dateLabel, DEFAULT_RECEIPT_TEXT_SETTINGS.dateLabel, 12),
      cashierLabel: receiptCleanLine(merged.cashierLabel, DEFAULT_RECEIPT_TEXT_SETTINGS.cashierLabel, 12),
      productLabel: receiptCleanLine(merged.productLabel, DEFAULT_RECEIPT_TEXT_SETTINGS.productLabel, 12),
      totalLabel: receiptCleanLine(merged.totalLabel, DEFAULT_RECEIPT_TEXT_SETTINGS.totalLabel, 12),
      countLabel: receiptCleanLine(merged.countLabel, DEFAULT_RECEIPT_TEXT_SETTINGS.countLabel, 12),
      footerText: receiptCleanMultiline(merged.footerText, DEFAULT_RECEIPT_TEXT_SETTINGS.footerText, 3),
      bottomFeedLines,
      updatedAtMs: Number(merged.updatedAtMs || 0),
      updatedBy: merged.updatedBy || '',
      updatedByName: merged.updatedByName || ''
    };
  }
  function getReceiptTextSettings() {
    return normalizeReceiptTextSettings(state.receiptSettings || DEFAULT_RECEIPT_TEXT_SETTINGS);
  }
  function receiptSettingInputValue(id) {
    return String(document.getElementById(id)?.value || '');
  }
  function collectReceiptTextSettingsFromForm() {
    return normalizeReceiptTextSettings({
      storeName: receiptSettingInputValue('receipt-store-name'),
      storeSubtext: receiptSettingInputValue('receipt-store-subtext'),
      dailyTitle: receiptSettingInputValue('receipt-daily-title'),
      dateLabel: receiptSettingInputValue('receipt-date-label'),
      cashierLabel: receiptSettingInputValue('receipt-cashier-label'),
      productLabel: receiptSettingInputValue('receipt-product-label'),
      totalLabel: receiptSettingInputValue('receipt-total-label'),
      countLabel: receiptSettingInputValue('receipt-count-label'),
      footerText: receiptSettingInputValue('receipt-footer-text'),
      bottomFeedLines: receiptSettingInputValue('receipt-bottom-feed-lines')
    });
  }
  function receiptPreviewLabel(label, width = 8) {
    const s = receiptCleanLine(label, '-', 12);
    return `${s.length < width ? s.padEnd(width, ' ') : s} :`;
  }
  function receiptPreviewSummaryLabel(label) {
    return receiptPreviewLabel(label, 11);
  }
  function buildReceiptSettingsPreview(settings = getReceiptTextSettings()) {
    const s = normalizeReceiptTextSettings(settings);
    const width = 32;
    const center = (text) => {
      const lines = String(text || '').split('\n').filter(Boolean);
      return lines.map(line => {
        const str = String(line || '').trim();
        if (str.length >= width) return str.slice(0, width);
        const pad = Math.floor((width - str.length) / 2);
        return ' '.repeat(pad) + str;
      }).join('\n');
    };
    
    let out = '';
    if (s.storeName) out += center(s.storeName) + '\n';
    if (s.storeSubtext) out += center(s.storeSubtext) + '\n';
    if (s.storeName || s.storeSubtext) out += receiptLine() + '\n';
    
    out += center(s.dailyTitle) + '\n';
    out += receiptLine() + '\n';
    
    out += `${receiptPreviewLabel(s.dateLabel)} 24/06/2026 12:34\n`;
    out += `${receiptPreviewLabel(s.cashierLabel)} RISMA\n`;
    out += receiptLine() + '\n';
    
    out += `> KERUDUNG BELLA SQUARE\n`;
    out += `${receiptPreviewSummaryLabel(s.countLabel)} 2\n`;
    out += `${receiptPreviewSummaryLabel(s.totalLabel)} Rp 40.000\n`;
    
    if (s.footerText) {
      out += receiptLine() + '\n';
      out += center(s.footerText) + '\n';
    }
    
    if (s.bottomFeedLines > 0) {
      out += '\n'.repeat(s.bottomFeedLines);
    }
    
    return out;
  }
  window.updateReceiptSettingsPreview = function() {
    const el = document.getElementById('receipt-settings-preview');
    if (!el) return;
    el.textContent = buildReceiptSettingsPreview(collectReceiptTextSettingsFromForm());
  };
  window.resetReceiptTextSettingsForm = function() {
    const s = normalizeReceiptTextSettings(DEFAULT_RECEIPT_TEXT_SETTINGS);
    const set = (id, value) => { const el = document.getElementById(id); if (el) el.value = value; };
    set('receipt-store-name', s.storeName);
    set('receipt-store-subtext', s.storeSubtext);
    set('receipt-daily-title', s.dailyTitle);
    set('receipt-date-label', s.dateLabel);
    set('receipt-cashier-label', s.cashierLabel);
    set('receipt-product-label', s.productLabel);
    set('receipt-total-label', s.totalLabel);
    set('receipt-count-label', s.countLabel);
    set('receipt-footer-text', s.footerText);
    set('receipt-bottom-feed-lines', s.bottomFeedLines);
    updateReceiptSettingsPreview();
  };
  window.saveReceiptTextSettings = async function() {
    if (isBusy) return toast('Tunggu proses selesai', true);
    const next = collectReceiptTextSettingsFromForm();
    const pin = await askPin('Simpan setting tulisan struk?\nMasukkan PIN admin:');
    if (!pin) return;
    if (!(await verifyAdminPinOnServer(pin))) return;
    setBusy(true);
    try {
      const payload = {
        ...next,
        id: RECEIPT_TEXT_DOC_ID,
        dateKey: RECEIPT_TEXT_DOC_ID,
        closed: false,
        type: 'receipt_text_settings',
        updatedAt: serverTimestamp(),
        updatedAtMs: Date.now(),
        updatedBy: state.user.username,
        updatedByName: state.user.name || state.user.username
      };
      await setDoc(doc(db, 'closings', RECEIPT_TEXT_DOC_ID), payload, { merge: true });
      state.receiptSettings = normalizeReceiptTextSettings(payload);
      toast('Setting tulisan struk disimpan');
      render();
    } catch (e) {
      console.error(e);
      toast('Gagal simpan setting struk: ' + (e.code || e.message || 'cek Supabase'), true);
    }
    setBusy(false);
  };
  function renderReceiptTextSettingsBody() {
    const s = getReceiptTextSettings();
    const updatedAtMs = Number(s.updatedAtMs || 0);
    const updatedBy = s.updatedByName || s.updatedBy || '-';
    return `<div class="card pad" style="margin-top:16px;">
        <div class="row" style="justify-content:space-between">
          <div>
            <div class="title">Setting Tulisan Struk</div>
            <div class="meta">Ubah nama toko, label, footer, dll.</div>
          </div>
          <span class="chip ok" style="white-space:nowrap"><i class="fas fa-receipt"></i> Admin</span>
        </div>
        <div class="sep"></div>
        <div style="display:flex;flex-direction:column;gap:9px">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div><p class="label-xs">Nama Toko/Header</p><input id="receipt-store-name" class="input" maxlength="42" value="${esc(s.storeName)}" oninput="updateReceiptSettingsPreview()"></div>
            <div><p class="label-xs">Judul Struk Harian</p><input id="receipt-daily-title" class="input" maxlength="42" value="${esc(s.dailyTitle)}" oninput="updateReceiptSettingsPreview()"></div>
          </div>
          <div><p class="label-xs">Teks Kecil di Bawah Header</p><textarea id="receipt-store-subtext" class="input" rows="3" maxlength="180" style="min-height:74px;resize:vertical" placeholder="Opsional" oninput="updateReceiptSettingsPreview()">${esc(s.storeSubtext)}</textarea></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div><p class="label-xs">Label Tanggal</p><input id="receipt-date-label" class="input" maxlength="12" value="${esc(s.dateLabel)}" oninput="updateReceiptSettingsPreview()"></div>
            <div><p class="label-xs">Label Kasir</p><input id="receipt-cashier-label" class="input" maxlength="12" value="${esc(s.cashierLabel)}" oninput="updateReceiptSettingsPreview()"></div>
            <div><p class="label-xs">Label Produk</p><input id="receipt-product-label" class="input" maxlength="12" value="${esc(s.productLabel)}" oninput="updateReceiptSettingsPreview()"></div>
            <div><p class="label-xs">Label Total</p><input id="receipt-total-label" class="input" maxlength="12" value="${esc(s.totalLabel)}" oninput="updateReceiptSettingsPreview()"></div>
            <div><p class="label-xs">Label Jumlah</p><input id="receipt-count-label" class="input" maxlength="12" value="${esc(s.countLabel)}" oninput="updateReceiptSettingsPreview()"></div>
            <div><p class="label-xs">Jarak Bawah Sobek</p><input id="receipt-bottom-feed-lines" type="number" inputmode="numeric" min="0" max="20" class="input" value="${Number(s.bottomFeedLines || 6)}" oninput="updateReceiptSettingsPreview()"></div>
          </div>
          <div><p class="label-xs">Footer / Penutup Struk</p><textarea id="receipt-footer-text" class="input" rows="3" maxlength="120" style="min-height:74px;resize:vertical" oninput="updateReceiptSettingsPreview()">${esc(s.footerText)}</textarea></div>
          <div style="border:1px dashed var(--line);border-radius:14px;background:var(--bg);padding:10px 11px">
            <p class="label-xs" style="margin-bottom:6px">Preview Struk</p>
            <pre id="receipt-settings-preview" style="font-family:'Courier New',monospace;font-size:11px;line-height:1.35;white-space:pre-wrap;color:var(--text);max-height:230px;overflow:auto">${esc(buildReceiptSettingsPreview(s))}</pre>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px">
            <button onclick="resetReceiptTextSettingsForm()" class="btn"><i class="fas fa-rotate-left"></i> Default</button>
            <button onclick="saveReceiptTextSettings()" class="btn primary"><i class="fas fa-save"></i> Simpan Setting</button>
          </div>
          <p class="meta" style="margin-top:4px">Terakhir update: ${updatedAtMs ? new Date(updatedAtMs).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) : '-'} - ${esc(updatedBy)}</p>
        </div>
      </div>`;
  }
  
  window.openAdminTargetScheduleModal = async function() {
  await adminLoadTargetSettings().catch(e=>console.warn('refresh jadwal target gagal',e?.code||e?.message||e));
  const body = renderAdminTargetScheduleList();
  const footer = `<button class="btn full" onclick="closeDynamicSheet('adminTargetScheduleModal')"><i class="fas fa-xmark"></i> Tutup</button>`;
  openDynamicSheet('adminTargetScheduleModal', 'Jadwal Target Tersimpan', 'Daftar target yang dijadwalkan', body, footer);
};


/* === PATCH V11: ANDROID KEYBOARD FIX === */
document.addEventListener('focusin', function(e) {
  if(e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
    const wrapper = e.target.closest('.modal, .ks-login:not(.ks-login-wave)');
    if(wrapper) {
      wrapper.style.paddingBottom = '45vh'; /* Padding on the transparent wrapper, not the white card */
      setTimeout(() => e.target.scrollIntoView({behavior: 'smooth', block: 'center'}), 300);
    }
  }
});
document.addEventListener('focusout', function(e) {
  if(e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
    const wrapper = e.target.closest('.modal, .ks-login:not(.ks-login-wave)');
    if(wrapper) {
      wrapper.style.paddingBottom = '';
    }
  }
});

window.openPrinterSettingsModal = function() {
  const list = todayTx();
  const printBtn = list.length ? `<div class="card pad mb" style="box-shadow:none;border:1px solid var(--border)">
      <button class="btn green full" onclick="printTodayTransactions()"><i class="fas fa-print"></i> Cetak Semua Transaksi Hari Ini</button>
      <div class="meta" style="margin-top:6px">Cetak ${list.length} transaksi hari ini dalam 1 struk.</div>
    </div>` : `<div class="card pad mb" style="box-shadow:none;border:1px solid var(--border)"><div class="empty" style="padding:10px 0;margin:0">Belum ada transaksi hari ini untuk dicetak</div></div>`;
    
  const body = `
    ${printBtn}
    ${renderReceiptTextSettingsBody()}
  `;
  const footer = `<button class="btn full" onclick="closeDynamicSheet('printerSettingsModal')"><i class="fas fa-xmark"></i> Tutup</button>`;
  openDynamicSheet('printerSettingsModal', 'Pengaturan Printer', 'Pengaturan struk & cetak resi', body, footer);
};

function adminYesterdayKey(refDk = dateKey()) {
  const parts = String(refDk || dateKey()).slice(0, 10).split("-").map(Number);
  const d = (parts.length === 3 && parts[0] && parts[1] && parts[2])
    ? new Date(parts[0], parts[1] - 1, parts[2])
    : now();
  d.setDate(d.getDate() - 1);
  return dateKey(d);
}

function computeAdminYesterdaySalesTotal(ydData = state.adminYdDrawerData) {
  if (!ydData || !Array.isArray(ydData.txs)) return 0;
  return ydData.txs
    .filter(t => !isDeleted(t) && !isTrialRecord(t) && !isAdminDigitalUnsettled(t))
    .reduce((sum, t) => sum + adminSettledTxAmount(t), 0);
}

function adminSupabaseTxMs(r) {
  const idNum = Number(r?.id || 0);
  if (idNum >= 1000000000000 && idNum < 2000000000000) return idNum;
  const ct = Date.parse(r?.created_at || r?.createdAt || "");
  return Number.isFinite(ct) && ct > 0 ? ct : 0;
}

function isAdminPostCloseLaciDeductionTx(r) {
  if (!r || String(r.type || "").toLowerCase() !== "expense") return false;
  if (isAdminCashDrawerAdjustmentTx(r)) return false;
  const desc = String(r.description || "");
  if (desc.startsWith(OPS_PREFIX) || isAdminLaciFundedDesc(desc)) return true;
  if (desc.startsWith(CASHOUT_PREFIX)) {
    const isAutoQris = desc.includes('[AUTO-QRIS:') || /QRIS\s+otomatis\s+kasir/i.test(desc);
    return !isAutoQris;
  }
  return false;
}

function sumAdminPostCloseLaciDeductions(cashRows = [], afterMs = 0) {
  const t0 = Number(afterMs || 0);
  if (!t0 || !Array.isArray(cashRows)) return 0;
  let sum = 0;
  for (const r of cashRows) {
    if (!isAdminPostCloseLaciDeductionTx(r)) continue;
    if (adminSupabaseTxMs(r) > t0) sum += Math.abs(Number(r.amount || 0));
  }
  return sum;
}

function computeAdminYesterdayDrawerNominal(ydData = state.adminYdDrawerData) {
  if (!ydData || typeof ydData !== "object") return 0;
  const dws = (ydData.dws || []).filter(w => !w.deleted);
  const txListYd = (ydData.txs || []).filter(t => !t.deleted && !isTrialRecord(t) && !isAdminDigitalUnsettled(t));
  const cashRowsYd = ydData.cashRows || [];
  if (dws.length) {
    let latestDw = dws[0];
    for (const w of dws) {
      if (Number(w.createdAtMs || 0) > Number(latestDw.createdAtMs || 0)) latestDw = w;
    }
    const leftAmount = Number(latestDw.remainingAmount || 0);
    const wdTime = Number(latestDw.createdAtMs || 0);
    let cashTxAfter = 0;
    for (const t of txListYd) {
      if ((t.createdAtMs || t.dateMs || 0) > wdTime) {
        const p = String(t.paymentMethod || t.paymentLabel || t.payment || "").toLowerCase();
        if (!p.includes("qris") && !p.includes("transfer")) cashTxAfter += Number(t.amount || 0);
      }
    }
    const cashExpAfter = sumAdminPostCloseLaciDeductions(cashRowsYd, wdTime);
    return leftAmount + cashTxAfter - cashExpAfter;
  }
  let cashSum = 0;
  for (const t of txListYd) {
    const p = String(t.paymentMethod || t.paymentLabel || t.payment || "").toLowerCase();
    if (!p.includes("qris") && !p.includes("transfer")) cashSum += Number(t.amount || 0);
  }
  return cashSum;
}

async function loadAdminYesterdayDrawerData(force = false) {
  const ydKey = adminYesterdayKey(state.txDate || dateKey());
  if (state._adminYdDrawerPromise) return state._adminYdDrawerPromise;
  if (!force && state.adminYdDrawerData && state.adminYdDrawerData.dk === ydKey) {
    return state.adminYdDrawerData;
  }
  state._adminYdDrawerPromise = (async () => {
    try {
      const dwQ = query(collection(db, 'drawer_withdrawals'), where('dateKey', '==', ydKey), limit(50));
      const txQ = query(collection(db, 'transactions'), where('dateKey', '==', ydKey), limit(180));
      const cashYdPromise = (typeof cashDb !== 'undefined')
        ? Promise.resolve(
            cashDb.from("transactions")
              .select("id,date,description,amount,type,category_id,category_name,created_at")
              .eq("owner_id", CASH_FISIK_OWNER_ID)
              .eq("date", ydKey)
          ).then(({ data }) => (Array.isArray(data) ? data : [])).catch(() => [])
        : Promise.resolve([]);
      const [snapDw, snapTx, resYd, cashRowsYd] = await Promise.all([
        getDocs(dwQ).catch(() => ({ docs: [] })),
        getDocs(txQ).catch(() => ({ docs: [] })),
        Promise.resolve(
          supabase.from('staff_change_reserve')
            .select('*')
            .eq('date_key', ydKey)
            .eq('deleted', false)
            .order('created_at_ms', { ascending: false })
            .limit(1)
        ).then(({ data }) => (data && data[0] ? data[0] : null)).catch(() => null),
        cashYdPromise
      ]);
      const dws_yd = (snapDw.docs || []).map(d => ({ id: d.id, ...d.data() })).filter(w => !w.deleted);
      const txs_yd = (snapTx.docs || []).map(d => ({ id: d.id, ...d.data() })).filter(t => !t.deleted && !isTrialRecord(t));
      if (resYd) {
        dws_yd.push({ createdAtMs: resYd.created_at_ms, remainingAmount: resYd.amount, isReserve: true });
      }
      state.adminYdDrawerData = { dws: dws_yd, txs: txs_yd, cashRows: cashRowsYd, dk: ydKey };
      if (state.page === 'home' && !document.querySelector('.modal.show') && typeof render === 'function') render();
      return state.adminYdDrawerData;
    } catch (e) {
      state.adminYdDrawerData = { dws: [], txs: [], cashRows: [], dk: ydKey };
      return state.adminYdDrawerData;
    } finally {
      state._adminYdDrawerPromise = null;
    }
  })();
  return state._adminYdDrawerPromise;
}

window.openDrawerWithdrawalModal = async () => {
  $("dwLeftAmount").value = "";
  $("dwNote").value = "";
  if ($("dwAssignedUser")) $("dwAssignedUser").innerHTML = `<option value="all">Tampilkan ke Semua Staf</option>` + optionUsers("");

  // Cek kembalian besok dari staf dulu (untuk verifikasi konflik)
  setBusy(true);
  try {
    const dk = dateKey();
    const { data, error } = await supabase
      .from("staff_change_reserve")
      .select("*")
      .eq("date_key", dk)
      .eq("deleted", false)
      .order("created_at_ms", { ascending: false })
      .limit(1);
    
    setBusy(false);
    if (!error && data && data[0]) {
      return toast("Gagal: Staf sudah membuat kembalian besok. Hapus kembalian tersebut terlebih dahulu.", true);
    }

    // Hitung matematika laci persis seperti di renderHome dan staf
    const tToday = todayTx();
    const totalToday = tToday.reduce((sum,t)=>sum+adminSettledTxAmount(t),0);
    const ded = financeDeductions();
    const cashFisik = adminRoundRp(totalToday - ded.total);
    
    const ydNominal = computeAdminYesterdayDrawerNominal(state.adminYdDrawerData);

    window._dwState = { cashFisik, ydNominal };
    $("dwMathCashFisik").innerText = `Rp ${rp(cashFisik)}`;
    $("dwMathYdNominal").innerText = `Rp ${rp(ydNominal)}`;
    $("dwMathKembalian").innerText = `- Rp 0`;
    $("dwMathWithdrawn").innerText = `Rp ${rp(cashFisik + ydNominal)}`;
    
    modal("drawerWithdrawalModal");
  } catch(e) {
    setBusy(false);
    console.warn("Gagal fetch kembalian besok:", e);
  }
};

window._calcAdminWithdrawal = () => {
  if (!window._dwState) return;
  const { cashFisik, ydNominal } = window._dwState;
  const kembalian = Number($("dwLeftAmount").value.replace(/\D/g, "") || "0");
  const drawn = cashFisik + ydNominal - kembalian;
  $("dwMathKembalian").innerText = `- ${rp(kembalian)}`;
  
  if (drawn >= 0) {
    $("dwMathWithdrawn").innerText = `${rp(drawn)}`;
  } else {
    $("dwMathWithdrawn").innerText = `Uang Pribadi (Tombok): ${rp(Math.abs(drawn))}`;
  }

};

window.saveDrawerWithdrawal = async () => {
  if (!window._dwState) return;
  const remainingAmount = Number($("dwLeftAmount").value.replace(/\D/g, "") || "0");
  const amount = window._dwState.cashFisik + window._dwState.ydNominal - remainingAmount;
  
  const note = String($("dwNote").value || "").trim();
  const assignedUser = $("dwAssignedUser") ? $("dwAssignedUser").value : "all";
  
  
  if (remainingAmount < 0) return toast("Nominal sisa tidak valid", true);
  
  
    let confirmMsg = "";
    if (amount >= 0) {
      confirmMsg = `Tarik uang laci sejumlah ${rp(amount)}?\nSisa Laci: ${rp(remainingAmount)}\n\nMasukkan PIN admin:`;
    } else {
      confirmMsg = `Kamu akan menyisihkan uang pribadi (tambah laci) sejumlah ${rp(Math.abs(amount))} agar kembalian besok menjadi ${rp(remainingAmount)}.\n\nMasukkan PIN admin:`;
    }
    const pin = await askPin(confirmMsg);

  if (!pin) return;
  if (!(await verifyAdminPinOnServer(pin))) return;
  
  setBusy(true);
  try {
    const payload = {
      amount,
      remainingAmount,
      note,
      assignedUser,
      dateKey: dateKey(),
      monthKey: monthKey(),
      createdAt: serverTimestamp(),
      createdAtMs: Date.now(),
      createdBy: state.user.username,
      createdByName: state.user.name || state.user.username,
      deleted: false
    };
    await addDoc(collection(db, "drawer_withdrawals"), payload);
    closeModal("drawerWithdrawalModal");
    toast("Tarikan laci berhasil disimpan");
    if(typeof refreshAll === 'function') refreshAll(true);
  } catch (e) {
    toast(e.message || "Gagal simpan tarikan laci", true);
  } finally {
    setBusy(false);
  }
};

window.deleteDrawerWithdrawal = async (id) => {
  const pin = await askPin(`Hapus data tarikan laci ini?\n\nMasukkan PIN admin:`);
  if (!pin) return;
  if (!(await verifyAdminPinOnServer(pin))) return;
  
  setBusy(true);
  try {
    const patch = {
      deleted: true,
      deletedAtMs: Date.now(),
      deletedBy: state.user.username,
      deletedByName: state.user.name
    };
    await setDoc(doc(db, "drawer_withdrawals", id), patch, { merge: true });
    const w = state.drawerWithdrawals.find(x => x.id === id);
    if (w) Object.assign(w, patch);
    toast("Tarikan laci dihapus");
    if(typeof render === 'function') render();
  } catch (e) {
    toast(e.message || "Gagal hapus tarikan laci", true);
  } finally {
    setBusy(false);
  }
};
window.deleteStaffChangeReserve = async (id) => {
  const pin = await askPin(`Hapus Kembalian Besok staf ini?\n\nMasukkan PIN admin:`);
  if (!pin) return;
  if (!(await verifyAdminPinOnServer(pin))) return;
  
  setBusy(true);
  try {
    const { error } = await supabase
      .from('staff_change_reserve')
      .update({ deleted: true, deleted_at_ms: Date.now() })
      .eq("id", id);
    if (error) throw error;
    state.adminChangeReserve = null;
    toast("Kembalian staf dihapus");
    if(typeof render === 'function') render();
  } catch (e) {
    toast(e.message || "Gagal hapus kembalian", true);
  } finally {
    setBusy(false);
  }
};

window.calculateDrawerEstimate = function(dk = dateKey()) {
  const dws = (state.drawerWithdrawals || []).filter(w => !w.deleted && String(w.dateKey || "").slice(0, 10) === dk);
  const txList = visibleTx().filter(t => String(t.dateKey || "").slice(0, 10) === dk);

  if (!dws.length) {
    let cashSum = 0;
    for (const t of txList) {
      if (!isDeleted(t) && !isTrialRecord(t) && !isAdminDigitalUnsettled(t)) {
        const p = String(t.paymentMethod || t.paymentLabel || t.payment || "").toLowerCase();
        if (!p.includes("qris") && !p.includes("transfer")) cashSum += Number(t.amount || 0);
      }
    }
    return { active: false, estimate: cashSum };
  }

  let latestDw = dws[0];
  for (const w of dws) {
    if ((w.createdAtMs || 0) > (latestDw.createdAtMs || 0)) latestDw = w;
  }

  const latestTime = Number(latestDw.createdAtMs || 0);
  const leftAmount = Number(latestDw.remainingAmount || 0);
  const withdrawnAmount = Number(latestDw.amount || 0);

  let cashTxAfterWithdrawal = 0;
  for (const t of txList) {
    const txTime = Number(t.createdAtMs || 0);
    if (txTime > latestTime && !isDeleted(t) && !isTrialRecord(t) && !isAdminDigitalUnsettled(t)) {
      const p = String(t.paymentMethod || t.paymentLabel || t.payment || "").toLowerCase();
      if (!p.includes("qris") && !p.includes("transfer")) {
        cashTxAfterWithdrawal += Number(t.amount || 0);
      }
    }
  }

  return {
    active: true,
    latestDw,
    latestTime,
    leftAmount,
    withdrawnAmount,
    cashTxAfterWithdrawal,
    estimate: leftAmount + cashTxAfterWithdrawal
  };
};

// state untuk date picker estimasi laci & riwayat per tanggal
if (!state.drawerDate) state.drawerDate = dateKey();
let _drawerDateFetchSeq = 0;

window.setDrawerDate = async function(val) {
  const dk = String(val || dateKey()).slice(0, 10);
  state.drawerDate = dk;
  const reqSeq = ++_drawerDateFetchSeq;
  if (dk === dateKey()) {
    state.drawerDateLoading = false;
    state.drawerDateLoadedKey = dk;
    render();
  } else {
    state.drawerDateLoading = true;
    render();
  }
  try {
    const archInit = getAdminPusatArchiveClient();
    if (archInit) {
      await Promise.race([
        archInit.getLockedMonthsSet(false).catch(() => {}),
        new Promise((r) => setTimeout(r, 1200))
      ]);
    }
    const dwQ = query(collection(db, 'drawer_withdrawals'), where('dateKey', '==', dk), limit(100));
    const txQ2 = query(collection(db, 'transactions'), where('dateKey', '==', dk), limit(500));
    const [snap, txSnap] = await Promise.all([getDocs(dwQ), getDocs(txQ2)]);
    if (reqSeq !== _drawerDateFetchSeq) return;
    state.drawerWithdrawalsForDate = snap.docs.map(d => ({id: d.id, ...d.data()}));
    state.txForDrawerDate = txSnap.docs
      .map(d => ({id: d.id, ...d.data()}))
      .filter(t => !isDeleted(t) && !isTrialRecord(t))
      .sort((a, b) => Number(b.createdAtMs || b.updatedAtMs || 0) - Number(a.createdAtMs || a.updatedAtMs || 0));
    state.drawerDateLoadedKey = dk;

    try {
      let reserveRows = [];
      try {
        const { data } = await supabase
          .from('staff_change_reserve')
          .select('*')
          .eq('date_key', dk)
          .eq('deleted', false)
          .order('created_at_ms', { ascending: false })
          .limit(1);
        reserveRows = Array.isArray(data) ? data : [];
      } catch (_) {}
      if (!reserveRows.length && dk.slice(0, 7) < monthKey()) {
        const archClient = getAdminPusatArchiveClient();
        if (archClient) {
          const archRes = await archClient.fetchRecords('staff_change_reserve', { date: dk, lockedOnly: true }).catch(() => ({ rows: [] }));
          reserveRows = (archRes?.rows || []).filter(r => !r.deleted).sort((a, b) => Number(b.created_at_ms || 0) - Number(a.created_at_ms || 0));
        }
      }
      state.reserveForDrawerDate = reserveRows[0] || null;
      if (dk === dateKey()) {
        state.adminChangeReserve = state.reserveForDrawerDate;
      }
    } catch(e) {
      state.reserveForDrawerDate = null;
      if (dk === dateKey()) {
        state.adminChangeReserve = null;
      }
    }
    
    // fetch cash_book untuk tanggal ini dari Supabase cashDb (+ fallback Arsip Samsung kas_pribadi)
    try {
      let cashRows = [];
      if (typeof cashDb !== 'undefined') {
        const { data, error } = await cashDb.from("transactions")
          .select("id,date,description,amount,type,category_id,category_name,created_at")
          .eq("owner_id", CASH_FISIK_OWNER_ID)
          .eq("date", dk)
          .order("id", { ascending: false });
        if (!error && Array.isArray(data)) cashRows = data;
      }
      if (dk.slice(0, 7) < monthKey()) {
        const kasArch = getAdminKasArchiveClient();
        if (kasArch) {
          const archCash = await kasArch.fetchRecords('transactions', { date: dk, lockedOnly: true }).catch(() => ({ rows: [] }));
          if (Array.isArray(archCash?.rows) && archCash.rows.length && window.SamsungArchive) {
            cashRows = window.SamsungArchive.mergeRows(archCash.rows, cashRows, 'id');
          }
        }
      }
      state.cashRowsForDrawerDate = cashRows;
    } catch(e) {
      state.cashRowsForDrawerDate = [];
    }
    
    // fetch ydData for the selected date
    let ydDate = new Date(dk);
    ydDate.setDate(ydDate.getDate() - 1);
    const ydKey = window.dateKey ? window.dateKey(ydDate) : String(ydDate.getFullYear()) + "-" + String(ydDate.getMonth() + 1).padStart(2, '0') + "-" + String(ydDate.getDate()).padStart(2, '0');
    try {
      const dwQ_yd = query(collection(db, 'drawer_withdrawals'), where('dateKey', '==', ydKey), limit(50));
      const txQ_yd = query(collection(db, 'transactions'), where('dateKey', '==', ydKey), limit(180));
      const cashYdQ = (typeof cashDb !== 'undefined')
        ? Promise.resolve(
            cashDb.from("transactions")
              .select("id,date,description,amount,type,category_id,category_name,created_at")
              .eq("owner_id", CASH_FISIK_OWNER_ID)
              .eq("date", ydKey)
          ).then(({ data }) => (Array.isArray(data) ? data : [])).catch(() => [])
        : Promise.resolve([]);
      const [snapDw, snapTx, cashRowsYd] = await Promise.all([
        getDocs(dwQ_yd),
        getDocs(txQ_yd),
        cashYdQ
      ]);
      const dws_yd = snapDw.docs.map(d => ({id: d.id, ...d.data()}));
      const txs_yd = snapTx.docs.map(d => ({id: d.id, ...d.data()})).filter(t => !t.deleted && !isTrialRecord(t));
      
      let res_yd = null;
      try {
        const { data: yData } = await supabase.from('staff_change_reserve').select('*').eq('date_key', ydKey).eq('deleted', false).order('created_at_ms', { ascending: false }).limit(1);
        res_yd = yData && yData[0] ? yData[0] : null;
      } catch(e) {}
      if (!res_yd && ydKey.slice(0, 7) < monthKey()) {
        try {
          const archClient = getAdminPusatArchiveClient();
          if (archClient) {
            const archResYd = await archClient.fetchRecords('staff_change_reserve', { date: ydKey, lockedOnly: true }).catch(() => ({ rows: [] }));
            const validYd = (archResYd?.rows || []).filter(r => !r.deleted).sort((a, b) => Number(b.created_at_ms || 0) - Number(a.created_at_ms || 0));
            res_yd = validYd[0] || null;
          }
        } catch(_) {}
      }
      if (!cashRowsYd.length && ydKey.slice(0, 7) < monthKey()) {
        try {
          const kasArch = getAdminKasArchiveClient();
          if (kasArch) {
            const archCashYd = await kasArch.fetchRecords('transactions', { date: ydKey, lockedOnly: true }).catch(() => ({ rows: [] }));
            if (Array.isArray(archCashYd?.rows) && archCashYd.rows.length) {
              cashRowsYd.push(...archCashYd.rows);
            }
          }
        } catch(_) {}
      }
      
      if (res_yd) {
        dws_yd.push({ createdAtMs: res_yd.created_at_ms, remainingAmount: res_yd.amount, isReserve: true });
      }
      
      state.ydDataForDrawerDate = { dws: dws_yd, txs: txs_yd, cashRows: cashRowsYd, dk: ydKey };
      if (dk === dateKey()) {
        state.adminYdDrawerData = { dws: dws_yd, txs: txs_yd, cashRows: cashRowsYd, dk: ydKey };
      }
    } catch(e) {
      state.ydDataForDrawerDate = { dws: [], txs: [], cashRows: [], dk: ydKey };
      if (dk === dateKey()) {
        state.adminYdDrawerData = { dws: [], txs: [], cashRows: [], dk: ydKey };
      }
    }

  } catch(e) {
    if (reqSeq !== _drawerDateFetchSeq) return;
    state.drawerWithdrawalsForDate = [];
    state.txForDrawerDate = [];
    state.reserveForDrawerDate = null;
    state.cashRowsForDrawerDate = [];
    state.ydDataForDrawerDate = { dws: [], txs: [] };
    state.drawerDateLoadedKey = dk;
  } finally {
    if (reqSeq === _drawerDateFetchSeq) {
      state.drawerDateLoading = false;
      render();
    }
  }
};

window.renderDrawerWithdrawalCard = function() {
  const dk = state.drawerDate || dateKey();
  const isToday = dk === dateKey();

  // Gunakan data khusus per tanggal jika tersedia, fallback ke state hari ini
  const dws = dk === dateKey()
    ? (state.drawerWithdrawals || []).filter(w => !w.deleted && String(w.dateKey || '').slice(0, 10) === dk)
    : (state.drawerWithdrawalsForDate || []).filter(w => !w.deleted);
    
  const res = dk === dateKey() ? state.adminChangeReserve : state.reserveForDrawerDate;
  if (res) {
    dws.push({ createdAtMs: res.created_at_ms, remainingAmount: res.amount, isReserve: true });
  }

  const txList = (dk === dateKey()
    ? visibleTx().filter(t => String(t.dateKey || '').slice(0, 10) === dk)
    : (state.txForDrawerDate || []).filter(t => String(t.dateKey || '').slice(0, 10) === dk))
    .filter(t => !isAdminDigitalUnsettled(t));

  // Hitung uang kemarin (ydNominal)
  const ydDataForEst = isToday ? state.adminYdDrawerData : state.ydDataForDrawerDate;
  const ydNominalForEst = computeAdminYesterdayDrawerNominal(ydDataForEst);

  // Hitung estimasi
  let estHtml = '';
  if (!dws.length) {
    const totalToday = txList.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    
    let ops = 0, qrisManual = 0, tabunganManual = 0, lainnya = 0;
    for (const r of (isToday ? state.cashRows : state.cashRowsForDrawerDate || [])) {
      const desc = String(r.description || ""), amount = Math.abs(Number(r.amount || 0)), type = String(r.type || "").toLowerCase();
      if (isAdminCashDrawerAdjustmentTx(r)) continue;
      if (type === "expense" && desc.startsWith(OPS_PREFIX)) ops += amount;
      else if (type === "expense" && isAdminLaciFundedDesc(desc)) lainnya += amount;
      if (type === "expense" && desc.startsWith(CASHOUT_PREFIX)) {
        const t_c = cashOutType(r);
        const isAutoQris = desc.includes('[AUTO-QRIS:') || /QRIS\s+otomatis\s+kasir/i.test(desc);
        if (t_c === "qris") {
           if (!isAutoQris) qrisManual += amount;
        } else if (t_c === "tabungan") {
           tabunganManual += amount;
        } else lainnya += amount;
      }
    }
    let qrisAuto = 0, tabunganAuto = 0;
    for (const t of txList) {
      const p = String(t.paymentMethod || t.paymentLabel || t.payment || "").toLowerCase();
      if (p.includes("qris") || p.includes("transfer")) qrisAuto += Number(t.amount || 0);
      else if (p.includes("tabungan")) tabunganAuto += Number(t.amount || 0);
    }
    let laci_adj = 0;
    if (isToday) {
      laci_adj = adminCashDrawerAdjustmentForDate(dk);
    } else {
      const rowsAdj = ((isToday ? state.cashRows : state.cashRowsForDrawerDate) || []).filter(r => isAdminCashDrawerAdjustmentTx(r));
      laci_adj = adminRoundRp(rowsAdj.reduce((sum,r)=>sum+(String(r.type||"").toLowerCase()==="income"?Number(r.amount||0):-Number(r.amount||0)),0));
    }
    const dedTotal = adminRoundRp(ops + qrisManual + qrisAuto + tabunganManual + tabunganAuto + lainnya - laci_adj);
    const cashFisik = adminRoundRp(totalToday - dedTotal);

    const estimate = cashFisik + ydNominalForEst;
    estHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">
        <div>
          <div class="tiny">Estimasi Uang Laci</div>
          <div class="amt num" style="color:#18181b;font-size:18px;margin-top:2px">${rp(estimate)}</div>
          <div class="meta" style="margin-top:4px">Belum ada tarikan laci owner pada tanggal ini.</div>
        </div>
      </div>
      <div class="meta" style="margin-top:6px;line-height:1.4">
        Total Cash (Rp ${rupiah(cashFisik)})${ydNominalForEst > 0 ? ` + Uang Kemarin (Rp ${rupiah(ydNominalForEst)})` : ''}
      </div>`;
  } else {
    let latestDw = dws[0];
    for (const w of dws) { if ((w.createdAtMs||0) > (latestDw.createdAtMs||0)) latestDw = w; }
    const latestTime = Number(latestDw.createdAtMs || 0);
    const leftAmount = Number(latestDw.remainingAmount || 0);
    const withdrawnAmount = Number(latestDw.amount || 0);
    const isReserve = latestDw.isReserve;
    const timeLabel = new Date(latestTime).toLocaleTimeString('id-ID', {hour:'2-digit',minute:'2-digit'}) + ' WIB';
    let cashTxAfter = 0;
    for (const t of txList) {
      if (Number(t.createdAtMs||0) > latestTime) {
        const p = String(t.paymentMethod||t.paymentLabel||t.payment||'').toLowerCase();
        if (!p.includes('qris') && !p.includes('transfer')) cashTxAfter += Number(t.amount||0);
      }
    }
    const cashExpAfter = sumAdminPostCloseLaciDeductions((isToday ? state.cashRows : state.cashRowsForDrawerDate) || [], latestTime);
    const estimate = leftAmount + cashTxAfter - cashExpAfter;
    estHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">
        <div>
          <div class="tiny">Estimasi Uang Laci</div>
          <div class="amt num" style="color:#18181b;font-size:18px;margin-top:2px">${rp(estimate)}</div>
          <div class="meta" style="margin-top:4px">${isReserve ? 'Staf sisihkan kembalian: ' : 'Tarikan terakhir: '}${timeLabel}</div>
        </div>
        ${isToday && !isReserve ? `<button class="btn red" style="padding:0 8px;min-height:30px;font-size:12px;border-radius:6px;background:#ffffff;border:1px solid #fecaca;color:#dc2626;" onclick="deleteDrawerWithdrawal('${latestDw.id}')" title="Hapus"><i class="fas fa-trash"></i></button>` : ''}
      </div>
      <div class="meta" style="margin-top:6px;line-height:1.4">
        Sisa laci (Rp ${rupiah(leftAmount)}) + Cash setelah ${isReserve ? 'disisihkan' : 'tarikan'} (Rp ${rupiah(cashTxAfter)})${cashExpAfter > 0 ? ` − Pengeluaran laci setelahnya (Rp ${rupiah(cashExpAfter)})` : ''}
        <br><span style="font-size:11px;opacity:0.8">${isReserve ? 'Staf menyisihkan Rp ' + rupiah(leftAmount) : 'Owner menarik Rp ' + rupiah(withdrawnAmount)}</span>
      </div>`;
  }

  // ---- Kembalian Besok dari staf ----
  let kembalianHtml = '';
  const reserve = isToday ? (state.adminChangeReserve || state.reserveForDrawerDate) : state.reserveForDrawerDate;
  const ydData = isToday ? (state.adminYdDrawerData || state.ydDataForDrawerDate) : state.ydDataForDrawerDate;
  
  let innerHtml = '';
  
  if (reserve === undefined || ydData === undefined) {
    innerHtml = `<div class="meta" style="color:var(--text-soft)">Memuat sinkronisasi data laci...</div>`;
    if (isToday && !state._loadingAdminReserve) {
      state._loadingAdminReserve = true;
      
      let p1 = Promise.resolve();
      if (reserve === undefined) {
        p1 = supabase.from('staff_change_reserve').select('*')
          .eq('date_key', dateKey()).eq('deleted', false)
          .order('created_at_ms', { ascending: false }).limit(1)
          .then(({ data, error }) => {
            state.adminChangeReserve = (!error && data && data[0]) ? data[0] : null;
          });
      }
      
      let p2 = Promise.resolve();
      if (ydData === undefined) {
        let ydDate = new Date(dk);
        ydDate.setDate(ydDate.getDate() - 1);
        const ydKey = dateKey(ydDate);
        
        const dwQ = query(collection(db, 'drawer_withdrawals'), where('dateKey', '==', ydKey), limit(50));
        const txQ = query(collection(db, 'transactions'), where('dateKey', '==', ydKey), limit(180));
        const cashYdQ = (typeof cashDb !== 'undefined')
          ? Promise.resolve(
              cashDb.from("transactions")
                .select("id,date,description,amount,type,category_id,category_name,created_at")
                .eq("owner_id", CASH_FISIK_OWNER_ID)
                .eq("date", ydKey)
            ).then(({ data }) => (Array.isArray(data) ? data : [])).catch(() => [])
          : Promise.resolve([]);
        
        p2 = Promise.all([
          getDocs(dwQ).then(snap => snap.docs.map(d => ({id:d.id, ...d.data()}))),
          getDocs(txQ).then(snap => snap.docs.map(d => ({id:d.id, ...d.data()}))),
          supabase.from('staff_change_reserve').select('*').eq('date_key', ydKey).eq('deleted', false).order('created_at_ms', { ascending: false }).limit(1).then(({data}) => data && data[0] ? data[0] : null),
          cashYdQ
        ]).then(([dws, txs, res_yd, cashRows]) => {
          if (res_yd) dws.push({ createdAtMs: res_yd.created_at_ms, remainingAmount: res_yd.amount, isReserve: true });
          state.adminYdDrawerData = { dws, txs, cashRows, dk: ydKey };
        }).catch(() => {
          state.adminYdDrawerData = { dws: [], txs: [], cashRows: [], dk: ydKey };
        });
      }

      Promise.all([p1, p2]).then(() => {
        state._loadingAdminReserve = false;
        if (typeof render === 'function') render();
      });
    }
  } else if (!reserve) {
    // Jangan tampilkan pesan "Belum ada staf..." jika bukan hari ini (agar riwayat terlihat rapi)
    if (isToday) {
      innerHtml = `<div class="meta" style="color:var(--text-soft);font-style:italic">Belum ada staf yang membuat kembalian besok.</div>`;
    } else {
      innerHtml = '';
    }
  } else {
      const baseAmount = Number(reserve.amount || 0);
      const reserveTime = Number(reserve.created_at_ms || 0);

      // Hitung cash fisik admin untuk tanggal yang dipilih persis seperti di Home Admin
      const tToday = txList;
      const totalToday = tToday.reduce((sum,t)=>sum+Number(t.amount||0),0);
      
      let ops = 0, qrisManual = 0, tabunganManual = 0, lainnya = 0;
      for (const r of (isToday ? state.cashRows : state.cashRowsForDrawerDate || [])) {
        const desc = String(r.description || ""), amount = Math.abs(Number(r.amount || 0)), type = String(r.type || "").toLowerCase();
        if (isAdminCashDrawerAdjustmentTx(r)) continue;
        if (type === "expense" && desc.startsWith(OPS_PREFIX)) ops += amount;
        else if (type === "expense" && isAdminLaciFundedDesc(desc)) lainnya += amount;
        if (type === "expense" && desc.startsWith(CASHOUT_PREFIX)) {
          const t_c = cashOutType(r);
          const isAutoQris = desc.includes('[AUTO-QRIS:') || /QRIS\s+otomatis\s+kasir/i.test(desc);
          if (t_c === "qris") {
             if (!isAutoQris) qrisManual += amount;
          } else if (t_c === "tabungan") {
             tabunganManual += amount;
          } else lainnya += amount;
        }
      }
      let qrisAuto = 0, tabunganAuto = 0;
      for (const t of tToday) {
        const p = String(t.paymentMethod || t.paymentLabel || t.payment || "").toLowerCase();
        if (p.includes("qris") || p.includes("transfer")) qrisAuto += Number(t.amount || 0);
        else if (p.includes("tabungan")) tabunganAuto += Number(t.amount || 0);
      }
      let laci_adj = 0;
      if (dk === dateKey()) {
        laci_adj = adminCashDrawerAdjustmentForDate(dk);
      } else {
        const rowsAdj = ((isToday ? state.cashRows : state.cashRowsForDrawerDate) || []).filter(r => isAdminCashDrawerAdjustmentTx(r));
        laci_adj = adminRoundRp(rowsAdj.reduce((sum,r)=>sum+(String(r.type||"").toLowerCase()==="income"?Number(r.amount||0):-Number(r.amount||0)),0));
      }
      const dedTotal = adminRoundRp(ops + qrisManual + qrisAuto + tabunganManual + tabunganAuto + lainnya - laci_adj);
      
      const cashFisik = adminRoundRp(totalToday - dedTotal);

      // Hitung uang kemarin (berdasarkan data Firebase ydData + pengeluaran laci setelah closing kemarin)
      const ydNominal = computeAdminYesterdayDrawerNominal(ydData);
      
      // Hitung kembalian plus transaksi masuk & dikurangi pengeluaran laci setelahnya
      const txAfterReserve = txList.filter(t => {
        const tms = Number(t.createdAtMs || 0);
        if (tms <= reserveTime) return false;
        const pm = String(t.paymentMethod || t.paymentLabel || t.payment || '').toLowerCase();
        return !pm.includes('qris') && !pm.includes('transfer');
      });
      const cashBaru = txAfterReserve.reduce((s, t) => s + Number(t.amount || 0), 0);
      const cashExpAfterReserve = sumAdminPostCloseLaciDeductions((isToday ? state.cashRows : state.cashRowsForDrawerDate) || [], reserveTime);
      const totalKembalian = baseAmount + cashBaru - cashExpAfterReserve;
      
      const totalDisetor = cashFisik + ydNominal - totalKembalian;

      const timeLabel = reserveTime
        ? new Date(reserveTime).toLocaleTimeString('id-ID', {hour:'2-digit',minute:'2-digit'}) + ' WIB'
        : '';

      innerHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <div>
            <div class="tiny" style="color:#18181b;font-weight:800">Sisa yang harus disetor</div>
            <div class="amt num" style="color:#18181b;font-size:18px;margin-top:2px">${rp(totalDisetor)}</div>
          </div>
          ${isToday ? `<button class="btn red" style="padding:0 8px;min-height:30px;font-size:12px;border-radius:6px;background:#ffffff;border:1px solid #fecaca;color:#dc2626;" onclick="deleteStaffChangeReserve('${reserve.id}')" title="Hapus"><i class="fas fa-trash"></i></button>` : ''}
        </div>

        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:10px;padding:6px;background:#f4f4f5;border-radius:6px;border:1px dashed #d4d4d8">
          <span style="font-weight:800;color:#18181b">Total uang laci setelah closing:</span>
          <span style="font-weight:900;color:#18181b">${rp(totalKembalian)}</span>
        </div>

        <div style="padding:6px 10px;background:#ffffff;border:1px solid #d4d4d8;border-radius:8px">
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
            <span style="color:#71717a">Cash fisik hari ini:</span>
            <span style="font-weight:700;color:#18181b">${rp(cashFisik)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
            <span style="color:#71717a">Ditambah uang kemarin:</span>
            <span style="font-weight:700;color:#18181b">${rp(ydNominal)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
            <span style="color:#71717a">Kembalian (${esc(reserve.user_name || reserve.username)}):</span>
            <span style="font-weight:700;color:#dc2626">- ${rp(baseAmount)}</span>
          </div>
          ${cashBaru > 0 ? `
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
            <span style="color:#71717a">Cash masuk setelahnya:</span>
            <span style="font-weight:700;color:#dc2626">- ${rp(cashBaru)}</span>
          </div>` : ''}
          ${cashExpAfterReserve > 0 ? `
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
            <span style="color:#71717a">Pengeluaran dari kembalian:</span>
            <span style="font-weight:700;color:#16a34a">+ ${rp(cashExpAfterReserve)}</span>
          </div>` : ''}
          <div style="display:flex;justify-content:space-between;font-size:12px;border-top:1px dashed #d4d4d8;padding-top:4px;margin-top:4px">
            <span style="font-weight:800;color:#18181b">Total uang laci disetor:</span>
            <span style="font-weight:900;color:#18181b">Rp ${rupiah(totalDisetor)}</span>
          </div>
        </div>`;
    }
    
    if (!reserve && !isToday) {
      kembalianHtml = '';
    } else {
      kembalianHtml = `
        <div class="card pad mb" style="border:1.5px solid #d4d4d8;background:#ffffff">
          <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;">
            <div class="title" style="color:#18181b"><i class="fas fa-coins"></i> Cash ${isToday ? 'Hari ini' : (typeof displayDateKey === 'function' ? displayDateKey(dk) : dk)}</div>
            <div style="font-size:10px;font-weight:700;color:#18181b;background:#f4f4f5;border-radius:99px;padding:2px 8px">${isToday ? 'Hari Ini' : esc(dk)}</div>
          </div>
          ${innerHtml}
        </div>
      `;
    }

  return `
    <div class="card pad mb" style="border:1.5px solid #d4d4d8;background:#ffffff">
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px;">
        <div class="title" style="color:#18181b">Estimasi Uang Laci</div>
        <button class="btn" style="padding:0 8px;min-height:28px;font-size:11px;border-radius:6px;background:#f4f4f5;color:#18181b;border:1px solid #d4d4d8" onclick="setDrawerDate('${dateKey()}')">Hari Ini</button>
      </div>
      <input class="input" type="date" value="${esc(dk)}" onchange="setDrawerDate(this.value)" style="margin-bottom:0">
      ${estHtml}
    </div>
    ${kembalianHtml}
  `;
};

// --- PATCH: KELOLA PRODUK ---
const __baseRenderHomeProdukPatch=renderHome;
renderHome = function() {
  let html = __baseRenderHomeProdukPatch();
  const produkMenu = ksMenu('Produk', 'Kelola', 'fa-box', "go('products')");
  if(html.includes('<div class="ks-menu-grid">')){
    html = html.replace('<div class="ks-menu-grid">', `<div class="ks-menu-grid">${produkMenu}`);
  }
  return html;
};

state.adminProducts = [];
state.investmentBatches = [];

async function loadAdminProduk() {
  if (!supabase) return;
  try {
    const { data, error } = await supabase.from('produk').select('*').order('nama_produk', { ascending: true });
    if (!error && data) {
      state.adminProducts = data;
    }
  } catch (err) {
    console.error("Gagal load produk admin:", err);
  }
}

async function loadInvestmentBatches() {
  if (!supabase) return;
  try {
    const [bRes, pRes] = await Promise.all([
      supabase.from('investment_batches').select('id,batch_name,status,investor_id,investors(name)').order('created_at', { ascending: false }),
      supabase.from('projects').select('id,name,status').order('created_at', { ascending: false })
    ]);
    
    let combined = [];
    if (!bRes.error && bRes.data) combined = combined.concat(bRes.data);
    if (!pRes.error && pRes.data) {
      // Map format project agar sama dengan batch untuk dropdown
      combined = combined.concat(pRes.data.map(p => ({
        id: p.id,
        batch_name: p.name,
        status: p.status
      })));
    }
    state.investmentBatches = combined;
  } catch (err) {
    console.error("Gagal load investment batches:", err);
  }
}
function investorBatchOptions(selectedId) {
  if (!state.investmentBatches.length) return `<option value="">Belum ada batch investasi</option>`;
  
  const uniqueBatches = [];
  const seenNames = new Set();
  
  for (const b of state.investmentBatches) {
    const nameNorm = String(b.batch_name).trim().toLowerCase();
    if (!seenNames.has(nameNorm)) {
      seenNames.add(nameNorm);
      uniqueBatches.push(b);
    }
  }

  const selectedBatch = state.investmentBatches.find(x => String(x.id) === String(selectedId));
  const selectedNameNorm = selectedBatch ? String(selectedBatch.batch_name).trim().toLowerCase() : null;

  return uniqueBatches.map(b => {
    const nameNorm = String(b.batch_name).trim().toLowerCase();
    const isSelected = selectedNameNorm === nameNorm;
    return `<option value="${b.id}" ${isSelected ? 'selected' : ''}>${esc(b.batch_name)}</option>`;
  }).join('');
}

const __baseRefreshAllProdukPatch = refreshAll;
refreshAll = async function(force = false) {
  await __baseRefreshAllProdukPatch(force);
  await Promise.all([loadAdminProduk(), loadInvestmentBatches()]);
  if (state.page === 'products') render();
};
window.refreshAll = refreshAll;

window.filterAdminProduk = function(val) {
  const query = String(val || "").toLowerCase();
  document.querySelectorAll(".admin-produk-item").forEach(el => {
    const name = el.getAttribute("data-name") || "";
    el.style.display = name.includes(query) ? "flex" : "none";
  });
};

function renderProductsPage() {
  const listHtml = state.adminProducts.length 
    ? state.adminProducts.map(p => `
      <div class="admin-produk-item" data-name="${esc(p.nama_produk.toLowerCase())}" style="display:flex;justify-content:space-between;align-items:center;padding:12px;border:1px solid var(--line);border-radius:12px;margin-bottom:8px;background:var(--surface)">
        <div style="min-width:0">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <strong style="font-size:14px">${esc(p.nama_produk)}</strong>
            ${p.is_investor ? `<span class="chip" style="background:var(--warning-soft,#f4f4f5);color:var(--warning,#18181b);font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px">INVESTOR</span>` : ''}
          </div>
          ${p.is_investor ? `<div class="meta" style="margin-top:3px;font-size:11px">Modal Rp${Number(p.modal||0).toLocaleString('id-ID')} &bull; Jual Rp${Number(p.harga_jual||0).toLocaleString('id-ID')} &bull; Investor ${Number(p.persentase_keuntungan_investor||30)}% (Global Pool)</div>` : ''}
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0">
          <button class="btn" style="padding:6px 12px;min-height:30px" onclick="editAdminProduk('${p.id}')"><i class="fas fa-pen"></i></button>
          <button class="btn red" style="padding:6px 12px;min-height:30px" onclick="deleteAdminProduk('${p.id}', '${p.nama_produk.replace(/'/g, "\\'")}')"><i class="fas fa-trash"></i></button>
        </div>
      </div>
    `).join('')
    : `<div class="empty">Belum ada produk.</div>`;

  return `
    <section class="products-page">
      <div class="online-header"><div class="online-header-row"><button class="online-back" onclick="go('home')" title="Kembali"><i class="fas fa-chevron-left"></i></button><div class="online-title"><h1>Kelola Produk</h1><div class="sub">Data Master Produk Kasir</div></div></div></div>
      <div class="online-content">
        <div class="card pad mb" style="display:flex;gap:8px">
          <input id="newProdukInput" class="input" style="margin:0;flex:1" placeholder="Nama Produk Baru (default)..." onkeydown="if(event.key==='Enter') addAdminProduk()">
          <button class="btn primary" onclick="addAdminProduk()"><i class="fas fa-plus"></i> Tambah</button>
        </div>
        <div class="card pad mb" style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <div class="meta" style="margin:0"><i class="fas fa-circle-dollar-to-slot" style="color:var(--warning,#18181b)"></i> Produk yang dibiayai investor?</div>
          <button class="btn amber" onclick="openInvestorProdukModal()"><i class="fas fa-plus"></i> Produk Investor</button>
        </div>
        <div class="mb" style="position:relative">
          <i class="fas fa-search" style="position:absolute;left:14px;top:14px;color:var(--muted)"></i>
          <input type="text" class="input" style="margin:0;padding-left:38px !important" placeholder="Cari nama barang..." oninput="filterAdminProduk(this.value)">
        </div>
        <div id="adminProdukContainer">
          ${listHtml}
        </div>
      </div>
    </section>
  `;
}
window.renderProductsPage = renderProductsPage;

window.addAdminProduk = async function() {
  const input = $("newProdukInput");
  const val = String(input?.value || "").toUpperCase().trim();
  if (!val) return;
  
  if (state.adminProducts.some(p => p.nama_produk === val)) {
    toast("Produk sudah ada!");
    return;
  }
  
  input.value = "Menyimpan...";
  input.disabled = true;
  
  try {
    const { data, error } = await supabase.from('produk').insert([{ nama_produk: val }]).select();
    if (error) throw error;
    await loadAdminProduk();
    render();
    toast("Produk berhasil ditambahkan");
  } catch (err) {
    console.error(err);
    toast("Gagal menambahkan produk");
  } finally {
    if ($("newProdukInput")) {
      $("newProdukInput").value = "";
      $("newProdukInput").disabled = false;
      $("newProdukInput").focus();
    }
  }
};

function renameProductNameInNote(note, oldName, newName) {
  const lines = String(note || "").split(/\r?\n/);
  let changed = false;
  const nextLines = lines.map((line) => {
    const parts = line.split(" qty ");
    const namePart = (parts[0] || "").trim();
    if (namePart !== oldName) return line;
    changed = true;
    return parts.length > 1 ? `${newName} qty ${parts.slice(1).join(" qty ")}` : newName;
  });
  return { changed, note: nextLines.join("\n") };
}

async function renameProductNameInTransactions(oldName, newName, onProgress) {
  let updatedCount = 0, scannedCount = 0, emptyStreak = 0;
  const maxMonthsBack = 60, maxEmptyStreak = 6;
  const base = now();
  for (let i = 0; i < maxMonthsBack; i++) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const mk = monthKey(d);
    let snap;
    try {
      snap = await getDocs(query(collection(db, "transactions"), where("monthKey", "==", mk), limit(3800)));
    } catch (err) {
      console.warn("rename produk: gagal ambil transaksi bulan", mk, err);
      continue;
    }
    if (!snap.docs.length) {
      emptyStreak++;
      if (emptyStreak >= maxEmptyStreak) break;
      continue;
    }
    emptyStreak = 0;
    for (const docSnap of snap.docs) {
      scannedCount++;
      const t = { id: docSnap.id, ...docSnap.data() };
      const { changed, note } = renameProductNameInNote(t.note || "", oldName, newName);
      if (!changed) continue;
      try {
        await setDoc(doc(db, "transactions", t.id), {
          note,
          updatedAt: serverTimestamp(),
          updatedAtMs: Date.now(),
          updatedBy: state.user.username,
          updatedByName: state.user.name,
        }, { merge: true });
        localMerge("tx", t.id, { note });
        updatedCount++;
      } catch (err) {
        console.warn("rename produk: gagal update transaksi", t.id, err);
      }
    }
    if (onProgress) onProgress({ month: mk, updatedCount, scannedCount });
  }
  return { updatedCount, scannedCount };
}

function investorFieldsFormHtml(p) {
  p = p || {};
  const isInv = !!p.is_investor;
  return `
    <div class="sep" style="margin:14px 0"></div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
      <div class="tiny">Produk Investor?</div>
      <label style="display:flex;align-items:center;gap:6px;cursor:pointer">
        <input type="checkbox" id="editProdukIsInvestor" ${isInv ? 'checked' : ''} onchange="toggleEditProdukInvestorFields()" style="width:18px;height:18px">
        <span style="font-size:12px;font-weight:700">Ya, dibiayai investor</span>
      </label>
    </div>
    <div id="editProdukInvestorFields" style="display:${isInv ? 'block' : 'none'};margin-top:10px">
      <div class="label" style="margin-top:8px">Pilih Batch Investasi</div>
      <select id="editProdukBatch" class="input" style="margin-top:6px;margin-bottom:10px">
        ${investorBatchOptions(p.investor_batch_id || '')}
      </select>
      <div class="label" style="margin-top:8px">Detail Margin & Harga</div>
      <div class="grid2" style="gap:10px;margin-top:10px">
        <div>
          <div class="tiny">Modal / pcs (Rp)</div>
          <input id="editProdukModalInput" class="input" style="margin-top:6px" type="number" inputmode="numeric" value="${p.modal ?? ''}" placeholder="0">
        </div>
        <div>
          <div class="tiny">Harga Jual / pcs (Rp)</div>
          <input id="editProdukHargaJual" class="input" style="margin-top:6px" type="number" inputmode="numeric" value="${p.harga_jual ?? ''}" placeholder="0">
        </div>
      </div>
      <div style="margin-top:10px">
        <div class="tiny">Persentase Keuntungan Investor (%)</div>
        <input id="editProdukPersen" class="input" style="margin-top:6px" type="number" inputmode="numeric" value="${p.persentase_keuntungan_investor ?? 30}" placeholder="30">
        <div class="meta" style="margin-top:4px">Owner otomatis dapat sisanya dari profit bersih produk ini.</div>
      </div>
    </div>
  `;
}
window.toggleEditProdukInvestorFields = function() {
  const on = $("editProdukIsInvestor")?.checked;
  const box = $("editProdukInvestorFields");
  if (box) box.style.display = on ? 'block' : 'none';
};

window.editAdminProduk = function(id) {
  const p = state.adminProducts.find(x => String(x.id) === String(id));
  if (!p) return toast("Produk tidak ditemukan", true);
  const oldName = p.nama_produk;
  const body = `<div class="card pad mb" style="box-shadow:none">
    <div class="tiny">Nama Produk</div>
    <input id="editProdukInput" class="input" style="margin-top:8px;font-size:17px;font-weight:700" value="${esc(oldName)}" placeholder="Nama produk...">
    <div class="meta" style="margin-top:10px">Kalau nama diganti, semua transaksi lama yang masih pakai nama lama akan ikut diperbarui otomatis.</div>
    ${investorFieldsFormHtml(p)}
  </div>`;
  const footer = `<div class="grid2" style="gap:10px">
    <button class="btn red" onclick="closeDynamicSheet('editProdukModal')"><i class="fas fa-xmark"></i> Batal</button>
    <button class="btn primary" onclick="confirmEditAdminProduk('${String(id).replace(/'/g, "\\'")}','${oldName.replace(/'/g, "\\'")}')"><i class="fas fa-check"></i> Simpan</button>
  </div>`;
  openDynamicSheet("editProdukModal", "Edit Produk", "Ubah data produk ini", body, footer);
  setTimeout(() => { const el = $("editProdukInput"); if (el) { el.focus(); el.select(); } }, 80);
};

window.confirmEditAdminProduk = async function(id, oldName) {
  const inputEl = $("editProdukInput");
  const newVal = adminLiteProductName(inputEl?.value || "");
  if (!newVal) return toast("Nama tidak boleh kosong", true);
  if (state.adminProducts.some(p => p.nama_produk === newVal && String(p.id) !== String(id))) {
    return toast("Produk dengan nama itu sudah ada!", true);
  }

  const isInv = !!$("editProdukIsInvestor")?.checked;
  const batchId = $("editProdukBatch")?.value || null;
  const patch = { nama_produk: newVal, is_investor: isInv };
  if (isInv) {
    if (!batchId) return toast("Pilih batch investasi!", true);
    patch.investor_batch_id = batchId;
    patch.modal = Number($("editProdukModalInput")?.value || 0) || null;
    patch.harga_jual = Number($("editProdukHargaJual")?.value || 0) || null;
    patch.persentase_keuntungan_investor = Number($("editProdukPersen")?.value || 30);
  } else {
    patch.investor_batch_id = null;
    patch.modal = null;
    patch.harga_jual = null;
  }

  const nameChanged = newVal !== oldName;
  closeDynamicSheet("editProdukModal");

  const pin = await askPin(nameChanged
    ? `Ganti nama produk?\n"${oldName}" -> "${newVal}"\n\nSemua transaksi LAMA yang masih pakai nama "${oldName}" akan ikut diubah jadi "${newVal}". Proses bisa makan waktu beberapa saat.\n\nMasukkan PIN admin:`
    : `Simpan perubahan produk "${oldName}"?\n\nMasukkan PIN admin:`);
  if (!pin) return;
  if (!(await verifyAdminPinOnServer(pin))) return;

  setBusy(true);
  try {
    const { error } = await supabase.from('produk').update(patch).eq('id', id);
    if (error) throw error;
    await loadAdminProduk();
    render();

    if (!nameChanged) { toast("Produk diperbarui"); return; }

    toast(`Nama produk diubah, sedang sinkronkan transaksi lama...`);
    const { updatedCount, scannedCount } = await renameProductNameInTransactions(oldName, newVal, ({ month, updatedCount: u }) => {
      console.info(`[rename produk] bulan ${month}: ${u} transaksi diperbarui sejauh ini`);
    });
    toast(updatedCount > 0
      ? `Selesai. ${updatedCount} transaksi lama ikut diperbarui (dari ${scannedCount} transaksi disisir).`
      : `Produk diubah. Tidak ada transaksi lama yang pakai nama "${oldName}".`);
  } catch (err) {
    console.error(err);
    toast("Gagal mengubah produk", true);
  } finally {
    setBusy(false);
  }
};

window.openInvestorProdukModal = async function() {
  const body = `<div class="card pad mb" style="box-shadow:none">
    <div class="tiny">Nama Produk</div>
    <input id="newInvestorProdukInput" class="input" style="margin-top:8px;font-size:17px;font-weight:700" placeholder="Nama produk investor...">
    ${investorFieldsFormHtml({ is_investor: true })}
  </div>`;
  const footer = `<div class="grid2" style="gap:10px">
    <button class="btn red" onclick="closeDynamicSheet('newInvestorProdukModal')"><i class="fas fa-xmark"></i> Batal</button>
    <button class="btn primary" onclick="confirmAddInvestorProduk()"><i class="fas fa-check"></i> Simpan</button>
  </div>`;
  openDynamicSheet("newInvestorProdukModal", "Tambah Produk Investor", "Produk ini akan ditandai sebagai dibiayai investor", body, footer);
  setTimeout(() => $("newInvestorProdukInput")?.focus(), 80);
};

window.confirmAddInvestorProduk = async function() {
  const val = String($("newInvestorProdukInput")?.value || "").toUpperCase().trim();
  if (!val) return toast("Nama produk wajib diisi", true);
  if (state.adminProducts.some(p => p.nama_produk === val)) return toast("Produk sudah ada!", true);

  const isInv = !!$("editProdukIsInvestor")?.checked;
  const batchId = $("editProdukBatch")?.value || null;
  if (isInv && !batchId) return toast("Pilih batch investasi!", true);
  const payload = {
    nama_produk: val,
    is_investor: isInv,
    investor_batch_id: isInv ? batchId : null,
    modal: Number($("editProdukModalInput")?.value || 0) || null,
    harga_jual: Number($("editProdukHargaJual")?.value || 0) || null,
    persentase_keuntungan_investor: Number($("editProdukPersen")?.value || 30),
  };
  closeDynamicSheet("newInvestorProdukModal");
  setBusy(true);
  try {
    const { error } = await supabase.from('produk').insert([payload]);
    if (error) throw error;
    await loadAdminProduk();
    render();
    toast("Produk investor ditambahkan");
  } catch (err) {
    console.error(err);
    toast("Gagal menambahkan produk investor", true);
  } finally {
    setBusy(false);
  }
};

window.deleteAdminProduk = async function(id, name) {
  const pin = await askPin(`Hapus produk ini?\n${name || ''}`);
  if (pin === null) return;
  if (!(await verifyAdminPinOnServer(pin))) return;
  try {
    const { error } = await supabase.from('produk').delete().eq('id', id);
    if (error) throw error;
    await loadAdminProduk();
    render();
    toast("Produk dihapus");
  } catch (err) {
    console.error(err);
    toast("Gagal menghapus produk");
  }
};
// --- END PATCH: KELOLA PRODUK ---

APP_PAGES.add('products');
APP_PAGES.add('backupData');

Promise.all([loadAdminProduk(), loadInvestmentBatches()]).then(() => { if (state.page === 'products') render(); });
function formatShort(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(".0", "") + "jt";
  if (num >= 1000) return (num / 1000).toFixed(0) + "k";
  return num.toString();
}
function renderAdminSalesTextList() {
  const txs = typeof todayTx === "function" ? todayTx() : [];
  const sales = {};
  
  for (const t of txs) {
    if (t.deleted || t.status === "deleted" || t.pending || isAdminDigitalUnsettled(t)) continue;
    const u = String(t.user_name || t.user || "Unknown").trim();
    const amt = Number(t.amount || 0);
    if (!sales[u]) sales[u] = 0;
    sales[u] += amt;
  }
  
  const staffList = Object.keys(sales).map(u => ({ name: u, amount: sales[u] })).sort((a,b) => b.amount - a.amount);
  
  if (staffList.length === 0) {
    return `<div style="font-size:10px; color:rgba(255,255,255,0.6); padding-left:10px; border-left:1px solid rgba(255,255,255,0.2);">Belum ada trx</div>`;
  }

  let listHtml = '';
  staffList.forEach((s, idx) => {
    const shortName = s.name.split(" ")[0];
    const isTop = idx === 0;
    listHtml += `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:3px;">
        <span style="font-size:10px; font-weight:700; color:${isTop ? '#ffffff' : 'rgba(255,255,255,0.72)'}; text-transform:capitalize;">${esc(shortName)}</span>
        <span style="font-size:11px; font-weight:900; color:${isTop ? '#ffffff' : '#e4e4e7'};">${Math.floor(s.amount / 1000)}k</span>
      </div>
    `;
  });

  return `
    <div style="display:flex; flex-direction:column; justify-content:center; max-height:75px; overflow-y:auto; padding-right:5px; min-width:70px; border-left: 1px solid rgba(255,255,255,0.2); padding-left:10px; margin-left:10px;">
      ${listHtml}
    </div>
  `;
}

const __baseRenderHomeTextPatch = renderHome;
renderHome = function() {
  let html = __baseRenderHomeTextPatch();
  const listHtml = renderAdminSalesTextList();
  
  const split1 = '<div class="ks-today">';
  const split2 = '</div></div></div><div class="ks-content">';
  
  if (html.includes(split1) && html.includes(split2)) {
     html = html.replace(split1, '<div class="ks-today"><div style="display:flex; flex-direction:row !important; justify-content:space-between; align-items:center; width:100%;"><div style="flex:1; min-width:0;">');
     html = html.replace(split2, '</div></div><div style="flex-shrink:0;">' + listHtml + '</div></div></div></div><div class="ks-content">');
  }
  
  return html;
};
const __baseRenderLogoRefreshPatch = renderHome;
renderHome = function() {
  let html = __baseRenderLogoRefreshPatch();
  
  // Hapus tombol refresh yang melayang
  html = html.replace(/<button class="btn icon home-refresh-btn"[^>]*>[\s\S]*?<\/button>/g, '');
  
  // Logo RH dihapus; tombol refresh dipindah ke .ks-outlet-actions (#homeRefreshIcon)
  return html;
};
const __baseRenderTeamShockPatch = renderTeam;
renderTeam = function() {
  let html = __baseRenderTeamShockPatch();
  // Tambahkan tombol Shock Alarm tepat sebelum tombol Edit User (fa-pen)
  html = html.replace(/<button class="btn" onclick="editUser\('([^']+)'\)">/g, (match, username) => {
    // Jangan tampilkan tombol shock untuk diri sendiri atau admin utama (tergantung kebutuhan, tapi kita tampilkan saja untuk semua selain yg current)
    if (username === state.user?.username) return match;
    
    return `<button class="btn red" onclick="sendShockAlarm('${username}')" title="Kirim Alarm Kejut" style="margin-right:8px; background:#ffffff; color:#18181b; border:1px solid #d4d4d8; border-radius:10px;"><i class="fas fa-bolt"></i></button>${match}`;
  });
  return html;
};

window.sendShockAlarm = async function(username) {
  if(!confirm(`Kirim ALARM KEJUT ke aplikasi staff @${username}? \n\nIni akan langsung membajak layar mereka menjadi MERAH BERKEDIP, membunyikan sirine, dan menggetarkan HP mereka secara brutal sampai mereka memencet tombol "Saya Mengerti".`)) return;
  
  try {
    const payload = { 
      shockAlarm: { 
        active: true, 
        time: Date.now(),
        message: "PERINGATAN! ADMIN MEMANTAU, HARAP FOKUS BEKERJA!"
      } 
    };
    await setDoc(doc(db, "users", username), payload, { merge: true });
    toast("? Alarm Kejut berhasil dikirim ke @" + username);
  } catch(e) {
    toast("Gagal kirim alarm: " + e.message, true);
  }
};
const __baseRenderTeamShockPatch2 = renderTeam;
renderTeam = function() {
  // We don't need to patch renderTeam again because our previous patch already adds the button,
  // BUT if we redefine `sendShockAlarm`, it will update the behavior globally.
  // Actually, wait, our previous patch redefined renderTeam and added the button.
  // If we just overwrite `window.sendShockAlarm`, it will work instantly!
  return __baseRenderTeamShockPatch2();
};

window.sendShockAlarm = async function(username) {
  const customMsg = prompt(`Kirim ALARM KEJUT ke aplikasi staff @${username}?\n\nMasukkan pesan peringatan di bawah ini (atau biarkan default):`, "PERINGATAN! ADMIN MEMANTAU, HARAP FOKUS BEKERJA!");
  
  if (customMsg === null) return; // User clicked Cancel
  
  const finalMsg = customMsg.trim() || "PERINGATAN! HARAP FOKUS BEKERJA!";
  
  try {
    const payload = { 
      shockAlarm: { 
        active: true, 
        time: Date.now(),
        message: finalMsg
      } 
    };
    await setDoc(doc(db, "users", username), payload, { merge: true });
    toast("? Alarm Kejut berhasil dikirim ke @" + username);
  } catch(e) {
    toast("Gagal kirim alarm: " + e.message, true);
  }
};
window.sendShockAlarm = function(username) {
  // Buat custom modal jika belum ada
  if (!document.getElementById('shockAlarmAdminModal')) {
    const modalHTML = `
      <div id="shockAlarmAdminModal" class="modal">
        <div class="sheet">
          <div class="sheetHead">
            <div>
              <div class="title" style="color:var(--danger)"><i class="fas fa-bolt"></i> Alarm Kejut</div>
              <div class="meta" id="shockAlarmAdminSubtitle">Kirim alarm kejut ke staff</div>
            </div>
            <button class="btn icon" onclick="closeModal('shockAlarmAdminModal')"><i class="fas fa-xmark"></i></button>
          </div>
          <div class="form">
            <input type="hidden" id="shockTargetUser" value="">
            <label style="font-size:12px; font-weight:bold; color:var(--text); margin-bottom:8px; display:block;">Pesan Peringatan:</label>
            <textarea id="shockAlarmMsg" class="input" style="height:100px; resize:none; font-size:16px; font-weight:800; text-align:center; padding-top:25px;" placeholder="Tulis peringatan..."></textarea>
            <div class="meta" style="margin-top:10px; margin-bottom:20px; color:var(--muted); line-height:1.4;">
              <i class="fas fa-info-circle"></i> Pesan ini akan muncul raksasa berkedip merah di layar aplikasi kasir staff yang bersangkutan, disertai dengan suara sirine melengking dan getaran hebat.
            </div>
            <button class="btn primary full" style="background:var(--danger);" onclick="executeShockAlarm()"><i class="fas fa-paper-plane"></i> Kirim Alarm Sekarang</button>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }
  
  // Set target and default text
  document.getElementById('shockTargetUser').value = username;
  document.getElementById('shockAlarmAdminSubtitle').textContent = `Target: @${username}`;
  document.getElementById('shockAlarmMsg').value = "PERINGATAN !!!!";
  
  // Tampilkan modal
  modal('shockAlarmAdminModal');
};

window.executeShockAlarm = async function() {
  const username = document.getElementById('shockTargetUser').value;
  let msg = document.getElementById('shockAlarmMsg').value.trim();
  
  if (!msg) msg = "PERINGATAN !!!!";
  
  setBusy(true);
  try {
    const payload = { 
      shockAlarm: { 
        active: true, 
        time: Date.now(),
        message: msg
      } 
    };
    await setDoc(doc(db, "users", username), payload, { merge: true });
    
    closeModal('shockAlarmAdminModal');
    toast("? Alarm Kejut berhasil dikirim ke @" + username);
  } catch(e) {
    toast("Gagal kirim alarm: " + e.message, true);
  } finally {
    setBusy(false);
  }
};




/* =========================================================
   === FITUR BACKUP DATA (JSON & XLS) & RESET DATABASE ===
   ========================================================= */

const BACKUP_PROTECTED_TABLES = new Set([
  'investment_batch_catalog',
  'admin_investor',
  'admin_users',
  'dailyTargets',
  'firestore_docs',
  'investment_batches',
  'investment_purchases',
  'investors',
  'ops_access',
  'produk',
  'projects',
  'targetSettings',
  'users'
]);

const BACKUP_DELETABLE_TABLES = [
  'transactions',
  'ppob_transactions',
  'qris_payments',
  'closings',
  'attendance',
  'manualBonuses',
  'drawer_withdrawals',
  'online_order_items',
  'online_orders',
  'staff_change_reserve',
  'staff_leave_requests',
  'targetBonusRewards',
  'targetNotifications',
  'audit_logs'
];

const ALL_BACKUP_FETCH_TABLES = [
  'transactions',
  'ppob_transactions',
  'qris_payments',
  'closings',
  'attendance',
  'manualBonuses',
  'drawer_withdrawals',
  'online_orders',
  'online_order_items',
  'staff_change_reserve',
  'staff_leave_requests',
  'targetBonusRewards',
  'targetNotifications',
  'audit_logs',
  'produk',
  'users',
  'dailyTargets',
  'targetSettings',
  'investment_batch_catalog',
  'investment_batches',
  'investment_purchases',
  'investors',
  'admin_investor',
  'admin_users',
  'ops_access',
  'projects'
];

const DOC_WRAPPED_TABLES = new Set([
  'transactions',
  'closings',
  'attendance',
  'manualBonuses',
  'drawer_withdrawals',
  'staff_leave_requests',
  'targetBonusRewards',
  'targetNotifications',
  'audit_logs',
  'users',
  'dailyTargets',
  'targetSettings',
  'ops_access',
  'admin_users',
  'firestore_docs'
]);

/** Menentukan apakah dokumen tabel closings boleh dihapus saat reset (non-sistem atau __pending_qris_*). */
function isDeletableClosingDocId(id) {
  const s = String(id || '').trim();
  if (!s) return false;
  return !s.startsWith('__') || s.startsWith('__pending_qris_');
}

function downloadFileBlob(content, fileName, mimeType = 'application/octet-stream') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

async function ensureSheetJsLoaded() {
  if (window.XLSX) return true;
  return new Promise(resolve => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    s.onload = () => resolve(true);
    s.onerror = () => {
      const s2 = document.createElement('script');
      s2.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      s2.onload = () => resolve(true);
      s2.onerror = () => resolve(false);
      document.head.appendChild(s2);
    };
    document.head.appendChild(s);
  });
}

function normalizeBackupRow(row) {
  if (!row) return {};
  if (row.data && typeof row.data === 'object') {
    return { id: row.id, ...row.data, _server_created_at: row.created_at, _is_doc_table: true };
  }
  return { ...row, _is_doc_table: false };
}

async function fetchAllRowsFromTable(tableName, opts = {}) {
  const throwOnError = opts && opts.throwOnError === true;
  const includeArchive = opts && opts.includeArchive === true;
  let allRows = [];
  let from = 0;
  const pageSize = 1000;
  let useOrder = true;
  while (true) {
    try {
      let queryBuilder = supabase
        .from(tableName)
        .select('*');
      if (useOrder) {
        queryBuilder = queryBuilder.order('id', { ascending: true });
      }
      let { data, error } = await queryBuilder.range(from, from + pageSize - 1);
      if (error && useOrder && from === 0) {
        useOrder = false;
        ({ data, error } = await supabase
          .from(tableName)
          .select('*')
          .range(from, from + pageSize - 1));
      }
      if (error) {
        console.warn('Error fetching table ' + tableName + ':', error);
        if (throwOnError) throw error;
        break;
      }
      if (data && data.length) {
        allRows.push(...data);
      }
      if (!data || data.length < pageSize) {
        break;
      }
      from += pageSize;
    } catch (e) {
      console.warn('Fetch error table ' + tableName + ':', e);
      if (throwOnError) throw e;
      break;
    }
  }
  if (includeArchive && BACKUP_DELETABLE_TABLES.includes(tableName)) {
    try {
      const archClient = getAdminPusatArchiveClient();
      if (archClient) {
        const archRes = await archClient.fetchRecords(tableName, { lockedOnly: true, limit: 50000 }).catch(() => ({ rows: [] }));
        const archRows = Array.isArray(archRes?.rows) ? archRes.rows : [];
        if (archRows.length && window.SamsungArchive) {
          return window.SamsungArchive.mergeRows(archRows, allRows, 'id');
        }
      }
    } catch (_) {}
  }
  return allRows;
}

function sanitizeBackupRowForExport(tableName, row) {
  const norm = normalizeBackupRow(row);
  if (tableName === 'users' && norm && typeof norm === 'object') {
    const { pin: _omittedPin, ...safeUser } = norm;
    return safeUser;
  }
  return norm;
}

window.exportBackupJson = async function() {
  setBusy(true);
  try {
    toast('Mengumpulkan seluruh data database...');
    const backupData = {
      app: 'Rocky Hijab POS (Admin Only)',
      version: window.__APP_VERSION__ || '20261208_04',
      exported_at: new Date().toISOString(),
      exported_at_local: new Date().toLocaleString('id-ID'),
      exported_by: state.user?.name || state.user?.username || 'admin',
      summary: { users_pin_redacted: true },
      tables: {}
    };

    for (const t of ALL_BACKUP_FETCH_TABLES) {
      try {
        const rows = await fetchAllRowsFromTable(t, { includeArchive: true });
        const normalized = rows.map(r => sanitizeBackupRowForExport(t, r));
        backupData.tables[t] = normalized;
        backupData.summary[t + '_count'] = normalized.length;
        if (t === 'closings') {
          const realCount = normalized.filter(isRealClosingDoc).length;
          backupData.summary.closings_real_count = realCount;
          backupData.summary.closings_system_count = normalized.length - realCount;
        }
      } catch (err) {
        backupData.tables[t] = [];
        backupData.summary[t + '_count'] = 0;
      }
    }

    const jsonStr = JSON.stringify(backupData, null, 2);
    const dateStr = dateKey();
    downloadFileBlob(jsonStr, 'backup_rocky_hijab_FULL_' + dateStr + '.json', 'application/json');
    toast('Backup JSON berhasil diunduh!');
  } catch (e) {
    toast('Gagal membuat backup JSON: ' + (e.message || e), true);
  } finally {
    setBusy(false);
  }
};

/** Memformat status transaksi backup secara akurat termasuk status PPOB dan ZidStore. */
function formatBackupTxStatus(t = {}) {
  if (t.deleted) return 'Dihapus';
  if (isAdminPpobTx(t) || isAdminZidStoreTx(t)) {
    if (isAdminDigitalAwaitingPay(t)) return 'Belum Bayar';
    return getAdminDigitalStatus(t);
  }
  return 'Selesai';
}

/** Memformat metode pembayaran backup (Cash, QRIS Barcode, EDC / Transfer, dan PPOB). */
function formatBackupTxPayment(t = {}) {
  const base = txPaymentLabel(t);
  if (isAdminZidStoreTx(t)) return 'PPOB (ZidStore) - ' + base;
  if (isAdminPpobTx(t)) return 'PPOB - ' + base;
  return base;
}

/** Membersihkan seluruh state memori dan cache lokal transaksional setelah reset atau restore. */
function clearTransactionalLocalCaches() {
  state.tx = [];
  state.transactions = [];
  state.att = [];
  state.attendance = [];
  state.closing = [];
  state.closings = [];
  state.manual = [];
  state.drawerWithdrawals = [];
  state.onlineOrders = [];
  state.adminChangeReserve = null;
  state.reserveForDrawerDate = null;
  state.unlockRequests = [];
  state.staffLeaveRequests = [];
  state.trxDateCache = {};
  state.trxMonthCache = {};
  state.trxYearCache = {};
  state.trxCustomCache = {};
  state.trxDateLoaded = {};
  state.trxMonthLoaded = {};
  state.trxYearLoaded = {};
  state.trxCustomLoaded = {};
  state.trxDateExtrasCache = {};
  state.trxMonthExtrasCache = {};
  state.trxYearExtrasCache = {};
  state.trxCustomExtrasCache = {};
  state.transferQrisDateCache = {};
  state.transferQrisMonthCache = {};
  state.transferQrisDateLoaded = {};
  state.transferQrisMonthLoaded = {};

  try {
    Object.keys(localStorage).filter(k => k.startsWith('admin_seen_staff_trx_')).forEach(k => localStorage.removeItem(k));
    localStorage.removeItem('rocky_admin_seen_tx_ids');
    localStorage.removeItem('rocky_admin_cache_v1');
    localStorage.removeItem(CACHE_STATE_KEY);
  } catch (e) {}
}

function generateFallbackHtmlXls(tables) {
  let html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">';
  html += '<head><meta charset="utf-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Transaksi</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head><body>';
  html += '<h2>Laporan Transaksi Rocky Hijab</h2>';
  html += '<table border="1" cellpadding="6" cellspacing="0">';
  html += '<tr style="background:#18181b;color:#fff;font-weight:bold"><th>ID</th><th>Tanggal</th><th>Kasir</th><th>Keterangan / Produk</th><th>Total (Rp)</th><th>Metode Bayar</th><th>Status</th></tr>';
  (tables.transactions || []).forEach(t => {
    html += '<tr>' +
      '<td>' + esc(t.id || '') + '</td>' +
      '<td>' + esc(t.dateKey || '') + '</td>' +
      '<td>' + esc(t.user || t.cashier || '') + '</td>' +
      '<td>' + esc(t.note || t.name || '') + '</td>' +
      '<td>' + Number(t.amount || 0) + '</td>' +
      '<td>' + esc(formatBackupTxPayment(t)) + '</td>' +
      '<td>' + esc(formatBackupTxStatus(t)) + '</td>' +
    '</tr>';
  });
  html += '</table></body></html>';
  downloadFileBlob(html, 'backup_transaksi_' + dateKey() + '.xls', 'application/vnd.ms-excel');
}

window.exportBackupXls = async function() {
  setBusy(true);
  try {
    toast('Menyiapkan file Excel (XLS/XLSX)...');
    const hasSheetJs = await ensureSheetJsLoaded();

    const [txRows, ppobRows, qrisRows, closingRows, attRows, bonusRows, drawerRows, reserveRows, prodRows, userRows] = await Promise.all([
      fetchAllRowsFromTable('transactions', { includeArchive: true }).then(r => r.map(normalizeBackupRow)),
      fetchAllRowsFromTable('ppob_transactions', { includeArchive: true }).then(r => r.map(normalizeBackupRow)),
      fetchAllRowsFromTable('qris_payments', { includeArchive: true }).then(r => r.map(normalizeBackupRow)),
      fetchAllRowsFromTable('closings', { includeArchive: true }).then(r => r.map(normalizeBackupRow)),
      fetchAllRowsFromTable('attendance', { includeArchive: true }).then(r => r.map(normalizeBackupRow)),
      fetchAllRowsFromTable('manualBonuses', { includeArchive: true }).then(r => r.map(normalizeBackupRow)),
      fetchAllRowsFromTable('drawer_withdrawals', { includeArchive: true }).then(r => r.map(normalizeBackupRow)),
      fetchAllRowsFromTable('staff_change_reserve', { includeArchive: true }).then(r => r.map(normalizeBackupRow)),
      fetchAllRowsFromTable('produk').then(r => r.map(normalizeBackupRow)),
      fetchAllRowsFromTable('users').then(r => r.map(row => sanitizeBackupRowForExport('users', row)))
    ]);

    if (hasSheetJs && window.XLSX) {
      const wb = XLSX.utils.book_new();

      // Sheet 1: Transaksi
      const formattedTx = txRows.map(t => ({
        'ID Transaksi': t.id || '',
        'Tanggal': t.dateKey || '',
        'Waktu': t.time || (t.createdAt ? new Date(t.createdAt).toLocaleTimeString('id-ID') : ''),
        'Kasir': t.user || t.cashier || '',
        'Mode': t.ramadhanMode ? ('Mode Ramadhan (' + (Number(t.ramadhanItemCount || 0) || 1) + 'x)') : (t.fastCashier ? 'Kasir Cepat' : 'Normal'),
        'Keterangan / Produk': t.note || t.name || '',
        'Total (Rp)': Number(t.amount || 0),
        'Metode Bayar': formatBackupTxPayment(t),
        'Diskon': Number(t.discount || 0),
        'Status': formatBackupTxStatus(t)
      }));
      const wsTx = XLSX.utils.json_to_sheet(formattedTx.length ? formattedTx : [{ 'Info': 'Tidak ada data transaksi' }]);
      XLSX.utils.book_append_sheet(wb, wsTx, 'Transaksi');

      // Sheet 2: Transaksi PPOB & Digital
      const formattedPpob = ppobRows.map(p => ({
        'ID': p.id || '',
        'Ref ID': p.ref_id || '',
        'Tanggal': p.date_key || '',
        'Waktu': p.created_at ? new Date(p.created_at).toLocaleTimeString('id-ID') : '',
        'Kasir': p.cashier_name || p.user_id || '',
        'Produk': p.product_name || '',
        'SKU': p.buyer_sku_code || '',
        'Tujuan': p.customer_no || '',
        'Modal (Rp)': Number(p.price_modal || 0),
        'Jual (Rp)': Number(p.price_sell || 0),
        'Laba (Rp)': Number(p.profit || 0),
        'Metode Bayar': p.payment_method || '',
        'Status Bayar': p.payment_status || '',
        'Status PPOB': p.status || '',
        'SN / Token': p.sn || '',
        'Pesan': p.message || ''
      }));
      const wsPpob = XLSX.utils.json_to_sheet(formattedPpob.length ? formattedPpob : [{ 'Info': 'Tidak ada data transaksi PPOB' }]);
      XLSX.utils.book_append_sheet(wb, wsPpob, 'PPOB & Digital');

      // Sheet 3: Riwayat QRIS Payments
      const formattedQris = qrisRows.map(q => ({
        'ID': q.id || '',
        'Order ID': q.order_id || '',
        'Tanggal': q.date_key || '',
        'Waktu': q.created_at ? new Date(q.created_at).toLocaleTimeString('id-ID') : '',
        'Kasir': q.cashier_name || q.cashier_username || '',
        'Nominal (Rp)': Number(q.amount || 0),
        'Jenis': q.payment_type || '',
        'Status': q.status || '',
        'Keterangan': q.note || ''
      }));
      const wsQris = XLSX.utils.json_to_sheet(formattedQris.length ? formattedQris : [{ 'Info': 'Tidak ada data QRIS' }]);
      XLSX.utils.book_append_sheet(wb, wsQris, 'QRIS Payments');

      // Sheet 4: Closing (mengecualikan dokumen konfigurasi __*)
      const realClosingRows = closingRows.filter(c => isDeletableClosingDocId(c.id));
      const formattedCl = realClosingRows.map(c => ({
        'ID Closing': c.id || '',
        'Tanggal': c.dateKey || '',
        'Target': c.user || (c.scope === 'global' ? 'Global' : ''),
        'Jam Closing': c.manualClosingTime || c.closingTime || c.actualClosingTime || '',
        'Telat (Menit)': Number(c.delayMinutes || 0),
        'Total Bonus (Rp)': Number(c.totalBonus || 0),
        'Total Penjualan (Rp)': Number(c.totalSales || c.totalAmount || c.total || 0),
        'Waktu Simpan': c.closedAtMs ? new Date(Number(c.closedAtMs)).toLocaleString('id-ID') : (c.closedAt ? new Date(c.closedAt).toLocaleString('id-ID') : '')
      }));
      const wsCl = XLSX.utils.json_to_sheet(formattedCl.length ? formattedCl : [{ 'Info': 'Tidak ada data closing' }]);
      XLSX.utils.book_append_sheet(wb, wsCl, 'Closing Kasir');

      // Sheet 5: Absensi
      const formattedAtt = attRows.map(a => ({
        'ID': a.id || '',
        'Tanggal': a.dateKey || '',
        'Staff': a.user || a.name || '',
        'Jam Masuk': a.time || (a.createdAt ? new Date(a.createdAt).toLocaleTimeString('id-ID') : ''),
        'Status': a.status || 'Hadir'
      }));
      const wsAtt = XLSX.utils.json_to_sheet(formattedAtt.length ? formattedAtt : [{ 'Info': 'Tidak ada data absensi' }]);
      XLSX.utils.book_append_sheet(wb, wsAtt, 'Absensi Staff');

      // Sheet 6: Bonus Manual & Ambil Bonus
      const formattedB = bonusRows.map(b => ({
        'ID': b.id || '',
        'Tanggal': b.dateKey || '',
        'Staff': b.user || b.targetUsername || '',
        'Jenis': isBonusWithdrawalRow(b) ? 'Withdraw Bonus Laci' : (b.action === 'subtract' ? 'Kurangi Bonus' : 'Tambah Bonus'),
        'Nominal (Rp)': Number(b.amount || 0),
        'Status': b.status || (b.deleted ? 'Dihapus' : 'Selesai'),
        'Keterangan': b.note || ''
      }));
      const wsB = XLSX.utils.json_to_sheet(formattedB.length ? formattedB : [{ 'Info': 'Tidak ada data bonus' }]);
      XLSX.utils.book_append_sheet(wb, wsB, 'Bonus Manual');

      // Sheet 7: Tarik Laci
      const formattedDw = drawerRows.map(d => ({
        'ID': d.id || '',
        'Tanggal': d.dateKey || '',
        'Kasir': d.userName || d.user || d.createdByName || '',
        'Nominal Tarik (Rp)': Number(d.amount || 0),
        'Sisa Laci (Rp)': Number(d.remainingAmount || 0),
        'Status': d.deleted ? 'Dihapus' : 'Aktif',
        'Catatan': d.note || '',
        'Waktu': d.createdAtMs ? new Date(Number(d.createdAtMs)).toLocaleString('id-ID') : ''
      }));
      const wsDw = XLSX.utils.json_to_sheet(formattedDw.length ? formattedDw : [{ 'Info': 'Tidak ada data tarik laci' }]);
      XLSX.utils.book_append_sheet(wb, wsDw, 'Tarik Laci');

      // Sheet 8: Uang Kembalian
      const formattedRes = reserveRows.map(r => ({
        'ID': r.id || '',
        'Tanggal': r.date_key || '',
        'Kasir': r.user_name || r.user || '',
        'Nominal (Rp)': Number(r.amount || 0),
        'Status': r.deleted ? 'Dihapus' : 'Aktif',
        'Catatan': r.note || '',
        'Waktu': r.created_at_ms ? new Date(Number(r.created_at_ms)).toLocaleString('id-ID') : ''
      }));
      const wsRes = XLSX.utils.json_to_sheet(formattedRes.length ? formattedRes : [{ 'Info': 'Tidak ada data uang kembalian' }]);
      XLSX.utils.book_append_sheet(wb, wsRes, 'Uang Kembalian');

      // Sheet 9: Produk
      const formattedP = prodRows.map(p => ({
        'ID': p.id || '',
        'Nama Produk': p.nama_produk || '',
        'Harga Modal (Rp)': Number(p.modal || 0),
        'Harga Jual (Rp)': Number(p.harga_jual || 0),
        'Investor': p.is_investor ? 'Ya' : 'Tidak',
        'Persentase Investor': p.persentase_keuntungan_investor ? (p.persentase_keuntungan_investor + '%') : '-'
      }));
      const wsP = XLSX.utils.json_to_sheet(formattedP.length ? formattedP : [{ 'Info': 'Tidak ada data produk' }]);
      XLSX.utils.book_append_sheet(wb, wsP, 'Produk');

      // Sheet 10: Users & Staff
      const formattedU = userRows.map(u => {
        const akses = [];
        if (u.ramadhanAccess) akses.push('Mode Ramadhan');
        if (u.fastCashierAccess) akses.push('Kasir Cepat');
        if (u.qrisAccess) akses.push('QRIS');
        if (u.ppobAccess) akses.push('PPOB');
        if (u.zidstoreAccess) akses.push('ZidStore');
        return {
          'Username': u.username || '',
          'Nama': u.name || '',
          'Role': u.role || 'staff',
          'Status': u.active === false ? 'Nonaktif' : 'Aktif',
          'Akses Fitur': akses.length ? akses.join(', ') : 'Standar'
        };
      });
      const wsU = XLSX.utils.json_to_sheet(formattedU.length ? formattedU : [{ 'Info': 'Tidak ada data user' }]);
      XLSX.utils.book_append_sheet(wb, wsU, 'User & Staff');

      // Sheet 11: Ringkasan
      const wsInfo = XLSX.utils.json_to_sheet([
        { 'Parameter': 'Aplikasi', 'Nilai': 'Rocky Hijab POS (Admin Only)' },
        { 'Parameter': 'Waktu Backup', 'Nilai': new Date().toLocaleString('id-ID') },
        { 'Parameter': 'Pengekspor', 'Nilai': state.user?.name || state.user?.username || 'admin' },
        { 'Parameter': 'Total Transaksi', 'Nilai': txRows.length },
        { 'Parameter': 'Total Transaksi PPOB', 'Nilai': ppobRows.length },
        { 'Parameter': 'Total Pembayaran QRIS', 'Nilai': qrisRows.length },
        { 'Parameter': 'Total Closing', 'Nilai': realClosingRows.length },
        { 'Parameter': 'Total Absensi', 'Nilai': attRows.length },
        { 'Parameter': 'Total Tarik Laci', 'Nilai': drawerRows.length },
        { 'Parameter': 'Total Uang Kembalian', 'Nilai': reserveRows.length },
        { 'Parameter': 'Total Produk', 'Nilai': prodRows.length },
        { 'Parameter': 'Total User', 'Nilai': userRows.length }
      ]);
      XLSX.utils.book_append_sheet(wb, wsInfo, 'Ringkasan');

      XLSX.writeFile(wb, 'backup_rocky_hijab_' + dateKey() + '.xlsx');
      toast('Backup Excel (.xlsx) berhasil diunduh!');
    } else {
      generateFallbackHtmlXls({ transactions: txRows, closings: closingRows, attendance: attRows, produk: prodRows });
      toast('Backup Excel (.xls) berhasil diunduh!');
    }
  } catch (e) {
    toast('Gagal membuat backup Excel: ' + (e.message || e), true);
  } finally {
    setBusy(false);
  }
};

window.handleResetDatabaseWithPin = async function() {
  if (!state.user) return toast('Sesi habis, silakan login ulang', true);

  // 1. PIN verification
  const pin = await askPin(
    'PERINGATAN: HAPUS SEMUA DATA TRANSAKSI\n\n' +
    'Tindakan ini akan mengosongkan riwayat transaksi penjualan, PPOB, QRIS, closing kasir, absensi & bonus harian.\n' +
    '(' + BACKUP_PROTECTED_TABLES.size + ' Tabel Master, Pengaturan Sistem __*, & Akun tetap DIJAMIN AMAN)\n\n' +
    'Masukkan PIN Admin untuk konfirmasi:'
  );
  if (!pin) return;
  if (!(await verifyAdminPinOnServer(pin))) return;

  // 1b. Mandatory Samsung Note 20 Archive & Count Check Gate (cek bulan lalu & bulan berjalan)
  const archClient = getAdminPusatArchiveClient();
  const curMk = monthKey();
  const prevMk = window.SamsungArchive ? window.SamsungArchive.previousMonthKey(curMk) : '';
  if (archClient && curMk) {
    setBusy(true);
    try {
      toast('Mengecek status kunci & jumlah arsip di Samsung...');
      await archClient.assertSafeBeforeFullReset([prevMk, curMk]);
    } catch (gateErr) {
      setBusy(false);
      alert(gateErr?.message || ('Arsip di Samsung belum dikunci & terverifikasi. Kunci dulu sebelum reset!'));
      return;
    }
    setBusy(false);
  }

  // 2. Secondary confirmation dialog
  const conf = confirm(
    'KONFIRMASI TERAKHIR!\n\n' +
    'Apakah Anda sudah mengunduh Backup JSON atau XLS?\n' +
    'Seluruh data penjualan dan transaksi akan dihapus dan tidak dapat dikembalikan.\n\n' +
    'Klik OK untuk mulai menghapus data sekarang.'
  );
  if (!conf) return;

  setBusy(true);
  try {
    // 3. Verify strict protection
    for (const t of BACKUP_DELETABLE_TABLES) {
      if (BACKUP_PROTECTED_TABLES.has(t)) {
        throw new Error('Tabel ' + t + ' dilindungi dan tidak boleh dihapus!');
      }
    }

    let deletedTablesCount = 0;
    const failedTables = [];
    for (const table of BACKUP_DELETABLE_TABLES) {
      try {
        if (table === 'closings') {
          // Hapus closing harian & __pending_qris_*, namun tetap lindungi seluruh dokumen konfigurasi sistem (__*) lainnya.
          // Menggunakan filter ID eksplisit di JS karena karakter '_' pada SQL LIKE merupakan wildcard 1 karakter.
          const allClosings = await fetchAllRowsFromTable('closings', { throwOnError: true });
          const deletableIds = allClosings.map(r => String(r?.id || '')).filter(isDeletableClosingDocId);
          let hasClosingErr = false;
          for (let i = 0; i < deletableIds.length; i += 50) {
            const chunk = deletableIds.slice(i, i + 50);
            const { error } = await supabase.from('closings').delete().in('id', chunk);
            if (error) {
              hasClosingErr = true;
              console.warn('Gagal hapus chunk closings:', error);
            }
          }
          if (!hasClosingErr) deletedTablesCount++;
          else failedTables.push(table);
          continue;
        }
        const { error } = await supabase.from(table).delete().not('id', 'is', null);
        if (error) {
          console.warn('Gagal hapus tabel ' + table + ':', error);
          failedTables.push(table);
        } else {
          deletedTablesCount++;
        }
      } catch (err) {
        console.warn('Error delete tabel ' + table + ':', err);
        failedTables.push(table);
      }
    }

    // 4 & 5. Bersihkan KV antrean QR & draft cloud Mode Ramadhan + cache lokal
    try {
      const adminTok = typeof getAdminSessionToken === 'function' ? getAdminSessionToken() : '';
      if (adminTok) {
        await fetch(`${ROCKY_ADMIN_NOTIFY_WORKER_BASE_URL}/ramadhan-reset-all`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminTok}` },
          body: JSON.stringify({ usernames: (state.users || []).map(u => u.username).filter(Boolean) })
        }).catch(() => {});
      }
    } catch (_) {}
    clearTransactionalLocalCaches();

    if (failedTables.length) {
      toast('Reset selesai sebagian (' + deletedTablesCount + '/' + BACKUP_DELETABLE_TABLES.length + '). Gagal di: ' + failedTables.join(', '), true);
    } else {
      toast('Seluruh data transaksi berhasil dihapus!');
    }
    render();
  } catch (e) {
    toast('Gagal menghapus data: ' + (e.message || e), true);
  } finally {
    setBusy(false);
  }
};

window.refreshBackupPage = function() {
  toast('Menyegarkan halaman...');
  render();
};


// === FITUR RESTORE / PEMULIHAN DATA DATABASE DARI FILE BACKUP JSON ===
if (!state.backupRestore) {
  state.backupRestore = {
    file: null,
    fileName: '',
    parsed: null,
    restoreMode: 'transaksional' // 'transaksional' | 'all'
  };
}

window.handleBackupFileSelect = function(e) {
  const file = e.target?.files?.[0];
  if (!file) return;

  if (!file.name.toLowerCase().endsWith('.json')) {
    return toast('File cadangan harus berformat .json', true);
  }

  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      const content = evt.target.result;
      const parsed = JSON.parse(content);

      if (!parsed || typeof parsed !== 'object') {
        return toast('Format file backup tidak valid', true);
      }

      let rawTablesObj = null;
      if (parsed.tables && typeof parsed.tables === 'object') {
        rawTablesObj = parsed.tables;
      } else if (parsed.backup?.data && typeof parsed.backup.data === 'object') {
        rawTablesObj = parsed.backup.data;
      } else if (parsed.data && typeof parsed.data === 'object') {
        rawTablesObj = parsed.data;
      } else {
        rawTablesObj = parsed;
      }

      const allowedRestoreTables = new Set([...ALL_BACKUP_FETCH_TABLES, ...BACKUP_DELETABLE_TABLES]);
      const tablesObj = {};
      Object.entries(rawTablesObj || {}).forEach(([tbl, val]) => {
        if (Array.isArray(val) && (allowedRestoreTables.has(tbl) || DOC_WRAPPED_TABLES.has(tbl) || FLAT_SQL_BACKUP_TABLES.has(tbl))) {
          tablesObj[tbl] = val;
        }
      });

      if (!Object.keys(tablesObj).length) {
        return toast('Tidak ada tabel yang dikenali di file backup JSON ini', true);
      }

      state.backupRestore = {
        file: file,
        fileName: file.name,
        parsed: {
          app: parsed.app || 'Rocky Hijab POS',
          exported_at_local: parsed.exported_at_local || parsed.exported_at || parsed.exportedAt || new Date().toLocaleString('id-ID'),
          exported_by: parsed.exported_by || parsed.exportedBy || 'Admin',
          tables: tablesObj
        },
        restoreMode: 'transaksional'
      };

      toast('File backup valid! Silakan periksa rincian data sebelum memulihkan.');
      render();
    } catch (err) {
      console.error('Gagal membaca file backup:', err);
      toast('File JSON rusak atau tidak valid: ' + (err.message || err), true);
    }
  };
  reader.readAsText(file);
};

window.setBackupRestoreMode = function(mode) {
  if (state.backupRestore) {
    state.backupRestore.restoreMode = mode;
    render();
  }
};

window.cancelRestoreBackup = function() {
  state.backupRestore = {
    file: null,
    fileName: '',
    parsed: null,
    restoreMode: 'transaksional'
  };
  const input = document.getElementById('restoreFileInput');
  if (input) input.value = '';
  render();
};

const FLAT_SQL_BACKUP_TABLES = new Set([
  'online_orders',
  'online_order_items',
  'ppob_transactions',
  'qris_payments',
  'staff_change_reserve',
  'produk',
  'projects',
  'investment_batches',
  'investment_purchases',
  'investors',
  'admin_investor',
  'investment_batch_catalog'
]);

function getRestoreRowsForTable(tableName, rawRows, isAllMode) {
  const rows = Array.isArray(rawRows) ? rawRows : [];
  if (!isAllMode && tableName === 'closings') {
    return rows.filter(r => isDeletableClosingDocId(r?.id));
  }
  return rows;
}

function renderRestorePreviewHtml() {
  if (!state.backupRestore?.parsed) return '';

  const parsed = state.backupRestore.parsed;
  const tables = parsed.tables || {};
  const tableNames = Object.keys(tables);
  const isAll = state.backupRestore.restoreMode === 'all';

  let totalRecords = 0;
  let transaksionalRecords = 0;
  let protectedClosingSystemCount = 0;
  const badges = tableNames.map(t => {
    const rawRows = Array.isArray(tables[t]) ? tables[t] : [];
    const count = rawRows.length;
    totalRecords += count;
    const isTransaksional = BACKUP_DELETABLE_TABLES.includes(t);
    const txRows = isTransaksional ? getRestoreRowsForTable(t, rawRows, false) : [];
    if (t === 'closings') {
      protectedClosingSystemCount = Math.max(0, count - txRows.length);
    }
    if (isTransaksional) transaksionalRecords += txRows.length;
    const displayCount = !isAll && t === 'closings' ? txRows.length : count;

    return '<span class="backup-pill-badge ' + (isTransaksional ? 'backup-pill-del' : 'backup-pill-safe') + '" style="font-size:10.5px;padding:3px 8px;">' +
      '<i class="fas ' + (isTransaksional ? 'fa-clock-rotate-left' : 'fa-database') + '"></i> ' + esc(t) + ' (' + displayCount + ')' +
    '</span>';
  }).join('');

  return '<div style="background:var(--surface-inset,#f4f4f5);border:1.5px solid var(--primary);border-radius:16px;padding:14px;margin-top:12px;">' +
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">' +
      '<div style="font-weight:800;font-size:13.5px;color:var(--text-main);display:flex;align-items:center;gap:6px;">' +
        '<i class="fas fa-file-circle-check" style="color:var(--primary)"></i> File Cadangan Siap Dipulihkan' +
      '</div>' +
      '<button class="btn icon" style="width:26px;height:26px;min-width:26px;padding:0;font-size:11px;" onclick="cancelRestoreBackup()" title="Batal">' +
        '<i class="fas fa-xmark"></i>' +
      '</button>' +
    '</div>' +
    '<div style="font-size:11.5px;color:var(--text-soft);line-height:1.6;margin-bottom:10px;">' +
      '<div><b>File:</b> ' + esc(state.backupRestore.fileName) + '</div>' +
      '<div><b>Waktu Cadangan:</b> ' + esc(parsed.exported_at_local || '-') + '</div>' +
      '<div><b>Pengekspor:</b> ' + esc(parsed.exported_by || 'Admin') + '</div>' +
      '<div><b>Total Data:</b> <span style="font-weight:800;color:var(--primary);">' + totalRecords + ' record</span> (' + transaksionalRecords + ' transaksional)</div>' +
      (protectedClosingSystemCount > 0 && !isAll ? '<div style="color:var(--success);font-weight:700;margin-top:2px;"><i class="fas fa-shield-halved"></i> ' + protectedClosingSystemCount + ' pengaturan sistem (__*) pada closings dilindungi & tidak ditimpa.</div>' : '') +
    '</div>' +
    '<div style="font-size:11px;font-weight:800;color:var(--text-main);margin-bottom:6px;">Rincian Data Per Tabel:</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:4px;max-height:120px;overflow-y:auto;margin-bottom:12px;padding:6px;background:var(--surface,#fff);border-radius:10px;border:1px solid var(--line,#d4d4d8);">' +
      (badges || '<div class="meta" style="font-size:11px">Tidak ada data tabel</div>') +
    '</div>' +
    '<div style="margin-bottom:12px;">' +
      '<div style="font-size:11px;font-weight:800;color:var(--text-main);margin-bottom:6px;">Pilih Cakupan Pemulihan:</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
        '<button type="button" class="btn ' + (!isAll ? 'primary' : '') + '" style="font-size:11px;padding:8px 6px;border-radius:10px;font-weight:800;border:1.5px solid ' + (!isAll ? 'var(--primary)' : 'var(--line,#d4d4d8)') + ';" onclick="setBackupRestoreMode(\'transaksional\')">' +
          '<i class="fas fa-receipt"></i> Transaksional Saja (' + transaksionalRecords + ')' +
        '</button>' +
        '<button type="button" class="btn ' + (isAll ? 'primary' : '') + '" style="font-size:11px;padding:8px 6px;border-radius:10px;font-weight:800;border:1.5px solid ' + (isAll ? 'var(--primary)' : 'var(--line,#d4d4d8)') + ';" onclick="setBackupRestoreMode(\'all\')">' +
          '<i class="fas fa-boxes-stacked"></i> Semua Tabel (' + totalRecords + ')' +
        '</button>' +
      '</div>' +
    '</div>' +
    '<button class="btn primary full" style="min-height:46px;border-radius:12px;font-size:13.5px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:8px;" onclick="executeRestoreBackupWithPin()">' +
      '<i class="fas fa-rotate-left"></i> Mulai Pulihkan Data (Wajib PIN)' +
    '</button>' +
  '</div>';
}

window.executeRestoreBackupWithPin = async function() {
  if (!state.user) return toast('Sesi habis, silakan login ulang', true);
  if (!state.backupRestore?.parsed) return toast('Pilih file backup JSON terlebih dahulu', true);

  const parsed = state.backupRestore.parsed;
  const tables = parsed.tables || {};
  const tableNames = Object.keys(tables);

  if (!tableNames.length) {
    return toast('Tidak ada data tabel di dalam file backup ini', true);
  }

  const isAllMode = state.backupRestore.restoreMode === 'all';
  const targetTables = tableNames.filter(t => {
    if (isAllMode) return true;
    return BACKUP_DELETABLE_TABLES.includes(t);
  });

  if (!targetTables.length) {
    return toast('Tidak ada tabel yang cocok untuk dipulihkan dalam mode ini', true);
  }

  let totalRowsToRestore = 0;
  targetTables.forEach(t => {
    totalRowsToRestore += getRestoreRowsForTable(t, tables[t], isAllMode).length;
  });
  if (!totalRowsToRestore) {
    return toast('Tidak ada record yang siap dipulihkan pada mode ini', true);
  }

  // 1. Verifikasi PIN Admin
  const pin = await askPin(
    'KONFIRMASI RESTORE / PEMULIHAN DATA\n\n' +
    'File: ' + state.backupRestore.fileName + '\n' +
    'Mode: ' + (isAllMode ? 'SEMUA TABEL (Master + Transaksi)' : 'HANYA DATA TRANSAKSIONAL (__* Sistem Aman)') + '\n' +
    'Total Data: ' + totalRowsToRestore + ' data di ' + targetTables.length + ' tabel.\n\n' +
    'Masukkan PIN Admin untuk konfirmasi:'
  );
  if (!pin) return;
  if (!(await verifyAdminPinOnServer(pin))) return;

  // 2. Konfirmasi Ganda
  const conf = confirm(
    'YAKIN MULAI RESTORE DATA?\n\n' +
    'Data dari file cadangan akan dimasukkan ke database Supabase.\n' +
    'Data yang memiliki ID sama akan diperbarui (upsert).\n\n' +
    'Klik OK untuk memulai proses pemulihan sekarang.'
  );
  if (!conf) return;

  setBusy(true);
  try {
    let restoredCount = 0;
    let failedCount = 0;
    let usersMissingPinCount = 0;
    const failedTables = [];
    const BATCH_SIZE = 50;

    let existingUserPinById = new Map();
    if (isAllMode && targetTables.includes('users')) {
      const existingUsers = await fetchAllRowsFromTable('users').catch(() => []);
      for (const u of existingUsers) {
        const uid = String(u?.id || '').trim();
        const upin = u?.data && typeof u.data === 'object' ? u.data.pin : u?.pin;
        if (uid && upin !== undefined && upin !== null && String(upin).trim() !== '') {
          existingUserPinById.set(uid, String(upin));
        }
      }
    }

    for (const t of targetTables) {
      const rows = getRestoreRowsForTable(t, tables[t], isAllMode);
      if (!rows.length) continue;

      toast('Memulihkan tabel ' + t + ' (' + rows.length + ' data)...');
      const isDocWrapped = DOC_WRAPPED_TABLES.has(t) && !FLAT_SQL_BACKUP_TABLES.has(t);
      let tableFailed = false;

      for (let i = 0; i < rows.length; i += BATCH_SIZE) {
        const chunk = rows.slice(i, i + BATCH_SIZE);
        const batchPayload = chunk.map(r => {
          if (isDocWrapped || (r._is_doc_table === true && !FLAT_SQL_BACKUP_TABLES.has(t))) {
            const { id, _server_created_at, _is_doc_table, ...data } = r;
            const cleanId = String(id || makeId(t + '_'));
            if (t === 'users' && (data.pin === undefined || String(data.pin || '').trim() === '')) {
              if (existingUserPinById.has(cleanId)) {
                data.pin = existingUserPinById.get(cleanId);
              } else {
                usersMissingPinCount++;
              }
            }
            return {
              id: cleanId,
              data: data
            };
          } else {
            const {
              _server_created_at,
              _is_doc_table,
              importedToOfflineAt,
              importedToOfflineAtMs,
              offlineImportSource,
              sourceReadActive,
              sourceLastSeenAt,
              sourceLastSeenAtMs,
              sourceInactiveReason,
              sourceInactiveAt,
              sourceInactiveAtMs,
              offlineSnapshotMonthKey,
              _offlineSnapshotMonthKey,
              syncedFromAdminDirectAt,
              syncedFromAdminDirectAtMs,
              docId,
              firestoreId,
              _docId,
              ...flatRow
            } = r;
            const hasOfflineMeta = r.offlineImportSource !== undefined || r.importedToOfflineAt !== undefined || r.sourceReadActive !== undefined || ['admin_direct', 'kaspribadi_direct', 'desktop_sqlite', 'mobile_html', 'pusat_original'].includes(String(flatRow.source || '').toLowerCase());
            if (hasOfflineMeta && 'source' in flatRow) delete flatRow.source;
            return flatRow;
          }
        });

        const { error } = await supabase.from(t).upsert(batchPayload, { onConflict: 'id' });
        if (error) {
          tableFailed = true;
          failedCount += chunk.length;
          console.warn('Gagal upsert tabel ' + t + ' chunk ' + i + ':', error);
        } else {
          restoredCount += chunk.length;
        }
      }
      if (tableFailed) failedTables.push(t);
    }

    // Reset local cache agar data baru termuat
    clearTransactionalLocalCaches();

    if (failedCount > 0) {
      toast('Restore sebagian: ' + restoredCount + ' berhasil, ' + failedCount + ' gagal (' + failedTables.join(', ') + ')', true);
    } else if (usersMissingPinCount > 0) {
      toast('Sukses restore ' + restoredCount + ' data. Catatan: ' + usersMissingPinCount + ' user belum memiliki PIN di backup — atur PIN di menu User.');
    } else {
      toast('Sukses! ' + restoredCount + ' data berhasil dipulihkan.');
    }
    cancelRestoreBackup();
    if (typeof refreshAll === 'function') {
      await refreshAll(true, true);
    }
    render();
  } catch (err) {
    console.error('Error saat restore backup:', err);
    toast('Gagal memulihkan data: ' + (err.message || err), true);
  } finally {
    setBusy(false);
  }
};

window.openSamsungDashboardRemote = async function() {
  const archClient = getAdminPusatArchiveClient();
  if (!archClient) return toast('Modul arsip Samsung belum aktif', true);
  setBusy(true);
  try {
    const url = await archClient.discoverUrl(true);
    if (!url) {
      toast('URL Cloudflare Tunnel Samsung belum ditemukan di Supabase', true);
      return;
    }
    window.open(url, '_blank', 'noopener');
  } catch (e) {
    toast('Gagal membuka Dashboard Samsung: ' + (e?.message || e), true);
  } finally {
    setBusy(false);
  }
};

window.loadSamsungAdminArchiveInfo = async function(silent = false) {
  const archClient = getAdminPusatArchiveClient();
  if (!archClient) return;
  try {
    const [ov, url] = await Promise.all([
      archClient.getOverview(),
      archClient.discoverUrl(false).catch(() => '')
    ]);
    state.samsungArchiveOverview = { ...ov, tunnelUrl: url || archClient.baseUrl || '' };
    if (!silent) toast('Status arsip Samsung diperbarui');
  } catch (e) {
    const fallbackUrl = await archClient.discoverUrl(false).catch(() => '');
    state.samsungArchiveOverview = { offline: true, error: e?.message || 'Samsung offline', tunnelUrl: fallbackUrl || '' };
    if (!silent) toast('Samsung offline / belum terhubung: ' + (e?.message || e), true);
  }
  if (state.page === 'backupData') render();
};

window.lockMonthToSamsungAdmin = async function() {
  const archClient = getAdminPusatArchiveClient();
  if (!archClient) return toast('Modul arsip Samsung belum aktif', true);
  const defaultPrev = window.SamsungArchive ? window.SamsungArchive.previousMonthKey(monthKey()) : monthKey();
  const mk = String(document.getElementById('samsungAdminCloseMonth')?.value || defaultPrev).trim();
  if (!/^\d{4}-\d{2}$/.test(mk)) return toast('Pilih bulan (YYYY-MM) yang valid', true);
  if (!confirm('Tutup Buku & Kunci Permanen bulan ' + mk + ' ke Samsung Note 20 (rocky_pusat.db)?\n\nServer Samsung akan menarik data terbaru dari Supabase lalu mengunci arsip bulan ' + mk + '.')) return;
  setBusy(true);
  try {
    toast('Menyinkronkan & mengunci bulan ' + mk + ' di Samsung...');
    const res = await archClient.lockMonth(mk, { lockedBy: state.user?.username || 'admin' });
    await window.loadSamsungAdminArchiveInfo(true);
    toast('Bulan ' + mk + ' LOCKED & VERIFIED (' + (res?.total_records || 0) + ' record aman di Samsung)!');
  } catch (e) {
    toast('Gagal kunci bulan ke Samsung: ' + (e?.message || e), true);
  } finally {
    setBusy(false);
  }
};

window.verifySamsungResetReadiness = async function() {
  const archClient = getAdminPusatArchiveClient();
  if (!archClient) return toast('Modul arsip Samsung belum aktif', true);
  const defaultPrev = window.SamsungArchive ? window.SamsungArchive.previousMonthKey(monthKey()) : monthKey();
  const mk = String(document.getElementById('samsungAdminCloseMonth')?.value || defaultPrev).trim();
  if (!/^\d{4}-\d{2}$/.test(mk)) return toast('Pilih bulan yang valid', true);
  setBusy(true);
  try {
    const res = await archClient.verifyReset(mk);
    state.samsungResetCheckResult = res;
    if (res?.safe_to_reset) {
      toast('AMAN RESET: Bulan ' + mk + ' LOCKED & Count cocok (' + (res.total_records || 0) + ' record)');
    } else {
      toast('BELUM AMAN RESET bulan ' + mk + ' — kunci terlebih dahulu!', true);
    }
    if (state.page === 'backupData') render();
  } catch (e) {
    toast('Gagal verifikasi count check: ' + (e?.message || e), true);
  } finally {
    setBusy(false);
  }
};

function adminExtractRowMonthKeyForReset(rawRow, tableName, orderMonthMap = new Map()) {
  if (!rawRow || typeof rawRow !== 'object') return '';
  if (tableName === 'closings' && !isDeletableClosingDocId(rawRow.id)) return '';
  const d = (rawRow.data && typeof rawRow.data === 'object') ? rawRow.data : rawRow;
  for (const k of ['month_key', 'monthKey', 'bonusMonth', 'active_month', 'period']) {
    const v = String(d[k] || rawRow[k] || '').trim().slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(v)) return v;
  }
  for (const k of ['date_key', 'dateKey', 'date', 'start_date']) {
    const v = String(d[k] || rawRow[k] || '').trim().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v.slice(0, 7);
  }
  if (tableName === 'online_order_items') {
    const oid = String(d.order_id || rawRow.order_id || '').trim();
    if (oid && orderMonthMap.has(oid)) return orderMonthMap.get(oid);
  }
  for (const k of ['createdAtMs', 'closedAtMs', 'created_at_ms', 'updatedAtMs', 'timestampMs']) {
    const val = Number(d[k] ?? rawRow[k] ?? 0);
    if (Number.isFinite(val) && val > 0) {
      const ms = val < 10000000000 ? val * 1000 : val;
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit' }).format(new Date(ms));
    }
  }
  for (const k of ['paid_at', 'closedAt', 'createdAt', 'created_at', 'updated_at']) {
    const s = String(d[k] || rawRow[k] || '').trim();
    if (s) {
      const parsed = Date.parse(s);
      if (Number.isFinite(parsed)) {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit' }).format(new Date(parsed));
      }
      if (/^\d{4}-\d{2}/.test(s)) return s.slice(0, 7);
    }
  }
  const mId = String(rawRow.id || '').match(/(20\d{2}-\d{2})-\d{2}/);
  return mId ? mId[1] : '';
}

window.handleResetPreviousMonthsWithPin = async function() {
  if (!state.user) return toast('Sesi habis, silakan login ulang', true);
  const curMk = monthKey();
  const prevMk = window.SamsungArchive ? window.SamsungArchive.previousMonthKey(curMk) : '';
  const twoBackMk = (window.SamsungArchive && prevMk) ? window.SamsungArchive.previousMonthKey(prevMk) : '';

  const pin = await askPin(
    `HAPUS DATA BULAN LALU SAJA (< ${curMk})\n\n` +
    `Hanya data sebelum ${curMk} yang akan dibersihkan dari Supabase.\n` +
    `Semua transaksi bulan berjalan (${curMk}) TETAP UTUH di Supabase!\n\n` +
    `Masukkan PIN Admin untuk konfirmasi:`
  );
  if (!pin) return;
  if (!(await verifyAdminPinOnServer(pin))) return;

  const archClient = getAdminPusatArchiveClient();
  if (archClient && prevMk) {
    setBusy(true);
    try {
      toast('Mengecek kunci & count-check bulan lalu di Samsung...');
      await archClient.assertSafeBeforeFullReset([twoBackMk, prevMk].filter(Boolean));
    } catch (gateErr) {
      setBusy(false);
      alert(gateErr?.message || `Arsip bulan ${prevMk} belum dikunci di Samsung!`);
      return;
    }
    setBusy(false);
  }

  if (!confirm(`KONFIRMASI: Hapus dari Supabase semua data transaksi SEBELUM bulan ${curMk}?\n\nBulan berjalan (${curMk}) tidak disentuh sama sekali.`)) return;

  setBusy(true);
  try {
    const orderRows = await fetchAllRowsFromTable('online_orders').catch(() => []);
    const orderMonthMap = new Map();
    orderRows.forEach(o => {
      const oid = String(o?.order_id || o?.id || '').trim();
      const omk = adminExtractRowMonthKeyForReset(o, 'online_orders');
      if (oid && omk) orderMonthMap.set(oid, omk);
    });

    const foundPastMonths = new Set();
    const deletePlan = [];
    for (const table of BACKUP_DELETABLE_TABLES) {
      const rows = (table === 'online_orders') ? orderRows : await fetchAllRowsFromTable(table).catch(() => []);
      const ids = [];
      for (const r of rows) {
        const mk = adminExtractRowMonthKeyForReset(r, table, orderMonthMap);
        if (mk && mk < curMk && r?.id !== undefined && r?.id !== null) {
          ids.push(r.id);
          foundPastMonths.add(mk);
        }
      }
      if (ids.length) deletePlan.push({ table, ids });
    }

    if (archClient && foundPastMonths.size) {
      await archClient.assertSafeBeforeFullReset(Array.from(foundPastMonths));
    }

    let deletedRowsTotal = 0;
    for (const item of deletePlan) {
      for (let i = 0; i < item.ids.length; i += 50) {
        const chunk = item.ids.slice(i, i + 50);
        const { error } = await supabase.from(item.table).delete().in('id', chunk);
        if (!error) deletedRowsTotal += chunk.length;
      }
    }

    clearTransactionalLocalCaches();
    if (typeof refreshAll === 'function') await refreshAll(true, true);
    toast(`Selesai! ${deletedRowsTotal} record bulan sebelum ${curMk} dibersihkan. Bulan aktif ${curMk} & Arsip Samsung tetap aman!`);
  } catch (e) {
    toast('Gagal hapus bulan lalu: ' + (e?.message || e), true);
  } finally {
    setBusy(false);
  }
};

window.unlockSamsungAdminMonth = async function() {
  const archClient = getAdminPusatArchiveClient();
  if (!archClient) return toast('Modul arsip Samsung belum aktif', true);
  const defaultPrev = window.SamsungArchive ? window.SamsungArchive.previousMonthKey(monthKey()) : monthKey();
  const mk = String(document.getElementById('samsungAdminCloseMonth')?.value || defaultPrev).trim();
  if (!/^\d{4}-\d{2}$/.test(mk)) return toast('Pilih bulan yang valid', true);
  const pin = await askPin('UNLOCK DARURAT BULAN ' + mk + '\n\nMasukkan PIN Admin untuk membuka kunci arsip di Samsung:');
  if (!pin) return;
  if (!(await verifyAdminPinOnServer(pin))) return;
  setBusy(true);
  try {
    await archClient.unlockMonth(mk, { pin, reason: 'Unlock darurat via Admin Only' });
    state.samsungResetCheckResult = null;
    await window.loadSamsungAdminArchiveInfo(true);
    toast('Kunci bulan ' + mk + ' dibuka sementara.');
  } catch (e) {
    toast('Gagal unlock darurat: ' + (e?.message || e), true);
  } finally {
    setBusy(false);
  }
};

function renderBackupDataPage() {
  const protectedList = Array.from(BACKUP_PROTECTED_TABLES);
  const deletableList = BACKUP_DELETABLE_TABLES;
  const defaultPrevMk = window.SamsungArchive ? window.SamsungArchive.previousMonthKey(monthKey()) : monthKey();
  const samOv = state.samsungArchiveOverview || null;
  if (!samOv && !state._samsungOvRequested) {
    state._samsungOvRequested = true;
    setTimeout(() => window.loadSamsungAdminArchiveInfo(true), 60);
  }
  const samLockedMonths = (samOv?.months || []).filter(m => m.locked).map(m => m.month_key);
  const samStatusText = samOv && !samOv.offline
    ? ('Online (' + Number(samOv.total_records || 0).toLocaleString('id-ID') + ' record · ' + samLockedMonths.length + ' bulan terkunci: ' + (samLockedMonths.join(', ') || 'belum ada') + ')')
    : (samOv?.offline ? ('Offline / Cache Lokal: ' + esc(samOv.error || '')) : 'Menghubungkan ke Samsung Note 20...');
  const samVerify = state.samsungResetCheckResult;
  const samVerifyHtml = samVerify
    ? ('<div style="margin-top:8px;padding:10px;border-radius:10px;font-size:11.5px;border:1.5px solid ' + (samVerify.safe_to_reset ? '#22c55e' : '#ef4444') + ';background:var(--surface,#fff)">' +
        '<b style="color:' + (samVerify.safe_to_reset ? '#15803d' : '#b91c1c') + '">' + (samVerify.safe_to_reset ? '✅ AMAN UNTUK RESET SUPABASE' : '⛔ BELUM AMAN UNTUK RESET') + '</b> · Bulan ' + esc(samVerify.month_key) + ' (' + (samVerify.total_records || 0) + ' record)' +
      '</div>')
    : '';

  const protectedBadges = protectedList.map(t => 
    '<span class="backup-pill-badge backup-pill-safe"><i class="fas fa-check"></i> ' + esc(t) + '</span>'
  ).join('');

  const deletableBadges = deletableList.map(t => 
    '<span class="backup-pill-badge backup-pill-del"><i class="fas fa-trash-can"></i> ' + esc(t) + '</span>'
  ).join('');

  return '<div class="wrap">' +
    '<div class="top">' +
      '<div class="brand" style="display:flex;align-items:center;gap:10px">' +
        '<button class="btn icon" onclick="go(\'home\')" title="Kembali ke Beranda" style="border-radius:12px">' +
          '<i class="fas fa-arrow-left"></i>' +
        '</button>' +
        '<div>' +
          '<h1>Backup & Data</h1>' +
          '<div class="sub">Unduh salinan data & kelola reset database</div>' +
        '</div>' +
      '</div>' +
      '<div class="row">' +
        '<button class="btn icon" onclick="refreshBackupPage()" title="Refresh">' +
          '<i class="fas fa-rotate"></i>' +
        '</button>' +
      '</div>' +
    '</div>' +

    // Card 1: Overview
    '<div class="card pad mb" style="border-radius:20px;padding:18px">' +
      '<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">' +
        '<div style="width:44px;height:44px;border-radius:14px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;font-size:20px;flex-shrink:0">' +
          '<i class="fas fa-database"></i>' +
        '</div>' +
        '<div>' +
          '<div style="font-weight:800;font-size:15px;color:var(--text-main)">Pusat Kelola & Cadangan Data</div>' +
          '<div class="meta" style="font-size:11.5px">Simpan salinan database ke file atau bersihkan data transaksi berkala.</div>' +
        '</div>' +
      '</div>' +

      '<div class="backup-stat-grid">' +
        '<div class="backup-stat-card">' +
          '<div class="meta" style="font-size:11px;font-weight:700">Tabel Terlindungi</div>' +
          '<div class="backup-stat-val" style="color:var(--success)">' + protectedList.length + ' Tabel</div>' +
          '<div style="font-size:10px;color:var(--text-soft);margin-top:2px">Tidak akan terhapus</div>' +
        '</div>' +
        '<div class="backup-stat-card">' +
          '<div class="meta" style="font-size:11px;font-weight:700">Tabel Transaksional</div>' +
          '<div class="backup-stat-val" style="color:var(--danger)">' + deletableList.length + ' Tabel</div>' +
          '<div style="font-size:10px;color:var(--text-soft);margin-top:2px">Riwayat & operasional</div>' +
        '</div>' +
      '</div>' +
    '</div>' +

    // Card 2: Unduh Backup
    '<div class="card pad mb" style="border-radius:20px;padding:20px 18px">' +
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">' +
        '<i class="fas fa-cloud-arrow-down" style="color:var(--primary);font-size:17px"></i>' +
        '<strong style="font-size:14.5px;color:var(--text-main)">Unduh Salinan Data (Backup)</strong>' +
      '</div>' +
      '<p class="meta" style="font-size:12px;margin-bottom:16px;line-height:1.5">' +
        'Pilih format file backup yang diinginkan. Anda dapat mengunduh format JSON untuk arsip sistem, atau XLS (Excel) untuk pembukuan dan analisis.' +
      '</p>' +

      '<div style="display:grid;grid-template-columns:1fr;gap:10px">' +
        '<button class="btn primary full" style="min-height:48px;border-radius:13px;font-size:13.5px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:10px" onclick="exportBackupJson()">' +
          '<i class="fas fa-file-code" style="font-size:18px"></i>' +
          '<span>Download Backup JSON (Lengkap)</span>' +
        '</button>' +

        '<button class="btn primary full" style="min-height:48px;border-radius:13px;font-size:13.5px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:10px;background:#18181b" onclick="exportBackupXls()">' +
          '<i class="fas fa-file-excel" style="font-size:18px"></i>' +
          '<span>Download Backup XLS (Multi-Sheet Excel)</span>' +
        '</button>' +
      '</div>' +
      '<div class="meta" style="font-size:11px;margin-top:10px;text-align:center">' +
        '<i class="fas fa-circle-info"></i> File XLS otomatis memiliki lembar kerja: Transaksi, PPOB & Digital, QRIS Payments, Closing, Absensi, Bonus, Tarik Laci, Kembalian, dan Produk.' +
      '</div>' +
    '</div>' +


    // Card 3: Pulihkan Data (Restore)
    '<div class="card pad mb" style="border-radius:20px;padding:20px 18px">' +
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">' +
        '<i class="fas fa-cloud-arrow-up" style="color:var(--primary);font-size:17px"></i>' +
        '<strong style="font-size:14.5px;color:var(--text-main)">Pulihkan Data (Restore Backup JSON)</strong>' +
      '</div>' +
      '<p class="meta" style="font-size:12px;margin-bottom:14px;line-height:1.5">' +
        'Unggah file backup JSON Rocky Hijab untuk mengembalikan data ke database. Data yang memiliki ID sama akan diperbarui (upsert) tanpa menghapus data lainnya.' +
      '</p>' +
      '<div style="border:2px dashed var(--line,#d4d4d8);border-radius:14px;padding:16px;text-align:center;background:var(--surface,#f4f4f5);cursor:pointer;" onclick="document.getElementById(\'restoreFileInput\').click()">' +
        '<input type="file" id="restoreFileInput" accept=".json,application/json" style="display:none" onchange="handleBackupFileSelect(event)">' +
        '<i class="fas fa-file-import" style="font-size:28px;color:var(--primary);margin-bottom:6px;display:inline-block"></i>' +
        '<div style="font-size:13px;font-weight:700;color:var(--text-main)">Klik untuk Pilih File Backup (.json)</div>' +
        '<div class="meta" style="font-size:11px;margin-top:2px">Format file: backup_rocky_hijab_FULL_*.json</div>' +
      '</div>' +
      renderRestorePreviewHtml() +
    '</div>' +

    // Card 3b: Samsung Note 20 Archive & Tutup Buku
    '<div class="card pad mb" style="border-radius:20px;padding:20px 18px;border:1.5px solid #0ea5e9">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">' +
        '<div style="display:flex;align-items:center;gap:8px">' +
          '<i class="fas fa-server" style="color:#0284c7;font-size:17px"></i>' +
          '<strong style="font-size:14.5px;color:var(--text-main)">Samsung Note 20 Archive (rocky_pusat.db)</strong>' +
        '</div>' +
        '<button class="btn icon" onclick="loadSamsungAdminArchiveInfo(false)" title="Cek Status Samsung"><i class="fas fa-rotate"></i></button>' +
      '</div>' +
      '<div class="meta" style="font-size:11.5px;margin-bottom:8px;line-height:1.5">' + samStatusText + '</div>' +
      (samOv?.tunnelUrl ? '<div class="meta" style="font-size:10.5px;margin-bottom:10px;word-break:break-all;color:#0369a1"><i class="fas fa-globe"></i> Tunnel 4G/5G: <b>' + esc(samOv.tunnelUrl) + '</b></div>' : '') +
      '<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">' +
        '<input type="month" id="samsungAdminCloseMonth" class="input" style="max-width:170px" value="' + esc(defaultPrevMk) + '">' +
        '<button class="btn primary" style="flex:1" onclick="lockMonthToSamsungAdmin()"><i class="fas fa-lock"></i> Tutup Buku &amp; Kunci Bulan</button>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
        '<button class="btn" onclick="verifySamsungResetReadiness()"><i class="fas fa-check-double"></i> Cek Count Check</button>' +
        '<button class="btn" style="color:#b45309;border-color:#f59e0b" onclick="unlockSamsungAdminMonth()"><i class="fas fa-unlock"></i> Unlock Darurat (PIN)</button>' +
      '</div>' +
      '<button class="btn full" style="margin-top:8px;background:#0284c7;color:#fff;font-weight:800;border-color:#0284c7" onclick="openSamsungDashboardRemote()"><i class="fas fa-up-right-from-square"></i> Buka Dashboard Samsung (WiFi &amp; 4G/5G)</button>' +
      '<button class="btn full" style="margin-top:8px;background:#ea580c;color:#fff;font-weight:800;border-color:#ea580c" onclick="handleResetPreviousMonthsWithPin()"><i class="fas fa-broom"></i> Hapus Bulan Lalu di Supabase (Sisakan Bulan Aktif)</button>' +
      samVerifyHtml +
    '</div>' +

    // Card 4: Zona Bahaya (Reset Transaksi)
    '<div class="backup-danger-box">' +
      '<div style="display:flex;align-items:center;gap:8px;color:var(--danger);font-weight:800;font-size:15px;margin-bottom:6px">' +
        '<i class="fas fa-triangle-exclamation"></i>' +
        '<span>Zona Bahaya: Hapus Semua Data Transaksi</span>' +
      '</div>' +
      '<p style="font-size:12px;color:var(--text-main);margin-bottom:14px;line-height:1.5">' +
        'Fitur ini akan mengosongkan seluruh riwayat penjualan dan operasional kasir untuk memulai periode baru dari awal. <strong>Wajib konfirmasi PIN Admin</strong> sebelum eksekusi.' +
      '</p>' +

      // Box 1: Protected Tables
      '<div style="background:var(--surface);border:1px solid rgba(16,185,129,.3);border-radius:14px;padding:12px;margin-bottom:12px">' +
        '<div style="font-size:11.5px;font-weight:800;color:var(--success);margin-bottom:8px;display:flex;align-items:center;gap:6px">' +
          '<i class="fas fa-shield-halved"></i> TABEL MASTER & AKUN (DIJAMIN AMAN & TIDAK DIHAPUS):' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
          protectedBadges +
        '</div>' +
      '</div>' +

      // Box 2: Deletable Tables
      '<div style="background:var(--surface);border:1px solid rgba(239,68,68,.3);border-radius:14px;padding:12px;margin-bottom:16px">' +
        '<div style="font-size:11.5px;font-weight:800;color:var(--danger);margin-bottom:8px;display:flex;align-items:center;gap:6px">' +
          '<i class="fas fa-trash-can"></i> DATA OPERASIONAL YANG AKAN DIKOSONGKAN:' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
          deletableBadges +
        '</div>' +
      '</div>' +

      '<button class="btn red full" style="min-height:50px;border-radius:14px;font-size:14px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:10px" onclick="handleResetDatabaseWithPin()">' +
        '<i class="fas fa-trash-can"></i> Hapus Semua Data Transaksi (Wajib PIN)' +
      '</button>' +
      '<div class="meta" style="font-size:11px;margin-top:8px;text-align:center;color:var(--text-soft)">' +
        '<i class="fas fa-lock"></i> Memerlukan verifikasi PIN admin & konfirmasi ganda.' +
      '</div>' +
    '</div>' +

  '</div>';
}

window.renderBackupDataPage = renderBackupDataPage;
window.renderRestorePreviewHtml = renderRestorePreviewHtml;

// === MENU TRANSFER: DATA QRIS BARCODE & EDC / TRANSFER ===
state.transferViewMode = state.transferViewMode || "date";
state.transferDate = state.transferDate || dateKey();
state.transferSelectedMonth = state.transferSelectedMonth || monthKey();
state.transferFilter = state.transferFilter || "all";
state.transferSearch = state.transferSearch || "";
state.transferQrisDateCache = state.transferQrisDateCache || {};
state.transferQrisMonthCache = state.transferQrisMonthCache || {};
state.transferQrisDateLoaded = state.transferQrisDateLoaded || {};
state.transferQrisMonthLoaded = state.transferQrisMonthLoaded || {};
state.transferLoading = false;
state.transferError = "";
window.__lastTransferEntries = [];

function isQrisRowPaid(r = {}) {
  const st = String(r?.status || "").trim().toLowerCase();
  return st === "settlement" || st === "capture" || st === "paid" || st === "success" || st === "lunas";
}

function isTransferTxEdc(t = {}) {
  const ch = String(t?.paymentChannel || "").trim().toLowerCase();
  const pm = String(t?.paymentMethod || t?.payment_method || "").trim().toLowerCase();
  const lbl = String(t?.paymentLabel || t?.payment_label || "").trim().toLowerCase();
  return ch === "edc" || pm === "transfer" || lbl.includes("edc") || lbl.includes("transfer bank");
}

function isTransferTxNonCash(t = {}) {
  if (!t || isDeleted(t) || isTrialRecord(t) || isAdminDigitalUnsettled(t)) return false;
  return txPaymentMethod(t) === "qris_transfer" || t.isNonCashPayment === true;
}

function transferTimeWibLabel(ms) {
  const n = Number(ms || 0) || Date.now();
  try {
    return new Date(n).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    }).replace(".", ":");
  } catch (e) {
    return "-";
  }
}

async function fetchQrisPaymentsForDate(dk) {
  const cleanDk = String(dk || dateKey()).slice(0, 10);
  const { data, error } = await supabase
    .from("qris_payments")
    .select("*")
    .eq("date_key", cleanDk)
    .order("created_at", { ascending: false })
    .limit(500);
  let rows = Array.isArray(data) ? data : [];
  if (cleanDk.slice(0, 7) < monthKey() || isMonthKnownLockedInAdmin(cleanDk.slice(0, 7))) {
    const archClient = getAdminPusatArchiveClient();
    if (archClient) {
      const archRes = await archClient.fetchRecords("qris_payments", { date: cleanDk, lockedOnly: true }).catch(() => ({ rows: [] }));
      if (Array.isArray(archRes?.rows) && archRes.rows.length && window.SamsungArchive) {
        rows = window.SamsungArchive.mergeRows(archRes.rows, rows, "id");
      } else if (error) {
        throw error;
      }
    } else if (error) {
      throw error;
    }
  } else if (error) {
    throw error;
  }
  return rows.filter((r) => {
    if (!isQrisRowPaid(r)) return false;
    const uname = cleanUser(r.cashier_username || "");
    const u = uname ? userBy(uname) : null;
    if (u && isDummyUser(u)) return false;
    return true;
  });
}

async function fetchQrisPaymentsForMonth(mk) {
  const cleanMk = String(mk || monthKey()).slice(0, 7);
  const monthStart = `${cleanMk}-01`;
  const nextStart = nextMonthStartKey(cleanMk);
  const { data, error } = await supabase
    .from("qris_payments")
    .select("*")
    .gte("date_key", monthStart)
    .lt("date_key", nextStart)
    .order("created_at", { ascending: false })
    .limit(2000);
  let rows = Array.isArray(data) ? data : [];
  if (cleanMk < monthKey() || isMonthKnownLockedInAdmin(cleanMk)) {
    const archClient = getAdminPusatArchiveClient();
    if (archClient) {
      const archRes = await archClient.fetchRecords("qris_payments", { month: cleanMk, lockedOnly: true }).catch(() => ({ rows: [] }));
      if (Array.isArray(archRes?.rows) && archRes.rows.length && window.SamsungArchive) {
        rows = window.SamsungArchive.mergeRows(archRes.rows, rows, "id");
      } else if (error) {
        throw error;
      }
    } else if (error) {
      throw error;
    }
  } else if (error) {
    throw error;
  }
  return rows.filter((r) => {
    if (!isQrisRowPaid(r)) return false;
    const uname = cleanUser(r.cashier_username || "");
    const u = uname ? userBy(uname) : null;
    if (u && isDummyUser(u)) return false;
    return true;
  });
}

async function loadTransferData(force = false, { silent = false } = {}) {
  if (!state.user) return [];
  const mode = state.transferViewMode === "month" ? "month" : "date";
  if (!silent) {
    state.transferLoading = true;
    state.transferError = "";
    if (state.page === "transfer") render();
  }
  try {
    if (mode === "month") {
      const mk = String(state.transferSelectedMonth || monthKey()).slice(0, 7);
      const tasks = [];
      if (force || !state.transferQrisMonthLoaded[mk]) {
        tasks.push(
          fetchQrisPaymentsForMonth(mk).then((rows) => {
            state.transferQrisMonthCache[mk] = rows;
            state.transferQrisMonthLoaded[mk] = true;
          }),
        );
      }
      if (force || !state.trxMonthLoaded?.[mk]) {
        tasks.push(loadTrxForMonth(mk, force));
      }
      await Promise.all(tasks);
    } else {
      const dk = String(state.transferDate || dateKey()).slice(0, 10);
      const tasks = [];
      if (force || !state.transferQrisDateLoaded[dk]) {
        tasks.push(
          fetchQrisPaymentsForDate(dk).then((rows) => {
            state.transferQrisDateCache[dk] = rows;
            state.transferQrisDateLoaded[dk] = true;
          }),
        );
      }
      if (force || !state.trxDateLoaded?.[dk]) {
        tasks.push(loadTrxForDate(dk, force));
      }
      await Promise.all(tasks);
    }
    state.transferError = "";
  } catch (err) {
    console.error("loadTransferData error:", err);
    state.transferError = err?.message || "Gagal memuat data Transfer";
    if (!silent) toast(state.transferError, true);
  } finally {
    state.transferLoading = false;
    if (state.page === "transfer") render();
  }
  return buildTransferEntries();
}
window.loadTransferData = loadTransferData;

function ensureTransferLoaded() {
  const mode = state.transferViewMode === "month" ? "month" : "date";
  if (mode === "month") {
    const mk = String(state.transferSelectedMonth || monthKey()).slice(0, 7);
    if (!state.transferQrisMonthLoaded?.[mk] || !state.trxMonthLoaded?.[mk]) {
      loadTransferData(false);
    }
  } else {
    const dk = String(state.transferDate || dateKey()).slice(0, 10);
    if (!state.transferQrisDateLoaded?.[dk] || !state.trxDateLoaded?.[dk]) {
      loadTransferData(false);
    }
  }
}
window.ensureTransferLoaded = ensureTransferLoaded;

function buildTransferEntries() {
  const mode = state.transferViewMode === "month" ? "month" : "date";
  const dk = String(state.transferDate || dateKey()).slice(0, 10);
  const mk = String(state.transferSelectedMonth || monthKey()).slice(0, 7);

  const qrisRows = mode === "month"
    ? (state.transferQrisMonthCache?.[mk] || [])
    : (state.transferQrisDateCache?.[dk] || []);

  let txPool = [];
  if (mode === "month") {
    const base = state.trxMonthCache?.[mk] || [];
    if (mk === monthKey()) {
      const map = new Map();
      base.forEach((t) => map.set(String(t.id), t));
      (todayTx() || []).filter((t) => extractDateKey(t).slice(0, 7) === mk).forEach((t) => map.set(String(t.id), t));
      txPool = [...map.values()];
    } else {
      txPool = [...base];
    }
  } else {
    const base = state.trxDateCache?.[dk] || [];
    if (dk === dateKey()) {
      const map = new Map();
      base.forEach((t) => map.set(String(t.id), t));
      (todayTx() || []).forEach((t) => map.set(String(t.id), t));
      txPool = [...map.values()];
    } else {
      txPool = [...base];
    }
  }

  const nonCashTx = txPool.filter(isTransferTxNonCash);
  const qrisItems = qrisRows.map((q) => {
    const createdMs = Date.parse(q.created_at || "") || Date.now();
    const rowDk = String(q.date_key || dateKey(new Date(createdMs))).slice(0, 10);
    const uname = cleanUser(q.cashier_username || "");
    const amt = Number(q.amount || 0);
    return {
      uid: "qris_" + String(q.order_id || q.id || createdMs),
      source: "qris_payments",
      channel: "qris_barcode",
      channelLabel: "QRIS Barcode",
      orderId: String(q.order_id || ""),
      status: String(q.status || "settlement").toUpperCase(),
      username: uname,
      cashierName: String(q.cashier_name || userName(uname) || uname || "Kasir"),
      amount: amt,
      note: String(q.note || "").trim() || "Pembayaran QRIS Barcode",
      dateKey: rowDk,
      timeMs: createdMs,
      qrisRaw: q,
      txRaw: null,
      txId: "",
    };
  });

  const qrisByOrderId = new Map();
  qrisItems.forEach((item) => {
    if (item.orderId) qrisByOrderId.set(item.orderId, item);
  });
  const matchedQrisUids = new Set();

  const extraTxItems = [];
  for (const t of nonCashTx) {
    const edc = isTransferTxEdc(t);
    const qOrderId = String(t.qrisOrderId || "").trim();

    if (!edc && qOrderId && qrisByOrderId.has(qOrderId)) {
      const match = qrisByOrderId.get(qOrderId);
      matchedQrisUids.add(match.uid);
      match.txRaw = t;
      match.txId = String(t.id);
      continue;
    }

    if (!edc) {
      const tUser = cleanUser(t.user || "");
      const tAmt = Number(t.amount || 0);
      const tDk = extractDateKey(t);
      const tMs = txTimeMs(t);
      const legacyMatch = qrisItems.find((q) =>
        !matchedQrisUids.has(q.uid) &&
        q.username === tUser &&
        q.amount === tAmt &&
        q.dateKey === tDk &&
        Math.abs(q.timeMs - tMs) <= 120000
      );
      if (legacyMatch) {
        matchedQrisUids.add(legacyMatch.uid);
        legacyMatch.txRaw = t;
        legacyMatch.txId = String(t.id);
        continue;
      }
    }

    const ch = String(t.paymentChannel || "").trim().toLowerCase();
    const uname = cleanUser(t.user || "");
    const channel = edc ? "edc" : (ch === "qris_barcode" ? "qris_barcode" : "qris_other");
    const channelLabel = edc
      ? "EDC / Transfer"
      : (channel === "qris_barcode" ? "QRIS Barcode" : "QRIS / Transfer");

    extraTxItems.push({
      uid: "tx_" + String(t.id),
      source: "transactions",
      channel,
      channelLabel,
      orderId: qOrderId,
      status: "BERHASIL",
      username: uname,
      cashierName: String(t.name || userName(uname) || uname || "Kasir"),
      amount: Number(t.amount || 0),
      note: String(t.note || "Transaksi").trim() || "Transaksi",
      dateKey: extractDateKey(t),
      timeMs: txTimeMs(t),
      qrisRaw: null,
      txRaw: t,
      txId: String(t.id),
    });
  }

  return [...qrisItems, ...extraTxItems].sort((a, b) => Number(b.timeMs || 0) - Number(a.timeMs || 0));
}

window.setTransferViewMode = function (mode) {
  state.transferViewMode = mode === "month" ? "month" : "date";
  render();
  ensureTransferLoaded();
};

window.changeTransferDate = function (val) {
  if (!val) return;
  state.transferDate = String(val).slice(0, 10);
  render();
  ensureTransferLoaded();
};

window.shiftTransferDate = function (delta) {
  const cur = String(state.transferDate || dateKey()).slice(0, 10);
  const parts = cur.split("-").map(Number);
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  dt.setDate(dt.getDate() + Number(delta || 0));
  state.transferDate = dateKey(dt);
  render();
  ensureTransferLoaded();
};

window.setTransferDateToday = function () {
  state.transferDate = dateKey();
  render();
  ensureTransferLoaded();
};

window.changeTransferMonth = function (val) {
  if (!val) return;
  state.transferSelectedMonth = String(val).slice(0, 7);
  render();
  ensureTransferLoaded();
};

window.shiftTransferMonth = function (delta) {
  const cur = String(state.transferSelectedMonth || monthKey()).slice(0, 7);
  const parts = cur.split("-").map(Number);
  const dt = new Date(parts[0], parts[1] - 1 + Number(delta || 0), 1);
  state.transferSelectedMonth = monthKey(dt);
  render();
  ensureTransferLoaded();
};

window.setTransferMonthCurrent = function () {
  state.transferSelectedMonth = monthKey();
  render();
  ensureTransferLoaded();
};

window.setTransferFilter = function (filter) {
  state.transferFilter = filter || "all";
  render();
};

window.setTransferSearch = function (val) {
  state.transferSearch = String(val || "");
  render();
  const el = document.getElementById("transferSearchInput");
  if (el) {
    el.focus();
    const len = el.value.length;
    try { el.setSelectionRange(len, len); } catch (e) {}
  }
};

window.openTransferEntryDetail = function (uid) {
  const entry = (window.__lastTransferEntries || []).find((x) => String(x.uid) === String(uid));
  if (!entry) return toast("Data pembayaran tidak ditemukan", true);

  const badgeClass = entry.channel === "edc" ? "warn" : (entry.channel === "qris_barcode" ? "ok" : "");
  const timeStr = transferTimeWibLabel(entry.timeMs);
  const dateStr = entry.dateKey ? formatIndoDateLong(entry.dateKey) : "-";
  const orderHtml = entry.orderId
    ? `<div class="row" style="justify-content:space-between;align-items:center;margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--surface-inset,#f8fafc);border:1px solid var(--line,#e2e8f0)">
        <div style="min-width:0">
          <div class="tiny">Order ID QRIS</div>
          <div style="font-family:monospace;font-size:12px;font-weight:800;word-break:break-all">${esc(entry.orderId)}</div>
        </div>
        <button class="btn" style="min-height:32px;padding:4px 10px;font-size:11px" onclick="copyTextValue('${esc(entry.orderId)}','Order ID disalin')"><i class="fas fa-copy"></i> Salin</button>
      </div>`
    : "";

  const body = `
    <div class="card pad mb" style="box-shadow:none">
      <div class="row" style="justify-content:space-between;align-items:center">
        <span class="chip ${badgeClass}">${esc(entry.channelLabel)}</span>
        <span class="chip ok">${esc(entry.status)}</span>
      </div>
      <div class="amt num" style="font-size:24px;color:var(--primary);margin-top:10px">${rp(entry.amount)}</div>
      <div class="meta" style="margin-top:6px"><i class="fas fa-user"></i> ${esc(entry.cashierName)} (@${esc(entry.username || "-")})</div>
      <div class="meta" style="margin-top:3px"><i class="fas fa-clock"></i> ${esc(dateStr)} &bull; ${esc(timeStr)} WIB</div>
      ${orderHtml}
    </div>
    <div class="card pad" style="box-shadow:none">
      <div class="tiny" style="margin-bottom:6px">Keterangan / Produk</div>
      ${entry.txRaw ? adminLiteProductDetailHtml(entry.note || "Transaksi") : `<div style="font-size:13px;font-weight:700;color:var(--text-main)">${esc(entry.note || "-")}</div>`}
    </div>
  `;

  const footer = entry.txRaw
    ? `<div class="grid2" style="gap:8px">
        <button class="btn green" onclick="closeDynamicSheet('transferDetailModal');printReceiptFromTx('${esc(entry.txId)}')"><i class="fas fa-print"></i> Cetak Struk</button>
        <button class="btn" onclick="closeDynamicSheet('transferDetailModal')"><i class="fas fa-arrow-left"></i> Tutup</button>
      </div>`
    : `<button class="btn full" onclick="closeDynamicSheet('transferDetailModal')"><i class="fas fa-arrow-left"></i> Tutup</button>`;

  openDynamicSheet("transferDetailModal", "Detail Pembayaran Transfer", entry.channelLabel + " - " + timeStr + " WIB", body, footer);
};

window.copyTextValue = async function (text, successMsg = "Disalin") {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(String(text || ""));
    } else {
      const ta = document.createElement("textarea");
      ta.value = String(text || "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    toast(successMsg);
  } catch (e) {
    toast("Gagal menyalin", true);
  }
};

function renderTransferPage() {
  const mode = state.transferViewMode === "month" ? "month" : "date";
  const dk = String(state.transferDate || dateKey()).slice(0, 10);
  const mk = String(state.transferSelectedMonth || monthKey()).slice(0, 7);
  const isToday = dk === dateKey();
  const isCurrentMonth = mk === monthKey();

  const entries = buildTransferEntries();
  window.__lastTransferEntries = entries;

  const qrisBarcodeRows = entries.filter((e) => e.channel === "qris_barcode");
  const edcRows = entries.filter((e) => e.channel === "edc");
  const otherRows = entries.filter((e) => e.channel === "qris_other");

  const totalAll = entries.reduce((s, e) => s + Number(e.amount || 0), 0);
  const totalQrisBarcode = qrisBarcodeRows.reduce((s, e) => s + Number(e.amount || 0), 0);
  const totalEdc = edcRows.reduce((s, e) => s + Number(e.amount || 0), 0);
  const totalOther = otherRows.reduce((s, e) => s + Number(e.amount || 0), 0);

  const filter = state.transferFilter || "all";
  const search = String(state.transferSearch || "").trim().toLowerCase();

  const visibleEntries = entries.filter((e) => {
    if (filter !== "all" && e.channel !== filter) return false;
    if (search) {
      const hay = [
        e.cashierName,
        e.username,
        e.note,
        e.orderId,
        e.channelLabel,
        String(e.amount),
      ].join(" ").toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const isLoaded = mode === "month"
    ? Boolean(state.transferQrisMonthLoaded?.[mk] && state.trxMonthLoaded?.[mk])
    : Boolean(state.transferQrisDateLoaded?.[dk] && state.trxDateLoaded?.[dk]);

  const navHtml = mode === "month"
    ? `<div class="trx-nav-bar">
        <button class="trx-nav-btn" onclick="shiftTransferMonth(-1)" title="Bulan Sebelumnya"><i class="fas fa-chevron-left"></i></button>
        <div style="display:flex;align-items:center;gap:6px">
          <input type="month" class="input" style="flex:1;height:40px;min-height:40px;font-size:13px;font-weight:700;text-align:center;padding:4px 8px;border-radius:11px" value="${esc(mk)}" onchange="changeTransferMonth(this.value)">
          ${isCurrentMonth ? "" : '<button class="btn" style="min-height:40px;padding:0 10px;font-size:11px;font-weight:700;border-radius:10px;white-space:nowrap" onclick="setTransferMonthCurrent()">Bulan Ini</button>'}
        </div>
        <button class="trx-nav-btn" onclick="shiftTransferMonth(1)" title="Bulan Berikutnya"><i class="fas fa-chevron-right"></i></button>
      </div>
      <div style="text-align:center;font-size:13px;font-weight:750;color:var(--text-main);margin:-4px 0 10px">
        ${esc(formatIndoMonthYear(mk))}${isCurrentMonth ? ' <span class="chip" style="font-size:10px;padding:2px 7px;background:var(--primary-soft);color:var(--primary);margin-left:4px">Bulan Ini</span>' : ''}
      </div>`
    : `<div class="trx-nav-bar">
        <button class="trx-nav-btn" onclick="shiftTransferDate(-1)" title="Hari Sebelumnya"><i class="fas fa-chevron-left"></i></button>
        <div style="display:flex;align-items:center;gap:6px">
          <input type="date" class="input" style="flex:1;height:40px;min-height:40px;font-size:13px;font-weight:700;text-align:center;padding:4px 8px;border-radius:11px" value="${esc(dk)}" onchange="changeTransferDate(this.value)">
          ${isToday ? "" : '<button class="btn" style="min-height:40px;padding:0 10px;font-size:11px;font-weight:700;border-radius:10px;white-space:nowrap" onclick="setTransferDateToday()">Hari Ini</button>'}
        </div>
        <button class="trx-nav-btn" onclick="shiftTransferDate(1)" title="Hari Berikutnya"><i class="fas fa-chevron-right"></i></button>
      </div>
      <div style="text-align:center;font-size:13px;font-weight:750;color:var(--text-main);margin:-4px 0 10px">
        ${esc(formatIndoDateLong(dk))}${isToday ? ' <span class="chip" style="font-size:10px;padding:2px 7px;background:var(--primary-soft);color:var(--primary);margin-left:4px">Hari Ini</span>' : ''}
      </div>`;

  const filterChips = [
    ["all", `Semua (${entries.length})`],
    ["qris_barcode", `QRIS Barcode (${qrisBarcodeRows.length})`],
    ["edc", `EDC / Transfer (${edcRows.length})`],
    ...(otherRows.length ? [["qris_other", `QRIS Kasir (${otherRows.length})`]] : []),
  ].map(([k, label]) =>
    `<button class="online-filter ${filter === k ? "active" : ""}" onclick="setTransferFilter('${k}')">${label}</button>`
  ).join("");

  const listHtml = state.transferLoading && !isLoaded
    ? `<div class="card pad mb" style="text-align:center;padding:34px 16px;border-radius:16px">
        <i class="fas fa-circle-notch fa-spin" style="font-size:26px;color:var(--primary);margin-bottom:8px"></i>
        <div style="font-size:13.5px;font-weight:750;color:var(--text-main)">Memuat data QRIS & EDC...</div>
      </div>`
    : (visibleEntries.length
      ? `<div class="list">${visibleEntries.map((e) => {
          const isEdc = e.channel === "edc";
          const isQrisBarcode = e.channel === "qris_barcode";
          const icoBg = "#ffffff";
          const icoColor = isEdc ? "#ea580c" : (isQrisBarcode ? "#0284c7" : "#059669");
          const icoName = isEdc ? "fa-credit-card" : (isQrisBarcode ? "fa-qrcode" : "fa-money-bill-transfer");
          const chipCls = isEdc ? "warn" : "ok";
          const dateBadge = mode === "month" && e.dateKey ? `${formatIndoDateShort(e.dateKey)} &bull; ` : "";
          return `<div class="item" onclick="openTransferEntryDetail('${esc(e.uid)}')" style="cursor:pointer;align-items:center;padding:12px 14px">
            <div class="ico" style="width:40px;height:40px;flex:0 0 40px;border-radius:12px;background:${icoBg};color:${icoColor}"><i class="fas ${icoName}"></i></div>
            <div class="grow" style="min-width:0">
              <div class="name" style="font-size:13.5px">${esc(e.cashierName)}</div>
              <div class="meta" style="font-size:11px;margin-top:2px">${dateBadge}${esc(transferTimeWibLabel(e.timeMs))} WIB &bull; ${esc(e.note)}</div>
              <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:5px;align-items:center">
                <span class="chip ${chipCls}" style="padding:2px 7px;font-size:9.5px;text-transform:none;letter-spacing:0">${esc(e.channelLabel)}</span>
                ${e.orderId ? `<span class="chip" style="padding:2px 7px;font-size:9px;font-family:monospace;text-transform:none;letter-spacing:0">${esc(e.orderId)}</span>` : ""}
              </div>
            </div>
            <div class="right" style="text-align:right;flex-shrink:0">
              <div class="amt num" style="font-size:14px;color:var(--primary)">${rp(e.amount)}</div>
              <div class="meta" style="font-size:10px;color:#059669;font-weight:800;margin-top:3px"><i class="fas fa-circle-check"></i> ${esc(e.status)}</div>
            </div>
          </div>`;
        }).join("")}</div>`
      : `<div class="empty">Belum ada pembayaran QRIS Barcode atau EDC pada periode ini.</div>`);

  return `
    <div class="wrap">
      <div class="top">
        <div class="brand" style="display:flex;align-items:center;gap:10px">
          <button class="btn icon" onclick="go('home')" title="Kembali" style="border-radius:12px"><i class="fas fa-arrow-left"></i></button>
          <div>
            <h1>Transfer</h1>
            <div class="sub">Data pembayaran QRIS Barcode & EDC berhasil</div>
          </div>
        </div>
        <div class="row">
          <button class="btn icon" onclick="loadTransferData(true)" title="Muat ulang data Transfer"><i class="fas fa-rotate ${state.transferLoading ? "fa-spin" : ""}"></i></button>
        </div>
      </div>

      <div class="trx-mode-toggle mb">
        <button class="trx-mode-btn ${mode === "date" ? "active" : ""}" onclick="setTransferViewMode('date')"><i class="fas fa-calendar-day"></i> Per Tanggal</button>
        <button class="trx-mode-btn ${mode === "month" ? "active" : ""}" onclick="setTransferViewMode('month')"><i class="fas fa-calendar-alt"></i> Per Bulan</button>
      </div>

      ${navHtml}

      ${state.transferError ? `<div class="card pad mb" style="border-color:rgba(239,68,68,.3);color:var(--danger)"><b>Error:</b> ${esc(state.transferError)}</div>` : ""}

      <div class="card pad mb">
        <div class="row" style="justify-content:space-between;align-items:flex-start">
          <div>
            <div class="tiny">Total Masuk Non-Cash</div>
            <div class="amt num" style="font-size:22px;color:var(--primary);margin-top:3px">${rp(totalAll)}</div>
          </div>
          <span class="chip ok">${entries.length} transaksi</span>
        </div>
        <div class="sep"></div>
        <div class="${otherRows.length ? "grid3" : "grid2"}" style="gap:8px">
          <div>
            <div class="tiny">QRIS Barcode</div>
            <div class="amt num" style="font-size:13.5px;color:#0284c7">${rp(totalQrisBarcode)}</div>
            <div class="meta">${qrisBarcodeRows.length} trx</div>
          </div>
          <div>
            <div class="tiny">EDC / Transfer</div>
            <div class="amt num" style="font-size:13.5px;color:#ea580c">${rp(totalEdc)}</div>
            <div class="meta">${edcRows.length} trx</div>
          </div>
          ${otherRows.length ? `<div>
            <div class="tiny">QRIS Kasir</div>
            <div class="amt num" style="font-size:13.5px;color:#059669">${rp(totalOther)}</div>
            <div class="meta">${otherRows.length} trx</div>
          </div>` : ""}
        </div>
      </div>

      <div class="online-filter-row" style="margin-bottom:10px">${filterChips}</div>

      <div class="mb" style="position:relative">
        <i class="fas fa-search" style="position:absolute;left:14px;top:14px;color:var(--muted)"></i>
        <input id="transferSearchInput" type="text" class="input" style="margin:0;padding-left:38px !important" placeholder="Cari kasir, Order ID QRIS, nominal..." value="${esc(state.transferSearch || "")}" oninput="setTransferSearch(this.value)">
      </div>

      ${listHtml}
    </div>
  `;
}
window.renderTransferPage = renderTransferPage;




  function openMousePad() {
    try{window.closeSamdexIrTvModal&&window.closeSamdexIrTvModal()}catch(e){}
    var ip = "192.168.11.143";
    try { ip = localStorage.getItem("samdex_mouse_ip") || ip; } catch (e) {}
    var w = document.createElement("div");
    w.id = "samdexMouseModal";
    w.style.cssText = "position:fixed;inset:0;z-index:100000;background:#0b1220;color:#fff;display:flex;flex-direction:column;font-family:sans-serif";
    w.innerHTML =
      '<div style="display:flex;gap:8px;align-items:center;padding:12px">' +
        '<b style="flex:1">🖱️ Mouse STB</b>' +
        '<span id="smStatus" style="color:#94a3b8;font-size:13px">mencari STB…</span><input id="smIp" type="hidden" value="' + ip + '">' +
        '<button id="smClose" style="padding:8px 14px;border:0;border-radius:8px;background:#334155;color:#fff">Tutup</button></div>' +
      '<div id="smPad" style="flex:1;margin:0 12px;border:2px dashed #334155;border-radius:20px;display:flex;align-items:center;justify-content:center;color:#94a3b8;touch-action:none;text-align:center">Geser jari di sini<br>tap = klik, dua jari tap = klik kanan<br>dua jari geser = scroll</div>' +
      '<div style="display:flex;gap:10px;padding:12px">' +
        '<button id="smL" style="flex:1;padding:18px;border:0;border-radius:14px;background:#1e293b;color:#fff">Klik Kiri</button>' +
        '<button id="smR" style="flex:1;padding:18px;border:0;border-radius:14px;background:#1e293b;color:#fff">Klik Kanan</button>' +
        '<button id="smEsc" style="flex:1;padding:18px;border:0;border-radius:14px;background:#1e293b;color:#fff">Esc</button></div>';
    document.body.appendChild(w);
    var mouseHost = ip;
    function setHost(h) { mouseHost = h; document.getElementById("smIp").value = h;
      try { localStorage.setItem("samdex_mouse_ip", h); } catch (e) {}
      var st = document.getElementById("smStatus"); if (st) st.textContent = "STB ketemu ✓"; }
    function probe(h, ms) { return new Promise(function (res) {
      var c = new AbortController(); var t = setTimeout(function () { c.abort(); res(null); }, ms || 900);
      fetch("http://" + h + ":8791/ping", { signal: c.signal, mode: "no-cors" })
        .then(function () { clearTimeout(t); res(h); })
        .catch(function () { clearTimeout(t); res(null); }); }); }
    (async function findStb() {
      var quick = [ip, "samdex.local"];
      for (var i = 0; i < quick.length; i++) { var f = await probe(quick[i], 600); if (f) { setHost(f); return; } }
      var subs = ["192.168.11.", "192.168.0.", "192.168.1.", "192.168.43.", "192.168.100."];
      var m = ip.match(/^(\d+\.\d+\.\d+\.)/); if (m && subs.indexOf(m[1]) < 0) subs.unshift(m[1]);
      for (var s = 0; s < subs.length; s++) {
        for (var start = 2; start < 255; start += 253) {
          var batch = []; for (var n = start; n < Math.min(start + 253, 255); n++) batch.push(probe(subs[s] + n, 450));
          var rs = await Promise.all(batch); var hit = rs.filter(Boolean)[0];
          if (hit) { setHost(hit); return; }
        }
      }
      var st = document.getElementById("smStatus"); if (st) st.textContent = "STB tidak ketemu, cek WiFi sama";
    })();
    function send(o) {
      fetch("http://" + mouseHost + ":8791/api", { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(o) }).catch(function () {});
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

window.openSamdexMousePad = openMousePad;

