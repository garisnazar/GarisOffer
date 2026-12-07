<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>GarisOffer</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
  :root{
    --bg:var(--tg-theme-bg-color,#17212b);
    --card:var(--tg-theme-secondary-bg-color,#232e3c);
    --text:var(--tg-theme-text-color,#fff);
    --hint:var(--tg-theme-hint-color,#7d8b99);
    --btn:var(--tg-theme-button-color,#2aabee);
    --btn-txt:var(--tg-theme-button-text-color,#fff);
    --accent:#4fae4e;
  }
  body{
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
    background:var(--bg);color:var(--text);min-height:100vh;
    padding:16px 16px 100px;font-size:15px;
    transition:background .2s,color .2s;
  }
  .header{display:flex;align-items:center;gap:12px;margin-bottom:20px}
  .logo{
    width:48px;height:48px;border-radius:14px;
    background:linear-gradient(135deg,#2aabee,#229ed9);
    display:flex;align-items:center;justify-content:center;font-size:24px;
    box-shadow:0 4px 16px rgba(42,171,238,.4);
  }
  .header h1{font-size:20px;font-weight:700;letter-spacing:.3px}
  .header p{font-size:12px;color:var(--hint);margin-top:2px}
  .card{
    background:var(--card);border-radius:16px;padding:16px;margin-bottom:12px;
    animation:fadeUp .25s ease both;
  }
  @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  .card-title{font-size:13px;color:var(--hint);text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px;font-weight:600}
  .menu-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .tile{
    background:var(--card);border-radius:16px;padding:18px 12px;
    display:flex;flex-direction:column;align-items:center;justify-content:center;
    text-align:center;cursor:pointer;transition:transform .1s,background .15s;
    border:1px solid transparent;
  }
  .tile:active{transform:scale(.96);background:var(--bg)}
  .tile .icon{font-size:28px;margin-bottom:8px}
  .tile .title{font-size:13px;font-weight:600}
  .tile .sub{font-size:11px;color:var(--hint);margin-top:2px}
  .row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.06)}
  .row:last-child{border-bottom:none}
  .row .k{color:var(--hint);font-size:13px}
  .row .v{font-weight:600;font-size:13px;font-family:monospace}
  .ok{color:var(--accent)}
  .bad{color:#e05252}
  .btn{
    width:100%;padding:14px;border-radius:12px;border:none;
    background:var(--btn);color:var(--btn-txt);
    font-size:15px;font-weight:600;cursor:pointer;margin-top:8px;
    transition:opacity .15s,transform .1s;
  }
  .btn:active{transform:scale(.98);opacity:.85}
  .btn:disabled{opacity:.5;pointer-events:none}
  .btn.ghost{background:transparent;border:1px solid var(--hint);color:var(--text)}
  .btn.danger{background:#e05252}
  input,textarea,select{
    width:100%;padding:12px;border-radius:10px;border:1px solid rgba(255,255,255,.1);
    background:var(--bg);color:var(--text);font-size:14px;font-family:inherit;
    margin-top:6px;outline:none;transition:border .15s;
  }
  input:focus,textarea:focus,select:focus{border-color:var(--btn)}
  label{font-size:12px;color:var(--hint);font-weight:500;display:block;margin-top:12px}
  .row-flex{display:flex;gap:8px;align-items:center}
  .back-btn{
    display:inline-flex;align-items:center;gap:6px;
    background:transparent;border:none;color:var(--btn);
    font-size:14px;font-weight:600;padding:8px 0;cursor:pointer;margin-bottom:8px;
  }
  .toast{
    position:fixed;left:50%;bottom:24px;transform:translate(-50%,20px);
    background:var(--card);color:var(--text);padding:12px 20px;border-radius:12px;
    font-size:14px;opacity:0;transition:opacity .25s,transform .25s;
    box-shadow:0 8px 32px rgba(0,0,0,.4);max-width:90%;text-align:center;z-index:100;
    pointer-events:none;
  }
  .toast.show{opacity:1;transform:translate(-50%,0)}
  .toast.ok{border-left:3px solid var(--accent)}
  .toast.err{border-left:3px solid #e05252}
  .spinner{
    width:32px;height:32px;border:3px solid rgba(255,255,255,.15);
    border-top-color:var(--btn);border-radius:50%;
    animation:spin .8s linear infinite;margin:60px auto;
  }
  @keyframes spin{to{transform:rotate(360deg)}}
  .empty{text-align:center;padding:40px 20px;color:var(--hint);font-size:14px}
  .copy-box{
    background:var(--bg);border-radius:10px;padding:12px;
    font-family:monospace;font-size:12px;word-break:break-all;
    color:var(--hint);margin-top:10px;user-select:all;
  }
  .langs{display:flex;gap:6px;margin-top:6px}
  .langs button{
    flex:1;padding:8px;border-radius:8px;border:1px solid rgba(255,255,255,.1);
    background:transparent;color:var(--text);font-size:13px;cursor:pointer;
    transition:all .15s;font-family:inherit;
  }
  .langs button.active{background:var(--btn);border-color:var(--btn);color:var(--btn-txt)}
</style>
</head>
<body>
<div class="header">
  <div class="logo">🎁</div>
  <div>
    <h1>GarisOffer</h1>
    <p id="hdr-user">Загрузка…</p>
  </div>
</div>
<main id="app"><div class="spinner"></div></main>
<div id="toast" class="toast"></div>

<script>
// ============ КОНФИГ ============
const API_URL = "https://YOUR-WORKER.workers.dev"; // ← ЗАМЕНИ
// ================================

const tg = window.Telegram.WebApp;
tg.ready(); tg.expand();
tg.setHeaderColor?.("secondary_bg_color");
tg.setBackgroundColor?.("bg_color");

let USER = null;
let STATE = { screen: "main" };

const $app = document.getElementById("app");
const $hdr = document.getElementById("hdr-user");
const $toast = document.getElementById("toast");

function toast(msg, type = "ok") {
  $toast.textContent = msg;
  $toast.className = "toast show " + type;
  clearTimeout($toast._t);
  $toast._t = setTimeout(() => ($toast.className = "toast " + type), 2500);
}

async function api(path, payload = {}) {
  const res = await fetch(API_URL + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ initData: tg.initData, ...payload }),
  });
  const data = await res.json().catch(() => ({ ok: false, error: "network" }));
  if (!data.ok) throw new Error(data.error || "Ошибка");
  return data;
}

function backBtn(to = "main", label = "← Назад") {
  return `<button class="back-btn" onclick="navigate('${to}')">${label}</button>`;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function navigate(screen) {
  STATE.screen = screen;
  render();
}

// ======================= SCREENS =======================
async function init() {
  try {
    const data = await api("/api/auth");
    USER = data;
    $hdr.textContent = `${data.user.first_name || ""} @${data.user.username || "—"}`.trim();
    render();
  } catch (e) {
    $app.innerHTML = `<div class="empty">⚠️ Не удалось авторизоваться<br><small>${esc(e.message)}</small></div>`;
  }
}

async function render() {
  const s = STATE.screen;
  if (s === "main") return renderMain();
  if (s === "profile") return renderProfile();
  if (s === "offer") return renderOffer();
  if (s === "stats") return renderStats();
  if (s === "users") return renderUsers();
  if (s === "ads") return renderAds();
}

function renderMain() {
  if (!USER.hasAccess) {
    $app.innerHTML = `
      <div class="card">
        <div class="card-title">Доступ закрыт</div>
        <p style="font-size:14px;line-height:1.5">🔒 У вас нет доступа к созданию офферов.<br>
        Чтобы получить — напишите <b>@gwrex</b>.</p>
      </div>
      <div class="menu-grid">
        <div class="tile" onclick="navigate('profile')">
          <div class="icon">👤</div><div class="title">Профиль</div>
        </div>
      </div>`;
    return;
  }

  const adminTiles = USER.isAdmin ? `
    <div class="card" style="margin-top:16px">
      <div class="card-title">Админ</div>
      <div class="menu-grid">
        <div class="tile" onclick="navigate('stats')">
          <div class="icon">📊</div><div class="title">Статистика</div>
        </div>
        <div class="tile" onclick="navigate('users')">
          <div class="icon">🔑</div><div class="title">Доступ</div>
        </div>
        <div class="tile" onclick="navigate('ads')" style="grid-column:span 2">
          <div class="icon">📢</div><div class="title">Рассылка</div>
        </div>
      </div>
    </div>` : "";

  $app.innerHTML = `
    <div class="card">
      <div class="card-title">Добро пожаловать 👋</div>
      <p style="font-size:14px;line-height:1.5">Создавайте офферы в удобном интерфейсе<br>или отправляйте в чате: <code>@garisoffer_bot …</code></p>
    </div>
    <div class="menu-grid">
      <div class="tile" onclick="navigate('offer')" style="grid-column:span 2;background:linear-gradient(135deg,#2aabee,#229ed9)">
        <div class="icon">✨</div>
        <div class="title" style="font-size:15px">Создать оффер</div>
        <div class="sub" style="color:rgba(255,255,255,.8)">Быстро и удобно</div>
      </div>
      <div class="tile" onclick="navigate('profile')">
        <div class="icon">👤</div><div class="title">Профиль</div>
      </div>
      <div class="tile" onclick="tg.close()">
        <div class="icon">✖️</div><div class="title">Закрыть</div>
      </div>
    </div>
    ${adminTiles}`;
}

function renderProfile() {
  const u = USER.user;
  $app.innerHTML = `
    ${backBtn()}
    <div class="card">
      <div class="card-title">Профиль</div>
      <div class="row"><span class="k">ID</span><span class="v">${u.id}</span></div>
      <div class="row"><span class="k">Имя</span><span class="v">${esc([u.first_name, u.last_name].filter(Boolean).join(" ")) || "—"}</span></div>
      <div class="row"><span class="k">Username</span><span class="v">${u.username ? "@" + esc(u.username) : "—"}</span></div>
      <div class="row"><span class="k">Доступ</span><span class="v ${USER.hasAccess ? "ok" : "bad"}">${USER.hasAccess ? "✅ есть" : "❌ нет"}</span></div>
      <div class="row"><span class="k">Админ</span><span class="v ${USER.isAdmin ? "ok" : ""}">${USER.isAdmin ? "✅ да" : "—"}</span></div>
    </div>`;
}

// ---------------- СОЗДАНИЕ ОФФЕРА ----------------
function renderOffer() {
  $app.innerHTML = `
    ${backBtn()}
    <div class="card">
      <div class="card-title">Новый оффер</div>

      <label>Ссылка на подарок или NFT</label>
      <input id="f-gift" placeholder="t.me/nft/PrettyPosy-5375 или PrettyPosy-5375">

      <label>Сумма</label>
      <input id="f-amount" type="number" inputmode="numeric" placeholder="500">

      <label>Валюта</label>
      <select id="f-currency">
        <option value="stars">⭐ Stars</option>
        <option value="gram">💎 Gram</option>
        <option value="rub">₽ Rub</option>
      </select>

      <label>Язык сообщения</label>
      <div class="langs" id="f-lang">
        <button data-l="ru" class="active">RU</button>
        <button data-l="en">EN</button>
        <button data-l="cn">CN</button>
        <button data-l="ar">AR</button>
      </div>

      <label>Получатель @username (необязательно)</label>
      <input id="f-recipient" placeholder="Оставьте пустым — получите ссылку">

      <button class="btn" id="f-submit" onclick="submitOffer()">Создать оффер</button>
    </div>
    <div id="offer-result"></div>`;

  document.querySelectorAll("#f-lang button").forEach(b => {
    b.onclick = () => {
      document.querySelectorAll("#f-lang button").forEach(x => x.classList.remove("active"));
      b.classList.add("active");
    };
  });
}

async function submitOffer() {
  const gift = document.getElementById("f-gift").value.trim();
  const amount = document.getElementById("f-amount").value.trim();
  const currency = document.getElementById("f-currency").value;
  const lang = document.querySelector("#f-lang button.active").dataset.l;
  const recipient = document.getElementById("f-recipient").value.trim();

  if (!gift || !amount) return toast("Заполните ссылку и сумму", "err");

  const btn = document.getElementById("f-submit");
  btn.disabled = true; btn.textContent = "Создаём…";

  try {
    const r = await api("/api/offer", { giftLink: gift, amount, currency, lang, recipient });
    const res = document.getElementById("offer-result");

    if (r.sent) {
      res.innerHTML = `<div class="card"><div class="card-title">Отправлено ✅</div>
        <p>Оффер доставлен получателю <b>@${esc(r.recipient)}</b>.</p></div>`;
      toast("Оффер отправлен ✅");
    } else {
      res.innerHTML = `<div class="card">
        <div class="card-title">Готово ✅</div>
        <p style="font-size:14px;margin-bottom:8px">Отправьте ссылку получателю:</p>
        <div class="copy-box" onclick="copyLink('${r.deepLink}')">${r.deepLink}</div>
        <button class="btn" onclick="copyLink('${r.deepLink}')">📋 Скопировать ссылку</button>
        <button class="btn ghost" onclick="shareLink('${r.deepLink}')">📤 Поделиться</button>
      </div>`;
      toast("Ссылка сгенерирована ✅");
    }
  } catch (e) {
    toast(e.message, "err");
  } finally {
    btn.disabled = false; btn.textContent = "Создать оффер";
  }
}

function copyLink(txt) {
  navigator.clipboard?.writeText(txt).then(
    () => toast("Скопировано ✅"),
    () => toast("Не удалось скопировать", "err")
  );
}
function shareLink(txt) {
  tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(txt)}`);
}

// ---------------- СТАТИСТИКА ----------------
async function renderStats() {
  $app.innerHTML = `${backBtn()}<div class="spinner"></div>`;
  try {
    const d = await api("/api/stats");
    $app.innerHTML = `
      ${backBtn()}
      <div class="card">
        <div class="card-title">📊 Статистика</div>
        <div class="row"><span class="k">Пользователей</span><span class="v">${d.totalUsers}</span></div>
        <div class="row"><span class="k">С доступом</span><span class="v">${d.accessList.length}</span></div>
        <div class="row"><span class="k">Офферов</span><span class="v">${d.totalOffers}</span></div>
      </div>
      ${d.accessList.length ? `
      <div class="card">
        <div class="card-title">📋 С доступом</div>
        ${d.accessList.map(l => `<div class="row"><span class="v" style="font-family:monospace;font-size:12px">${esc(l)}</span></div>`).join("")}
      </div>` : ""}`;
  } catch (e) {
    $app.innerHTML = `${backBtn()}<div class="empty">${esc(e.message)}</div>`;
  }
}

// ---------------- ДОСТУП ----------------
function renderUsers() {
  $app.innerHTML = `
    ${backBtn()}
    <div class="card">
      <div class="card-title">Выдать доступ</div>
      <input id="u-add" placeholder="@username или 123456789">
      <button class="btn" onclick="doAdd()">✅ Выдать</button>
    </div>
    <div class="card">
      <div class="card-title">Удалить доступ</div>
      <input id="u-rm" placeholder="@username или 123456789">
      <button class="btn danger" onclick="doRemove(false)">🗑 Удалить</button>
      <button class="btn ghost" onclick="doRemove(true)">🗑 Очистить всё</button>
    </div>`;
}

async function doAdd() {
  const t = document.getElementById("u-add").value.trim();
  if (!t) return toast("Введите получателя", "err");
  try {
    await api("/api/add", { target: t });
    toast("Доступ выдан ✅");
    document.getElementById("u-add").value = "";
  } catch (e) { toast(e.message, "err"); }
}

async function doRemove(all) {
  const t = all ? "all" : document.getElementById("u-rm").value.trim();
  if (!t) return toast("Введите получателя", "err");
  if (all && !confirm("Точно удалить доступ у всех?")) return;
  try {
    await api("/api/remove", { target: t });
    toast("Удалено 🗑");
    if (!all) document.getElementById("u-rm").value = "";
  } catch (e) { toast(e.message, "err"); }
}

// ---------------- РАССЫЛКА ----------------
function renderAds() {
  $app.innerHTML = `
    ${backBtn()}
    <div class="card">
      <div class="card-title">📢 Рассылка</div>
      <textarea id="ads-text" rows="6" placeholder="Текст (HTML разрешён)"></textarea>
      <button class="btn" id="ads-btn" onclick="doAds()">Отправить всем</button>
    </div>`;
}

async function doAds() {
  const text = document.getElementById("ads-text").value.trim();
  if (!text) return toast("Введите текст", "err");
  if (!confirm("Отправить рассылку всем пользователям?")) return;
  const b = document.getElementById("ads-btn");
  b.disabled = true; b.textContent = "Отправляем…";
  try {
    const r = await api("/api/broadcast", { text });
    toast(`✅ Доставлено: ${r.delivered}, ошибок: ${r.failed}`);
    document.getElementById("ads-text").value = "";
  } catch (e) { toast(e.message, "err"); }
  finally { b.disabled = false; b.textContent = "Отправить всем"; }
}

init();
</script>
</body>
</html>