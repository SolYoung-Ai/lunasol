/* LunaSol 三语切换（简体中文 / 繁體中文 / English）
 * - 词条：i18n-en.js（英文，按界面中文原文匹配，未收录的内容保留中文）
 * - 繁体：按需懒加载 vendor/opencc-cn2t.js（OpenCC 繁体中文·台湾用语），不拖慢简中/英文首屏
 * - 机制：渲染后按文本节点与 placeholder/title/aria-label/alt 属性原文翻译，并记录原文，
 *   切换语言时可无损还原；MutationObserver 自动处理后续动态渲染内容
 */
(function () {
  if (window.LS_I18N) return;
  var KEY = "lunasol_lang_v1";
  var VALID = ["zh-CN", "zh-TW", "en"];
  var SHORT = { "zh-CN": "中文", "zh-TW": "繁體", en: "EN" };
  var HTML_LANG = { "zh-CN": "zh-CN", "zh-TW": "zh-TW", en: "en" };
  var EN = window.LS_I18N_EN || {};
  var RULES = Array.isArray(window.LS_I18N_EN_RULES) ? window.LS_I18N_EN_RULES : [];
  var hasOwn = Object.prototype.hasOwnProperty;
  var CJK = /[\u3400-\u9fff]/;
  var ATTRS = ["placeholder", "aria-label", "title", "alt"];
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1 };

  var lang = "zh-CN";
  try {
    var saved = localStorage.getItem(KEY);
    if (saved && VALID.indexOf(saved) >= 0) lang = saved;
  } catch (e) {}

  var conv = null;
  var convTask = null;
  var textRecs = new WeakMap(); // Text -> { src, out }
  var attrRecs = new WeakMap(); // Element -> { attr: { src, out } }

  function loadOpencc() {
    if (conv) return Promise.resolve(conv);
    if (convTask) return convTask;
    convTask = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "/vendor/opencc-cn2t.js?v=1";
      s.async = true;
      s.onload = function () {
        try {
          if (!window.OpenCC || !window.OpenCC.Converter) throw new Error("OpenCC missing");
          conv = window.OpenCC.Converter({ from: "cn", to: "twp" });
          resolve(conv);
        } catch (e) {
          convTask = null;
          reject(e);
        }
      };
      s.onerror = function () {
        convTask = null;
        reject(new Error("opencc load failed"));
      };
      document.head.appendChild(s);
    });
    return convTask;
  }

  function translateEnCore(core, isTitle) {
    if (isTitle && core.length > 11 && core.slice(-11) === " · LunaSol") {
      var pre = core.slice(0, -11);
      if (hasOwn.call(EN, pre)) return EN[pre] + " · LunaSol";
      for (var t = 0; t < RULES.length; t++) {
        var tr = RULES[t];
        if (tr[0].test(pre)) return pre.replace(tr[0], tr[1]) + " · LunaSol";
      }
      return core;
    }
    if (hasOwn.call(EN, core)) return EN[core];
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i];
      if (r[0].test(core)) return core.replace(r[0], r[1]);
    }
    return core;
  }

  // 英文动态句子（含数字/动态内容的复杂拼接）
  function translateEnDynamic(src, langNow) {
    var out = src;
    var m;
    // 平台规格行：比例 / 尺寸 / 文字语言
    if (langNow === "en" && /平台合规要求已写入提示词$/.test(out) && out.indexOf("比例 ") === 0) {
      var head = out.replace(/[·.．]?\s*平台合规要求已写入提示词$/, "");
      for (var i = 0; i < 3; i++) {
        head = head.replace(/^比例 /, "Aspect ratio ").replace(/^尺寸 /, "Size ").replace(/^文字 /, "Text language ");
      }
      head = head
        .split("英文（English）").join("English")
        .split("简体中文").join("Simplified Chinese")
        .split("站点语言或英文（不得出现中文）").join("local site language or English (no Chinese)");
      return head + " · Platform rules added to prompt";
    }
    return out;
  }

  function translate(langNow, src, isTitle) {
    if (!src) return src;
    if (langNow === "zh-CN") return src;
    if (langNow === "zh-TW") return conv ? conv(src) : src;
    if (!CJK.test(src)) return src;
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(src);
    if (!m) return src;
    var core = m[2];
    var out = translateEnCore(core, isTitle);
    if (out === core) out = translateEnDynamic(core, langNow);
    return out === core ? src : m[1] + out + m[3];
  }

  function isSkipped(el) {
    if (!el) return true;
    if (SKIP_TAGS[el.tagName]) return true;
    return !!(el.closest && el.closest("[data-i18n-skip]"));
  }

  function applyText(node, recompute) {
    var parent = node.parentElement;
    if (!parent || isSkipped(parent) || SKIP_TAGS[parent.tagName]) return;
    var cur = node.nodeValue;
    if (cur == null) return;
    // 若当前值正是上次写入的译文，则视作未变动；需要重算（切换语言）时回到原文
    var rec = textRecs.get(node);
    if (rec && cur === rec.out) {
      if (!recompute) return;
      cur = rec.src;
      node.nodeValue = cur;
    }
    var isTitle = parent.tagName === "TITLE";
    var out = translate(lang, cur, isTitle);
    rec = { src: cur, out: out };
    textRecs.set(node, rec);
    if (cur !== out) node.nodeValue = out;
  }

  function applyAttrs(el, recompute) {
    if (!el || el.nodeType !== 1 || isSkipped(el)) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      var cur = el.getAttribute(a);
      if (cur == null) continue;
      var recs = attrRecs.get(el);
      if (!recs) {
        recs = {};
        attrRecs.set(el, recs);
      }
      var rec = recs[a];
      if (rec && cur === rec.out) {
        if (!recompute) continue;
        cur = rec.src;
        el.setAttribute(a, cur);
      }
      rec = { src: cur, out: cur };
      recs[a] = rec;
      var out = translate(lang, rec.src, false);
      rec.out = out;
      if (cur !== out) el.setAttribute(a, out);
    }
  }

  function scan(root, recompute) {
    if (!root) return;
    if (root.nodeType === 3) {
      applyText(root, recompute);
      return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) {
      if (SKIP_TAGS[root.tagName]) return;
      applyAttrs(root, recompute);
    }
    if (!document.createTreeWalker) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) {
        if (n.nodeType === 1) {
          if (SKIP_TAGS[n.tagName]) return NodeFilter.FILTER_REJECT;
          if (n.hasAttribute && n.hasAttribute("data-i18n-skip")) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    var n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 1) applyAttrs(n, recompute);
      else applyText(n, recompute);
    }
  }

  var observer = null;
  function startObserver() {
    if (observer || !window.MutationObserver || !document.documentElement) return;
    observer = new MutationObserver(function (muts) {
      if (lang === "zh-CN" || !document.documentElement) return;
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === "childList") {
          for (var j = 0; j < m.addedNodes.length; j++) {
            var n = m.addedNodes[j];
            if (n.nodeType === 3) applyText(n, false);
            else if (n.nodeType === 1) scan(n, false);
          }
        } else if (m.type === "characterData") {
          applyText(m.target, false);
        } else if (m.type === "attributes") {
          applyAttrs(m.target, false);
        }
      }
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
  }

  function syncUi() {
    document.documentElement.lang = HTML_LANG[lang] || "zh-CN";
    var cur = document.getElementById("lang-cur");
    if (cur) cur.textContent = SHORT[lang] || "中文";
    var opts = document.querySelectorAll("#lang-menu [data-lang]");
    for (var i = 0; i < opts.length; i++) {
      var on = opts[i].getAttribute("data-lang") === lang;
      opts[i].setAttribute("aria-selected", on ? "true" : "false");
      opts[i].classList.toggle("on", on);
    }
    var menu = document.getElementById("lang-menu");
    if (menu) menu.setAttribute("aria-label", lang === "en" ? "Choose language" : lang === "zh-TW" ? "選擇語言" : "选择语言");
  }

  function closeLangMenu() {
    var menu = document.getElementById("lang-menu");
    var btn = document.getElementById("lang-btn");
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }
  function toggleLangMenu() {
    var menu = document.getElementById("lang-menu");
    if (!menu) return;
    var willOpen = menu.hidden;
    menu.hidden = !willOpen;
    var btn = document.getElementById("lang-btn");
    if (btn) btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
  }

  var pending = null;
  function setLang(next) {
    if (VALID.indexOf(next) < 0) return Promise.resolve();
    if (lang === next) {
      syncUi();
      closeLangMenu();
      return Promise.resolve();
    }
    lang = next;
    try {
      localStorage.setItem(KEY, next);
    } catch (e) {}
    syncUi();
    closeLangMenu();
    var apply = function () {
      if (lang !== next) return;
      scan(document.documentElement, true);
    };
    if (next === "zh-TW" && !conv) {
      if (pending) return pending;
      pending = loadOpencc()
        .then(function () {
          pending = null;
          apply();
        })
        .catch(function () {
          pending = null;
          apply();
        });
      return pending;
    }
    apply();
    return Promise.resolve();
  }

  window.LS_I18N = {
    get lang() {
      return lang;
    },
    setLang: setLang,
    scan: scan,
    toggle: toggleLangMenu,
    close: closeLangMenu,
    _en: EN,
  };

  function boot() {
    syncUi();
    var btn = document.getElementById("lang-btn");
    if (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        toggleLangMenu();
      });
    }
    document.addEventListener("click", function (e) {
      var menu = document.getElementById("lang-menu");
      if (!menu || menu.hidden) return;
      var sw = document.getElementById("lang-switch");
      if (sw && !sw.contains(e.target)) closeLangMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeLangMenu();
    });
    startObserver();
    if (lang === "zh-TW") {
      loadOpencc()
        .then(function () {
          if (lang === "zh-TW") scan(document.documentElement, true);
        })
        .catch(function () {});
    } else if (lang === "en") {
      scan(document.documentElement, true);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
