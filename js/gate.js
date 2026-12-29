/* بوابة كلمة المرور — تحقق محلي بـ SHA-256
   لتغيير كلمة المرور: شغّلي tools/set-password.py وانسخي الـ hash الجديد هنا */
(function () {
  "use strict";

  var SALT = "reem::v1::";
  var PASSWORD_HASH = "a05697c24c6ab9258d24f42ce1c0df0ece52087cc12886dfc394e6924f89d2b2";
  var SESSION_KEY = "reem.unlocked";

  function bytesToHex(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length; i++) {
      out += ("0" + bytes[i].toString(16)).slice(-2);
    }
    return out;
  }

  function digest(text) {
    try {
      if (window.crypto && window.crypto.subtle && typeof TextEncoder !== "undefined") {
        return window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(
          function (buf) { return bytesToHex(new Uint8Array(buf)); },
          function () { return window.reemSha256(text); }
        );
      }
    } catch (e) { /* نكمّل بالبديل */ }
    return Promise.resolve(window.reemSha256(text));
  }

  function isUnlocked() {
    try { return sessionStorage.getItem(SESSION_KEY) === "1"; } catch (e) { return false; }
  }

  function unlock() {
    var gate = document.getElementById("gate");
    var app = document.getElementById("app");
    if (gate) gate.classList.add("hidden");
    if (app) app.hidden = false;
    if (window.REEM_APP && typeof window.REEM_APP.start === "function") {
      window.REEM_APP.start();
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (isUnlocked()) { unlock(); return; }

    var gate = document.getElementById("gate");
    var form = document.getElementById("gate-form");
    var input = document.getElementById("gate-pass");
    var msg = document.getElementById("gate-msg");
    if (!gate || !form || !input) { unlock(); return; }

    if (input) input.focus();

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var pw = input.value;
      if (!pw) {
        if (msg) msg.textContent = "اكتبي كلمة المرور الأول.";
        input.focus();
        return;
      }
      if (msg) msg.textContent = "لحظة...";
      digest(SALT + pw).then(function (h) {
        if (h === PASSWORD_HASH) {
          try { sessionStorage.setItem(SESSION_KEY, "1"); } catch (err) {}
          input.value = "";
          if (msg) msg.textContent = "";
          unlock();
        } else {
          if (msg) msg.textContent = "كلمة المرور مش صحيحة. جرّبي تاني.";
          var card = gate.querySelector(".gate-card");
          if (card) {
            card.classList.remove("shake");
            void card.offsetWidth;
            card.classList.add("shake");
          }
          input.select();
        }
      });
    });
  });
})();
