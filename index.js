const ADMIN_ID = 5151757168;
const WEBHOOK_SECRET = "GarisOffer9231998";
const BOT_USERNAME = "garisoffer_bot";

export default {
  async fetch(request, env, ctx) {
    const BOT_TOKEN = env.BOT_TOKEN;
    const kv = env.USERS_KV;

    if (!BOT_TOKEN) {
      return new Response("Bot token is not configured", { status: 500 });
    }

    if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== WEBHOOK_SECRET) {
      return new Response("Forbidden", { status: 403 });
    }

    if (request.method !== "POST") {
      return new Response("OK", { status: 200 });
    }

    try {
      const update = await request.json();

      const isAdmin = (userId) => userId === ADMIN_ID;

      async function hasAccess(userId) {
        if (isAdmin(userId)) return true;
        if (!kv) return false;
        return Boolean(await kv.get(`allowed_id:${userId}`));
      }

      async function answerCallback(callbackId, text = "", alert = false) {
        try {
          await callApi("answerCallbackQuery", {
            callback_query_id: callbackId,
            text,
            show_alert: alert
          }, BOT_TOKEN);
        } catch (e) {}
      }

      async function showStartMenu(chatId, userId) {
        if (await hasAccess(userId)) {
          await callApi("sendMessage", {
            chat_id: chatId,
            text:
              `✅ <b>У вас есть доступ к созданию офферов!</b>\n\n` +
              `Напишите в любом чате:\n` +
              `<code>@${BOT_USERNAME} [ссылка] [цена] [валюта]</code>\n\n` +
              `<b>Пример:</b>\n` +
              `<code>@${BOT_USERNAME} t.me/nft/PrettyPosy-5375 500 stars</code>`,
            parse_mode: "HTML",
            disable_web_page_preview: true,
            reply_markup: {
              inline_keyboard: [[
                { text: "👤 Профиль", callback_data: "profile" }
              ]]
            }
          }, BOT_TOKEN);
          return;
        }

        await callApi("sendMessage", {
          chat_id: chatId,
          text:
            "🔒 <b>У вас нету доступа</b>\nЧтобы получить — напишите @gwrex",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[
              { text: "👤 Профиль", callback_data: "profile" }
            ]]
          }
        }, BOT_TOKEN);
      }

      // =====================
      // /start
      // =====================
      if (update.message?.text?.startsWith("/start")) {
        const userId = update.message.from.id;
        const username = update.message.from.username || null;

        if (kv) {
          await kv.put(`user:${userId}`, username || "no_username");
          if (username) {
            await kv.put(`username_id:${username.toLowerCase()}`, userId.toString());
          }
        }

        await showStartMenu(update.message.chat.id, userId);
        return new Response("OK", { status: 200 });
      }

      // =====================
      // Админ: /stats
      // =====================
      if (update.message?.text === "/stats") {
        if (!isAdmin(update.message.from.id) || !kv) {
          return new Response("OK");
        }

        const accessList = [];
        let totalUsers = 0;
        let totalOffers = 0;
        let cursor;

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

        let text =
          `📊 <b>Статистика</b>\n\n` +
          `👥 Всего пользователей: ${totalUsers}\n` +
          `👤 С доступом: ${accessList.length}\n` +
          `📦 Офферов: ${totalOffers}`;

        if (accessList.length) {
          text += `\n\n📋 <b>С доступом:</b>\n${accessList.join("\n")}`;
        }

        await callApi("sendMessage", {
          chat_id: update.message.chat.id,
          text,
          parse_mode: "HTML"
        }, BOT_TOKEN);

        return new Response("OK", { status: 200 });
      }

      // =====================
      // Админ: /add id | @username
      // =====================
      if (update.message?.text?.startsWith("/add ")) {
        if (!isAdmin(update.message.from.id) || !kv) {
          return new Response("OK");
        }

        const target = update.message.text.split(/\s+/)[1];

        if (target.startsWith("@")) {
          const uname = target.slice(1).toLowerCase();
          const id = await kv.get(`username_id:${uname}`);

          if (!id) {
            await callApi("sendMessage", {
              chat_id: update.message.chat.id,
              text: "⚠️ Пользователь не найден. Пусть сначала нажмёт /start."
            }, BOT_TOKEN);
            return new Response("OK");
          }

          await kv.put(`allowed_id:${id}`, "true");
          await kv.put(`allowed_username:${uname}`, "true");
        } else {
          await kv.put(`allowed_id:${target}`, "true");
        }

        await callApi("sendMessage", {
          chat_id: update.message.chat.id,
          text: "✅ Доступ выдан."
        }, BOT_TOKEN);

        return new Response("OK", { status: 200 });
      }

      // =====================
      // Админ: /remove id | @username | all
      // =====================
      if (update.message?.text?.startsWith("/remove")) {
        if (!isAdmin(update.message.from.id) || !kv) {
          return new Response("OK");
        }

        const chatId = update.message.chat.id;
        const target = update.message.text.split(/\s+/)[1];

        if (!target) {
          await callApi("sendMessage", {
            chat_id: chatId,
            text: "Формат: /remove <id|@username|all>"
          }, BOT_TOKEN);
          return new Response("OK");
        }

        if (target.toLowerCase() === "all") {
          const keys = [];
          let cursor;

          do {
            const list = await kv.list({ cursor });
            for (const key of list.keys) {
              if (key.name.startsWith("allowed_")) keys.push(key.name);
            }
            cursor = list.cursor;
          } while (cursor);

          for (const key of keys) {
            await kv.delete(key);
          }

          await callApi("sendMessage", {
            chat_id: chatId,
            text: "🗑 Список доступа полностью очищен."
          }, BOT_TOKEN);

          return new Response("OK", { status: 200 });
        }

        if (target.startsWith("@")) {
          await kv.delete(`allowed_username:${target.slice(1).toLowerCase()}`);
        } else {
          await kv.delete(`allowed_id:${target}`);
        }

        await callApi("sendMessage", {
          chat_id: chatId,
          text: "🗑 Доступ удалён."
        }, BOT_TOKEN);

        return new Response("OK", { status: 200 });
      }

      // =====================
      // Админ: /ads текст рассылки
      // =====================
      if (update.message?.text?.startsWith("/ads ")) {
        if (!isAdmin(update.message.from.id) || !kv) {
          return new Response("OK");
        }

        const text = update.message.text.replace(/^\/ads\s+/, "");
        const users = [];
        let cursor;

        do {
          const list = await kv.list({ cursor, prefix: "user:" });
          for (const key of list.keys) {
            users.push(key.name.replace("user:", ""));
          }
          cursor = list.cursor;
        } while (cursor);

        let delivered = 0;
        let failed = 0;

        for (const userId of users) {
          try {
            await callApi("sendMessage", {
              chat_id: userId,
              text,
              parse_mode: "HTML"
            }, BOT_TOKEN);
            delivered++;
          } catch (e) {
            failed++;
          }
        }

        await callApi("sendMessage", {
          chat_id: update.message.chat.id,
          text: `✅ Рассылка завершена.\n\n📨 Доставлено: ${delivered}\n❌ Ошибок: ${failed}`
        }, BOT_TOKEN);

        return new Response("OK", { status: 200 });
      }

      // =====================
      // Кнопка «Профиль»
      // =====================
      if (update.callback_query?.data === "profile") {
        const cq = update.callback_query;
        const userId = cq.from.id;
        const username = cq.from.username || "отсутствует";
        const access = (await hasAccess(userId)) ? "✅ есть" : "❌ нет";

        await answerCallback(cq.id);

        await callApi("sendMessage", {
          chat_id: cq.message.chat.id,
          text:
            `👤 <b>Профиль</b>\n\n` +
            `🆔 ID: <code>${userId}</code>\n` +
            `🔗 Username: @${username}\n` +
            `🔑 Доступ: ${access}`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[
              { text: "⬅️ Назад", callback_data: "back" }
            ]]
          }
        }, BOT_TOKEN);

        return new Response("OK", { status: 200 });
      }

      // =====================
      // Кнопка «Назад»
      // =====================
      if (update.callback_query?.data === "back") {
        const cq = update.callback_query;
        await answerCallback(cq.id);
        await showStartMenu(cq.message.chat.id, cq.from.id);
        return new Response("OK", { status: 200 });
      }

      // =====================
      // INLINE-ОФФЕРЫ
      // =====================
      if (update.inline_query) {
        const iq = update.inline_query;
        const userId = iq.from.id;
        const username = iq.from.username || "";

        // Без доступа офферы писать нельзя
        const access = await hasAccess(userId, username);
        if (!access) return new Response("OK");

        let textQuery = iq.query
          .replace(/[\u00A0\u200B\u202F]/g, " ")
          .replace(/https?:\/\//gi, "")
          .trim()
          .toLowerCase();

        let lang = "ru";

        if (/\b(en|eng)\b/.test(textQuery)) {
          lang = "en";
          textQuery = textQuery.replace(/\b(en|eng)\b/g, "").trim();
        } else if (/\bcn\b/.test(textQuery)) {
          lang = "cn";
          textQuery = textQuery.replace(/\bcn\b/g, "").trim();
        } else if (/\bar\b/.test(textQuery)) {
          lang = "ar";
          textQuery = textQuery.replace(/\bar\b/g, "").trim();
        } else if (/\bru\b/.test(textQuery)) {
          lang = "ru";
          textQuery = textQuery.replace(/\bru\b/g, "").trim();
        }

        const allNums = textQuery.match(/\d+/g);
        const amount = allNums
          ? allNums[allNums.length - 1]
          : "0";

        const giftMatch = textQuery.match(
          /(?:https?:\/\/)?(?:t\.me\/nft\/)?[A-Za-z0-9_-]+/i
        );

        let giftLink = "";

        if (giftMatch) {
          const rawGift = giftMatch[0].replace(
            /^https?:\/\//,
            ""
          );

          giftLink = rawGift.startsWith("t.me")
            ? "https://" + rawGift
            : "https://t.me/nft/" + rawGift;
        }

        let currencyType = "stars";
        let currencyDisplay = "⭐ Stars";

        if (
          textQuery.includes("gram") ||
          textQuery.includes("ton")
        ) {
          currencyType = "gram";
          currencyDisplay = "💎 Gram";
        } else if (
          textQuery.includes("rub") ||
          textQuery.includes("руб")
        ) {
          currencyType = "rub";
          currencyDisplay = "₽ Rub";
        }

        let senderName = iq.from.first_name || "";

        if (iq.from.last_name) {
          senderName += " " + iq.from.last_name;
        }

        if (!senderName) {
          senderName = iq.from.username
            ? "@" + iq.from.username
            : "Игрок";
        }

        const targetReceiver = iq.from.username || "gwrex";

        let text = "";
        let btnAccept = "Принять";
        let btnDecline = "Отклонить";
        let titleText = "";

        if (lang === "en") {
          text =
            `<b>Gift Offer</b>\n\n` +
            `You are offered <b>${amount} ${currencyDisplay}</b>\n` +
            `${giftLink}`;
          btnAccept = "Accept";
          btnDecline = "Decline";
          titleText = `Offer: ${amount} ${currencyDisplay}`;
        } else if (lang === "cn") {
          text =
            `<b>礼物报价</b>\n\n` +
            `有人为您提供 <b>${amount} ${currencyDisplay}</b>\n` +
            `${giftLink}`;
          btnAccept = "接受";
          btnDecline = "拒绝";
          titleText = `报价: ${amount} ${currencyDisplay}`;
        } else if (lang === "ar") {
          text =
            `<b>عرض هدية</b>\n\n` +
            `تم تقديم لك <b>${amount} ${currencyDisplay}</b>\n` +
            `${giftLink}`;
          btnAccept = "قبول";
          btnDecline = "رفض";
          titleText = `عرض: ${amount} ${currencyDisplay}`;
        } else {
          text =
            `<b>Оффер на подарок</b>\n\n` +
            `Вам предлагают <b>${amount} ${currencyDisplay}</b>\n` +
            `${giftLink}`;
          titleText = `Оффер: ${amount} ${currencyDisplay}`;
        }

        const offerId = Math.random()
          .toString(36)
          .substring(2, 10);

        if (kv) {
          await kv.put(
            `offer:${offerId}`,
            JSON.stringify({
              amount,
              currencyType,
              giftLink,
              lang,
              senderName,
              targetReceiver
            }),
            { expirationTtl: 86400 }
          );
        }

        const results = [{
          type: "article",
          id: "1",
          title: titleText,
          description: `${amount} ${currencyDisplay}`,
          input_message_content: {
            message_text: text,
            parse_mode: "HTML"
          },
          reply_markup: {
            inline_keyboard: [
              [{
                text: btnAccept,
                callback_data: `acc|${offerId}|${amount}|${currencyType}|${lang}`
              }],
              [{
                text: btnDecline,
                callback_data: `dec|${offerId}|${amount}|${currencyType}|${lang}`
              }]
            ]
          }
        }];

        await callApi("answerInlineQuery", {
          inline_query_id: iq.id,
          results,
          cache_time: 0
        }, BOT_TOKEN);

        return new Response("OK", { status: 200 });
      }

      // =====================
      // INLINE-КНОПКИ: ПРИНЯТЬ / ОТКЛОНИТЬ
      // =====================
      if (update.callback_query?.data?.startsWith("acc|") ||
          update.callback_query?.data?.startsWith("dec|")) {

        const cq = update.callback_query;
        const dataParts = cq.data.split("|");
        const action = dataParts[0];
        const offerId = dataParts[1];

        // Данные берём из кнопки (защита от потери KV)
        const amount = dataParts[2] || "0";
        const currencyType = dataParts[3] || "stars";
        const lang = dataParts[4] || "ru";

        let targetReceiver = "gwrex";
        if (kv) {
          const saved = await kv.get(`offer:${offerId}`);
          if (saved) {
            const offer = JSON.parse(saved);
            targetReceiver = offer.targetReceiver || "gwrex";
          }
        }

        let displayCurrency = "⭐ Stars";
        if (currencyType === "gram") displayCurrency = "💎 Gram";
        if (currencyType === "rub") displayCurrency = "₽ Rub";

        let newText = "";
        let newMarkup = { inline_keyboard: [] };

        if (action === "acc") {
          if (lang === "en") {
            await answerCallback(cq.id, "Offer accepted ✅", true);
          } else if (lang === "cn") {
            await answerCallback(cq.id, "已接受报价 ✅", true);
          } else if (lang === "ar") {
            await answerCallback(cq.id, "تم قبول العرض ✅", true);
          } else {
            await answerCallback(cq.id, "Оффер принят ✅", true);
          }

          const finalUrl = "https://t.me/" + targetReceiver;

          if (lang === "en") {
            newText =
              `✅ <b>Accepted</b>\n\n` +
              `To receive <b>${amount} ${displayCurrency}</b>, send the gift to the seller.`;
            newMarkup = {
              inline_keyboard: [[{
                text: "Send Gift",
                url: finalUrl
              }]]
            };
          } else if (lang === "cn") {
            newText =
              `✅ <b>已接受</b>\n\n` +
              `要获得 <b>${amount} ${displayCurrency}</b>，请将礼物发送给卖家。`;
            newMarkup = {
              inline_keyboard: [[{
                text: "发送礼物",
                url: finalUrl
              }]]
            };
          } else if (lang === "ar") {
            newText =
              `✅ <b>مقبول</b>\n\n` +
              `لتلقي <b>${amount} ${displayCurrency}</b>，请将礼物发送给卖家。`;
            newMarkup = {
              inline_keyboard: [[{
                text: "إرسال الهدية",
                url: finalUrl
              }]]
            };
          } else {
            newText =
              `✅ <b>Принято</b>\n\n` +
              `Чтобы получить <b>${amount} ${displayCurrency}</b>, передайте подарок продавцу.`;
            newMarkup = {
              inline_keyboard: [[{
                text: "Передать подарок",
                url: finalUrl
              }]]
            };
          }

        } else {
          if (lang === "en") {
            await answerCallback(cq.id, "Offer declined ❌", true);
          } else if (lang === "cn") {
            await answerCallback(cq.id, "已拒绝报价 ❌", true);
          } else if (lang === "ar") {
            await answerCallback(cq.id, "تم رفض العرض ❌", true);
          } else {
            await answerCallback(cq.id, "Оффер отклонен ❌", true);
          }

          if (lang === "en") {
            newText = "❌ <b>Declined</b>";
          } else if (lang === "cn") {
            newText = "❌ <b>已拒绝</b>";
          } else if (lang === "ar") {
            newText = "❌ <b>مرفوض</b>";
          } else {
            newText = "❌ <b>Отклонено</b>";
          }
        }

        if (cq.inline_message_id) {
          try {
            await callApi("editMessageText", {
              inline_message_id: cq.inline_message_id,
              text: newText,
              parse_mode: "HTML",
              reply_markup: newMarkup,
              disable_web_page_preview: true
            }, BOT_TOKEN);
          } catch (err) {
            console.error("Ошибка изменения inline-оффера:", err.message);
          }

        } else if (cq.message) {
          const chatId = cq.message.chat.id;
          const messageId = cq.message.message_id;

          try {
            await callApi("sendMessage", {
              chat_id: chatId,
              text: newText,
              parse_mode: "HTML",
              reply_markup: newMarkup,
              disable_web_page_preview: true
            }, BOT_TOKEN);

            try {
              await callApi("deleteMessage", {
                chat_id: chatId,
                message_id: messageId
              }, BOT_TOKEN);
            } catch (e) {}

          } catch (err) {
            console.error("Ошибка обработки оффера:", err.message);
          }
        }

        return new Response("OK", { status: 200 });
      }

      return new Response("OK", { status: 200 });

    } catch (error) {
      console.error("КРИТИЧЕСКАЯ ОШИБКА:", error.message);
      return new Response("Error: " + error.message, { status: 500 });
    }
  }
};

async function callApi(method, body, token) {
  const url = `https://api.telegram.org/bot${token}/${method}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    if (!data.ok) throw new Error(data.description);

    return data;
  } catch (e) {
    console.error(`Ошибка API [${method}]:`, e.message);
    throw e;
  }
}
