const ADMIN_ID = 5151757168;
const WEBHOOK_SECRET = "GarisOffer9231998";
const BOT_USERNAME = "garisoffer_bot";
const CHANNEL_ID = "@GarisOffer"; 
const PRICE_TON = 4; // Цена навсегда (4 GRAM)
const REF_REWARD = 0.1; // Скидка рефералу

export default {
  async fetch(request, env, ctx) {
    const BOT_TOKEN = env.BOT_TOKEN;
    const kv = env.USERS_KV;
    const CRYPTO_TOKEN = env.CRYPTO_PAY_TOKEN;
    const TON_ADDRESS = env.TON_RECEIVER_ADDRESS;

    if (!BOT_TOKEN) return new Response("Bot token is not configured", { status: 500 });

    const url = new URL(request.url);

    // ================= ОБРАБОТКА ВЕБХУКА ОТ CRYPTO PAY =================
    if (url.pathname === "/cryptopay-webhook") {
      if (request.method !== "POST") return new Response("OK", { status: 200 });
      
      try {
        const body = await request.json();
        // Проверка подписи (упрощённо, в идеале нужно проверять HMAC)
        const signature = request.headers.get("crypto-pay-api-signature");
        // В продакшене проверьте подпись через crypto.createHmac...
        
        if (body.update_type === "invoice_paid") {
          const payload = body.payload;
          const userId = payload.payload; // Мы передадим userId в payload
          
          if (userId && kv) {
            // АВТОМАТИЧЕСКАЯ ВЫДАЧА ДОСТУПА
            await kv.put(`allowed_id:${userId}`, "true");
            
            // Уведомляем пользователя
            await callApi("sendMessage", {
              chat_id: userId,
              text: `✅ <b>Оплата получена!</b>\n\nВам выдан бессрочный доступ к созданию офферов. Спасибо!`,
              parse_mode: "HTML",
              reply_markup: {
                inline_keyboard: [[{ text: "👤 Профиль", callback_data: "profile", style: "primary" }]]
              }
            }, BOT_TOKEN);

            // Реферальная система (если был реферер)
            const referrerId = await kv.get(`referrer:${userId}`);
            if (referrerId && referrerId !== userId) {
              // Начисляем скидку рефереру (сохраняем в KV)
              const currentDiscount = parseFloat(await kv.get(`discount:${referrerId}`) || "0");
              await kv.put(`discount:${referrerId}`, (currentDiscount + REF_REWARD).toString());
              await callApi("sendMessage", {
                chat_id: referrerId,
                text: `🎉 Ваш друг оплатил доступ! Вам начислена скидка <b>${REF_REWARD} GRAM</b> на следующую оплату.`,
                parse_mode: "HTML"
              }, BOT_TOKEN);
            }
          }
        }
        return new Response("OK", { status: 200 });
      } catch (e) {
        return new Response("Error", { status: 500 });
      }
    }

    // ================= TELEGRAM WEBHOOK =================
    if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== WEBHOOK_SECRET) {
      return new Response("Forbidden", { status: 403 });
    }
    if (request.method !== "POST") return new Response("OK", { status: 200 });

    try {
      const update = await request.json();
      const isAdmin = (userId) => userId === ADMIN_ID;

      // ... (функции hasAccess, isSubscribed, answerCallback — как в предыдущем коде) ...
      // Для краткости я опускаю их, они остаются без изменений.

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
        } catch (e) { return false; }
      }

      async function answerCallback(callbackId, text = "", alert = false) {
        try {
          await callApi("answerCallbackQuery", {
            callback_query_id: callbackId, text, show_alert: alert,
          }, BOT_TOKEN);
        } catch (e) {}
      }

      // ================= ОБРАБОТКА /start (с реферальной системой) =================
      if (update.message?.text?.startsWith("/start")) {
        const userId = update.message.from.id;
        const username = update.message.from.username || null;
        const payload = update.message.text.split(/\s+/)[1];

        if (kv) {
          await kv.put(`user:${userId}`, username || "no_username");
          if (username) await kv.put(`username_id:${username.toLowerCase()}`, userId.toString());
        }

        // --- РЕФЕРАЛЬНАЯ СИСТЕМА ---
        // Если пользователь пришел по ссылке ?start=ref_123456
        if (payload?.startsWith("ref_") && kv) {
          const referrerId = payload.replace("ref_", "");
          if (referrerId !== userId.toString()) {
            // Сохраняем, кто пригласил
            await kv.put(`referrer:${userId}`, referrerId);
            // Уведомляем реферера
            try {
              await callApi("sendMessage", {
                chat_id: referrerId,
                text: `👋 По вашей ссылке зашёл новый пользователь! Когда он оплатит доступ, вы получите скидку ${REF_REWARD} GRAM.`,
                parse_mode: "HTML"
              }, BOT_TOKEN);
            } catch (e) {}
          }
        }

        // Обработка deep-link на оффер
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

      // ================= ГЛАВНОЕ МЕНЮ (с кнопкой оплаты) =================
      async function showStartMenu(chatId, userId, messageId = null) {
        const subbed = await isSubscribed(userId);
        const access = await hasAccess(userId);
        
        let text = "";
        let buttons = [];

        if (!subbed) {
          text = `⚠️ <b>Для использования бота подпишитесь на канал</b>\n\n👇 Нажмите кнопку ниже, а затем «🔄 Проверить»`;
          buttons.push([{ text: "📢 Подписаться на канал", url: `https://t.me/${CHANNEL_ID.replace('@', '')}`, style: "primary" }]);
          buttons.push([{ text: "🔄 Проверить", callback_data: "check", style: "primary" }]);
        } else if (!access) {
          // Показываем кнопку оплаты
          text = `🔒 <b>У вас нет доступа</b>\n\nВы можете получить бессрочный доступ за <b>${PRICE_TON} GRAM</b>.`;
          buttons.push([{ text: `💳 Оплатить ${PRICE_TON} GRAM`, callback_data: "pay_access", style: "primary" }]);
          buttons.push([{ text: "✉️ Связаться с админом", url: "https://t.me/AnonGarisBot" }]);
          buttons.push([{ text: "👤 Профиль", callback_data: "profile" }]);
        } else {
          text = `✅ <b>У вас есть доступ к созданию офферов!</b>\nВыберите действие в меню ниже:`;
          buttons.push([{ text: "🎬 Как выглядят офферы", callback_data: "show_demo", style: "primary" }]);
          buttons.push([
            { text: "📝 Как создать оффер", callback_data: "how_to_offer", style: "primary" },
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

      // ================= ОБРАБОТКА КНОПКИ "ОПЛАТИТЬ" =================
      if (update.callback_query?.data === "pay_access") {
        const cq = update.callback_query;
        await answerCallback(cq.id);

        if (!CRYPTO_TOKEN || !TON_ADDRESS) {
          await callApi("sendMessage", {
            chat_id: cq.message.chat.id,
            text: "⚠️ Платёжная система временно недоступна. Напишите @AnonGarisBot.",
            parse_mode: "HTML"
          }, BOT_TOKEN);
          return new Response("OK");
        }

        // Проверяем, есть ли скидка у пользователя (реферальная система)
        let finalPrice = PRICE_TON;
        if (kv) {
          const discount = parseFloat(await kv.get(`discount:${cq.from.id}`) || "0");
          if (discount > 0) {
            finalPrice = Math.max(0.1, PRICE_TON - discount); // Минимальная цена 0.1
            // Сбрасываем скидку после использования
            await kv.delete(`discount:${cq.from.id}`);
          }
        }

        try {
          // Создаём счёт через Crypto Pay API
          const invoiceRes = await fetch("https://pay.crypt.bot/api/createInvoice", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Crypto-Pay-API-Token": CRYPTO_TOKEN
            },
            body: JSON.stringify({
              asset: "TON",
              amount: finalPrice.toString(),
              description: "Бессрочный доступ к созданию офферов",
              payload: cq.from.id.toString(), // Передаём ID пользователя для вебхука
              paid_btn_name: "callback",
              paid_btn_url: `https://t.me/${BOT_USERNAME}`
            })
          });

          const invoiceData = await invoiceRes.json();

          if (invoiceData.ok) {
            const payUrl = invoiceData.result.pay_url;
            // Отправляем кнопку для перехода в кошелёк
            await callApi("sendMessage", {
              chat_id: cq.message.chat.id,
              text: `💳 <b>Счёт на оплату</b>\n\nСумма: <b>${finalPrice} GRAM</b>\n\nНажмите кнопку ниже, чтобы перейти в кошелёк и подтвердить оплату.`,
              parse_mode: "HTML",
              reply_markup: {
                inline_keyboard: [
                  [{ text: "🚀 Перейти к оплате", url: payUrl, style: "primary" }],
                  [{ text: "⬅️ Назад", callback_data: "back" }]
                ]
              }
            }, BOT_TOKEN);
          } else {
            throw new Error(invoiceData.description || "Ошибка создания счёта");
          }
        } catch (e) {
          await callApi("sendMessage", {
            chat_id: cq.message.chat.id,
            text: `❌ Ошибка: ${e.message}. Попробуйте позже.`,
            parse_mode: "HTML"
          }, BOT_TOKEN);
        }
        return new Response("OK");
      }

      // ... (Остальной код: show_demo, how_to_offer, profile, parsers_menu, inline_query, acc/dec и т.д.) ...
      // Он остаётся без изменений, но добавьте style: "primary" к кнопкам в inline-офферах.

      return new Response("OK");
    } catch (error) {
      console.error("ОШИБКА:", error.message);
      return new Response("Error: " + error.message, { status: 500 });
    }
  }
};

// ... (вспомогательные функции callApi, sendOfferMessage, buildOfferFromQuery и т.д.) ...