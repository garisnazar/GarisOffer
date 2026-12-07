const ADMIN_ID = 5151757168;
const WEBHOOK_SECRET = "GarisOffer9231998";
const BOT_USERNAME = "garisoffer_bot";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request, env, ctx) {
    const BOT_TOKEN = env.BOT_TOKEN;
    const kv = env.USERS_KV;

    if (!BOT_TOKEN) return new Response("Bot token is not configured", { status: 500 });

    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });

    // ---------- API для Mini App ----------
    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, env, CORS);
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

      async function answerCallback(callbackId, text = "", alert = false) {
        try {
          await callApi("answerCallbackQuery", {
            callback_query_id: callbackId, text, show_alert: alert,
          }, BOT_TOKEN);
        } catch (e) {}
      }

      // Универсальная функция: создает новое сообщение или редактирует существующее
      async function showStartMenu(chatId, userId, messageId = null) {
        const access = await hasAccess(userId);
        const buttons = [];
        
        if (env.WEBAPP_URL) {
          buttons.push([{ text: "🚀 Открыть приложение", web_app: { url: env.WEBAPP_URL } }]);
        }
        
        // Добавляем кнопку "Как создать оффер" только если есть доступ
        if (access) {
          buttons.push([
            { text: "📝 Как создать оффер", callback_data: "how_to_offer" },
            { text: "👤 Профиль", callback_data: "profile" }
          ]);
        } else {
          buttons.push([{ text: "👤 Профиль", callback_data: "profile" }]);
        }

        // Короткий текст, если доступ есть
        const text = access
          ? `✅ <b>У вас есть доступ к созданию офферов!</b>\nВыберите действие в меню ниже:`
          : `🔒 <b>У вас нету доступа</b>\nЧтобы получить — напишите @gwrex`;

        const payload = {
          chat_id: chatId, text, parse_mode: "HTML",
          disable_web_page_preview: true,
          reply_markup: { inline_keyboard: buttons },
        };

        if (messageId) {
          // Меняем сообщение (без спама)
          try {
            await callApi("editMessageText", { ...payload, message_id: messageId }, BOT_TOKEN);
          } catch(e) { /* Игнорируем ошибку, если текст не изменился */ }
        } else {
          // Отправляем новое (при команде /start)
          await callApi("sendMessage", payload, BOT_TOKEN);
        }
      }

      // ---------- /start (с обработкой deep-link offer_xxx) ----------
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
            return new Response("OK", { status: 200 });
          }
        }

        await showStartMenu(update.message.chat.id, userId);
        return new Response("OK", { status: 200 });
      }

      // ---------- /stats ----------
      if (update.message?.text === "/stats") {
        if (!isAdmin(update.message.from.id) || !kv) return new Response("OK");
        const data = await collectStats(kv);
        let text = `📊 <b>Статистика</b>\n\n` +
          `👥 Всего пользователей: ${data.totalUsers}\n` +
          `👤 С доступом: ${data.accessList.length}\n` +
          `📦 Офферов: ${data.totalOffers}`;
        if (data.accessList.length) text += `\n\n📋 <b>С доступом:</b>\n${data.accessList.join("\n")}`;
        await callApi("sendMessage", { chat_id: update.message.chat.id, text, parse_mode: "HTML" }, BOT_TOKEN);
        return new Response("OK", { status: 200 });
      }

      // ---------- /add ----------
      if (update.message?.text?.startsWith("/add ")) {
        if (!isAdmin(update.message.from.id) || !kv) return new Response("OK");
        const target = update.message.text.split(/\s+/)[1];
        const r = await addUser(kv, target);
        
        await callApi("sendMessage", {
          chat_id: update.message.chat.id,
          text: r.ok ? "✅ Доступ выдан." : "⚠️ Пользователь не найден. Пусть сначала нажмёт /start.",
        }, BOT_TOKEN);

        // УВЕДОМЛЕНИЕ ПОЛЬЗОВАТЕЛЮ О ВЫДАЧЕ ДОСТУПА
        if (r.ok && r.id) {
          try {
            await callApi("sendMessage", {
              chat_id: r.id,
              text: `🎉 <b>Вам выдан доступ к созданию офферов!</b>\n\nНапишите /start, чтобы посмотреть инструкцию.`,
              parse_mode: "HTML"
            }, BOT_TOKEN);
          } catch (e) {
            console.error("Не удалось уведомить пользователя (возможно, заблокировал бота):", r.id);
          }
        }

        return new Response("OK", { status: 200 });
      }

      // ---------- /remove ----------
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
          text: target.toLowerCase() === "all"
            ? "🗑 Список доступа полностью очищен."
            : "🗑 Доступ удалён.",
        }, BOT_TOKEN);
        return new Response("OK", { status: 200 });
      }

      // ---------- /ads ----------
      if (update.message?.text?.startsWith("/ads ")) {
        if (!isAdmin(update.message.from.id) || !kv) return new Response("OK");
        const text = update.message.text.replace(/^\/ads\s+/, "");
        const r = await broadcast(kv, text, BOT_TOKEN);
        await callApi("sendMessage", {
          chat_id: update.message.chat.id,
          text: `✅ Рассылка завершена.\n\n📨 Доставлено: ${r.delivered}\n❌ Ошибок: ${r.failed}`,
        }, BOT_TOKEN);
        return new Response("OK", { status: 200 });
      }

      // ---------- Кнопка: Как создать оффер ----------
      if (update.callback_query?.data === "how_to_offer") {
        const cq = update.callback_query;
        await answerCallback(cq.id);
        
        try {
          await callApi("editMessageText", {
            chat_id: cq.message.chat.id,
            message_id: cq.message.message_id,
            text: `📝 <b>Как создать оффер:</b>\n\n` +
                  `Напишите в любом чате:\n` +
                  `<code>@${BOT_USERNAME} [ссылка] [цена] [валюта]</code>\n\n` +
                  `<b>Пример:</b>\n` +
                  `<code>@${BOT_USERNAME} t.me/nft/PrettyPosy-5375 500 stars</code>`,
            parse_mode: "HTML",
            disable_web_page_preview: true,
            reply_markup: { inline_keyboard: [[{ text: "⬅️ Назад", callback_data: "back" }]] },
          }, BOT_TOKEN);
        } catch(e) {}
        
        return new Response("OK", { status: 200 });
      }

      // ---------- Кнопка: Профиль ----------
      if (update.callback_query?.data === "profile") {
        const cq = update.callback_query;
        const userId = cq.from.id;
        const username = cq.from.username || "отсутствует";
        const access = (await hasAccess(userId)) ? "✅ есть" : "❌ нет";
        await answerCallback(cq.id);
        
        try {
          await callApi("editMessageText", {
            chat_id: cq.message.chat.id,
            message_id: cq.message.message_id,
            text: `👤 <b>Профиль</b>\n\n🆔 ID: <code>${userId}</code>\n🔗 Username: @${username}\n🔑 Доступ: ${access}`,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: [[{ text: "⬅️ Назад", callback_data: "back" }]] },
          }, BOT_TOKEN);
        } catch(e) {}
        
        return new Response("OK", { status: 200 });
      }

      // ---------- Кнопка: Назад ----------
      if (update.callback_query?.data === "back") {
        const cq = update.callback_query;
        await answerCallback(cq.id);
        // Передаем ID сообщения, чтобы отредактировать его обратно в меню
        await showStartMenu(cq.message.chat.id, cq.from.id, cq.message.message_id);
        return new Response("OK", { status: 200 });
      }

      // ---------- Inline-офферы ----------
      if (update.inline_query) {
        const iq = update.inline_query;
        if (!(await hasAccess(iq.from.id))) return new Response("OK");

        const built = buildOfferFromQuery(iq);
        if (kv) {
          await kv.put(`offer:${built.offerId}`, JSON.stringify(built.offer), { expirationTtl: 86400 });
        }

        await callApi("answerInlineQuery", {
          inline_query_id: iq.id,
          results: [{
            type: "article", id: "1",
            title: built.title, description: built.description,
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
        return new Response("OK", { status: 200 });
      }

      // ---------- acc / dec ----------
      if (update.callback_query?.data?.startsWith("acc|") || update.callback_query?.data?.startsWith("dec|")) {
        const cq = update.callback_query;
        const [action, offerId, amount, currencyType, lang] = cq.data.split("|");
        let targetReceiver = "gwrex";
        if (kv) {
          const saved = await kv.get(`offer:${offerId}`);
          if (saved) targetReceiver = JSON.parse(saved).targetReceiver || "gwrex";
        }
        const displayCurrency =
          currencyType === "gram" ? "💎 Gram" :
          currencyType === "rub" ? "₽ Rub" : "⭐ Stars";

        const finalUrl = "https://t.me/" + targetReceiver;
        const L = (ru, en, cn, ar) =>
          lang === "en" ? en : lang === "cn" ? cn : lang === "ar" ? ar : ru;

        let newText, newMarkup;
        if (action === "acc") {
          await answerCallback(cq.id, L("Оффер принят ✅", "Offer accepted ✅", "已接受报价 ✅", "تم قبول العرض ✅"), true);
          newText = L(
            `✅ <b>Принято</b>\n\nЧтобы получить <b>${amount} ${displayCurrency}</b>, передайте подарок продавцу.`,
            `✅ <b>Accepted</b>\n\nTo receive <b>${amount} ${displayCurrency}</b>, send the gift to the seller.`,
            `✅ <b>已接受</b>\n\n要获得 <b>${amount} ${displayCurrency}</b>，请将礼物发送给卖家。`,
            `✅ <b>مقبول</b>\n\nلتلقي <b>${amount} ${displayCurrency}</b>，请将礼物发送给卖家。`
          );
          newMarkup = { inline_keyboard: [[{ text: L("Передать подарок", "Send Gift", "发送礼物", "إرسال الهدية"), url: finalUrl }]] };
        } else {
          await answerCallback(cq.id, L("Оффер отклонен ❌", "Offer declined ❌", "已拒绝报价 ❌", "تم رفض العرض ❌"), true);
          newText = L("❌ <b>Отклонено</b>", "❌ <b>Declined</b>", "❌ <b>已拒绝</b>", "❌ <b>مرفوض</b>");
          newMarkup = { inline_keyboard: [] };
        }

        if (cq.inline_message_id) {
          try {
            await callApi("editMessageText", {
              inline_message_id: cq.inline_message_id,
              text: newText, parse_mode: "HTML",
              reply_markup: newMarkup, disable_web_page_preview: true,
            }, BOT_TOKEN);
          } catch (e) {}
        } else if (cq.message) {
          try {
            await callApi("editMessageText", {
              chat_id: cq.message.chat.id, message_id: cq.message.message_id,
              text: newText, parse_mode: "HTML",
              reply_markup: newMarkup, disable_web_page_preview: true,
            }, BOT_TOKEN);
          } catch (e) {}
        }
        return new Response("OK", { status: 200 });
      }

      return new Response("OK", { status: 200 });
    } catch (error) {
      console.error("КРИТИЧЕСКАЯ ОШИБКА:", error.message);
      return new Response("Error: " + error.message, { status: 500 });
    }
  },
};

// ==================================================================
//                                API
// ==================================================================
async function handleApi(request, env, corsHeaders) {
  const url = new URL(request.url);
  const BOT_TOKEN = env.BOT_TOKEN;
  const kv = env.USERS_KV;

  const json = (obj, status = 200) =>
    new Response(JSON.stringify(obj), {
      status,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });

  try {
    const body = await request.json().catch(() => ({}));
    const initData = body.initData;
    if (!initData) return json({ ok: false, error: "no initData" }, 401);

    const tgUser = await validateInitData(initData, BOT_TOKEN);
    if (!tgUser?.id) return json({ ok: false, error: "invalid initData" }, 401);

    const userId = tgUser.id;
    const isAdmin = userId === ADMIN_ID;
    const hasAccess = isAdmin || Boolean(kv && (await kv.get(`allowed_id:${userId}`)));

    switch (url.pathname) {
      case "/api/auth": {
        if (kv) {
          await kv.put(`user:${userId}`, tgUser.username || "no_username");
          if (tgUser.username)
            await kv.put(`username_id:${tgUser.username.toLowerCase()}`, String(userId));
        }
        return json({
          ok: true,
          user: {
            id: userId,
            username: tgUser.username || null,
            first_name: tgUser.first_name || "",
            last_name: tgUser.last_name || "",
          },
          isAdmin,
          hasAccess,
          botUsername: BOT_USERNAME,
        });
      }
      case "/api/stats": {
        if (!isAdmin) return json({ ok: false, error: "forbidden" }, 403);
        const data = await collectStats(kv);
        return json({ ok: true, ...data });
      }
      case "/api/add": {
        if (!isAdmin) return json({ ok: false, error: "forbidden" }, 403);
        return json(await addUser(kv, body.target));
      }
      case "/api/remove": {
        if (!isAdmin) return json({ ok: false, error: "forbidden" }, 403);
        return json(await removeUser(kv, body.target));
      }
      case "/api/broadcast": {
        if (!isAdmin) return json({ ok: false, error: "forbidden" }, 403);
        if (!body.text?.trim()) return json({ ok: false, error: "empty text" }, 400);
        return json(await broadcast(kv, body.text, BOT_TOKEN));
      }
      case "/api/offer": {
        if (!hasAccess) return json({ ok: false, error: "no access" }, 403);
        return json(await createOfferApi(kv, BOT_TOKEN, body, tgUser));
      }
      default:
        return json({ ok: false, error: "not found" }, 404);
    }
  } catch (e) {
    return json({ ok: false, error: e.message }, 500);
  }
}

// ==================================================================
//                          Хелперы API
// ==================================================================
async function validateInitData(initData, botToken) {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");

  const authDate = parseInt(params.get("auth_date") || "0", 10);
  if (!authDate || Date.now() / 1000 - authDate > 86400) return null;

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const enc = new TextEncoder();
  const webAppKey = await crypto.subtle.importKey(
    "raw", enc.encode("WebAppData"),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const secret = await crypto.subtle.sign("HMAC", webAppKey, enc.encode(botToken));
  const hmacKey = await crypto.subtle.importKey(
    "raw", secret,
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", hmacKey, enc.encode(dataCheckString));
  const hex = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");

  if (hex !== hash) return null;
  const userJson = params.get("user");
  return userJson ? JSON.parse(userJson) : null;
}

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
  if (target.startsWith("@")) await kv.delete(`allowed_username:${target.slice(1).toLowerCase()}`);
  else await kv.delete(`allowed_id:${target}`);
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

async function createOfferApi(kv, BOT_TOKEN, body, tgUser) {
  if (!kv) return { ok: false, error: "KV not configured" };
  const giftRaw = (body.giftLink || "").trim();
  const amount = String(body.amount || "").trim();
  const currency = ["stars", "gram", "rub"].includes(body.currency) ? body.currency : "stars";
  const lang = ["ru", "en", "cn", "ar"].includes(body.lang) ? body.lang : "ru";
  const recipient = (body.recipient || "").replace(/^@/, "").toLowerCase();

  if (!giftRaw || !amount) return { ok: false, error: "giftLink and amount required" };

  let link = giftRaw.replace(/^https?:\/\//, "");
  if (!link.startsWith("t.me")) link = "t.me/nft/" + link;
  const giftLink = "https://" + link;

  const offerId = Math.random().toString(36).substring(2, 10);
  const offer = {
    amount,
    currencyType: currency,
    giftLink,
    lang,
    senderName:
      [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ") ||
      (tgUser.username ? "@" + tgUser.username : "Игрок"),
    targetReceiver: tgUser.username || "gwrex",
  };
  await kv.put(`offer:${offerId}`, JSON.stringify(offer), { expirationTtl: 86400 });

  if (recipient) {
    const rid = await kv.get(`username_id:${recipient}`);
    if (rid) {
      try {
        await sendOfferMessage(rid, offerId, offer, BOT_TOKEN);
        return { ok: true, offerId, sent: true, recipient };
      } catch (e) {}
    }
  }

  const deepLink = `https://t.me/${BOT_USERNAME}?start=offer_${offerId}`;
  return { ok: true, offerId, deepLink, sent: false };
}

// ==================================================================
//                     Общий рендер оффера
// ==================================================================
async function sendOfferMessage(chatId, offerId, offer, BOT_TOKEN) {
  const { amount, currencyType, giftLink, lang } = offer;
  const cur =
    currencyType === "gram" ? "💎 Gram" :
    currencyType === "rub" ? "₽ Rub" : "⭐ Stars";

  const L = (ru, en, cn, ar) =>
    lang === "en" ? en : lang === "cn" ? cn : lang === "ar" ? ar : ru;

  const text = L(
    `<b>Оффер на подарок</b>\n\nВам предлагают <b>${amount} ${cur}</b>\n${giftLink}`,
    `<b>Gift Offer</b>\n\nYou are offered <b>${amount} ${cur}</b>\n${giftLink}`,
    `<b>礼物报价</b>\n\n有人为您提供 <b>${amount} ${cur}</b>\n${giftLink}`,
    `<b>عرض هدية</b>\n\nتم تقديم لك <b>${amount} ${cur}</b>\n${giftLink}`
  );
  const btnAccept = L("Принять", "Accept", "接受", "قبول");
  const btnDecline = L("Отклонить", "Decline", "拒绝", "رفض");

  await callApi("sendMessage", {
    chat_id: chatId, text, parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [
        [{ text: btnAccept, callback_data: `acc|${offerId}|${amount}|${currencyType}|${lang}` }],
        [{ text: btnDecline, callback_data: `dec|${offerId}|${amount}|${currencyType}|${lang}` }],
      ],
    },
  }, BOT_TOKEN);
}

// ==================================================================
//                     Inline: сборка оффера
// ==================================================================
function buildOfferFromQuery(iq) {
  let q = iq.query
    .replace(/[\u00A0\u200B\u202F]/g, " ")
    .replace(/https?:\/\//gi, "")
    .trim()
    .toLowerCase();

  let lang = "ru";
  if (/\b(en|eng)\b/.test(q)) { lang = "en"; q = q.replace(/\b(en|eng)\b/g, "").trim(); }
  else if (/\bcn\b/.test(q)) { lang = "cn"; q = q.replace(/\bcn\b/g, "").trim(); }
  else if (/\bar\b/.test(q)) { lang = "ar"; q = q.replace(/\bar\b/g, "").trim(); }
  else if (/\bru\b/.test(q)) { lang = "ru"; q = q.replace(/\bru\b/g, "").trim(); }

  const nums = q.match(/\d+/g);
  const amount = nums ? nums[nums.length - 1] : "0";

  const giftMatch = q.match(/(?:t\.me\/nft\/)?[A-Za-z0-9_-]+/i);
  let giftLink = "";
  if (giftMatch) {
    const raw = giftMatch[0];
    giftLink = raw.startsWith("t.me") ? "https://" + raw : "https://t.me/nft/" + raw;
  }

  let currencyType = "stars";
  let cur = "⭐ Stars";
  if (q.includes("gram") || q.includes("ton")) { currencyType = "gram"; cur = "💎 Gram"; }
  else if (q.includes("rub") || q.includes("руб")) { currencyType = "rub"; cur = "₽ Rub"; }

  let senderName = [iq.from.first_name, iq.from.last_name].filter(Boolean).join(" ")
    || (iq.from.username ? "@" + iq.from.username : "Игрок");

  const targetReceiver = iq.from.username || "gwrex";
  const L = (ru, en, cn, ar) =>
    lang === "en" ? en : lang === "cn" ? cn : lang === "ar" ? ar : ru;

  const text = L(
    `<b>Оффер на подарок</b>\n\nВам предлагают <b>${amount} ${cur}</b>\n${giftLink}`,
    `<b>Gift Offer</b>\n\nYou are offered <b>${amount} ${cur}</b>\n${giftLink}`,
    `<b>礼物报价</b>\n\n有人为您提供 <b>${amount} ${cur}</b>\n${giftLink}`,
    `<b>عرض هدية</b>\n\nتم تقديم لك <b>${amount} ${cur}</b>\n${giftLink}`
  );
  const title = L(
    `Оффер: ${amount} ${cur}`,
    `Offer: ${amount} ${cur}`,
    `报价: ${amount} ${cur}`,
    `عرض: ${amount} ${cur}`
  );

  return {
    offerId: Math.random().toString(36).substring(2, 10),
    text, title, description: `${amount} ${cur}`,
    btnAccept: L("Принять", "Accept", "接受", "قبول"),
    btnDecline: L("Отклонить", "Decline", "拒绝", "رفض"),
    offer: { amount, currencyType, giftLink, lang, senderName, targetReceiver },
  };
}

// ==================================================================
//                        API Telegram
// ==================================================================
async function callApi(method, body, token) {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!data.ok) throw new Error(data.description);
    return data;
  } catch (e) {
    console.error(`API [${method}]:`, e.message);
    throw e;
  }
}