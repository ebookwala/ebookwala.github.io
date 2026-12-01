// ebookwala — Advance Chat Assistant
// Book details, payment process aur contact info batata hai. Jab query
// zaroori/urgent lagti hai (complaint, refund, payment fail, order issue
// waghera) to seedha WhatsApp par divert kar deta hai.
(function () {
  "use strict";

  var WHATSAPP_NUMBER = "919806117775";
  var SUPPORT_EMAIL = "creatorvoicegenerator@gmail.com";
  var CATALOG_CACHE_KEY = "ebookwala:catalog-cache-v1";
  var CHAT_HISTORY_KEY = "ebookwala:chatbot-history-v1";

  var books = null;
  var booksPromise = null;

  function waLink(message) {
    return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
  }

  function fetchBooks() {
    if (booksPromise) return booksPromise;
    booksPromise = (function () {
      try {
        var cached = JSON.parse(sessionStorage.getItem(CATALOG_CACHE_KEY) || "null");
        if (cached && cached.books && Date.now() - cached.t < 10 * 60 * 1000) {
          return Promise.resolve(cached.books);
        }
      } catch (e) {}
      return fetch("books.json?v=" + Date.now(), { cache: "no-store" })
        .then(function (res) { return res.json(); })
        .catch(function () { return []; });
    })();
    booksPromise.then(function (b) { books = b; });
    return booksPromise;
  }

  // ---------- Styles ----------
  var css = "" +
    "#eb-chat-fab{position:fixed;right:18px;bottom:18px;width:60px;height:60px;border-radius:50%;background:var(--accent,#39ff14);color:var(--on-accent,#04130a);border:0;box-shadow:0 4px 18px rgba(0,0,0,.25),var(--glow,0 0 8px rgba(57,255,20,.75));cursor:pointer;font-size:28px;z-index:9999;display:flex;align-items:center;justify-content:center;transition:transform .15s ease}" +
    "#eb-chat-fab:hover{transform:scale(1.07)}" +
    "#eb-chat-fab .eb-dot{position:absolute;top:2px;right:2px;width:12px;height:12px;background:#ff3b3b;border-radius:50%;border:2px solid #fff}" +
    "#eb-chat-win{position:fixed;right:18px;bottom:90px;width:340px;max-width:92vw;height:460px;max-height:72vh;background:var(--card-bg,#fff);border-radius:16px;box-shadow:0 10px 40px rgba(0,0,0,.3);display:none;flex-direction:column;overflow:hidden;z-index:9999;font-family:'Noto Sans Devanagari','Segoe UI',Arial,sans-serif}" +
    "#eb-chat-win.open{display:flex}" +
    "#eb-chat-head{background:var(--accent,#39ff14);color:var(--on-accent,#04130a);padding:12px 14px;display:flex;align-items:center;justify-content:space-between;font-weight:700}" +
    "#eb-chat-head small{display:block;font-weight:400;font-size:.72rem;opacity:.8}" +
    "#eb-chat-close{background:none;border:0;font-size:20px;cursor:pointer;color:var(--on-accent,#04130a);line-height:1}" +
    "#eb-chat-body{flex:1;overflow-y:auto;padding:12px;background:#f8f8f6;display:flex;flex-direction:column;gap:8px}" +
    ".eb-msg{max-width:85%;padding:9px 12px;border-radius:14px;font-size:.88rem;line-height:1.45;white-space:pre-wrap}" +
    ".eb-msg.bot{background:#fff;border:1px solid #eee0d5;align-self:flex-start;border-bottom-left-radius:4px}" +
    ".eb-msg.user{background:var(--accent,#39ff14);color:var(--on-accent,#04130a);align-self:flex-end;border-bottom-right-radius:4px;font-weight:600}" +
    ".eb-quick{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 10px}" +
    ".eb-quick button{border:1px solid var(--accent-dark,#0fa800);background:#fff;color:var(--accent-dark,#0fa800);padding:6px 10px;border-radius:14px;font-size:.78rem;cursor:pointer;font-family:inherit}" +
    ".eb-quick button:hover{background:var(--accent,#39ff14);color:var(--on-accent,#04130a)}" +
    ".eb-wa-btn{display:inline-block;margin-top:6px;background:#25D366;color:#fff;text-decoration:none;padding:7px 14px;border-radius:10px;font-weight:700;font-size:.82rem}" +
    "#eb-chat-form{display:flex;border-top:1px solid #eee0d5;background:#fff}" +
    "#eb-chat-input{flex:1;border:0;padding:12px;font-size:.9rem;font-family:inherit;outline:none}" +
    "#eb-chat-send{border:0;background:var(--accent,#39ff14);color:var(--on-accent,#04130a);padding:0 18px;font-weight:700;cursor:pointer;font-family:inherit}" +
    "@media (max-width:420px){#eb-chat-win{right:8px;left:8px;width:auto;bottom:80px}#eb-chat-fab{right:14px;bottom:14px}}";
  var styleEl = document.createElement("style");
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  // ---------- Markup ----------
  var fab = document.createElement("button");
  fab.id = "eb-chat-fab";
  fab.type = "button";
  fab.setAttribute("aria-label", "Chat sahayak kholein");
  fab.innerHTML = '💬<span class="eb-dot" id="eb-chat-dot"></span>';
  document.body.appendChild(fab);

  var win = document.createElement("div");
  win.id = "eb-chat-win";
  win.innerHTML =
    '<div id="eb-chat-head"><div>🤖 ebookwala Sahayak<small>Books · Payment · Support</small></div><button id="eb-chat-close" type="button" aria-label="Band karein">✕</button></div>' +
    '<div id="eb-chat-body"></div>' +
    '<div class="eb-quick" id="eb-chat-quick"></div>' +
    '<form id="eb-chat-form"><input id="eb-chat-input" type="text" autocomplete="off" placeholder="Apna sawaal likhein..."><button id="eb-chat-send" type="submit">Bhejein</button></form>';
  document.body.appendChild(win);

  var bodyEl = document.getElementById("eb-chat-body");
  var quickEl = document.getElementById("eb-chat-quick");
  var inputEl = document.getElementById("eb-chat-input");
  var formEl = document.getElementById("eb-chat-form");
  var dotEl = document.getElementById("eb-chat-dot");

  function addMsg(text, who, save) {
    var div = document.createElement("div");
    div.className = "eb-msg " + (who === "user" ? "user" : "bot");
    div.innerHTML = text;
    bodyEl.appendChild(div);
    bodyEl.scrollTop = bodyEl.scrollHeight;
    if (save !== false) {
      try {
        var hist = JSON.parse(sessionStorage.getItem(CHAT_HISTORY_KEY) || "[]");
        hist.push({ text: text, who: who });
        if (hist.length > 40) hist = hist.slice(-40);
        sessionStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(hist));
      } catch (e) {}
    }
  }

  function setQuick(buttons) {
    quickEl.innerHTML = "";
    buttons.forEach(function (b) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = b.label;
      btn.addEventListener("click", function () { handleUserText(b.value || b.label, true); });
      quickEl.appendChild(btn);
    });
  }

  function mainMenu() {
    setQuick([
      { label: "📚 Book Details" },
      { label: "💳 Payment Process" },
      { label: "📞 Contact / Support" },
      { label: "💬 WhatsApp par baat karein" }
    ]);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  // ---------- Intent handling ----------
  var ESCALATE_WORDS = [
    "refund", "paisa wapas", "paise wapas", "paisa kat", "paise kat",
    "payment fail", "payment failed", "fail ho gaya", "order nahi mila",
    "nahi mila", "complaint", "shikayat", "problem", "dikkat", "pareshani",
    "error", "scam", "fraud", "galat", "wrong", "not working", "band ho gaya",
    "kaam nahi kar raha", "download nahi ho raha", "site nahi khul raha",
    "khulta nahi", "account locked", "block ho gaya", "hack", "urgent",
    "jaldi", "turant", "cancel karna", "subscription cancel", "paisa nahi mila",
    "wrong amount", "double payment", "dobara paisa kat"
  ];
  var PAYMENT_WORDS = [
    "payment", "kharid", "khareed", "buy", "purchase", "paise kaise",
    "upi", "card se", "netbanking", "kaise le", "price", "kimat", "rate",
    "kitne ka", "trial", "subscription", "razorpay", "mahina", "monthly"
  ];
  var CONTACT_WORDS = [
    "contact", "email", "whatsapp", "number", "sampark", "madad chahiye",
    "help", "sahayata", "baat karni", "phone"
  ];
  var BOOK_WORDS = [
    "book", "kitab", "kitaab", "ebook", "detail", "jaankari", "price",
    "available", "category"
  ];

  function hasAny(text, list) {
    for (var i = 0; i < list.length; i++) {
      if (text.indexOf(list[i]) !== -1) return true;
    }
    return false;
  }

  function normalize(s) {
    return String(s || "").toLowerCase();
  }

  function escalateToWhatsapp(userText) {
    addMsg(
      "⚠️ Yeh baat zaroori lagti hai. Behtar aur jaldi madad ke liye main aapko seedha WhatsApp support par bhej raha hoon.",
      "bot"
    );
    var msg = "Namaste, mujhe ebookwala par madad chahiye: " + userText;
    addMsg('<a class="eb-wa-btn" href="' + waLink(msg) + '" target="_blank" rel="noopener">💬 WhatsApp par Chat Karein</a>', "bot");
    setQuick([{ label: "💬 WhatsApp par baat karein" }, { label: "⬅️ Menu par wapas" }]);
  }

  function showPaymentProcess() {
    addMsg(
      "💳 <b>Payment Process:</b>\n" +
      "1) Jo book pasand ho uske card par \"₹.. Khareedein\" button dabayein.\n" +
      "2) Aap Razorpay ke secure payment page par jaayenge — UPI, Card, Netbanking ya Wallet se pay kar sakte hain.\n" +
      "3) Payment successful hote hi book turant unlock ho jaati hai.\n" +
      "4) Apni kharidi hui books \"Mera Account\" page se kabhi bhi padh/download kar sakte hain.\n" +
      "5) 3-din ka Free Trial lena ho to sirf ₹2 verification lagta hai; chauthe din se ₹49/mahina auto-charge hota hai, jise account page se kabhi bhi cancel kiya ja sakta hai.",
      "bot"
    );
    setQuick([{ label: "📚 Book Details" }, { label: "💬 WhatsApp par baat karein" }, { label: "⬅️ Menu par wapas" }]);
  }

  function showContact() {
    addMsg(
      "📞 <b>Contact Details:</b>\n" +
      "✉️ Email: " + SUPPORT_EMAIL + "\n" +
      "💬 WhatsApp: +" + WHATSAPP_NUMBER,
      "bot"
    );
    addMsg('<a class="eb-wa-btn" href="' + waLink("Namaste, mujhe ebookwala ke baare me jaankari chahiye.") + '" target="_blank" rel="noopener">💬 WhatsApp Kholein</a>', "bot");
    setQuick([{ label: "⬅️ Menu par wapas" }]);
  }

  var awaitingBookName = false;

  function promptBookQuery() {
    awaitingBookName = true;
    addMsg("Kis book ke baare mein jaanna hai? Uska naam ya kuch keyword likh kar bhejein.", "bot");
    setQuick([{ label: "⬅️ Menu par wapas" }]);
  }

  function findBooks(query) {
    var q = normalize(query);
    var tokens = q.split(/\s+/).filter(Boolean);
    if (!books || !books.length || !tokens.length) return [];
    return books.filter(function (b) {
      var hay = normalize((b.title || "") + " " + (b.id || "") + " " + (b.category || "") + " " + (b.description || ""));
      return tokens.some(function (t) { return t.length > 1 && hay.indexOf(t) !== -1; });
    }).slice(0, 5);
  }

  function showBookResult(b) {
    var price = b.free ? "Free" : "₹" + b.price;
    var desc = (b.description || "").slice(0, 140);
    addMsg(
      "📖 <b>" + escapeHtml(b.title) + "</b>\n" +
      "Category: " + escapeHtml(b.category || "-") + "\n" +
      "Price: " + price + "\n" +
      (desc ? desc + (b.description && b.description.length > 140 ? "…" : "") + "\n" : "") +
      '<a href="' + encodeURIComponent(b.id) + '.html" style="color:var(--accent-dark,#0fa800);font-weight:700">Poori jaankari / kharidein →</a>',
      "bot"
    );
  }

  function handleBookQuery(text) {
    fetchBooks().then(function () {
      var matches = findBooks(text);
      if (!matches.length) {
        addMsg("Maaf kijiye, yeh book nahi mili. Kripya naam thoda alag tarike se likh kar dekhein, ya 'WhatsApp par baat karein' chunein.", "bot");
        setQuick([{ label: "💬 WhatsApp par baat karein" }, { label: "⬅️ Menu par wapas" }]);
        return;
      }
      matches.forEach(showBookResult);
      setQuick([{ label: "📚 Aur book dhoondein" }, { label: "⬅️ Menu par wapas" }]);
    });
  }

  function handleUserText(raw, fromButton) {
    var text = String(raw || "").trim();
    if (!text) return;
    addMsg(escapeHtml(text), "user");

    if (text === "⬅️ Menu par wapas") {
      awaitingBookName = false;
      addMsg("Theek hai, aap neeche se option chunein ya apna sawaal likhein:", "bot");
      mainMenu();
      return;
    }
    if (text === "📚 Aur book dhoondein") { promptBookQuery(); return; }
    if (text === "📚 Book Details") { promptBookQuery(); return; }
    if (text === "💳 Payment Process") { showPaymentProcess(); return; }
    if (text === "📞 Contact / Support") { showContact(); return; }
    if (text === "💬 WhatsApp par baat karein") {
      addMsg('<a class="eb-wa-btn" href="' + waLink("Namaste, mujhe ebookwala ke baare me madad chahiye.") + '" target="_blank" rel="noopener">💬 WhatsApp Kholein</a>', "bot");
      setQuick([{ label: "⬅️ Menu par wapas" }]);
      return;
    }

    var norm = normalize(text);

    // Priority 1: urgent/important -> WhatsApp divert
    if (hasAny(norm, ESCALATE_WORDS)) {
      awaitingBookName = false;
      escalateToWhatsapp(text);
      return;
    }

    if (awaitingBookName) {
      awaitingBookName = false;
      handleBookQuery(text);
      return;
    }

    if (hasAny(norm, PAYMENT_WORDS)) { showPaymentProcess(); return; }
    if (hasAny(norm, CONTACT_WORDS)) { showContact(); return; }
    if (hasAny(norm, BOOK_WORDS)) { handleBookQuery(text); return; }

    // try matching a book title directly
    fetchBooks().then(function () {
      var matches = findBooks(text);
      if (matches.length) { matches.forEach(showBookResult); setQuick([{ label: "⬅️ Menu par wapas" }]); return; }
      addMsg(
        "Maaf kijiye, main poori tarah samajh nahi paaya. Aap neeche diye options try karein, ya 'WhatsApp par baat karein' par click karke seedhe hamse baat karein.",
        "bot"
      );
      mainMenu();
    });
  }

  formEl.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = inputEl.value;
    inputEl.value = "";
    handleUserText(v, false);
  });

  var opened = false;
  function openChat() {
    win.classList.add("open");
    if (dotEl) dotEl.style.display = "none";
    if (!opened) {
      opened = true;
      fetchBooks();
      addMsg(
        "Namaste! 👋 Main ebookwala ka sahayak hoon. Main aapko book details, payment process aur contact details mein madad kar sakta hoon. Zaroori ya urgent baat ho to main aapko seedhe WhatsApp par bhej dunga.",
        "bot"
      );
      mainMenu();
    }
    inputEl.focus();
  }

  fab.addEventListener("click", function () {
    if (win.classList.contains("open")) { win.classList.remove("open"); }
    else { openChat(); }
  });
  document.getElementById("eb-chat-close").addEventListener("click", function () {
    win.classList.remove("open");
  });
})();
