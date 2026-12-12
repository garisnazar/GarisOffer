const ADMIN_ID = 5151757168;
const WEBHOOK_SECRET = "GarisOffer9231998";
const BOT_USERNAME = "garisoffer_bot";
const PUBLIC_CHANNEL_1 = "@GarisOffer";
const PUBLIC_CHANNEL_2 = "@GarisKanal";
const RELAYER_USERNAME = "GarisOfferStars";
const VIP_PRICE_GRAMS = 4;
const TON_RECEIVER = "UQAAVaH6ARvz_29ItjiycxEtYKF3k4V4dzePoh-GibGvc17e";

export default {
  async fetch(request, env, ctx) {
    const BOT_TOKEN = env.BOT_TOKEN;
    const kv = env.USERS_KV;

    if (!BOT_TOKEN) return new Response("Bot token is not configured", { status: 500 });
    const url = new URL(request.url);

    // ================= КРАСИВЫЙ MINI APP (СТИЛЬ TONKEEPER + iOS) =================
    if (url.pathname === "/pay_vip") {
      const userId = url.searchParams.get("user") || "0";
      const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
    <title>VIP Подписка</title>
    <script src="https://telegram.org/js/telegram-web-app.js"></script>
    <script src="https://unpkg.com/@tonconnect/ui@latest/dist/tonconnect-ui.min.js"></script>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
        body { 
            background-color: #0088CC; 
            background-image: radial-gradient(circle at 50% 0%, #33AADD 0%, #0088CC 50%, #005580 100%);
            color: #fff; 
            font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, sans-serif; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            min-height: 100vh; 
            padding: 20px; 
        }
        .card { 
            background: rgba(255, 255, 255, 0.1); 
            backdrop-filter: blur(25px);
            -webkit-backdrop-filter: blur(25px);
            border-radius: 32px; 
            padding: 40px 24px; 
            width: 100%; 
            max-width: 380px; 
            text-align: center; 
            border: 1px solid rgba(255,255,255,0.2); 
            box-shadow: 0 20px 40px rgba(0,0,0,0.2); 
        }
        .logo { 
            width: 88px; 
            height: 88px; 
            margin: 0 auto 24px; 
            border-radius: 24px; 
            overflow: hidden; 
            border: 2px solid rgba(255,255,255,0.2); 
            box-shadow: 0 10px 20px rgba(0,0,0,0.2); 
            background: #fff;
        }
        .logo img { width: 100%; height: 100%; object-fit: cover; }
        h2 { font-size: 26px; margin-bottom: 8px; font-weight: 800; letter-spacing: -0.5px; }
        .subtitle { font-size: 15px; color: rgba(255,255,255,0.7); margin-bottom: 24px; }
        
        .benefits { 
            text-align: left; 
            background: rgba(0,0,0,0.15); 
            border-radius: 20px; 
            padding: 20px; 
            margin-bottom: 24px; 
            font-size: 15px; 
        }
        .benefits p { margin-bottom: 10px; display: flex; align-items: flex-start; gap: 10px; }
        .benefits p:last-child { margin-bottom: 0; }
        .benefits span { color: #4cd964; font-weight: bold; font-size: 18px; }

        .price-box { 
            background: rgba(255,255,255,0.15); 
            border: 1px solid rgba(255,255,255,0.3); 
            border-radius: 24px; 
            padding: 20px; 
            margin-bottom: 24px; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            gap: 12px; 
        }
        .price { font-size: 32px; font-weight: 800; color: #fff; text-shadow: 0 2px 10px rgba(0,0,0,0.2); }
        
        .btn { 
            background: #ffffff; 
            border-radius: 24px; 
            padding: 20px; 
            width: 100%; 
            color: #0088CC; 
            font-size: 18px; 
            font-weight: 800; 
            border: none; 
            cursor: pointer; 
            box-shadow: 0 8px 20px rgba(0,0,0,0.15); 
            transition: transform 0.1s, opacity 0.2s; 
        }
        .btn:active { transform: scale(0.97); opacity: 0.9; }
        .btn:disabled { background: rgba(255,255,255,0.3); color: rgba(255,255,255,0.5); box-shadow: none; }
        
        .captcha { 
            display: flex; 
            align-items: center; 
            justify-content: space-between; 
            background: rgba(0,0,0,0.15); 
            border: 1px solid rgba(255,255,255,0.1); 
            padding: 16px 20px; 
            border-radius: 20px; 
            cursor: pointer; 
            margin-bottom: 20px; 
        }
        .checkbox { 
            width: 26px; 
            height: 26px; 
            border-radius: 8px; 
            border: 2px solid rgba(255,255,255,0.4); 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            transition: all 0.2s;
        }
        .checkbox.checked { background: #4cd964; border-color: #4cd964; }
        .checkbox svg { width: 16px; height: 16px; stroke: #fff; stroke-width: 3; opacity: 0; transition: opacity 0.2s;}
        .checkbox.checked svg { opacity: 1; }
        
        .secure { 
            font-size: 13px; 
            color: rgba(255,255,255,0.6); 
            margin-top: 24px; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            gap: 6px; 
            font-weight: 500;
        }
    </style>
</head>
<body>
    <div class="card">
        <div class="logo"><img src="https://i.ibb.co/v8dV0rN/file-00000000e4248210a959d88adfbf7f4f.png"></div>
        <h2>GarisOffer VIP</h2>
        <div class="subtitle">Полный контроль над вашими NFT</div>
        
        <div class="benefits">
            <p><span>✓</span> 100% стоимости NFT идут напрямую вам</p>
            <p><span>✓</span> Без посредников и гарантов</p>
            <p><span>✓</span> Возможность указать свой личный кошелек</p>
            <p><span>✓</span> Мгновенное получение средств</p>
        </div>

        <div class="price-box">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none"><path d="M12 2L2 9l10 13 10-13-10-7z" fill="#fff"/></svg>
            <div class="price">${VIP_PRICE_GRAMS} GRAM</div>
        </div>

        <div class="captcha" onclick="toggle()">
            <div style="display:flex; align-items:center; gap:12px;">
                <div class="checkbox" id="cb"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg></div>
                <span style="font-size: 16px; font-weight: 600;">Я не робот</span>
            </div>
        </div>

        <button id="btn" class="btn" disabled onclick="payTon()">Оплатить VIP</button>
        
        <div class="secure">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            Безопасная оплата через TON Connect
        </div>
    </div>
    <script>
        const tg = window.Telegram.WebApp; tg.ready(); tg.expand();
        let human = false;
        function toggle() { 
            human = !human; 
            document.getElementById('cb').classList.toggle('checked', human); 
            document.getElementById('btn').disabled = !human; 
        }
        const tonConnectUI = new TON_CONNECT_UI.TonConnectUI({ manifestUrl: window.location.origin + "/tonconnect-manifest.json" });
        async function payTon() {
            try {
                await tonConnectUI.connectWallet();
                const res = await tonConnectUI.sendTransaction({ validUntil: Math.floor(Date.now()/1000)+600, messages: [{ address: "${TON_RECEIVER}", amount: "4000000000" }] });
                if (res.boc) { tg.sendData(JSON.stringify({ action: "check_ton_payment", userId: ${userId} })); tg.close(); }
            } catch (e) { alert("Ошибка: " + e.message); }
        }
    </script>
</body>
</html>`;
      return new Response(html, { headers: { "Content-Type": "text/html" } });
    }

    if (url.pathname === "/tonconnect-manifest.json") {
      return new Response(JSON.stringify({ url: url.origin, name: "GarisOffer", iconUrl: "https://i.ibb.co/v8dV0rN/file-00000000e4248210a959d88adfbf7f4f.png" }), { headers: { "Content-Type": "application/json" } });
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
        const isVip = Boolean(await kv.get(`vip:${userId}`));
        let text = "", buttons = [];

        if (!access) {
          text = `🎁 <b>Бесплатный доступ к GarisOffer</b>\n\nДля получения доступа выполните условия:\n1️⃣ Подпишитесь на @${PUBLIC_CHANNEL_1.replace('@','')}\n2️⃣ Подпишитесь на @${PUBLIC_CHANNEL_2.replace('@','')}\n\nПосле этого нажмите «Проверить».\n\n💡 <b>Как получить 75% от NFT?</b>\nОтправьте ваш NFT на аккаунт <b>@${RELAYER_USERNAME}</b>, а затем напишите ему для получения выплаты.`;
          buttons.push([{ text: `1. Подписаться на GarisOffer`, url: `https://t.me/${PUBLIC_CHANNEL_1.replace('@','')}` }]);
          buttons.push([{ text: `2. Подписаться на GarisKanal`, url: `https://t.me/${PUBLIC_CHANNEL_2.replace('@','')}` }]);
          buttons.push([{ text: `🔄 Проверить условия`, callback_data: "check_reqs" }]);
          buttons.push([{ text: "👤 Профиль", callback_data: "profile" }]);
        } else {
          text = `✅ <b>Доступ открыт!</b>\n\n💡 <b>Как получить 75% от NFT?</b>\nОтправьте ваш NFT на аккаунт <b>@${RELAYER_USERNAME}</b>, а затем напишите ему для получения выплаты.`;
          
          if (!isVip) {
            buttons.push([{ text: "💎 Получать NFT без гаранта (100%)", web_app: { url: `${url.origin}/pay_vip?user=${userId}` }, style: "success" }]);
          } else {
            buttons.push([{ text: "👑 VIP активен (100%)", callback_data: "vip_active", style: "success" }]);
          }

          buttons.push([{ text: "📦 Парсеры (Где искать мамонтов)", callback_data: "parsers_menu" }]);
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

      // ОБРАБОТКА MINI APP (ПОКУПКА VIP)
      if (update.message?.web_app_data) {
        try {
          const data = JSON.parse(update.message.web_app_data.data);
          const userId = update.message.from.id;
          if (data.action === "check_ton_payment") {
            await callApi("sendMessage", { chat_id: userId, text: `⏳ <b>Проверяем транзакцию...</b>`, parse_mode: "HTML" }, BOT_TOKEN);
            setTimeout(async () => {
              try {
                const res = await fetch(`https://toncenter.com/api/v2/getTransactions?address=${TON_RECEIVER}&limit=10`);
                const rData = await res.json();
                let isPaid = false;
                if (rData.ok && rData.result) {
                  for (const tx of rData.result) {
                    if (tx.in_msg && tx.in_msg.value) {
                      const amountTon = Number(tx.in_msg.value) / 1e9;
                      if (Math.abs(amountTon - VIP_PRICE_GRAMS) < 0.1 && tx.utime && (Date.now()/1000 - tx.utime) < 600) { isPaid = true; break; }
                    }
                  }
                }
                if (isPaid) {
                  await kv.put(`vip:${userId}`, "true");
                  await callApi("sendMessage", { chat_id: userId, text: `✅ <b>Оплата VIP получена!</b>\n\nТеперь вы получаете 100% от флора ваших NFT.`, parse_mode: "HTML" }, BOT_TOKEN);
                } else {
                  await callApi("sendMessage", { chat_id: userId, text: `⚠️ <b>Транзакция не найдена.</b>\nПодождите 15 секунд и нажмите /start.`, parse_mode: "HTML" }, BOT_TOKEN);
                }
              } catch (e) {}
            }, 3000);
          }
        } catch (e) {}
        return new Response("OK");
      }

      // АДМИНСКИЕ КОМАНДЫ
      if (update.message?.text === "/stats" && isAdmin(update.message.from.id)) {
        const data = await collectStats(kv);
        let text = `📊 <b>Статистика</b>\n\n👥 Всего: ${data.totalUsers}\n👤 С доступом: ${data.accessList.length}\n📦 Офферов: ${data.totalOffers}`;
        await callApi("sendMessage", { chat_id: update.message.chat.id, text, parse_mode: "HTML" }, BOT_TOKEN);
        return new Response("OK");
      }
      if (update.message?.text?.startsWith("/add ") && isAdmin(update.message.from.id)) {
        const target = update.message.text.split(/\s+/)[1];
        const r = await addUser(kv, target);
        await callApi("sendMessage", { chat_id: update.message.chat.id, text: r.ok ? "✅ Доступ выдан." : "⚠️ Не найден." }, BOT_TOKEN);
        return new Response("OK");
      }
      if (update.message?.text?.startsWith("/remove") && isAdmin(update.message.from.id)) {
        const target = update.message.text.split(/\s+/)[1];
        await removeUser(kv, target);
        await callApi("sendMessage", { chat_id: update.message.chat.id, text: "🗑 Доступ удалён." }, BOT_TOKEN);
        return new Response("OK");
      }
      if (update.message?.text?.startsWith("/ads ") && isAdmin(update.message.from.id)) {
        const text = update.message.text.replace(/^\/ads\s+/, "");
        const r = await broadcast(kv, text, BOT_TOKEN);
        await callApi("sendMessage", { chat_id: update.message.chat.id, text: `✅ Рассылка: ${r.delivered} / ${r.failed}` }, BOT_TOKEN);
        return new Response("OK");
      }

      // ================= КНОПКИ =================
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

      if (update.callback_query?.data === "parsers_menu") {
        const cq = update.callback_query;
        await answerCallback(cq.id);
        await callApi("editMessageText", {
          chat_id: cq.message.chat.id, message_id: cq.message.message_id,
          text: `📦 <b>Парсеры подарков</b>\n\n🥇 <b>Парсер №1</b> — <a href="https://t.me/uzhunterssbot?start=ref_5151757168">uzhunterssbot</a>\n🥈 <b>Парсер №2</b> — <a href="https://t.me/GiftTracckk_bot">GiftTracckk_bot</a>`,
          parse_mode: "HTML", disable_web_page_preview: true,
          reply_markup: { inline_keyboard: [[{ text: "🥇 Парсер №1", url: "https://t.me/uzhunterssbot?start=ref_5151757168" }], [{ text: "🥈 Парсер №2", url: "https://t.me/GiftTracckk_bot" }], [{ text: "⬅️ Назад", callback_data: "back" }]] }
        }, BOT_TOKEN);
        return new Response("OK");
      }

      if (update.callback_query?.data === "show_demo") {
        const cq = update.callback_query;
        await answerCallback(cq.id, "👀 Пример ниже");
        const demoText = `<b>Пользователь @gwrex предлагает Вам</b>\n\n<b>500 ⭐ Stars</b> за подарок <a href="https://t.me/nft/plushpepe-1">Plush Pepe #1</a>`;
        await callApi("sendMessage", {
          chat_id: cq.message.chat.id, text: demoText, parse_mode: "HTML", disable_web_page_preview: false,
          reply_markup: { inline_keyboard: [[{ text: "Принять", callback_data: `acc|demo_123|500|stars|ru` }, { text: "Отклонить", callback_data: `dec|demo_123|500|stars|ru` }]] }
        }, BOT_TOKEN);
        return new Response("OK");
      }

      if (update.callback_query?.data === "how_to_offer") {
        const cq = update.callback_query;
        await answerCallback(cq.id);
        await callApi("editMessageText", {
          chat_id: cq.message.chat.id, message_id: cq.message.message_id,
          text: `📝 <b>Как создать оффер:</b>\n\n<code>@${BOT_USERNAME} [подарок] [цена] [валюта] [язык]</code>\n\n<b>Пример:</b>\n<code>@${BOT_USERNAME} t.me/nft/plushpepe-1 500 stars ru</code>`,
          parse_mode: "HTML", disable_web_page_preview: true, reply_markup: { inline_keyboard: [[{ text: "⬅️ Назад", callback_data: "back" }]] }
        }, BOT_TOKEN);
        return new Response("OK");
      }

      if (update.callback_query?.data === "profile") {
        const cq = update.callback_query;
        const userId = cq.from.id;
        const hasAcc = await hasAccess(userId);
        const isVip = Boolean(await kv.get(`vip:${userId}`));
        await answerCallback(cq.id);

        const buttons = [];
        if (hasAcc) {
          if (isVip) {
            buttons.push([{ text: "⚙️ Настройка получателя", callback_data: "recipient_menu" }]);
          } else {
             buttons.push([{ text: "👑 Купить VIP для смены получателя", web_app: { url: `${url.origin}/pay_vip?user=${userId}` }, style: "success" }]);
          }
        }
        buttons.push([{ text: "⬅️ Назад", callback_data: "back" }]);

        await callApi("editMessageText", {
          chat_id: cq.message.chat.id, message_id: cq.message.message_id,
          text: `👤 <b>Профиль</b>\n\n🆔 ID: <code>${userId}</code>\n🔗 Username: @${cq.from.username || "нет"}\n🔑 Доступ: ${hasAcc ? "✅ есть" : "❌ нет"}\n👑 VIP: ${isVip ? "✅ активен" : "❌ нет"}\n\n${!isVip ? `💡 Все ваши NFT по офферам идут гаранту <b>@${RELAYER_USERNAME}</b>. Чтобы забрать свои 75%, напишите ему!` : `💡 У вас есть VIP. Вы можете изменить получателя на себя.`}`,
          parse_mode: "HTML", reply_markup: { inline_keyboard: buttons }
        }, BOT_TOKEN);
        return new Response("OK");
      }

      if (update.callback_query?.data === "vip_active") {
        await answerCallback(update.callback_query.id, "У вас уже есть VIP!", true);
        return new Response("OK");
      }

      if (update.callback_query?.data === "recipient_menu") {
        const cq = update.callback_query;
        const isVip = Boolean(await kv.get(`vip:${cq.from.id}`));
        if (!isVip) {
          await answerCallback(cq.id, "❌ Смена получателя доступна только с VIP.", true);
          return new Response("OK");
        }
        const current = await kv.get(`recipient:${cq.from.id}`) || RELAYER_USERNAME;
        await answerCallback(cq.id);
        await callApi("editMessageText", {
          chat_id: cq.message.chat.id, message_id: cq.message.message_id,
          text: `⚙️ <b>Настройка получателя:</b>\n\nТекущий: <b>@${current}</b>\n\nПри нажатии «Передать подарок» откроется окно отправки на этот аккаунт.`,
          parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: "✏️ Изменить @username", callback_data: "edit_recipient" }], [{ text: "⬅️ Назад", callback_data: "profile" }]] }
        }, BOT_TOKEN);
        return new Response("OK");
      }

      if (update.callback_query?.data === "edit_recipient") {
        const cq = update.callback_query;
        await kv.put(`state:${cq.from.id}`, "awaiting_recipient");
        await answerCallback(cq.id);
        await callApi("sendMessage", { chat_id: cq.message.chat.id, text: `✏️ Отправьте новый юзернейм (без @).`, parse_mode: "HTML" }, BOT_TOKEN);
        return new Response("OK");
      }

      if (update.message?.text && kv) {
        const state = await kv.get(`state:${update.message.from.id}`);
        if (state === "awaiting_recipient") {
          const input = update.message.text.trim().replace(/^@/, "");
          if (!input || input.includes(" ")) {
            await callApi("sendMessage", { chat_id: update.message.chat.id, text: `❌ Введите корректный юзернейм.`, parse_mode: "HTML" }, BOT_TOKEN);
            return new Response("OK");
          }
          await kv.put(`recipient:${update.message.from.id}`, input.toLowerCase());
          await kv.delete(`state:${update.message.from.id}`);
          await callApi("sendMessage", { chat_id: update.message.chat.id, text: `✅ Получатель изменен на @${input}!`, reply_markup: { inline_keyboard: [[{ text: "👤 В профиль", callback_data: "profile" }]] } }, BOT_TOKEN);
          return new Response("OK");
        }
      }

      if (update.callback_query?.data === "back") {
        const cq = update.callback_query;
        await answerCallback(cq.id);
        await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
        return new Response("OK");
      }

      // ================= INLINE ОФФЕР =================
      if (update.inline_query) {
        const iq = update.inline_query;
        if (!(await hasAccess(iq.from.id))) return new Response("OK"); 
        const query = iq.query.trim();
        
        if (!query) {
          await callApi("answerInlineQuery", { inline_query_id: iq.id, results: [{ type: "article", id: "step1", title: "🎁 Шаг 1: Введите подарок", description: "Например: t.me/nft/plushpepe-1", input_message_content: { message_text: "Шаг 1" } }], cache_time: 0 }, BOT_TOKEN);
          return new Response("OK");
        }
        const parts = query.split(/\s+/);
        if (parts.length === 1) {
          await callApi("answerInlineQuery", { inline_query_id: iq.id, results: [{ type: "article", id: "step2", title: "💰 Шаг 2: Введите цену", description: `Подарок: ${parts[0]}. Добавьте цену.`, input_message_content: { message_text: "Шаг 2" } }], cache_time: 0 }, BOT_TOKEN);
          return new Response("OK");
        }
        if (parts.length === 2) {
          await callApi("answerInlineQuery", { inline_query_id: iq.id, results: [{ type: "article", id: "step3", title: "💎 Шаг 3: Введите валюту", description: `Цена: ${parts[1]}. Введите валюту.`, input_message_content: { message_text: "Шаг 3" } }], cache_time: 0 }, BOT_TOKEN);
          return new Response("OK");
        }
        if (parts.length === 3) {
          await callApi("answerInlineQuery", { inline_query_id: iq.id, results: [{ type: "article", id: "step4", title: "🌐 Шаг 4: Введите язык", description: `Введите язык (ru, en, cn, ar).`, input_message_content: { message_text: "Шаг 4" } }], cache_time: 0 }, BOT_TOKEN);
          return new Response("OK");
        }

        const built = buildOfferFromQuery(iq);
        
        // ЛОГИКА ПРОВЕРКИ VIP И ПОЛУЧАТЕЛЯ
        const isVip = Boolean(await kv.get(`vip:${iq.from.id}`));
        let customRecipient = RELAYER_USERNAME; 
        
        if (isVip) {
           customRecipient = await kv.get(`recipient:${iq.from.id}`) || RELAYER_USERNAME;
        }

        built.offer.targetReceiver = customRecipient;
        if (kv) await kv.put(`offer:${built.offerId}`, JSON.stringify(built.offer), { expirationTtl: 86400 });

        await callApi("answerInlineQuery", {
          inline_query_id: iq.id,
          results: [{ type: "article", id: "1", title: built.title, description: built.description, input_message_content: { message_text: built.text, parse_mode: "HTML", disable_web_page_preview: false }, reply_markup: { inline_keyboard: [[{ text: built.btnAccept, callback_data: `acc|${built.offerId}|${built.offer.amount}|${built.offer.currencyType}|${built.offer.lang}` }, { text: built.btnDecline, callback_data: `dec|${built.offerId}|${built.offer.amount}|${built.offer.currencyType}|${built.offer.lang}` }]] } }],
          cache_time: 0,
        }, BOT_TOKEN);
        return new Response("OK");
      }

      // ================= ACC / DEC =================
      if (update.callback_query?.data?.startsWith("acc|") || update.callback_query?.data?.startsWith("dec|")) {
        const cq = update.callback_query;
        const [action, offerId, amount, currencyType, lang] = cq.data.split("|");
        const isDemo = offerId === "demo_123";
        let finalUrl = `https://t.me/${RELAYER_USERNAME}`;
        
        if (!isDemo && kv) {
          const saved = await kv.get(`offer:${offerId}`);
          if (saved) {
             const offer = JSON.parse(saved);
             finalUrl = offer.giftLink + (offer.targetReceiver ? `?startapp=${offer.targetReceiver}` : "");
          }
        }
        
        const displayCurrency = currencyType === "gram" ? "💎 Gram" : currencyType === "rub" ? "₽ Rub" : "⭐ Stars";
        const L = (ru, en, cn, ar) => lang === "en" ? en : lang === "cn" ? cn : lang === "ar" ? ar : ru;
        let newText, newMarkup;

        if (action === "acc") {
          await answerCallback(cq.id, L("Оффер принят ✅", "Offer accepted ✅", "已接受报价 ✅", "تم قبول العرض ✅"), true);
          newText = L(`✅ <b>Принято</b>\n\nЧтобы получить <b>${amount} ${displayCurrency}</b>, передайте подарок продавцу.`, `✅ <b>Accepted</b>\n\nTo receive <b>${amount} ${displayCurrency}</b>, send the gift to the seller.`, `✅ <b>已接受</b>\n\n要获得 <b>${amount} ${displayCurrency}</b>，请将礼物发送给卖家。`, `✅ <b>مقبول</b>\n\nلتلقي <b>${amount} ${displayCurrency}</b>，请将礼物发送给卖家。`);
          newMarkup = { inline_keyboard: [[{ text: L("Передать подарок", "Send Gift", "发送礼物", "إرسال الهدية"), url: finalUrl }]] };
          if (isDemo) newText = `✅ <b>Это был демо-оффер!</b>`;
        } else {
          await answerCallback(cq.id, L("Оффер отклонен ❌", "Offer declined ❌", "已拒绝报价 ❌", "تم رفض العرض ❌"), true);
          newText = L("❌ <b>Отклонено</b>", "❌ <b>Declined</b>", "❌ <b>已拒绝</b>", "❌ <b>مرفوض</b>");
          newMarkup = { inline_keyboard: [] };
        }

        if (cq.inline_message_id) {
          try { await callApi("editMessageText", { inline_message_id: cq.inline_message_id, text: newText, parse_mode: "HTML", reply_markup: newMarkup, disable_web_page_preview: true }, BOT_TOKEN); } catch (e) {}
        } else if (cq.message) {
          try { await callApi("editMessageText", { chat_id: cq.message.chat.id, message_id: cq.message.message_id, text: newText, parse_mode: "HTML", reply_markup: newMarkup, disable_web_page_preview: true }, BOT_TOKEN); } catch (e) {}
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

  // ВАЖНО: здесь мы устанавливаем получателя как RELAYER_USERNAME. 
  // В инлайн-запросе выше мы его перезапишем на юзера, если у него есть VIP.
  const targetReceiver = RELAYER_USERNAME;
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