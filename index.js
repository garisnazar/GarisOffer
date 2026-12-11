const ADMIN_ID = 5151757168;
const WEBHOOK_SECRET = "GarisOffer9231998";
const BOT_USERNAME = "garisoffer_bot";
const PUBLIC_CHANNEL_1 = "@GarisOffer";
const PUBLIC_CHANNEL_2 = "@GarisKanal";
const RELAYER_USERNAME = "GarisOfferStars";
const VIP_PRICE_STARS = 500;

export default {
  async fetch(request, env, ctx) {
    const BOT_TOKEN = env.BOT_TOKEN;
    const kv = env.USERS_KV;

    if (!BOT_TOKEN) return new Response("Bot token is not configured", { status: 500 });
    const url = new URL(request.url);

    // ================= HTML MINI APP ДЛЯ ВЫВОДА =================
    if (url.pathname === "/withdraw_app") {
      const userId = url.searchParams.get("user") || "0";
      const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
    <title>Заявка на вывод</title>
    <script src="https://telegram.org/js/telegram-web-app.js"></script>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background-color: #0b1325; background-image: radial-gradient(circle at 50% 0%, #1c2a4e 0%, #0b1325 70%); color: #fff; font-family: sans-serif; padding: 20px; min-height: 100vh; }
        .card { background: rgba(30,45,80,0.6); border-radius: 24px; padding: 24px; width: 100%; max-width: 400px; margin: 0 auto; border: 1px solid rgba(255,255,255,0.05); }
        h2 { text-align: center; margin-bottom: 20px; font-size: 20px; }
        label { font-size: 12px; color: #8892b0; margin-top: 12px; display: block; font-weight: 600; text-transform: uppercase;}
        input, select { width: 100%; padding: 14px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.2); color: #fff; font-size: 15px; margin-top: 6px; outline: none; }
        input:focus, select:focus { border-color: #2aabee; }
        .btn { background: linear-gradient(135deg, #2aabee, #1e8dca); border-radius: 16px; padding: 18px; width: 100%; color: white; font-size: 17px; font-weight: 700; border: none; margin-top: 24px; cursor: pointer; }
        .btn:active { transform: scale(0.98); }
        .info { font-size: 12px; color: #8892b0; text-align: center; margin-top: 15px; }
    </style>
</head>
<body>
    <div class="card">
        <h2>💰 Заявка на вывод (75%)</h2>
        
        <label>Ссылка на NFT</label>
        <input id="nft" placeholder="https://t.me/nft/plushpepe-1" required>

        <label>Валюта вывода</label>
        <select id="currency">
            <option value="stars">⭐ Stars (юзернейм)</option>
            <option value="gram">💎 GRAM (TON-адрес)</option>
            <option value="rub">₽ RUB (карта/СБП)</option>
        </select>

        <label>Ваш кошелек / юзернейм</label>
        <input id="wallet" placeholder="@username или UQ..." required>

        <button class="btn" onclick="sendRequest()">Отправить заявку</button>
        <div class="info">После отправки вам нужно будет прикрепить скриншот в бота.</div>
    </div>
    <script>
        const tg = window.Telegram.WebApp; tg.ready(); tg.expand();
        function sendRequest() {
            const nft = document.getElementById("nft").value.trim();
            const currency = document.getElementById("currency").value;
            const wallet = document.getElementById("wallet").value.trim();

            if (!nft || !wallet) { alert("Заполните все поля!"); return; }

            tg.sendData(JSON.stringify({
                action: "withdraw_request",
                nft, currency, wallet
            }));
            tg.close();
        }
    </script>
</body>
</html>`;
      return new Response(html, { headers: { "Content-Type": "text/html" } });
    }

    // ================= TELEGRAM WEBHOOK =================
    if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== WEBHOOK_SECRET) {
      return new Response("Forbidden", { status: 403 });
    }
    if (request.method !== "POST") return new Response("OK", { status: 200 });

    try {
      const update = await request.json();
      const isAdmin = (userId) => userId === ADMIN_ID;

      async function hasAccess(userId) {
        if (isAdmin(userId)) return true;
        if (!kv) return false;
        return Boolean(await kv.get(`allowed_id:${userId}`));
      }

      // ПРОВЕРКА БЕСПЛАТНОГО ДОСТУПА (Только подписки)
      async function checkRequirements(userId) {
        if (isAdmin(userId)) return { ok: true };
        if (!kv) return { ok: false };

        try {
          const sub1 = await callApi("getChatMember", { chat_id: PUBLIC_CHANNEL_1, user_id: userId }, BOT_TOKEN);
          const sub2 = await callApi("getChatMember", { chat_id: PUBLIC_CHANNEL_2, user_id: userId }, BOT_TOKEN);
          
          const inChannel1 = ["creator", "administrator", "member"].includes(sub1.result.status);
          const inChannel2 = ["creator", "administrator", "member"].includes(sub2.result.status);
          
          if (inChannel1 && inChannel2) {
            await kv.put(`allowed_id:${userId}`, "true");
            return { ok: true };
          }
          return { ok: false, reason: "subs" };
        } catch (e) {
          return { ok: false, reason: "error" };
        }
      }

      async function answerCallback(callbackId, text = "", alert = false) {
        try { await callApi("answerCallbackQuery", { callback_query_id: callbackId, text, show_alert: alert }, BOT_TOKEN); } catch (e) {}
      }

      // ================= ГЛАВНОЕ МЕНЮ =================
      async function showStartMenu(chatId, userId, messageId = null) {
        const access = await hasAccess(userId);
        let text = "", buttons = [];

        if (!access) {
          text = `🎁 <b>Бесплатный доступ к GarisOffer</b>\n\nДля получения доступа выполните условия:\n1️⃣ Подпишитесь на @${PUBLIC_CHANNEL_1.replace('@','')}\n2️⃣ Подпишитесь на @${PUBLIC_CHANNEL_2.replace('@','')}\n\nПосле этого нажмите «Проверить».`;
          buttons.push([{ text: `1. Подписаться на GarisOffer`, url: `https://t.me/${PUBLIC_CHANNEL_1.replace('@','')}` }]);
          buttons.push([{ text: `2. Подписаться на GariKanal`, url: `https://t.me/${PUBLIC_CHANNEL_2.replace('@','')}` }]);
          buttons.push([{ text: `🔄 Проверить условия`, callback_data: "check_reqs" }]);
          buttons.push([{ text: "👤 Профиль", callback_data: "profile" }]);
        } else {
          text = `✅ <b>Доступ открыт!</b>\nВыберите действие:`;
          buttons.push([{ text: "🎬 Как выглядят офферы", callback_data: "show_demo" }]);
          buttons.push([{ text: "📝 Как создать оффер", callback_data: "how_to_offer" }, { text: "👤 Профиль", callback_data: "profile" }]);
        }

        const payload = { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: { inline_keyboard: buttons } };
        if (messageId) {
          try { await callApi("editMessageText", { ...payload, message_id: messageId }, BOT_TOKEN); } catch(e) { await callApi("sendMessage", payload, BOT_TOKEN); }
        } else { await callApi("sendMessage", payload, BOT_TOKEN); }
      }

      // ================= КОМАНДЫ =================
      if (update.message?.text?.startsWith("/start")) {
        const userId = update.message.from.id;
        const username = update.message.from.username || null;

        if (kv) {
          await kv.put(`user:${userId}`, username || "no_username");
          if (username) await kv.put(`username_id:${username.toLowerCase()}`, userId.toString());
        }

        await checkRequirements(userId);
        await showStartMenu(update.message.chat.id, userId);
        return new Response("OK");
      }

      // ОБРАБОТКА MINI APP (ЗАЯВКА)
      if (update.message?.web_app_data) {
        try {
          const data = JSON.parse(update.message.web_app_data.data);
          const userId = update.message.from.id;
          if (data.action === "withdraw_request") {
            // Сохраняем во временные данные и просим скриншот
            await kv.put(`temp_nft:${userId}`, data.nft);
            await kv.put(`temp_wallet:${userId}`, data.wallet);
            await kv.put(`temp_cur:${userId}`, data.currency);
            await kv.put(`state:${userId}`, "awaiting_screenshot");

            await callApi("sendMessage", { 
              chat_id: userId, 
              text: `📸 <b>Остался последний шаг!</b>\n\nОтправьте скриншот, подтверждающий, что вы скинули этот NFT на аккаунт @${RELAYER_USERNAME}.`, 
              parse_mode: "HTML" 
            }, BOT_TOKEN);
          }
        } catch (e) {}
        return new Response("OK");
      }

      // ОБРАБОТКА СКРИНШОТА (ЗАВЕРШЕНИЕ ЗАЯВКИ)
      if (update.message?.photo && kv) {
        const state = await kv.get(`state:${update.message.from.id}`);
        if (state === "awaiting_screenshot") {
          const userId = update.message.from.id;
          const nftLink = await kv.get(`temp_nft:${userId}`);
          const wallet = await kv.get(`temp_wallet:${userId}`);
          const currency = await kv.get(`temp_cur:${userId}`);

          await kv.delete(`state:${userId}`);
          await kv.delete(`temp_nft:${userId}`);
          await kv.delete(`temp_wallet:${userId}`);
          await kv.delete(`temp_cur:${userId}`);

          await callApi("sendMessage", {
            chat_id: ADMIN_ID,
            text: `💰 <b>Новая заявка на вывод!</b>\n\n👤 От: @${update.message.from.username || userId} (<code>${userId}</code>)\n🖼 NFT: ${nftLink}\n💳 Кошелек: <code>${wallet}</code>\n💱 Валюта: ${currency}\n\nПроверьте скриншот ниже.`,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: [[{ text: "✅ Выдать 75%", callback_data: `approve_wd_${userId}` }], [{ text: "❌ Отклонить", callback_data: `reject_wd_${userId}` }]] }
          }, BOT_TOKEN);

          await callApi("forwardMessage", { chat_id: ADMIN_ID, from_chat_id: userId, message_id: update.message.message_id }, BOT_TOKEN);
          await callApi("sendMessage", { chat_id: userId, text: `✅ Заявка отправлена на проверку админу. Ожидайте!`, parse_mode: "HTML" }, BOT_TOKEN);
          return new Response("OK");
        }
      }

      // ПОДТВЕРЖДЕНИЕ / ОТКЛОНЕНИЕ (АДМИН)
      if (update.callback_query?.data?.startsWith("approve_wd_")) {
        const targetId = update.callback_query.data.split("_")[2];
        await callApi("editMessageText", { chat_id: update.callback_query.message.chat.id, message_id: update.callback_query.message.message_id, text: `✅ Вы подтвердили выплату. 75% отправлено.`, parse_mode: "HTML" }, BOT_TOKEN);
        await callApi("sendMessage", { chat_id: targetId, text: `🎉 Админ подтвердил вашу заявку! 75% от флора отправлены на ваш кошелек. Спасибо!`, parse_mode: "HTML" }, BOT_TOKEN);
        return new Response("OK");
      }

      if (update.callback_query?.data?.startsWith("reject_wd_")) {
        const targetId = update.callback_query.data.split("_")[2];
        await callApi("editMessageText", { chat_id: update.callback_query.message.chat.id, message_id: update.callback_query.message.message_id, text: `❌ Вы отклонили заявку.`, parse_mode: "HTML" }, BOT_TOKEN);
        await callApi("sendMessage", { chat_id: targetId, text: `❌ Ваша заявка отклонена. Проверьте доказательства и попробуйте снова.`, parse_mode: "HTML" }, BOT_TOKEN);
        return new Response("OK");
      }

      // ================= ПРОФИЛЬ =================
      if (update.callback_query?.data === "profile") {
        const cq = update.callback_query;
        const userId = cq.from.id;
        const hasAcc = await hasAccess(userId);
        const isVip = Boolean(await kv.get(`vip:${userId}`));
        await answerCallback(cq.id);

        const buttons = [];
        if (hasAcc) {
          buttons.push([{ text: "💰 Заявка на вывод", callback_data: "request_withdraw" }]);
          if (!isVip) buttons.push([{ text: `👑 Купить VIP (${VIP_PRICE_STARS} ⭐)`, callback_data: "buy_vip" }]);
          else buttons.push([{ text: "👑 VIP активен (100% от флора)", callback_data: "vip_active" }]);
          buttons.push([{ text: "⚙️ Настройка получателя", callback_data: "recipient_menu" }]);
        }
        buttons.push([{ text: "⬅️ Назад", callback_data: "back" }]);

        await callApi("editMessageText", {
          chat_id: cq.message.chat.id, message_id: cq.message.message_id,
          text: `👤 <b>Профиль</b>\n\n🆔 ID: <code>${userId}</code>\n🔗 Username: @${cq.from.username || "нет"}\n🔑 Доступ: ${hasAcc ? "✅ есть" : "❌ нет"}\n👑 VIP: ${isVip ? "✅ активен" : "❌ нет"}`,
          parse_mode: "HTML", reply_markup: { inline_keyboard: buttons }
        }, BOT_TOKEN).catch(()=>{});
        return new Response("OK");
      }

      // VIP
      if (update.callback_query?.data === "buy_vip") {
        const cq = update.callback_query;
        await answerCallback(cq.id);
        await callApi("sendInvoice", { chat_id: cq.message.chat.id, title: "VIP Подписка GarisOffer", description: "Вы получаете 100% от флора NFT", payload: `vip_access_${cq.from.id}`, provider_token: "", currency: "XTR", prices: [{ label: "VIP", amount: VIP_PRICE_STARS }] }, BOT_TOKEN);
        return new Response("OK");
      }

      if (update.callback_query?.data === "vip_active") {
        await answerCallback(update.callback_query.id, "У вас уже есть VIP!", true);
        return new Response("OK");
      }

      // ВЫВОД ЧЕРЕЗ MINI APP
      if (update.callback_query?.data === "request_withdraw") {
        const cq = update.callback_query;
        const isVip = Boolean(await kv.get(`vip:${cq.from.id}`));
        await answerCallback(cq.id);

        if (isVip) {
          await callApi("editMessageText", {
            chat_id: cq.message.chat.id, message_id: cq.message.message_id,
            text: `👑 <b>У вас есть VIP!</b>\n\nВы получаете 100% от флора напрямую. Заявка на вывод вам не нужна!`,
            parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: "⬅️ Назад", callback_data: "profile" }]] }
          }, BOT_TOKEN);
        } else {
          await callApi("editMessageText", {
            chat_id: cq.message.chat.id, message_id: cq.message.message_id,
            text: `💰 <b>Заявка на вывод (75%)</b>\n\nНажмите кнопку ниже, чтобы заполнить форму в приложении.`,
            parse_mode: "HTML", 
            reply_markup: { 
              inline_keyboard: [
                [{ text: "📝 Заполнить заявку", web_app: { url: `${url.origin}/withdraw_app?user=${cq.from.id}` } }],
                [{ text: "⬅️ Назад", callback_data: "profile" }]
              ] 
            }
          }, BOT_TOKEN);
        }
        return new Response("OK");
      }

      // ПРОВЕРКА УСЛОВИЙ
      if (update.callback_query?.data === "check_reqs") {
        const cq = update.callback_query;
        const res = await checkRequirements(cq.from.id);
        if (res.ok) {
          await answerCallback(cq.id, "✅ Подписки подтверждены! Доступ открыт.");
          await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
        } else {
          await answerCallback(cq.id, "❌ Вы не подписались на все каналы!", true);
        }
        return new Response("OK");
      }

      // НАЗАД
      if (update.callback_query?.data === "back") {
        const cq = update.callback_query;
        await answerCallback(cq.id);
        await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
        return new Response("OK");
      }

      // ОПЛАТА ЗВЕЗДАМИ (VIP)
      if (update.pre_checkout_query) {
        await callApi("answerPreCheckoutQuery", { pre_checkout_query_id: update.pre_checkout_query.id, ok: true }, BOT_TOKEN);
        return new Response("OK");
      }
      if (update.message?.successful_payment) {
        const userId = update.message.from.id;
        const payload = update.message.successful_payment.invoice_payload;
        
        if (payload.startsWith("vip_access_")) {
          await kv.put(`vip:${userId}`, "true");
          await callApi("sendMessage", { chat_id: userId, text: `👑 <b>VIP активирован!</b>\n\nТеперь 100% от флора ваших NFT идут напрямую вам.`, parse_mode: "HTML" }, BOT_TOKEN);
        }
        return new Response("OK");
      }

      return new Response("OK");
    } catch (error) {
      return new Response("Error: " + error.message, { status: 500 });
    }
  }
};
async function collectStats(kv) {
  if (!kv) return { totalUsers: 0, totalOffers: 0, accessList: [] };
  let totalUsers = 0, totalOffers = 0, cursor;
  const accessList = [];
  do {
    const list = await kv.list({ cursor });
    for (const key of list.keys) {
      if (key.name.startsWith("user:")) totalUsers++;
      if (key.name.startsWith("offer:")) totalOffers++;
      if (key.name.startsWith("allowed_id:")) {
        const id = key.name.replace("allowed_id:", "");
        const uname = (await kv.get(`user:${id}`)) || "нет в базе";
        accessList.push(`@${uname} (${id})`);
      }
    }
    cursor = list.cursor;
  } while (cursor);
  return { totalUsers, totalOffers, accessList };
}

async function addUser(kv, target) {
  if (!target) return { ok: false, error: "no target" };
  if (target.startsWith("@")) {
    const uname = target.slice(1).toLowerCase();
    const id = await kv.get(`username_id:${uname}`);
    if (!id) return { ok: false, error: "user not found" };
    await kv.put(`allowed_id:${id}`, "true");
    await kv.put(`allowed_username:${uname}`, "true");
    return { ok: true, id, username: uname };
  }
  await kv.put(`allowed_id:${target}`, "true");
  return { ok: true, id: target };
}

async function removeUser(kv, target) {
  if (!target) return { ok: false, error: "no target" };
  if (target.toLowerCase() === "all") {
    const keys = [];
    let cursor;
    do {
      const list = await kv.list({ cursor });
      for (const k of list.keys) if (k.name.startsWith("allowed_")) keys.push(k.name);
      cursor = list.cursor;
    } while (cursor);
    for (const k of keys) await kv.delete(k);
    return { ok: true, cleared: keys.length };
  }
  if (target.startsWith("@")) {
    const uname = target.slice(1).toLowerCase();
    const id = await kv.get(`username_id:${uname}`);
    await kv.delete(`allowed_username:${uname}`);
    if (id) await kv.delete(`allowed_id:${id}`);
  } else {
    await kv.delete(`allowed_id:${target}`);
    const uname = await kv.get(`user:${target}`);
    if (uname && uname !== "no_username") await kv.delete(`allowed_username:${uname.toLowerCase()}`);
  }
  return { ok: true };
}

async function broadcast(kv, text, BOT_TOKEN) {
  if (!kv) return { ok: false, delivered: 0, failed: 0 };
  const users = [];
  let cursor;
  do {
    const list = await kv.list({ cursor, prefix: "user:" });
    for (const k of list.keys) users.push(k.name.replace("user:", ""));
    cursor = list.cursor;
  } while (cursor);
  let delivered = 0, failed = 0;
  for (const uid of users) {
    try {
      await callApi("sendMessage", { chat_id: uid, text, parse_mode: "HTML" }, BOT_TOKEN);
      delivered++;
    } catch { failed++; }
  }
  return { ok: true, delivered, failed };
}

async function callApi(method, body, token) {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json();
  if (!data.ok) throw new Error(data.description);
  return data;
}

async function sendOfferMessage(chatId, offerId, offer, BOT_TOKEN) {
  const { amount, currencyType, giftLink, lang, senderName } = offer;
  const cur = currencyType === "gram" ? "💎 Gram" : currencyType === "rub" ? "₽ Rub" : "⭐ Stars";
  let giftName = "Подарок";
  const match = giftLink.match(/nft\/([A-Za-z0-9_-]+)/);
  if (match) giftName = match[1].replace(/-/g, " #").replace(/([a-z])([A-Z])/g, '$1 $2');
  const L = (ru, en, cn, ar) => lang === "en" ? en : lang === "cn" ? cn : lang === "ar" ? ar : ru;
  
  const text = L(
    `<b>Пользователь @${senderName} предлагает Вам</b>\n\n<b>${amount} ${cur}</b> за подарок <a href="${giftLink}">${giftName}</a>`, 
    `<b>User @${senderName} offers you</b>\n\n<b>${amount} ${cur}</b> for gift <a href="${giftLink}">${giftName}</a>`,
    `<b>用户 @${senderName} 向您提供</b>\n\n<b>${amount} ${cur}</b> 换取礼物 <a href="${giftLink}">${giftName}</a>`,
    `<b>المستخدم @${senderName} يعرض عليك</b>\n\n<b>${amount} ${cur}</b> مقابل هدية <a href="${giftLink}">${giftName}</a>`
  );
  await callApi("sendMessage", { 
    chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: false, 
    reply_markup: { inline_keyboard: [[
      { text: L("Принять", "Accept", "接受", "قبول"), callback_data: `acc|${offerId}|${amount}|${currencyType}|${lang}` },
      { text: L("Отклонить", "Decline", "拒绝", "رفض"), callback_data: `dec|${offerId}|${amount}|${currencyType}|${lang}` }
    ]] } 
  }, BOT_TOKEN);
}

function buildOfferFromQuery(iq) {
  const parts = iq.query.trim().split(/\s+/);
  const rawGift = parts[0] || "";
  const amount = parts[1] || "0";
  const currencyStr = (parts[2] || "stars").toLowerCase();
  const lang = (parts[3] || "ru").toLowerCase();

  let giftLink = "";
  if (rawGift) {
    let link = rawGift.replace(/^https?:\/\//, "");
    if (!link.startsWith("t.me")) link = "t.me/nft/" + link;
    giftLink = "https://" + link;
  }
  
  let giftName = "Подарок";
  const match = giftLink.match(/nft\/([A-Za-z0-9_-]+)/);
  if (match) giftName = match[1].replace(/-/g, " #").replace(/([a-z])([A-Z])/g, '$1 $2');

  let currencyType = "stars"; 
  let cur = "⭐ Stars";
  if (currencyStr.includes("gram") || currencyStr.includes("ton")) { currencyType = "gram"; cur = "💎 Gram"; }
  else if (currencyStr.includes("rub") || currencyStr.includes("руб")) { currencyType = "rub"; cur = "₽ Rub"; }

  const targetReceiver = iq.from.username || "gwrex";
  const senderUsername = iq.from.username || "gwrex";
  const L = (ru, en, cn, ar) => lang === "en" ? en : lang === "cn" ? cn : lang === "ar" ? ar : ru;
  
  return {
    offerId: Math.random().toString(36).substring(2, 10),
    text: L(
      `<b>Пользователь @${senderUsername} предлагает Вам</b>\n\n<b>${amount} ${cur}</b> за подарок <a href="${giftLink}">${giftName}</a>`, 
      `<b>User @${senderUsername} offers you</b>\n\n<b>${amount} ${cur}</b> for gift <a href="${giftLink}">${giftName}</a>`,
      `<b>用户 @${senderUsername} 向您提供</b>\n\n<b>${amount} ${cur}</b> 换取礼物 <a href="${giftLink}">${giftName}</a>`,
      `<b>المستخدم @${senderUsername} يعرض عليك</b>\n\n<b>${amount} ${cur}</b> مقابل هدية <a href="${giftLink}">${giftName}</a>`
    ),
    title: L(`Оффер: ${amount} ${cur}`, `Offer: ${amount} ${cur}`, `报价: ${amount} ${cur}`, `عرض: ${amount} ${cur}`),
    description: `За подарок: ${giftName}`,
    btnAccept: L("Принять", "Accept", "接受", "قبول"), 
    btnDecline: L("Отклонить", "Decline", "拒绝", "رفض"),
    offer: { amount, currencyType, giftLink, lang, targetReceiver, senderUsername },
  };
}