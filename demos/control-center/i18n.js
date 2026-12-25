/* Lớp ngôn ngữ dùng chung VI / EN cho Control Center (Monitoring, Backup, Visual).
   - CC.x(vi, en)  : chọn chuỗi theo ngôn ngữ hiện tại.
   - CC.T(vi)      : dịch một chuỗi tiếng Việt do backend / script sao lưu sinh ra (tra từ điển + mẫu regex; không có thì giữ nguyên).
   - HTML tĩnh     : phần tử có data-en="…" (nội dung), data-en-ph="…" (placeholder), data-en-title="…" (tooltip).
   - Đổi ngôn ngữ  : CC.set("en"|"vi") → lưu localStorage cc_lang, cập nhật HTML tĩnh, bắn sự kiện "cc:lang" để từng tab vẽ lại.
   Từ điển nằm ở i18n-dict.js (nạp sau file này). */
(function () {
  "use strict";
  let LANG = "vi";
  try { LANG = localStorage.getItem("cc_lang") === "en" ? "en" : "vi"; } catch (e) { /* ignore */ }

  const CC = window.CC = {
    get lang() { return LANG; },
    get en() { return LANG === "en"; },
    x: (vi, en) => (LANG === "en" ? en : vi),
    locale: () => (LANG === "en" ? "en-GB" : "vi-VN"),
    dict: {}, rules: [],
    T(s) {
      if (s == null || LANG !== "en") return s;
      const str = String(s);
      if (Object.prototype.hasOwnProperty.call(CC.dict, str)) return CC.dict[str];
      for (const [re, out] of CC.rules) { if (re.test(str)) return str.replace(re, out); }
      return str;
    },
    // dịch từng đoạn ngăn bằng " · " (nhãn phụ của sơ đồ kiến trúc trộn tiếng Anh và tiếng Việt)
    Tparts: (s, sep = " · ") => String(s).split(sep).map((p) => CC.T(p)).join(sep),
    set(l) {
      l = l === "en" ? "en" : "vi";
      if (l === LANG) return;
      LANG = l;
      try { localStorage.setItem("cc_lang", l); } catch (e) { /* ignore */ }
      CC.applyStatic();
      document.dispatchEvent(new CustomEvent("cc:lang", { detail: l }));
    },
    applyStatic() {
      document.documentElement.lang = LANG;
      document.querySelectorAll("[data-en]").forEach((el) => {
        if (el.dataset.vi == null) el.dataset.vi = el.innerHTML;
        el.innerHTML = LANG === "en" ? el.dataset.en : el.dataset.vi;
      });
      [["data-en-ph", "placeholder"], ["data-en-title", "title"], ["data-en-aria", "aria-label"]].forEach(([attr, target]) => {
        document.querySelectorAll(`[${attr}]`).forEach((el) => {
          const key = "vi" + target.replace(/\W/g, "");
          if (el.dataset[key] == null) el.dataset[key] = el.getAttribute(target) || "";
          el.setAttribute(target, LANG === "en" ? el.getAttribute(attr) : el.dataset[key]);
        });
      });
      document.querySelectorAll("[data-lang-btn]").forEach((b) => {
        const on = b.dataset.langBtn === LANG;
        b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      const t = document.querySelector("title[data-en]");
      if (t) document.title = LANG === "en" ? t.dataset.en : t.dataset.vi;
    },
  };

  document.querySelectorAll("[data-lang-btn]").forEach((b) => b.addEventListener("click", () => CC.set(b.dataset.langBtn)));
  CC.applyStatic();
})();
