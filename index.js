const ADMIN_ID = 5151757168;
const WEBHOOK_SECRET = "GarisOffer9231998";
const BOT_USERNAME = "garisoffer_bot";
const CHANNEL_ID = "@GarisOffer"; // Твой канал
const BOT2_USERNAME = "BotCreaterApp"; // Второй бот (без @)

export default {
  async fetch(request, env, ctx) {
    const BOT_TOKEN = env.BOT_TOKEN;
    const kv = env.USERS_KV;

    if (!BOT_TOKEN) return new Response("Bot token is not configured", { status: 500 });

    const url = new URL(request.url);

    // ---------- Внутренний API (для второго бота) ----------
    if (url.pathname === "/internal/bot2-started") {
      if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
      const body = await request.json().catch(() => ({}));
      
      // Проверка секрета, чтобы никто чужой не мог слать запросы
      if (body.secret !== (env.BOT2_SECRET || "secret123") || !body.userId || !kv) {
        return new Response("Forbidden", { status: 403 });
      }

      await kv.put(`started_bot2:${body.userId}`, Date.now().toString());
      return new Response("OK");
    }

    // ---------- Telegram webhook ----------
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

      // Функция проверки подписки на канал
      async function isSubscribed(userId) {
        if (isAdmin(userId)) return true;
        try {
          const res = await callApi("getChatMember", { chat_id: CHANNEL_ID, user_id: userId }, BOT_TOKEN);
          return ["creator", "administrator", "member"].includes(res.result.status);
        } catch (e) {
          return false;
        }
      }

      // Функция проверки запуска второго бота
      async function hasStartedBot2(userId) {
        if (isAdmin(userId)) return true;
        if (!kv) return false;
        return Boolean(await kv.get(`started_bot2:${userId}`));
      }

      async function answerCallback(callbackId, text = "", alert = false) {
        try {
          await callApi("answerCallbackQuery", {
            callback_query_id: callbackId, text, show_alert: alert,
          }, BOT_TOKEN);
        } catch (e) {}
      }

      // Универсальное меню с проверками
      async function showStartMenu(chatId, userId, messageId = null) {
        const subbed = await isSubscribed(userId);
        const startedBot2 = await hasStartedBot2(userId);
        const access = await hasAccess(userId);
        
        let text = "";
        let buttons = [];

        if (!subbed || !startedBot2) {
          // Экран блокировки
          text = `⚠️ <b>Для использования бота выполните условия:</b>\n\n`;
          if (!subbed) text += `1️⃣ Подпишитесь на канал <b>${CHANNEL_ID}</b>\n`;
          if (!startedBot2) text += `2️⃣ Запустите бота <b>@${BOT2_USERNAME}</b> (нажмите /start)\n`;

          buttons.push([{ text: "📢 Подписаться на канал", url: `https://t.me/${CHANNEL_ID.replace('@', '')}` }]);
          buttons.push([{ text: "🚀 Запустить @BotCreaterApp", url: `https://t.me/${BOT2_USERNAME}` }]);
          buttons.push([{ text: "🔄 Проверить", callback_data: "check" }]);

        } else if (!access) {
          // Нет доступа к офферам
          text = `🔒 <b>У вас нету доступа к созданию офферов</b>\nЧтобы получить — напишите @gwrex`;
          buttons.push([{ text: "👤 Профиль", callback_data: "profile" }]);
        } else {
          // Всё ок, есть доступ
          text = `✅ <b>У вас есть доступ к созданию офферов!</b>\nВыберите действие в меню ниже:`;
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

      // ---------- /start ----------
      if (update.message?.text?.startsWith("/start")) {
        const userId = update.message.from.id;
        const username = update.message.from.username || null;

        if (kv) {
          await kv.put(`user:${userId}`, username || "no_username");
          if (username) await kv.put(`username_id:${username.toLowerCase()}`, userId.toString());
        }

        const parts = update.message.text.split(/\s+/);
        const payload = parts[1];
        
        // Обработка ссылки на оффер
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

      // ---------- Кнопка: Проверить ----------
      if (update.callback_query?.data === "check") {
        const cq = update.callback_query;
        const subbed = await isSubscribed(cq.from.id);
        const started = await hasStartedBot2(cq.from.id);
        
        if (subbed && started) {
          await answerCallback(cq.id, "✅ Условия выполнены!");
          await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
        } else {
          await answerCallback(cq.id, "❌ Вы ещё не выполнили все условия", true);
        }
        return new Response("OK");
      }

      // ---------- Остальной код (админка, профиль, inline и т.д.) ----------
      // ВАЖНО: Блокируем использование функций, если условия не выполнены
      
      if (update.callback_query?.data === "how_to_offer") {
        const cq = update.callback_query;
        await answerCallback(cq.id);
        try {
          await callApi("editMessageText", {
            chat_id: cq.message.chat.id, message_id: cq.message.message_id,
            text: `📝 <b>Как создать оффер:</b>\n\nНапишите в любом чате:\n<code>@${BOT_USERNAME} [ссылка] [цена] [валюта]</code>\n\n<b>Пример:</b>\n<code>@${BOT_USERNAME} t.me/nft/PrettyPosy-5375 500 stars</code>`,
            parse_mode: "HTML", disable_web_page_preview: true,
            reply_markup: { inline_keyboard: [[{ text: "⬅️ Назад", callback_data: "back" }]] },
          }, BOT_TOKEN);
        } catch(e) {}
        return new Response("OK");
      }

      if (update.callback_query?.data === "profile") {
        const cq = update.callback_query;
        const userId = cq.from.id;
        const access = (await hasAccess(userId)) ? "✅ есть" : "❌ нет";
        await answerCallback(cq.id);
        try {
          await callApi("editMessageText", {
            chat_id: cq.message.chat.id, message_id: cq.message.message_id,
            text: `👤 <b>Профиль</b>\n\n🆔 ID: <code>${userId}</code>\n🔗 Username: @${cq.from.username || "отсутствует"}\n🔑 Доступ: ${access}`,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: [[{ text: "⬅️ Назад", callback_data: "back" }]] },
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

      // Блокируем Inline-режим, если нет подписки или не запущен Bot2
      if (update.inline_query) {
        const iq = update.inline_query;
        const subbed = await isSubscribed(iq.from.id);
        const started = await hasStartedBot2(iq.from.id);
        const access = await hasAccess(iq.from.id);

        if (!subbed || !started || !access) return new Response("OK"); // Молчим, если нет прав

        const built = buildOfferFromQuery(iq);
        if (kv) await kv.put(`offer:${built.offerId}`, JSON.stringify(built.offer), { expirationTtl: 86400 });

        await callApi("answerInlineQuery", {
          inline_query_id: iq.id,
          results: [{
            type: "article", id: "1", title: built.title, description: built.description,
            input_message_content: { message_text: built.text, parse_mode: "HTML" },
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

      // Тут оставь остальной код (acc/dec, /add, /remove, /stats, /ads) из предыдущего сообщения...
      // Он не меняется, так как это админские команды или обработка кнопок офферов.

      return new Response("OK");
    } catch (error) {
      console.error("ОШИБКА:", error.message);
      return new Response("Error", { status: 500 });
    }
  }
};

// ==================================================================
// Остальные функции (callApi, sendOfferMessage, buildOfferFromQuery, addUser и т.д.)
// Скопируй их из предыдущего рабочего кода без изменений.
// ==================================================================