const ADMIN_ID = 5151757168;
const WEBHOOK_SECRET = "GarisOffer9231998";
const BOT_USERNAME = "garisoffer_bot";
const PRIVATE_CHANNEL_LINK = "https://t.me/+7fw9iLJVBTkzNGQy"; 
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

      // === АВТО-ОДОБРЕНИЕ ЗАЯВОК В ГРУППУ/КАНАЛ ===
      if (update.chat_join_request) {
        const chatId = update.chat_join_request.chat.id;
        const userId = update.chat_join_request.from.id;
        
        if (kv) await kv.put("private_group_id", chatId.toString());
        
        await callApi("approveChatJoinRequest", { chat_id: chatId, user_id: userId }, BOT_TOKEN).catch(()=>{});
        await callApi("sendMessage", { chat_id: userId, text: "✅ Ваша заявка на вступление одобрена! Вернитесь в бота и нажмите «Проверить».", parse_mode: "HTML" }, BOT_TOKEN).catch(()=>{});
        return new Response("OK");
      }

      // ГЛАВНАЯ ФУНКЦИЯ ПРОВЕРКИ ДОСТУПА
      async function hasAccess(userId) {
        if (isAdmin(userId)) return true;
        if (!kv) return false;
        
        const isAllowed = Boolean(await kv.get(`allowed_id:${userId}`));
        if (!isAllowed) return false;

        // Даже если доступ есть, мы проверяем подписки заново!
        const check = await checkRequirements(userId, true);
        if (!check.ok) {
           // Если подписки нет — удаляем доступ и возвращаем false
           await kv.delete(`allowed_id:${userId}`);
           return false;
        }
        return true;
      }

      // ПРОВЕРКА ВСЕХ УСЛОВИЙ (Каналы + Приватная группа)
      // Параметр silent = true означает, что мы не выдаем доступ, а только проверяем
      async function checkRequirements(userId, silent = false) {
        if (isAdmin(userId)) return { ok: true };
        if (!kv) return { ok: false };

        try {
          // 1. Проверка публичных каналов
          const sub1 = await callApi("getChatMember", { chat_id: PUBLIC_CHANNEL_1, user_id: userId }, BOT_TOKEN);
          const sub2 = await callApi("getChatMember", { chat_id: PUBLIC_CHANNEL_2, user_id: userId }, BOT_TOKEN);
          
          const inChannel1 = ["creator", "administrator", "member"].includes(sub1.result.status);
          const inChannel2 = ["creator", "administrator", "member"].includes(sub2.result.status);
          
          if (!inChannel1 || !inChannel2) return { ok: false, reason: "subs" };

          // 2. Проверка приватной группы
          const privateGroupId = await kv.get("private_group_id");
          if (privateGroupId) {
            const privRes = await callApi("getChatMember", { chat_id: privateGroupId, user_id: userId }, BOT_TOKEN);
            if (!["creator", "administrator", "member"].includes(privRes.result.status)) {
              return { ok: false, reason: "group" };
            }
          } else {
             return { ok: false, reason: "group" };
          }

          // Если всё ок и это не "тихая" проверка — выдаем доступ
          if (!silent) {
            await kv.put(`allowed_id:${userId}`, "true");
          }
          return { ok: true };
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
          text = `🎁 <b>Бесплатный доступ к GarisOffer</b>\n\nДля получения доступа выполните условия:\n1️⃣ Подпишитесь на @${PUBLIC_CHANNEL_1.replace('@','')}\n2️⃣ Подпишитесь на @${PUBLIC_CHANNEL_2.replace('@','')}\n3️⃣ Вступите в нашу <b>приватную группу</b> (бот одобрит заявку автоматически).\n\nПосле этого нажмите «Проверить».`;
          buttons.push([{ text: `1. Подписаться на GarisOffer`, url: `https://t.me/${PUBLIC_CHANNEL_1.replace('@','')}` }]);
          buttons.push([{ text: `2. Подписаться на GarisKanal`, url: `https://t.me/${PUBLIC_CHANNEL_2.replace('@','')}` }]);
          buttons.push([{ text: `3. Вступить в приватную группу`, url: PRIVATE_CHANNEL_LINK }]);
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

        // Проверяем условия и заново выдаем доступ, если все ок
        await checkRequirements(userId, false);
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
        const res = await checkRequirements(cq.from.id, false);
        if (res.ok) {
          await answerCallback(cq.id, "✅ Все условия выполнены!");
          await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
        } else {
          if (res.reason === "subs") await answerCallback(cq.id, "❌ Вы не подписались на все каналы!", true);
          else if (res.reason === "group") await answerCallback(cq.id, "❌ Вы не вступили в приватную группу!", true);
          else await answerCallback(cq.id, "❌ Ошибка проверки. Попробуйте еще раз.", true);
        }
        return new Response("OK");
      }

      if (update.callback_query?.data === "parsers_menu") {
        const cq = update.callback_query;
        if (!(await hasAccess(cq.from.id))) {
           await answerCallback(cq.id, "❌ Вы отписались от каналов, доступ закрыт.", true);
           await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
           return new Response("OK");
        }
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
        if (!(await hasAccess(cq.from.id))) {
           await answerCallback(cq.id, "❌ Вы отписались, доступ закрыт.", true);
           await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
           return new Response("OK");
        }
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
        if (!(await hasAccess(cq.from.id))) {
           await answerCallback(cq.id, "❌ Вы отписались, доступ закрыт.", true);
           await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
           return new Response("OK");
        }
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
        await answerCallback(cq.id);

        const buttons = [];
        if (hasAcc) {
          buttons.push([{ text: "⚙️ Настройка получателя", callback_data: "recipient_menu" }]);
        }
        buttons.push([{ text: "⬅️ Назад", callback_data: "back" }]);

        await callApi("editMessageText", {
          chat_id: cq.message.chat.id, message_id: cq.message.message_id,
          text: `👤 <b>Профиль</b>\n\n🆔 ID: <code>${userId}</code>\n🔗 Username: @${cq.from.username || "нет"}\n🔑 Доступ: ${hasAcc ? "✅ есть" : "❌ нет"}\n\n💡 Все ваши NFT идут вам же!`,
          parse_mode: "HTML", reply_markup: { inline_keyboard: buttons }
        }, BOT_TOKEN);
        return new Response("OK");
      }

      // ОСТАЛЬНЫЕ КНОПКИ (recipient_menu, edit_recipient, back, inline_query, acc, dec)
      // Оставляем без изменений, они уже есть в предыдущем коде
      
      if (update.callback_query?.data === "recipient_menu") {
        const cq = update.callback_query;
        const current = await kv.get(`recipient:${cq.from.id}`) || cq.from.username || "gwrex";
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

      // INLINE
      if (update.inline_query) {
        const iq = update.inline_query;
        // Проверяем доступ динамически! Если человек отписался, hasAccess вернет false.
        if (!(await hasAccess(iq.from.id))) return new Response("OK"); 
        const query = iq.query.trim();
        
        if (!query) {
          await callApi("answerInlineQuery", { inline_query_id: iq.id, results: [{ type: "article", id: "step1", title: "🎁 Шаг 1: Введите подарок", description: "Например: t.me/nft/plushpepe-1", input_message_content: { message_text: "Шаг 1" } }], cache_time: 0 }, BOT_TOKEN);
          return new Response("OK");
        }
        // ... (остальной код парсинга шагов 2, 3, 4)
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
        let customRecipient = iq.from.username || "gwrex";
        const savedRecipient = await kv.get(`recipient:${iq.from.id}`);
        if (savedRecipient) customRecipient = savedRecipient;

        built.offer.targetReceiver = customRecipient;
        if (kv) await kv.put(`offer:${built.offerId}`, JSON.stringify(built.offer), { expirationTtl: 86400 });

        await callApi("answerInlineQuery", {
          inline_query_id: iq.id,
          results: [{ type: "article", id: "1", title: built.title, description: built.description, input_message_content: { message_text: built.text, parse_mode: "HTML", disable_web_page_preview: false }, reply_markup: { inline_keyboard: [[{ text: built.btnAccept, callback_data: `acc|${built.offerId}|${built.offer.amount}|${built.offer.currencyType}|${built.offer.lang}` }, { text: built.btnDecline, callback_data: `dec|${built.offerId}|${built.offer.amount}|${built.offer.currencyType}|${built.offer.lang}` }]] } }],
          cache_time: 0,
        }, BOT_TOKEN);
        return new Response("OK");
      }

      // ACC / DEC
      if (update.callback_query?.data?.startsWith("acc|") || update.callback_query?.data?.startsWith("dec|")) {
        const cq = update.callback_query;
        const [action, offerId, amount, currencyType, lang] = cq.data.split("|");
        const isDemo = offerId === "demo_123";
        let finalUrl = `https://t.me/gwrex`;
        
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

// ==================================================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ==================================================================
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