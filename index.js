const ADMIN_ID = 5151757168;
const WEBHOOK_SECRET = "GarisOffer9231998";
const BOT_USERNAME = "garisoffer_bot";
const CHANNEL_ID = "@GarisOffer"; 

export default {
  async fetch(request, env, ctx) {
    const BOT_TOKEN = env.BOT_TOKEN;
    const kv = env.USERS_KV;

    if (!BOT_TOKEN) return new Response("Bot token is not configured", { status: 500 });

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

      async function isSubscribed(userId) {
        if (isAdmin(userId)) return true;
        try {
          const res = await callApi("getChatMember", { chat_id: CHANNEL_ID, user_id: userId }, BOT_TOKEN);
          return ["creator", "administrator", "member"].includes(res.result.status);
        } catch (e) {
          return false;
        }
      }

      async function answerCallback(callbackId, text = "", alert = false) {
        try {
          await callApi("answerCallbackQuery", {
            callback_query_id: callbackId, text, show_alert: alert,
          }, BOT_TOKEN);
        } catch (e) {}
      }

      // ================= ГЛАВНОЕ МЕНЮ =================
      async function showStartMenu(chatId, userId, messageId = null) {
        const subbed = await isSubscribed(userId);
        const access = await hasAccess(userId);
        
        let text = "";
        let buttons = [];

        if (!subbed) {
          text = `⚠️ <b>Для использования бота подпишитесь на канал</b>\n\n👇 Нажмите кнопку ниже, а затем «🔄 Проверить»`;
          buttons.push([{ text: "📢 Подписаться на канал", url: `https://t.me/${CHANNEL_ID.replace('@', '')}` }]);
          buttons.push([{ text: "🔄 Проверить", callback_data: "check" }]);
        } else if (!access) {
          text = `🔒 <b>У вас нету доступа к созданию офферов</b>\nЧтобы получить доступ, свяжитесь с администратором.`;
          buttons.push([{ text: "✉️ Связаться с админом", url: "https://t.me/AnonGarisBot" }]);
          buttons.push([{ text: "👤 Профиль", callback_data: "profile" }]);
        } else {
          text = `✅ <b>У вас есть доступ к созданию офферов!</b>\nВыберите действие в меню ниже:`;
          buttons.push([{ text: "🎬 Как выглядят офферы", callback_data: "show_demo" }]);
          buttons.push([
            { text: "📝 Как создать оффер", callback_data: "how_to_offer" },
            { text: "👤 Профиль", callback_data: "profile" }
          ]);
        }

        const payload = {
          chat_id: chatId, text, parse_mode: "HTML",
          disable_web_page_preview: true,
          reply_markup: { inline_keyboard: buttons },
        };

        if (messageId) {
          try { await callApi("editMessageText", { ...payload, message_id: messageId }, BOT_TOKEN); }
          catch(e) { await callApi("sendMessage", payload, BOT_TOKEN); }
        } else {
          await callApi("sendMessage", payload, BOT_TOKEN);
        }
      }

      // ================= КОМАНДЫ =================
      if (update.message?.text?.startsWith("/start")) {
        const userId = update.message.from.id;
        const username = update.message.from.username || null;

        if (kv) {
          await kv.put(`user:${userId}`, username || "no_username");
          if (username) await kv.put(`username_id:${username.toLowerCase()}`, userId.toString());
        }

        const parts = update.message.text.split(/\s+/);
        const payload = parts[1];
        
        if (payload?.startsWith("offer_") && kv) {
          const offerId = payload.replace("offer_", "");
          const saved = await kv.get(`offer:${offerId}`);
          if (saved) {
            const offer = JSON.parse(saved);
            await sendOfferMessage(update.message.chat.id, offerId, offer, BOT_TOKEN);
            return new Response("OK");
          }
        }

        await showStartMenu(update.message.chat.id, userId);
        return new Response("OK");
      }

      if (update.message?.text === "/stats") {
        if (!isAdmin(update.message.from.id) || !kv) return new Response("OK");
        const data = await collectStats(kv);
        let text = `📊 <b>Статистика</b>\n\n` +
          `👥 Всего пользователей: ${data.totalUsers}\n` +
          `👤 С доступом: ${data.accessList.length}\n` +
          `📦 Офферов: ${data.totalOffers}`;
        if (data.accessList.length) text += `\n\n📋 <b>С доступом:</b>\n${data.accessList.join("\n")}`;
        await callApi("sendMessage", { chat_id: update.message.chat.id, text, parse_mode: "HTML" }, BOT_TOKEN);
        return new Response("OK");
      }

      if (update.message?.text?.startsWith("/add ")) {
        if (!isAdmin(update.message.from.id) || !kv) return new Response("OK");
        const target = update.message.text.split(/\s+/)[1];
        const r = await addUser(kv, target);
        
        await callApi("sendMessage", {
          chat_id: update.message.chat.id,
          text: r.ok ? "✅ Доступ выдан." : "⚠️ Пользователь не найден. Пусть сначала нажмёт /start.",
        }, BOT_TOKEN);

        if (r.ok && r.id) {
          try {
            await callApi("sendMessage", {
              chat_id: r.id,
              text: `🎉 <b>Вам выдан доступ к созданию офферов!</b>\n\nНапишите /start, чтобы посмотреть инструкцию.`,
              parse_mode: "HTML"
            }, BOT_TOKEN);
          } catch (e) {}
        }
        return new Response("OK");
      }

      if (update.message?.text?.startsWith("/remove")) {
        if (!isAdmin(update.message.from.id) || !kv) return new Response("OK");
        const chatId = update.message.chat.id;
        const target = update.message.text.split(/\s+/)[1];
        if (!target) {
          await callApi("sendMessage", { chat_id: chatId, text: "Формат: /remove <id|@username|all>" }, BOT_TOKEN);
          return new Response("OK");
        }
        await removeUser(kv, target);
        await callApi("sendMessage", {
          chat_id: chatId,
          text: target.toLowerCase() === "all" ? "🗑 Список доступа полностью очищен." : "🗑 Доступ удалён.",
        }, BOT_TOKEN);
        return new Response("OK");
      }

      if (update.message?.text?.startsWith("/ads ")) {
        if (!isAdmin(update.message.from.id) || !kv) return new Response("OK");
        const text = update.message.text.replace(/^\/ads\s+/, "");
        const r = await broadcast(kv, text, BOT_TOKEN);
        await callApi("sendMessage", {
          chat_id: update.message.chat.id,
          text: `✅ Рассылка завершена.\n\n📨 Доставлено: ${r.delivered}\n❌ Ошибок: ${r.failed}`,
        }, BOT_TOKEN);
        return new Response("OK");
      }

      // ================= КНОПКИ =================

      if (update.callback_query?.data === "check") {
        const cq = update.callback_query;
        const subbed = await isSubscribed(cq.from.id);
        
        if (subbed) {
          await answerCallback(cq.id, "✅ Подписка подтверждена!");
          await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
        } else {
          await answerCallback(cq.id, "❌ Вы ещё не подписались на канал", true);
        }
        return new Response("OK");
      }

      if (update.callback_query?.data === "show_demo") {
        const cq = update.callback_query;
        await answerCallback(cq.id, "👀 Смотрите пример ниже", false);
        
        const demoText = `<b>Пользователь предлагает Вам</b>\n\n<b>500 ⭐ Stars</b> за подарок <a href="https://t.me/nft/PrettyPosy-5375">Pretty Posy #5375</a>`;
        
        await callApi("sendMessage", {
          chat_id: cq.message.chat.id,
          text: demoText,
          parse_mode: "HTML",
          disable_web_page_preview: false,
          reply_markup: {
            inline_keyboard: [
              [{ text: "Принять", callback_data: `acc|demo_123|500|stars|ru` }],
              [{ text: "Отклонить", callback_data: `dec|demo_123|500|stars|ru` }]
            ]
          }
        }, BOT_TOKEN);
        
        return new Response("OK");
      }

      if (update.callback_query?.data === "how_to_offer") {
        const cq = update.callback_query;
        await answerCallback(cq.id);
        try {
          await callApi("editMessageText", {
            chat_id: cq.message.chat.id, message_id: cq.message.message_id,
            text: `📝 <b>Как создать оффер:</b>\n\nНапишите в любом чате:\n<code>@${BOT_USERNAME} [подарок] [цена] [валюта]</code>\n\n<b>Пример:</b>\n<code>@${BOT_USERNAME} t.me/nft/PrettyPosy-5375 500 stars</code>`,
            parse_mode: "HTML", disable_web_page_preview: true,
            reply_markup: { inline_keyboard: [[{ text: "⬅️ Назад", callback_data: "back" }]] },
          }, BOT_TOKEN);
        } catch(e) {}
        return new Response("OK");
      }

      if (update.callback_query?.data === "profile") {
        const cq = update.callback_query;
        const userId = cq.from.id;
        const hasAcc = await hasAccess(userId);
        const access = hasAcc ? "✅ есть" : "❌ нет";
        
        await answerCallback(cq.id);

        const buttons = [];
        if (hasAcc) {
          buttons.push([{ text: "📦 Парсеры", callback_data: "parsers_menu" }]);
        }
        buttons.push([{ text: "⬅️ Назад", callback_data: "back" }]);

        try {
          await callApi("editMessageText", {
            chat_id: cq.message.chat.id, message_id: cq.message.message_id,
            text: `👤 <b>Ваш профиль</b>\n\n` +
                  `🆔 ID: <code>${userId}</code>\n` +
                  `🔗 Username: @${cq.from.username || "отсутствует"}\n` +
                  `🔑 Доступ: ${access}\n\n` +
                  `💡 <b>Что такое «Фейк офферы»?</b>\n` +
                  `Это интерактивные сообщения с кнопками «Принять» и «Отклонить». Они выглядят как настоящие сделки, но <b>не списывают</b> реальные звезды или подарки. Используются для розыгрышей, мемов, шуток над друзьями или демонстрации интерфейса.`,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: buttons },
          }, BOT_TOKEN);
        } catch(e) {}
        return new Response("OK");
      }

      if (update.callback_query?.data === "parsers_menu") {
        const cq = update.callback_query;
        
        if (!(await hasAccess(cq.from.id))) {
           await answerCallback(cq.id, "❌ У вас нет доступа", true);
           return new Response("OK");
        }

        await answerCallback(cq.id);
        try {
          await callApi("editMessageText", {
            chat_id: cq.message.chat.id, message_id: cq.message.message_id,
            text: `📦 <b>Парсеры подарков</b>\n\n` +
                  `Выберите парсер ниже, чтобы найти нужные NFT или подарки для офферов:\n\n` +
                  `🥇 <b>Парсер №1 (Лучший)</b> — <a href="https://t.me/uzhunterssbot?start=ref_5151757168">uzhunterssbot</a>\n` +
                  `🥈 <b>Парсер №2</b> — <a href="https://t.me/GiftTracckk_bot">GiftTracckk_bot</a>`,
            parse_mode: "HTML",
            disable_web_page_preview: true,
            reply_markup: { 
              inline_keyboard: [
                [{ text: "🥇 Парсер №1 (Лучший)", url: "https://t.me/uzhunterssbot?start=ref_5151757168" }],
                [{ text: "🥈 Парсер №2", url: "https://t.me/GiftTracckk_bot" }],
                [{ text: "⬅️ Назад", callback_data: "profile" }]
              ] 
            },
          }, BOT_TOKEN);
        } catch(e) {}
        return new Response("OK");
      }

      if (update.callback_query?.data === "back") {
        const cq = update.callback_query;
        await answerCallback(cq.id);
        await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
        return new Response("OK");
      }

      // ================= ПОШАГОВЫЙ INLINE ОФФЕР =================
      if (update.inline_query) {
        const iq = update.inline_query;
        if (!(await isSubscribed(iq.from.id)) || !(await hasAccess(iq.from.id))) return new Response("OK"); 

        const query = iq.query.trim();
        
        // ШАГ 1: Пустой запрос - просим подарок
        if (!query) {
          await callApi("answerInlineQuery", {
            inline_query_id: iq.id,
            results: [{
              type: "article", id: "step1",
              title: "🎁 Шаг 1: Введите подарок",
              description: "Например: t.me/nft/PrettyPosy-5375 или просто PrettyPosy-5375",
              input_message_content: { message_text: "Шаг 1: Введите подарок" }
            }],
            cache_time: 0,
          }, BOT_TOKEN);
          return new Response("OK");
        }

        const parts = query.split(/\s+/);
        
        // ШАГ 2: Введен подарок - просим цену
        if (parts.length === 1) {
          await callApi("answerInlineQuery", {
            inline_query_id: iq.id,
            results: [{
              type: "article", id: "step2",
              title: "💰 Шаг 2: Введите цену",
              description: `Подарок: ${parts[0]}. Теперь добавьте цену (например: ${query} 500)`,
              input_message_content: { message_text: "Шаг 2: Введите цену" }
            }],
            cache_time: 0,
          }, BOT_TOKEN);
          return new Response("OK");
        }

        // ШАГ 3: Введена цена - просим валюту
        if (parts.length === 2) {
          await callApi("answerInlineQuery", {
            inline_query_id: iq.id,
            results: [{
              type: "article", id: "step3",
              title: "💎 Шаг 3: Введите валюту",
              description: `Подарок: ${parts[0]}, Цена: ${parts[1]}. Добавьте валюту (stars, gram, rub)`,
              input_message_content: { message_text: "Шаг 3: Введите валюту" }
            }],
            cache_time: 0,
          }, BOT_TOKEN);
          return new Response("OK");
        }

        // ШАГ 4: Введена валюта - просим язык
        if (parts.length === 3) {
          await callApi("answerInlineQuery", {
            inline_query_id: iq.id,
            results: [{
              type: "article", id: "step4",
              title: "🌐 Шаг 4: Введите язык",
              description: `Все данные есть. Добавьте язык (ru, en, cn, ar). Пример: ${query} ru`,
              input_message_content: { message_text: "Шаг 4: Введите язык" }
            }],
            cache_time: 0,
          }, BOT_TOKEN);
          return new Response("OK");
        }

        // ШАГ 5: Всё введено — генерируем красивый оффер
        const built = buildOfferFromQuery(iq);
        if (kv) await kv.put(`offer:${built.offerId}`, JSON.stringify(built.offer), { expirationTtl: 86400 });

        await callApi("answerInlineQuery", {
          inline_query_id: iq.id,
          results: [{
            type: "article", 
            id: "1", 
            title: built.title, 
            description: built.description,
            input_message_content: { 
              message_text: built.text, 
              parse_mode: "HTML",
              disable_web_page_preview: false // ВКЛЮЧАЕМ ПРЕВЬЮ (КАРТИНКУ) ПОДАРКА
            },
            reply_markup: {
              inline_keyboard: [
                [{ text: built.btnAccept, callback_data: `acc|${built.offerId}|${built.offer.amount}|${built.offer.currencyType}|${built.offer.lang}` }],
                [{ text: built.btnDecline, callback_data: `dec|${built.offerId}|${built.offer.amount}|${built.offer.currencyType}|${built.offer.lang}` }],
              ],
            },
          }],
          cache_time: 0,
        }, BOT_TOKEN);
        return new Response("OK");
      }

      // ================= ПРИНЯТЬ / ОТКЛОНИТЬ =================
      if (update.callback_query?.data?.startsWith("acc|") || update.callback_query?.data?.startsWith("dec|")) {
        const cq = update.callback_query;
        const [action, offerId, amount, currencyType, lang] = cq.data.split("|");
        
        const isDemo = offerId === "demo_123";
        
        let finalUrl = "https://t.me/gwrex";
        if (!isDemo && kv) {
          const saved = await kv.get(`offer:${offerId}`);
          if (saved) {
             const offer = JSON.parse(saved);
             finalUrl = offer.giftLink || "https://t.me/gwrex"; 
          }
        }
        
        const displayCurrency = currencyType === "gram" ? "💎 Gram" : currencyType === "rub" ? "₽ Rub" : "⭐ Stars";
        const L = (ru, en, cn, ar) => lang === "en" ? en : lang === "cn" ? cn : lang === "ar" ? ar : ru;

        let newText, newMarkup;
        if (action === "acc") {
          await answerCallback(cq.id, L("Оффер принят ✅", "Offer accepted ✅", "已接受报价 ✅", "تم قبول العرض ✅"), true);
          newText = L(`✅ <b>Принято</b>\n\nЧтобы получить <b>${amount} ${displayCurrency}</b>, передайте подарок продавцу.`, `✅ <b>Accepted</b>\n\nTo receive <b>${amount} ${displayCurrency}</b>, send the gift to the seller.`, `✅ <b>已接受</b>\n\n要获得 <b>${amount} ${displayCurrency}</b>，请将礼物发送给卖家。`, `✅ <b>مقبول</b>\n\nلتلقي <b>${amount} ${displayCurrency}</b>，请将礼物发送给卖家。`);
          
          newMarkup = { inline_keyboard: [[{ text: L("Передать подарок", "Send Gift", "发送礼物", "إرسال الهدية"), url: finalUrl }]] };
          
          if (isDemo) newText = `✅ <b>Это был демо-оффер!</b>\n\nВ реальности здесь бы появилась кнопка перехода к продавцу.`;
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
      console.error("ОШИБКА:", error.message);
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
  const { amount, currencyType, giftLink, lang } = offer;
  const cur = currencyType === "gram" ? "💎 Gram" : currencyType === "rub" ? "₽ Rub" : "⭐ Stars";
  
  // Извлекаем красивое название подарка из ссылки (например, PrettyPosy-5375 -> Pretty Posy #5375)
  let giftName = "Подарок";
  const match = giftLink.match(/nft\/([A-Za-z0-9_-]+)/);
  if (match) {
    giftName = match[1].replace(/-/g, " #").replace(/([a-z])([A-Z])/g, '$1 $2');
  }

  const L = (ru, en, cn, ar) => lang === "en" ? en : lang === "cn" ? cn : lang === "ar" ? ar : ru;
  
  // Форматируем текст так, чтобы Telegram подтянул красивую картинку (disable_web_page_preview: false)
  const text = L(
    `<b>Пользователь предлагает Вам</b>\n\n<b>${amount} ${cur}</b> за подарок <a href="${giftLink}">${giftName}</a>`, 
    `<b>User offers you</b>\n\n<b>${amount} ${cur}</b> for gift <a href="${giftLink}">${giftName}</a>`,
    `<b>用户向您提供</b>\n\n<b>${amount} ${cur}</b> 换取礼物 <a href="${giftLink}">${giftName}</a>`,
    `<b>المستخدم يعرض عليك</b>\n\n<b>${amount} ${cur}</b> مقابل هدية <a href="${giftLink}">${giftName}</a>`
  );

  await callApi("sendMessage", { 
    chat_id: chatId, 
    text, 
    parse_mode: "HTML", 
    disable_web_page_preview: false, // ВКЛЮЧАЕМ КАРТИНКУ ПОДАРКА
    reply_markup: { 
      inline_keyboard: [
        [{ text: L("Принять", "Accept", "接受", "قبول"), callback_data: `acc|${offerId}|${amount}|${currencyType}|${lang}` }], 
        [{ text: L("Отклонить", "Decline", "拒绝", "رفض"), callback_data: `dec|${offerId}|${amount}|${currencyType}|${lang}` }]
      ] 
    } 
  }, BOT_TOKEN);
}

function buildOfferFromQuery(iq) {
  // Разбиваем введенный текст на составляющие
  const parts = iq.query.trim().split(/\s+/);
  
  const rawGift = parts[0] || "";
  const amount = parts[1] || "0";
  const currencyStr = (parts[2] || "stars").toLowerCase();
  const lang = (parts[3] || "ru").toLowerCase();

  // Формируем красивую ссылку
  let giftLink = "";
  if (rawGift) {
    let link = rawGift.replace(/^https?:\/\//, "");
    if (!link.startsWith("t.me")) link = "t.me/nft/" + link;
    giftLink = "https://" + link;
  }
  
  // Красивое название подарка
  let giftName = "Подарок";
  const match = giftLink.match(/nft\/([A-Za-z0-9_-]+)/);
  if (match) {
    giftName = match[1].replace(/-/g, " #").replace(/([a-z])([A-Z])/g, '$1 $2');
  }

  // Определяем валюту
  let currencyType = "stars"; 
  let cur = "⭐ Stars";
  if (currencyStr.includes("gram") || currencyStr.includes("ton")) { currencyType = "gram"; cur = "💎 Gram"; }
  else if (currencyStr.includes("rub") || currencyStr.includes("руб")) { currencyType = "rub"; cur = "₽ Rub"; }

  const targetReceiver = iq.from.username || "gwrex";
  const L = (ru, en) => lang === "en" ? en : ru;
  
  return {
    offerId: Math.random().toString(36).substring(2, 10),
    text: L(
      `<b>Пользователь предлагает Вам</b>\n\n<b>${amount} ${cur}</b> за подарок <a href="${giftLink}">${giftName}</a>`, 
      `<b>User offers you</b>\n\n<b>${amount} ${cur}</b> for gift <a href="${giftLink}">${giftName}</a>`
    ),
    title: L(`Оффер: ${amount} ${cur}`, `Offer: ${amount} ${cur}`),
    description: `За подарок: ${giftName}`,
    btnAccept: L("Принять", "Accept"), btnDecline: L("Отклонить", "Decline"),
    offer: { amount, currencyType, giftLink, lang, targetReceiver },
  };
}