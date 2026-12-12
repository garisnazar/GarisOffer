const ADMIN_ID = 5151757168;
const WEBHOOK_SECRET = "GarisOffer9231998";
const BOT_USERNAME = "garisoffer_bot";
const PRIVATE_GROUP_LINK = "https://t.me/+7fw9iLJVBTkzNGQy"; 
// ВАЖНО: Сюда нужно вставить числовой ID группы. Как его узнать написано ниже.
const PRIVATE_GROUP_ID = "-1005813311043"; 
const PUBLIC_CHANNEL_1 = "@GarisOffer";
const PUBLIC_CHANNEL_2 = "@GarisKanal";

export default {
  async fetch(request, env, ctx) {
    const BOT_TOKEN = env.BOT_TOKEN;
    const kv = env.USERS_KV;

    if (!BOT_TOKEN) return new Response("Bot token is not configured", { status: 500 });
    const url = new URL(request.url);

    // ================= TELEGRAM WEBHOOK =================
    if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== WEBHOOK_SECRET) {
      return new Response("Forbidden", { status: 403 });
    }
    if (request.method !== "POST") return new Response("OK", { status: 200 });

    try {
      const update = await request.json();
      const isAdmin = (userId) => userId === ADMIN_ID;

      // Если кто-то подает заявку, мы просто одобряем
      if (update.chat_join_request) {
        await callApi("approveChatJoinRequest", { chat_id: update.chat_join_request.chat.id, user_id: update.chat_join_request.from.id }, BOT_TOKEN).catch(()=>{});
        return new Response("OK");
      }

      async function hasAccess(userId) {
        if (isAdmin(userId)) return true;
        if (!kv) return false;
        return Boolean(await kv.get(`allowed_id:${userId}`));
      }

      // ПРОВЕРКА ВСЕХ УСЛОВИЙ (Возвращает объект с галочками)
      async function checkRequirements(userId) {
        if (isAdmin(userId)) return { ok: true, ch1: true, ch2: true, grp: true };
        if (!kv) return { ok: false, ch1: false, ch2: false, grp: false };

        let ch1 = false, ch2 = false, grp = false;

        try {
          // 1. Проверка первого канала
          const sub1 = await callApi("getChatMember", { chat_id: PUBLIC_CHANNEL_1, user_id: userId }, BOT_TOKEN);
          ch1 = ["creator", "administrator", "member"].includes(sub1.result.status);
        } catch (e) {}

        try {
          // 2. Проверка второго канала
          const sub2 = await callApi("getChatMember", { chat_id: PUBLIC_CHANNEL_2, user_id: userId }, BOT_TOKEN);
          ch2 = ["creator", "administrator", "member"].includes(sub2.result.status);
        } catch (e) {}

        try {
          // 3. Проверка группы (по ID)
          const privRes = await callApi("getChatMember", { chat_id: PRIVATE_GROUP_ID, user_id: userId }, BOT_TOKEN);
          grp = ["creator", "administrator", "member"].includes(privRes.result.status);
        } catch (e) {}

        const ok = ch1 && ch2 && grp;
        if (ok) {
          await kv.put(`allowed_id:${userId}`, "true");
        } else {
          // Если отписался — забираем доступ
          await kv.delete(`allowed_id:${userId}`);
        }
        return { ok, ch1, ch2, grp };
      }

      async function answerCallback(callbackId, text = "", alert = false) {
        try { await callApi("answerCallbackQuery", { callback_query_id: callbackId, text, show_alert: alert }, BOT_TOKEN); } catch (e) {}
      }

      // ================= ГЛАВНОЕ МЕНЮ С ГАЛОЧКАМИ =================
      async function showStartMenu(chatId, userId, messageId = null) {
        const req = await checkRequirements(userId);
        
        let text = "", buttons = [];

        if (!req.ok) {
          // Формируем красивые галочки
          const icon1 = req.ch1 ? "✅" : "❌";
          const icon2 = req.ch2 ? "✅" : "❌";
          const icon3 = req.grp ? "✅" : "❌";

          text = `🎁 <b>Бесплатный доступ к GarisOffer</b>\n\nДля получения доступа выполните условия:\n\n` +
                 `${icon1} 1. Подписка на @${PUBLIC_CHANNEL_1.replace('@','')}\n` +
                 `${icon2} 2. Подписка на @${PUBLIC_CHANNEL_2.replace('@','')}\n` +
                 `${icon3} 3. Вступление в приватную группу\n\n` +
                 `После выполнения всех условий нажмите «Проверить».`;

          buttons.push([{ text: `1. Подписаться на GarisOffer`, url: `https://t.me/${PUBLIC_CHANNEL_1.replace('@','')}` }]);
          buttons.push([{ text: `2. Подписаться на GarisKanal`, url: `https://t.me/${PUBLIC_CHANNEL_2.replace('@','')}` }]);
          buttons.push([{ text: `3. Вступить в приватную группу`, url: PRIVATE_GROUP_LINK }]);
          buttons.push([{ text: `🔄 Проверить условия`, callback_data: "check_reqs" }]);
          buttons.push([{ text: "👤 Профиль", callback_data: "profile" }]);
        } else {
          text = `✅ <b>Доступ открыт!</b>\n\n💡 Все ваши NFT идут вам же. Выберите действие:`;
          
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

        await showStartMenu(update.message.chat.id, userId);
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
          await answerCallback(cq.id, "✅ Все условия выполнены!");
        } else {
          await answerCallback(cq.id, "❌ Вы выполнили не все условия. Посмотрите на галочки!", true);
        }
        // Перерисовываем меню с новыми галочками
        await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
        return new Response("OK");
      }

      // ... (Остальные кнопки: parsers_menu, show_demo, how_to_offer, profile и т.д. остаются без изменений)
      // Для экономии места я их не дублирую, они идентичны предыдущему коду.
      // Вставь их сюда!

      return new Response("OK");
    } catch (error) {
      return new Response("Error: " + error.message, { status: 500 });
    }
  }
};

// ... (Функции collectStats, addUser, removeUser, broadcast, callApi, sendOfferMessage, buildOfferFromQuery остаются как были)