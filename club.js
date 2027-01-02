import { getApp, initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword as signIn, createUserWithEmailAndPassword as signUp, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, get, set, update, push, remove, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const SHOP = 'ps7q2m9k4x8w1d5n6b3v';
let app, auth, db, box, role, on = false;
const R = p => ref(db, `club/${SHOP}/${p}`);
const val = async r => (await get(r)).val();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const en = s => String(s).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const $ = id => box.querySelector('#' + id);
const hm = t => new Date(t).toLocaleString('ar-EG', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
const wa = (p, text) => window.open(`https://wa.me/2${p}?text=${encodeURIComponent(text)}`, '_blank');
const fail = e => alert(/invalid-credential|wrong|not-found/.test(e.code) ? 'البيانات غلط' : /already/.test(e.code) ? 'الرقم أو اليوزر مسجل قبل كده' : /weak/.test(e.code) ? 'الباسورد 6 حروف على الأقل' : 'حصلت مشكلة: ' + (e.code || e.message));
const acts = {};
const draw = html => { box.innerHTML = `<div class="cw">${html}</div>`; };

function screen() {
  box = document.createElement('div'); box.className = 'club'; document.body.append(box);
  box.onclick = e => { const b = e.target.closest('[data-c]'); if (b) Promise.resolve(acts[b.dataset.c](b.dataset.i, b.dataset.u)).catch(fail); };
  document.head.insertAdjacentHTML('beforeend', `<style>.club{position:fixed;inset:0;z-index:90;overflow:auto;background:radial-gradient(circle at 30% 0,#2a2410,#0b0b0c 55%);color:#f5f2ea;direction:rtl}.cw{max-width:480px;margin:auto;padding:18px}.club .k{background:#151517;border:1px solid #d4af3744;border-radius:18px;padding:14px;margin:10px 0;box-shadow:0 0 18px #d4af3722}.club input,.club select{width:100%;box-sizing:border-box;margin:5px 0;padding:12px;border-radius:12px;border:1px solid #333;background:#0f0f10;color:#fff;font:inherit}.club button,.cfab{border:0;border-radius:99px;padding:11px 16px;margin:4px;background:#d4af37;color:#16130a;font:inherit;font-weight:700}.cfab{position:fixed;left:12px;top:12px;z-index:80;box-shadow:0 0 18px #d4af37}</style>`);
}

function loginScreen() {
  draw(`<h2>ABU AL-KHAIR</h2><div class="k"><b>دخول</b><input id="u" placeholder="رقم الموبايل (أو يوزر العامل)"><input id="p" type="password" placeholder="الباسورد"><button data-c="in">دخول</button></div>
  <div class="k"><b>زبون جديد</b><input id="n" placeholder="الاسم"><input id="m" inputmode="tel" placeholder="موبايل 01xxxxxxxxx"><input id="w" type="password" placeholder="باسورد جديد"><button data-c="up">إنشاء حساب</button></div>`);
}
const mail = u => /^01\d{9}$/.test(en(u)) ? en(u) + '@c.abk' : u.trim().toLowerCase() + '@staff.abk';
acts.in = async () => { await signIn(auth, mail($('u').value), $('p').value); location.reload(); };
acts.up = async () => {
  const name = $('n').value.trim(), phone = en($('m').value);
  if (!name || !/^01[0125]\d{8}$/.test(phone)) return alert('اكتب الاسم ورقم موبايل صحيح');
  const { user } = await signUp(auth, phone + '@c.abk', $('w').value);
  await update(R('customers/' + user.uid), { name, phone }); location.reload();
};
acts.out = async () => { await signOut(auth); location.hash = ''; location.reload(); };

function customer(uid) {
  let me = {}, devs = [], mine = {};
  const show = () => {
    if (box.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return;
    if (!me.verified) return draw(`<div class="k"><b>تأكيد الرقم ${esc(me.phone)}</b><p>المحل هيبعتلك كود على واتساب. لو اتأخر كلمهم.</p><input id="code" inputmode="numeric" placeholder="الكود"><button data-c="verify">تأكيد</button></div><button data-c="out">خروج</button>`);
    draw(`<h3>أهلاً ${esc(me.name)}</h3><div class="k">نقطك: <b>${+me.points || 0}</b> (كل 10 نقط = 10 جنيه خصم)</div>
    ${devs.map(d => `<div class="k"><b>${esc(d.name)}</b> ${esc(d.type)}<br>${!d.busy ? '🟢 فاضي' : d.end ? (d.end > Date.now() ? '🔴 هيفضى ' + hm(d.end) : '🔴 وقته خلص ولسه مشغول') : '🔴 مشغول (وقت مفتوح)'}</div>`).join('') || '<div class="k">حالة الأجهزة لسه ماظهرتش</div>'}
    <div class="k"><b>احجز</b><select id="dev">${devs.map(d => `<option>${esc(d.name)}</option>`).join('')}</select><input id="at" type="datetime-local"><button data-c="book">احجز</button></div>
    ${Object.values(mine).map(b => `<div class="k">${esc(b.dev)} · ${hm(b.at)} · ${b.status === 'ok' ? '✅ متأكد' : b.status === 'no' ? '❌ مرفوض' : '⏳ مستني المحل'}</div>`).join('')}<button data-c="out">خروج</button>`);
  };
  const watch = (p, f) => onValue(R(p), s => { f(s.val()); show(); });
  watch('customers/' + uid, v => me = v || {}); watch('public', v => devs = v || []); watch('bookings/' + uid, v => mine = v || {});
  acts.verify = async () => { try { await update(R('customers/' + uid), { entered: en($('code').value), verified: true }); document.activeElement.blur(); show(); } catch { alert('الكود غلط'); } };
  acts.book = async () => {
    const at = new Date($('at').value).getTime();
    if (!(at > Date.now()) || !$('dev').value) return alert('اختار جهاز ووقت جاي');
    await set(push(R('bookings/' + uid)), { dev: $('dev').value, at, name: me.name, phone: me.phone, status: 'new' });
    document.activeElement.blur(); alert('اتبعت الحجز');
  };
}

function staff() {
  let cus = {}, books = {};
  onValue(ref(db, `shops/${SHOP}/devices`), s => set(R('public'), Object.values(s.val() || {}).map(d => {
    const x = d.session; return { name: d.name || '', type: d.type || '', busy: !!x, end: x && x.fixed ? x.start + x.booked : 0 };
  })));
  const fab = document.createElement('button'); fab.className = 'cfab'; document.body.append(fab); box.hidden = true;
  const list = () => Object.entries(books).flatMap(([u, o]) => Object.entries(o).map(([i, b]) => ({ ...b, u, i }))).filter(b => b.at > Date.now() - 36e5).sort((a, b) => a.at - b.at);
  const show = () => {
    const n = list().filter(b => b.status === 'new').length + Object.values(cus).filter(c => !c.verified).length;
    fab.textContent = 'الحجوزات' + (n ? ` (${n})` : '');
    if (box.hidden || /INPUT/.test(document.activeElement?.tagName)) return;
    draw(`<button data-c="close">رجوع للمحل</button><button data-c="out">خروج</button><h3>الحجوزات</h3>
    ${list().map(b => `<div class="k"><b>${esc(b.name)}</b> ${esc(b.phone)}<br>${esc(b.dev)} · ${hm(b.at)} · ${esc({ ok: 'متأكد', no: 'مرفوض' }[b.status] || 'جديد')}<br><button data-c="ok" data-u="${esc(b.u)}" data-i="${esc(b.i)}">قبول</button><button data-c="no" data-u="${esc(b.u)}" data-i="${esc(b.i)}">رفض</button></div>`).join('') || '<div class="k">مفيش حجوزات</div>'}
    <h3>الزباين</h3>${Object.entries(cus).map(([u, c]) => `<div class="k"><b>${esc(c.name)}</b> ${esc(c.phone)} · نقط ${+c.points || 0}<br>${c.verified ? `<button data-c="add" data-i="${esc(u)}">دفع لعب</button><button data-c="use" data-i="${esc(u)}">خصم 10 نقط</button>` : `<button data-c="send" data-i="${esc(u)}">ابعت الكود واتساب</button>`}</div>`).join('')}
    ${role === 'master' ? `<div class="k"><b>حساب عامل</b><input id="wu" placeholder="يوزر بالإنجليزي"><input id="wp" placeholder="باسورد"><button data-c="worker">إضافة</button></div><div class="k">شاشة الدخول: <b>${on ? 'شغالة' : 'مقفولة'}</b> <button data-c="gate">${on ? 'وقفها' : 'شغلها'}</button></div>` : ''}`);
  };
  onValue(R('customers'), s => { cus = s.val() || {}; show(); }); onValue(R('bookings'), s => { books = s.val() || {}; show(); });
  fab.onclick = () => { box.hidden = false; show(); };
  acts.close = () => { box.hidden = true; };
  const mark = status => (i, u) => { update(R(`bookings/${u}/${i}`), { status }); const b = books[u][i]; wa(b.phone, `حجزك ${b.dev} ${hm(b.at)} ${status === 'ok' ? 'اتأكد' : 'مش متاح، اختار وقت تاني'}`); };
  acts.ok = mark('ok'); acts.no = mark('no');
  acts.send = async u => {
    const code = String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
    const w = window.open('', '_blank'); await set(R('codes/' + u), code);
    w.location = `https://wa.me/2${encodeURIComponent(cus[u].phone)}?text=${encodeURIComponent('كود التأكيد: ' + code)}`;
  };
  const points = (u, d) => { const p = (+cus[u].points || 0) + d; if (p < 0) return alert('النقط مش كفاية'); return update(R('customers/' + u), { points: p }); };
  acts.add = u => { const a = +en(prompt('دفع كام جنيه؟') || ''); if (a > 0) return points(u, Math.floor(a / 10)); };
  acts.use = u => { if (confirm('تخصم 10 نقط مقابل 10 جنيه؟')) return points(u, -10); };
  acts.worker = async () => {
    const name = $('wu').value.trim(), second = initializeApp(app.options, 'w' + Date.now());
    if (!/^[a-z0-9_]{3,}$/i.test(name)) return alert('يوزر إنجليزي 3 حروف على الأقل');
    const { user } = await signUp(getAuth(second), mail(name), $('wp').value);
    await signOut(getAuth(second)); await set(R('roles/' + user.uid), 'worker'); alert('اتعمل الحساب');
  };
  acts.gate = async () => { if (!confirm(on ? 'توقف شاشة الدخول؟' : 'تشغل شاشة الدخول؟ أي حد من غير حساب مش هيدخل')) return; await set(R('on'), !on); on = !on; document.activeElement.blur(); show(); };
}

const late = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 8000))]);
const step = text => { const el = document.querySelector('#app .card'); if (el) el.textContent = text; };
const stuck = () => { step('الاتصال بطيء أو فيه مشكلة. اقفل الصفحة وافتحها تاني، ولو فضلت ابعت سكرين شوت.'); return new Promise(() => {}); };
export async function gate() {
  app = getApp(); auth = getAuth(app); db = getDatabase(app);
  step('بتأكد من الدخول (1)...');
  try { await late(auth.authStateReady()); } catch {}
  step('بتأكد من الدخول (2)...');
  try {   // طلب مباشر بمهلة، عشان مايعلقش الموقع
    const r = await late(fetch(`${app.options.databaseURL}/club/${SHOP}/on.json`, { cache: 'no-store' }));
    if (!r.ok) return;   // الصلاحيات لسه ماتنشرتش: الموقع زي ما هو
    on = (await late(r.json())) === true;
  } catch { return; }
  const u = auth.currentUser;
  if (!u) { if (!on && location.hash !== '#club') return; screen(); loginScreen(); return new Promise(() => {}); }
  step('بتأكد من الدخول (3)...');
  try { role = await late(val(R('roles/' + u.uid))); } catch { return stuck(); }
  screen();
  if (role) return staff();
  customer(u.uid); return new Promise(() => {});
}
