// Builds anatomy/index.html: the NIU KQi 300X anatomy figure (isometric SVG, Hebrew, RTL).
// Run: node anatomy/build.mjs [--light]
// Dev-only: the kit comes from the project skill .claude/skills/anatomy; the page it writes is standalone.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../.claude/skills/anatomy/kit/iso-kit.mjs";
import * as G from "../.claude/skills/anatomy/kit/lathe.mjs";
import { kitScript } from "../.claude/skills/anatomy/scripts/inline-kit.mjs";
import { M300, MODE_GUIDE } from "../js/data-kqi300x.js";
import { makeKqi } from "./parts.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const LIGHT = process.argv.includes("--light");
const WIDTH = 640, HEIGHT = 600;

const fit = makeKqi(k, G, { origin: [0, 0], scale: 1, azimuth: 62, elevation: 24 }).extremes();
const P = k.fitProjection(fit, WIDTH, HEIGHT, { pad: 12, azimuth: 62, elevation: 24 });
const KQ = makeKqi(k, G, P);

const MODES = Object.fromEntries(MODE_GUIDE.map(([he, kmh]) => [he, parseFloat(kmh)]));
const modes = { ped: MODES["הולך רגל"], eco: MODES["E-Save"], sport: M300.vmax };
const f = KQ.facts;

const st0 = { v: 0, throttle: 0, brakeL: 0, brakeR: 0, mode: "sport", soc: 0.86, power: true, sus: 0, fold: 0, lever: 0, halo: false, cut: false, focus: "", front: 0, rear: 0, amps: 0, kmh: 0 };
const groups = KQ.groups();
const body = groups.map((g) => `<g data-part="${g.id}">${g.fn(st0)}</g>`).join("");

const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label: "הקורקינט החשמלי NIU KQi 300X במבט איזומטרי מהצד השמאלי: מזלג הידראולי דו-קני עם מהלך של 45 מ״מ, דק שטוח עם סוללה פנימית, מנוע טבורי בגלגל האחורי מתחת לכנף, בלמי דיסק בשני הגלגלים, מנגנון קיפול, כידון עם מצערת סיבוב, צג LED ופנס Halo.",
  body,
});

// every number in the text comes from js/data-kqi300x.js (M300) or the geometry above
const systems = {
  fork: { t: "מתלה קדמי הידראולי דו-קני", focus: "fork", b: `שתי רגליים, בכל אחת צינור כרום (Stanchion) שגולש לתוך רגל תחתונה מלאה בשמן. קפיץ בולע את המהמורה, והשמן שעובר דרך הבוכנה מרסן את החזרה. מהלך: ${f.TRAVEL} מ״מ. במצב "פנים" הרגל הקרובה חתוכה לאורכה.` },
  battery: { t: "סוללה בתוך הדק", focus: "battery", cut: true, b: `ליתיום-יון ${48}V · ${M300.ah}Ah = ${M300.wh}Wh, שוכבת בתוך הדק בין הגלגלים — מרכז כובד נמוך. טעינה: ${M300.chargeH} שעות (במדידה עצמאית ${M300.chargeMeas}). סידור התאים בציור להמחשה בלבד; המפרט הרשמי לא מפרט אותו.` },
  controller: { t: "בקר FOC", focus: "controller", cut: true, b: `מזין את המנוע בזרם סינוסי (FOC) — שקט ויעיל. בציור הוא יושב בצוואר שמעל הגלגל הקדמי, ליד שקע הטעינה; המיקום המדויק בתוך המעטפת לא מתועד.` },
  motor: { t: "מנוע טבורי אחורי", focus: "motor", b: `${M300.rated}W נומינלי ו-${M300.peak}W בשיא, בתוך חישוק הגלגל האחורי. במצב "פנים" המכסה פתוח: הסטטור עם הסלילים קבוע לציר, וטבעת המגנטים מסתובבת עם הגלגל. טיפוס עד ${M300.slope}%.` },
  brakes: { t: "בלמי דיסק קדמי ואחורי", focus: "brakes", b: `דיסק קדוח בכל גלגל וקליפר מכני אדום שנמשך בכבל. לחיצה על הידית מנתקת את המנוע, ושחרור המצערת מפעיל בלימה רגנרטיבית.` },
  fold: { t: "מנגנון קיפול", focus: "fold", b: `מרימים את תפס הבטיחות, פותחים את ידית הקיפול, והעמוד מסתובב סביב הציר שבבסיסו עד שהוו שמתחת לכידון ננעל בתפס שעל הכנף האחורית. מקופל: 117.5×54.2×54.4 ס״מ.` },
  throttle: { t: "כידון ומצערת סיבוב", focus: "throttle", b: `כידון ברוחב 54.2 ס״מ. מצערת הסיבוב בצד ימין; לידה לוח ארבעת הכפתורים. בברירת המחדל המנוע מתחיל לעבוד רק מ-4 קמ״ש — קודם דוחפים ברגל.` },
  halo: { t: "צג LED ופנס Halo", focus: "halo", b: `הצג מראה מהירות, מצב, סוללה (4 פסים), בלוטות׳ ותקלות. פנס ה-Halo: טבעת אור סביב עדשה כהה מתחת לכידון. שתי לחיצות על כפתור ההפעלה מדליקות אותו.` },
};

const DATA = {
  P,
  spec: { R: f.R, travel: f.TRAVEL, peak: M300.peak, rated: M300.rated, wh: M300.wh },
  modes,
  systems,
};

const lathe = readFileSync(join(ROOT, ".claude/skills/anatomy/kit/lathe.mjs"), "utf8").replace(/^import .*$/m, "").replace(/^export /gm, "");
const latheScript = `const G = (() => {${lathe}\nreturn { viewOf, lightOf, bandOf, scaleOf, frameAlong, frameOf, pointOf, radialOf, tangentOf, disc, ringBand, solidOf, sphereOf, prismOf, circleOf, arcOf, ribsOf, dotsOf, dot3, add3, sub3, mul3, unit3, cross3, len3 };})();\n`;
const partsScript = readFileSync(join(HERE, "parts.mjs"), "utf8").replace(/^export /gm, "");
const kitNames = Object.keys(k).filter((n) => typeof k[n] === "function");
const LIVE = readFileSync(join(HERE, "live.js"), "utf8")
  .replace("__DATA__", JSON.stringify(DATA))
  .replace(/makeKqi\(\{[^}]*\}, G, P\)/, `makeKqi({ ${kitNames.join(", ")} }, G, P)`);
const CSS = readFileSync(join(HERE, "anatomy.css"), "utf8");

const btn = (attrs, label) => `<button type="button" ${attrs}>${label}</button>`;
const controls = `
<div class="kq-controls" role="group" aria-label="שליטה בהדמיה">
  <div class="kq-row">
    <div class="kq-seg" role="group" aria-label="מבט">${btn('data-view="out" aria-pressed="true"', "חוץ")}${btn('data-view="in" aria-pressed="false"', "פנים · חתך")}</div>
    <div class="kq-seg" role="group" aria-label="מצב רכיבה">${btn('data-mode="ped" aria-pressed="false"', `הולך רגל ${modes.ped}`)}${btn('data-mode="eco" aria-pressed="false"', `E-Save ${modes.eco}`)}${btn('data-mode="sport" aria-pressed="true"', `ספורט ${modes.sport}`)}</div>
  </div>
  <div class="kq-row">
    <label class="kq-range"><span>מצערת</span><input id="kq-throttle" type="range" min="0" max="100" value="0" aria-label="מצערת: גררו כדי לסובב; משתחררת לבד"></label>
    <label class="kq-range"><span>בלמים</span><input id="kq-brake" type="range" min="0" max="100" value="0" aria-label="ידיות בלם: גררו כדי ללחוץ; משתחררות לבד"></label>
  </div>
  <div class="kq-row kq-buttons">
    ${btn('id="kq-kick"', "דחיפה ברגל")}${btn('id="kq-bump"', "מהמורה")}${btn('id="kq-fold" aria-pressed="false"', "קיפול")}${btn('id="kq-halo" aria-pressed="false"', "פנס Halo")}
  </div>
</div>`;

const sysList = `<div class="kq-systems" role="group" aria-label="מערכות">${Object.entries(systems).map(([id, s]) => btn(`data-sys="${id}" aria-pressed="false"`, s.t)).join("")}</div>
<p class="kq-info" data-info aria-live="polite"><b>בחרו מערכת</b><span>כל כפתור מדליק את החלק שלו בציור ומפעיל אותו. כל המספרים מגיעים מנתוני הקורקינט במדריך.</span></p>`;

const plate = k.plateHtml({
  fig: "איור 1",
  title: "NIU KQi 300X · מבפנים ומבחוץ",
  hint: "↑ מצערת · ↓ בלם · רווח מהמורה · F קיפול · I חתך",
  readout: "0.0 קמ״ש · 0W · 0.0A · מתלה 0 מ״מ",
  keys: [
    { mark: "lit", label: "החלק שפועל עכשיו" },
    { mark: "raised", label: "גוף, גלגלים, מזלג ועמוד" },
    { mark: "red", label: "קליפרים, פס החישוק ופנס הבלם" },
  ],
  caption: `קנה מידה אחיד: גלגלים בקוטר 267 מ״מ (10.5 אינץ׳) ברוחב 64 מ״מ, בסיס גלגלים ${f.wheelbase} מ״מ, דק ברוחב 170 מ״מ, כידון ברוחב 542 מ״מ ובגובה כ-121 ס״מ, עמוד בזווית 15°. המהירות, ההספק והזרם מחושבים ממודל אחד: ${M300.peak}W בשיא, רוכב 80 ק״ג, מהירות מרבית לפי המצב, והמנוע מצטרף רק מ-4 קמ״ש. המידות נלקחו מנתוני הריפו ומהתמונות; הסידור הפנימי של התאים, הבקר והחיווט — להמחשה.`,
  body: `<div class="iso-stage kq-stage" tabindex="0" role="application" aria-roledescription="הדמיה" aria-label="NIU KQi 300X. חץ למעלה: מצערת. חץ למטה: בלם. רווח: מהמורה. F: קיפול. H: פנס. I: מבט פנים. K: דחיפה.">${svg}<span class="kq-sr" role="status" aria-live="polite" data-status></span></div>${controls}`,
});

const page = k.pageHtml({
  title: "אנטומיה · NIU KQi 300X",
  theme: LIGHT ? "light" : "dark",
  width: 760,
  body: `<style>${CSS}</style><header class="kq-head"><a href="../" class="kq-back">← חזרה למדריך</a><h1>האנטומיה של ה-KQi 300X</h1><p>הדמיה הנדסית בקנה מידה אחיד, מבחוץ ובחתך. הזיזו את המצערת, לחצו על הבלמים, קפלו את העמוד או פתחו את הדק.</p></header>${plate}${sysList}`,
  script: kitScript() + latheScript + partsScript + LIVE,
})
  .replace('<html lang="en">', '<html lang="he" dir="rtl">');

const out = join(HERE, LIGHT ? "index-light.html" : "index.html");
writeFileSync(out, page);
console.log("wrote", out, `${(page.length / 1024).toFixed(0)} KB`, `scale ${P.scale.toFixed(3)}`, `latch x ${f.LATCH.p[0].toFixed(0)} φ ${(f.LATCH.phi * 180 / Math.PI).toFixed(1)}°`);
