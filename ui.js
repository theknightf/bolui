// What the visitor learns: the ordered walk, the golden points in each room, and the index. Sizes come from the Type U plan.
// idea: true marks anything that is a proposal rather than something drawn on the plan.
import * as THREE from 'three';
const $ = s => document.querySelector(s);
const HOME = [
  { k: 'Lobby', g: 0, t: 'باب الشقة', s: 'الباب بيفتح على الاستقبال على طول، فمفيش مساحة ضايعة في مدخل ضيق.', d: [['عرض الباب', '0.89 م']], at: [13.7, 9.1, 13.7, 1.55, 7], pin: [13.7, 1.25, 7.5] },
  { k: 'Living', g: 0, t: 'المعيشة والاستقبال', s: 'أكبر مساحة في الشقة، والشباك العريض بيجيب نور النهار ومنظر الجاردن لحد الكنبة.', d: [['المساحة', '4.35 × 7.29 م'], ['عرض الشباك', '2.10 م']], at: [10.75, 4.35, 13.5, 1.05, 1.2], pin: [12.36, 1.5, .16] },
  { k: 'Living', g: 0, t: 'السفرة', s: 'السفرة في نفس مساحة المعيشة وقريبة من الباب، وتكفي ست أشخاص من غير ما تقفل الحركة.', d: [], idea: 1, at: [13.7, 6.9, 11.2, 1.1, 3.2], pin: [11.95, .86, 5.35] },
  { k: 'Kitchen', g: 0, t: 'المطبخ', s: 'مطبخ مقفول بباب، يعني الريحة والدوشة بعيد عن الضيوف. والشباك فوق الحوض للتهوية.', d: [['المساحة', '3.70 × 3.00 م'], ['عرض الشباك', '0.81 م']], at: [8.2, 4.8, 6.75, 1.05, 6.75], pin: [7.67, 1.65, 7.36] },
  { k: 'Master', g: 0, t: 'غرفة النوم الرئيسية', s: 'جناح كامل: أوضة نوم، وغرفة ملابس، وحمام خاص، والتراس لازق فيها.', d: [['المساحة', '4.00 × 3.65 م']], at: [3.75, 3.72, .8, .95, 5.6], pin: [.35, 1.35, 5.1] },
  { k: 'Dressing', g: 0, t: 'غرفة الملابس', s: 'مساحة منفصلة للدواليب بين النوم والحمام، فالأوضة نفسها تفضل فاضية ومرتبة.', d: [['المساحة', '2.25 × 1.76 م']], at: [1.9, 7.25, .4, 1.25, 8.1], pin: [.45, 1.5, 7.9] },
  { k: 'MasterWC', g: 0, t: 'الحمام الخاص', s: 'حمام للغرفة الرئيسية لوحدها، وليه شباك طبيعي.', d: [['المساحة', '1.65 × 1.76 م']], at: [2.72, 7.72, 3.95, 1, 8.35], pin: [4.05, 1.9, 8.0] },
  { k: 'Bedroom2', g: 0, t: 'غرفة النوم الثانية', s: 'أوضة واسعة على الجاردن، تاخد سرير كبير ودولاب ومكتب جنب الشباك.', d: [['المساحة', '4.00 × 2.95 م'], ['عرض الشباك', '1.79 م']], at: [5.3, 2.72, 2.6, 1, 1.2], pin: [5.02, 1.55, .18] },
  { k: 'Bedroom3', g: 0, t: 'غرفة النوم الثالثة', s: 'تنفع للأولاد أو مكتب في البيت، وشباكها كمان على الجاردن.', d: [['المساحة', '3.60 × 2.95 م'], ['عرض الشباك', '1.79 م']], at: [7.35, 2.72, 9.6, 1, 1.1], pin: [8.5, 1.55, .18] },
  { k: 'Bath', g: 0, t: 'الحمام الرئيسي', s: 'في نص الشقة بين الأوض، فالكل يوصله من الطرقة. ودورة مياه تالتة للضيوف جنب المعيشة.', d: [['المساحة', '1.80 × 3.00 م']], at: [5.5, 4.75, 4.7, 1.1, 6.6], pin: [5.05, 1.75, 7.3] },
  { k: 'Terrace', g: 0, t: 'التراس', s: 'قعدتك الخاصة برا، بين غرفة النوم الرئيسية والجاردن.', d: [['المساحة', '2.00 × 1.40 م']], at: [1.35, 2.82, .9, 1.25, -4], pin: [.75, .95, 1.95] },
  { k: 'Garden', g: 1, t: 'الجاردن قدام البيت', s: 'من التراس تنزل على ممر وسط الخضرة، بشجر ونخل على الجنبين ونور على حروف الممر بالليل.', d: [], idea: 1, at: [6, -11.2, 1.6, 1.7, -30], pin: [4.4, .9, -14.2] },
  { k: 'Garden', g: 1, t: 'البحيرات', s: 'تلات بحيرات وسط المساحات الخضرا. بالليل المية بتنوّر بلون فيروزي، جرّب زرار "ليل".', d: [], idea: 1, at: [5.7, -22, 13.4, .1, -23.6], pin: [11.6, .5, -22.9] },
  { k: 'Garden', g: 1, t: 'الساحة والقعدات', s: 'ساحة في النص بكراسي خشب وشمسية، تتقابل فيها مع الجيران أو تقعد تقرا.', d: [], idea: 1, at: [5.4, -18.9, 1.2, 1, -23.4], pin: [1.7, 2.1, -22.4] },
  { k: 'Garden', g: 1, t: 'ممشى حوالين الجاردن', s: 'ممر واحد بيلف حوالين المساحة الخضرا كلها، للمشي أو الجري من غير ما تعدّي على عربيات.', d: [], idea: 1, loop: 1, at: [-7.04, -12.87, -13.6, 1, -20.6], pin: [-11.31, .7, -16.12] },
  { k: 'Garden', g: 1, t: 'العمارات', s: 'خمس أدوار بلون كريمي وبني، وبلكونات بتطل على الجاردن من كل ناحية.', d: [], idea: 1, at: [4.4, -36.9, 9.5, 7.5, -53], pin: [9.5, 6.2, -52.5] },
];
const HOME_MORE = [
  { k: 'Living', t: 'حيطة التليفزيون', s: 'شرايح خشب وراها نور مخفي، بتدي دفا للمعيشة بالليل.', d: [], idea: 1, pin: [10.1, 1.75, 2.0] },
  { k: 'Kitchen', t: 'بار الفطار', s: 'بار صغير بكرسيين للفطار السريع أو القعدة مع اللي بيطبخ.', d: [], idea: 1, pin: [9.4, 1.15, 5.8] },
  { k: 'Master', t: 'باب التراس', s: 'باب زجاج سحّاب بيفتح الأوضة على التراس والجاردن. الفتحة دي مرسومة شباك في المسقط.', d: [['عرض الفتحة', '1.20 م']], idea: 1, pin: [1.23, 1.4, 3.24] },
  { k: 'Corridor', t: 'طرقة الأوض', s: 'بتفصل أوض النوم عن الاستقبال، فالضيوف يفضلوا في ناحية والبيت في ناحية.', d: [['المساحة', '5.61 × 1.10 م']], pin: [4.4, 1.5, 3.74] },
];
export { HOME as STOPS };
export function makeUI(api, { stops: STOPS = HOME, more: MORE = HOME_MORE, heads = ['الشقة', 'الكومباوند'], range } = {}) {
  const { T, cam, pos } = api, box = $('#pins'), card = $('#card'), list = $('#list'), body = document.body; let cur = -1, playing = false, timer = 0, open = null; const STAY = 9000;
  if (T.map.paths) { const p = T.map.paths[0].p; let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const lp = STOPS.find(s => s.loop); if (lp) lp.d = [['طول اللفة', `حوالي ${Math.round(L / 10) * 10} م`]]; }
  const all = [...STOPS, ...MORE].map(s => { const b = document.createElement('button'); b.className = 'pin'; b.setAttribute('aria-label', s.t); b.innerHTML = '<b></b>'; b.firstChild.textContent = s.t; b.onclick = () => { stop(); api.face(...s.pin); fill(s); }; b.hidden = true; box.append(b); return { s, b, v: new THREE.Vector3(...s.pin) }; });
  { const inn = $('#listIn'); heads.forEach((h, g) => { const t = document.createElement('h3'); t.textContent = h; const ol = document.createElement('ol'); STOPS.forEach((s, i) => { if (s.g !== g) return; const li = document.createElement('li'), b = document.createElement('button'), z = document.createElement('span'); b.append(s.t, z); z.textContent = s.d[0]?.[0] === 'المساحة' ? s.d[0][1].replace(' م', '') : ''; b.onclick = () => { stop(); shut(); show(i); }; b.dataset.i = i; li.append(b); ol.append(li); }); inn.append(t, ol); }); }
  function fill(s) { open = s; cur = STOPS.includes(s) ? STOPS.indexOf(s) : cur; const i = STOPS.indexOf(s); card.hidden = false; body.classList.add('carded'); card.querySelector('.count').textContent = i < 0 ? '' : `${i + 1} / ${STOPS.length}`; card.querySelector('h2').textContent = s.t; card.querySelector('.say').textContent = s.s; card.querySelector('.idea').hidden = !s.idea; { let a = card.querySelector('.go'); if (!a) { a = document.createElement('a'); a.className = 'go'; card.querySelector('.spec').after(a); } a.hidden = !s.link; if (s.link) { a.href = s.link[0]; a.textContent = s.link[1]; } } const d = card.querySelector('.spec'); d.replaceChildren(...s.d.map(([a, b]) => { const r = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; const num = b.match(/[\d.]+(?: × [\d.]+)?/), q = document.createElement('bdi'); q.dir = 'ltr'; q.textContent = num[0]; y.append(b.slice(0, num.index), q, b.slice(num.index + num[0].length)); r.append(x, y); return r; })); for (const p of all) p.b.classList.toggle('on', p.s === s); for (const b of list.querySelectorAll('[data-i]')) b.setAttribute('aria-current', +b.dataset.i === i); }
  function show(i) { cur = (i + STOPS.length) % STOPS.length; const s = STOPS[cur]; api.view(s.at); fill(s); if (playing) arm(); }
  function arm() { clearTimeout(timer); card.classList.remove('playing'); void card.offsetWidth; card.style.setProperty('--stay', STAY + 'ms'); card.classList.add('playing'); timer = setTimeout(() => { if (!playing) return; if (cur === STOPS.length - 1) return stop(); show(cur + 1); }, STAY); }
  function play() { playing = true; $('#auto').textContent = 'وقّف الجولة'; $('#auto').setAttribute('aria-pressed', 'true'); show(open && cur >= 0 ? cur : 0); }
  function stop() { if (!playing) return; playing = false; clearTimeout(timer); card.classList.remove('playing'); $('#auto').textContent = 'كمّل الجولة'; $('#auto').setAttribute('aria-pressed', 'false'); }
  function close() { stop(); card.hidden = true; open = null; body.classList.remove('carded'); for (const p of all) p.b.classList.remove('on'); }
  function shut() { list.hidden = true; $('#listGo').setAttribute('aria-expanded', 'false'); }
  $('#next').onclick = () => { stop(); show(cur + 1); }; $('#prev').onclick = () => { stop(); show(cur - 1); }; $('#auto').onclick = () => playing ? stop() : play(); $('#cardX').onclick = () => { close(); $('#view').focus({ preventScroll: true }); };
  $('#listGo').onclick = () => { if (!list.hidden) return shut(); stop(); list.hidden = false; $('#listGo').setAttribute('aria-expanded', 'true'); $('#listX').focus(); }; $('#listX').onclick = () => { shut(); $('#listGo').focus(); };
  const v = new THREE.Vector3(); let sig = '';
  function frame(room) { const e = cam.matrixWorldInverse.elements, n = room + innerWidth + ',' + innerHeight + ',' + [pos.x, pos.y, pos.z, cam.rotation.x, cam.rotation.y].map(q => q.toFixed(4)); if (n === sig) return; sig = n; cam.updateMatrixWorld();
    for (const p of all) { const far = p.v.distanceTo(cam.position); let on = range ? far > range()[0] && far < range()[1] : p.s.k === room && far > .7 && far < (room === 'Garden' ? 30 : 12); if (on) { v.copy(p.v).project(cam); on = v.z < 1 && Math.abs(v.x) < .97 && Math.abs(v.y) < .95; } if (p.b.hidden === on) p.b.hidden = !on; if (on) { const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; p.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; p.b.classList.toggle('flip', x < 230); } } }
  return { frame, play, stop, close, shut, show, listOpen: () => !list.hidden, isOpen: () => !!open, STOPS };
}
