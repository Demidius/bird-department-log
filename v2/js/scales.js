// Observation scales. Built-in IDs and ordered response indices are persistent.
// Custom definitions travel with each record, so retiring a template never changes history.
// -1 is an explicit "unobserved", never a severity or a zero.
const SC_BASE = {
  general: [
    ['Stan ogólny','Общее состояние','General condition'],
    ['Je, porusza się i reaguje prawidłowo, bez objawów choroby','Ест, двигается и реагирует нормально, без признаков болезни','Eats, moves and responds normally, no signs of disease'],
    ['Są objawy lub dyskomfort, ale je i porusza się samodzielnie','Есть симптомы или дискомфорт, но ест и двигается сам','Signs or discomfort, but eats and moves on its own'],
    ['Wyraźnie chory: je mało lub z pomocą, słabo się porusza','Явно болен: ест мало или с помощью, плохо двигается','Clearly ill: eats little or with help, moves poorly'],
    ['Zagrożenie życia: nie je, leży lub słabo reaguje','Угроза жизни: не ест, лежит или слабо реагирует','Life-threatening: not eating, lying down or barely responding']
  ],
  appetite: [
    ['Apetyt · zjedzona porcja','Аппетит · съеденная порция','Appetite · portion eaten'],
    ['Ponad 75%','Более 75%','Over 75%'],['Ponad 50% do 75%','Более 50% до 75%','Over 50% to 75%'],
    ['Ponad 0% do 50%','Более 0% до 50%','Over 0% to 50%'],['0%','0%','0%']
  ],
  movement: [
    ['Poruszanie się','Передвижение','Mobility'],
    ['Porusza się bez trudności','Двигается без затруднений','Moves freely'],
    ['Utyka, nie traci równowagi','Хромает, сохраняет равновесие','Limps without losing balance'],
    ['Traci równowagę podczas ruchu','Теряет равновесие при движении','Loses balance while moving'],
    ['Próbuje, ale nie może się przemieścić','Пытается, но не может сдвинуться','Attempts to move but cannot']
  ],
  leg: [
    ['Obciążanie nogi','Опора на лапу','Weight bearing'],
    ['Chodzi bez utykania','Ходит без хромоты','Walks without limping'],
    ['Utyka, obciąża przy każdym kroku','Хромает, опирается на каждом шаге','Limps, bears weight on every step'],
    ['Obciąża tylko przy części kroków','Опирается лишь на некоторых шагах','Bears weight on some steps'],
    ['Nie obciąża podczas chodu','При ходьбе не опирается','No weight bearing while walking']
  ],
  flight: [
    ['Lot','Полёт','Flight'],
    ['Start, lot i lądowanie prawidłowe','Взлёт, полёт и посадка нормальные','Normal takeoff, flight and landing'],
    ['Leci, ale ma problem z lądowaniem','Летит, есть трудности с посадкой','Flies but struggles to land'],
    ['Odrywa się, nie utrzymuje lotu','Отрывается от земли, не удерживается в воздухе','Takes off but cannot sustain flight'],
    ['Próbuje, nie odrywa się od podłoża','Пытается взлететь, не отрывается от земли','Attempts takeoff but stays grounded']
  ],
  wound: [
    ['Rana','Рана','Wound'],
    ['Zamknięta i sucha','Закрытая и сухая','Closed and dry'],
    ['Otwarta, sucha','Открытая, сухая','Open and dry'],
    ['Widoczna wydzielina bez świeżej krwi','Есть выделения без свежей крови','Discharge without fresh blood'],
    ['Widoczne świeże krwawienie','Видно свежее кровотечение','Visible fresh bleeding']
  ],
  breathing: [
    ['Oddychanie w spoczynku','Дыхание в покое','Breathing at rest'],
    ['Cichy, pysk lub dziób zamknięty','Тихое, рот или клюв закрыт','Quiet, mouth or beak closed'],
    ['Słyszalny oddech, pysk lub dziób zamknięty','Слышно дыхание, рот или клюв закрыт','Audible breathing, mouth or beak closed'],
    ['Okresowo otwiera pysk lub dziób przy oddychaniu','Периодически дышит с открытым ртом или клювом','Mouth or beak open for some breaths'],
    ['Pysk lub dziób otwarty przy każdym oddechu','Рот или клюв открыт при каждом вдохе','Mouth or beak open on every breath']
  ],
  aggression: [
    ['Agresja · 10 min','Агрессия · 10 мин','Aggression · 10 min'],
    ['Bez oznak agresji','Признаков агрессии нет','No aggression seen'],
    ['Tylko grożenie','Только угрожающие позы','Threat displays only'],
    ['Pogoń bez kontaktu','Погоня без контакта','Chasing without contact'],
    ['Atak z kontaktem fizycznym','Нападение с физическим контактом','Physical attack']
  ],
  group: [
    ['Adaptacja w grupie · karmienie','Адаптация в группе · кормление','Group integration · feeding'],
    ['Je razem z grupą','Ест вместе с группой','Feeds with the group'],
    ['Je osobno, bez przepędzania','Ест отдельно, не отгоняют','Feeds separately, not displaced'],
    ['Przepędzane, ale zjadło część pokarmu','Отгоняют, успело поесть','Displaced but ate some food'],
    ['Przepędzane, nie uzyskało dostępu do pokarmu','Отгоняют, доступа к корму не получило','Driven away, no access to food']
  ],
  parenting: [
    ['Karmienie młodych · 10 min','Кормление потомства · 10 мин','Feeding young · 10 min'],
    ['3 lub więcej karmień','3 кормления и больше','3 or more feeds'],
    ['2 karmienia','2 кормления','2 feeds'],['1 karmienie','1 кормление','1 feed'],
    ['Nie zaobserwowano karmienia','Кормлений не замечено','No feeds observed']
  ],
  // Purina Fecal Scoring Chart 1–7 (owner 19.12.2026); 2 is the ideal, 1 (too hard) is off too
  stool: [
    ['Kał (skala Purina 1–7)','Кал (шкала Purina 1–7)','Faeces (Purina scale 1–7)'],
    ['Bardzo twardy i suchy, pojedyncze grudki, wydalany z wysiłkiem','Очень твёрдый и сухой, отдельные комочки, выделяется с усилием','Very hard and dry, separate pellets, passed with effort'],
    ['Zwarty, ale nie twardy, elastyczny, segmentowany, nie zostawia śladu','Плотный, но не твёрдый, пластичный, сегментированный, не оставляет следа','Firm but not hard, pliable, segmented, leaves no residue'],
    ['Wałek z wilgotną powierzchnią, zostawia ślad, ale trzyma kształt','Колбаска с влажной поверхностью, оставляет след, но держит форму','Log-shaped, moist surface, leaves residue but holds form'],
    ['Bardzo wilgotny wałek, zostawia ślad i traci kształt przy podniesieniu','Очень влажная колбаска, оставляет след и теряет форму','Very moist log, leaves residue and loses form when picked up'],
    ['Bardzo wilgotny, ale ma kształt; kupki zamiast wałków','Очень влажный, но с формой; кучки вместо колбасок','Very moist but has shape; piles rather than logs'],
    ['Ma strukturę, ale nie ma kształtu; kupki lub plamy','Есть структура, но нет формы; кучки или пятна','Has texture but no shape; piles or spots'],
    ['Wodnisty, bez struktury, płaskie kałuże','Водянистый, без структуры, плоские лужи','Watery, no texture, flat puddles']
  ]
};
// Short answers (owner's request 19.12.2026): the button shows the short answer large and the criterion above (SC_BASE) small;
// the state, charts, tables and record lines show only the short text. [title, answer 1…4], each [pl, ru, en].
const SC_SHORT = {
  general: [['Stan ogólny','Общее состояние','General condition'], ['Dobry','Хорошее','Good'], ['Zadowalający','Удовлетворительное','Fair'], ['Ciężki','Тяжёлое','Serious'], ['Krytyczny','Критическое','Critical']],
  appetite: [['Apetyt','Аппетит','Appetite'], ['> 75%','> 75%','> 75%'], ['50–75%','50–75%','50–75%'], ['do 50%','до 50%','up to 50%'], ['0%','0%','0%']],
  movement: [['Ruch','Движение','Mobility'], ['Norma','Норма','Normal'], ['Utyka','Хромает','Limps'], ['Traci równowagę','Теряет равновесие','Loses balance'], ['Nie przemieszcza się','Не передвигается','Cannot move']],
  leg: [['Noga','Лапа','Leg'], ['Norma','Норма','Normal'], ['Utyka, obciąża','Хромает, опирается','Limps, bears weight'], ['Obciąża czasem','Опирается иногда','Bears weight at times'], ['Nie obciąża','Не опирается','No weight bearing']],
  flight: [['Lot','Полёт','Flight'], ['Norma','Норма','Normal'], ['Problem z lądowaniem','Трудно садиться','Struggles to land'], ['Nie utrzymuje lotu','Не держится в воздухе','Cannot sustain flight'], ['Nie odrywa się','Не взлетает','Cannot take off']],
  wound: [['Rana','Рана','Wound'], ['Zamknięta, sucha','Закрыта, сухая','Closed, dry'], ['Otwarta, sucha','Открыта, сухая','Open, dry'], ['Wydzielina','Выделения','Discharge'], ['Krwawi','Кровоточит','Bleeding']],
  breathing: [['Oddech','Дыхание','Breathing'], ['Norma','Норма','Normal'], ['Słyszalny','Слышно','Audible'], ['Czasem otwarty dziób / pysk','Иногда открыт клюв / рот','Beak / mouth open at times'], ['Stale otwarty dziób / pysk','Клюв / рот всё время открыт','Beak / mouth always open']],
  aggression: [['Agresja','Агрессия','Aggression'], ['Brak','Нет','None'], ['Grożenie','Угрозы','Threats'], ['Pogoń','Погоня','Chasing'], ['Atak','Нападение','Attack']],
  group: [['Grupa · karmienie','Группа · кормление','Group · feeding'], ['Je z grupą','Ест с группой','Feeds with group'], ['Je osobno','Ест отдельно','Feeds apart'], ['Przepędzane, je','Отгоняют, ест','Displaced, eats'], ['Bez dostępu do pokarmu','Без доступа к корму','No access to food']],
  parenting: [['Karmienie młodych','Кормление потомства','Feeding young'], ['3+','3+','3+'], ['2','2','2'], ['1','1','1'], ['Brak','Нет','None']],
  stool: [['Kał','Кал','Faeces'], ['1 · Bardzo twardy','1 · Очень твёрдый','1 · Very hard'], ['2 · Prawidłowy','2 · Нормальный','2 · Ideal'], ['3 · Wilgotny, trzyma kształt','3 · Влажный, держит форму','3 · Moist, holds form'], ['4 · Miękki','4 · Мягкий','4 · Soft'], ['5 · Bardzo miękki','5 · Очень мягкий','5 · Very soft'], ['6 · Bez kształtu','6 · Без формы','6 · No shape'], ['7 · Wodnisty','7 · Водянистый','7 · Watery']]
};
const SC_COL = {stool: [1, 0, 0, 1, 2, 2, 3], parenting: [4, 4, 4, 4]};
// offered in the scale picker (owner 19.12.2026: «for now only these two»); the others stay valid for any older record
const SC_ACTIVE = ['general', 'stool'];
const SC_COLORS = ['#39ad80','#d6ae38','#ef8b38','#df6064','#8d9996'];
const scTitle = () => L('Skala oceny','Шкала оценки','Assessment scale');
const scPick = () => L('Wybierz skalę','Выбери шкалу','Select a scale');
const scNA = () => L('Nie oceniono','Не оценено','Not assessed');
const scId = s => typeof s === 'string' ? s : s?.id;
const scValid = s => typeof s === 'string' ? Object.hasOwn(SC_BASE,s) :
  !!s && typeof s.id === 'string' && /^own-[a-z0-9-]+$/.test(s.id) && typeof s.name === 'string' && !!s.name.trim() &&
  Array.isArray(s.options) && s.options.length >= 2 && s.options.length <= 8 &&
  s.options.every(o => o && typeof o.label === 'string' && !!o.label.trim() && Number.isInteger(o.color) && SC_COLORS[o.color]);
const scName = s => typeof s === 'string' ? L(...SC_BASE[s][0]) : s.name;
// label — the short answer; crit — the full observable criterion (built-in scales)
const scChoices = s => typeof s === 'string' ? SC_BASE[s].slice(1).map((a,i) =>
  ({label:SC_SHORT[s] ? L(...SC_SHORT[s][i+1]) : L(...a), crit:L(...a), color:SC_COL[s] ? SC_COL[s][i] : i})) : s.options;
const scShort = s => typeof s === 'string' && SC_SHORT[s] ? L(...SC_SHORT[s][0]) : scName(s);
// the same in Polish, for collection.state (ids.js)
const scShortPl = (s,i) => typeof s === 'string' ? (i == null ? (SC_SHORT[s] || SC_BASE[s])[0][0] : ((SC_SHORT[s] || SC_BASE[s])[i+1] || [])[0]) : (i == null ? s.name : (s.options[i] || {}).label);
const scList = v => Array.isArray(v?.scales) ? v.scales.filter(scValid) : [];
const scNames = v => scList(v).map(scName).join(' · ');
const scLabel = (s,i) => i === -1 ? scNA() : scChoices(s)[i]?.label || '';
const scSummary = v => scList(v).map((s,i) => [scShort(s),scLabel(s,v.ratings?.[i])].filter(Boolean).join(': ')).join(' · ') || (v.v ? v.v + '/5' : '');
function scSuggested(v,mammal) {
  const what = v.what || [];
  return what.includes(mammal ? 7 : 8) ? 'stool' : 'general'; // only the active scales (SC_ACTIVE)
}
function scCurrent(f) {
  if (f.fv.scales?.length) return f.fv.scales;
  if (f.kind === 'injury' && f.fv.watch) return [scSuggested(f.fv,tgtMammal())];
  if (f.kind === 'arrive' && f.fv.quar) return ['group'];
  return [];
}
const scCatalog = () => [...SC_ACTIVE, ...(Array.isArray(LOOK?.scales) ? LOOK.scales.filter(scValid) : [])];
function scPicker(f) {
  const items = scCurrent(f), catalog = scCatalog();
  for (const s of items) if (scValid(s) && !catalog.some(c => scId(c) === scId(s))) catalog.push(s);
  const fixed = f.kind === 'score' && f.fv.of && (f.edit || scList(D.rec.find(r => r.id === f.fv.of)?.f).length);
  if (fixed && items.length) return '';
  const row = (s,i) => {
    const choices = catalog.filter(c => !items.some((a,j) => i !== j && scId(c) === scId(a)));
    const preview = f.kind !== 'score' && scValid(s) ?
      `<details class="sc-preview"><summary>${L('Kryteria oceny','Критерии оценки','Assessment criteria')}</summary>${scChoices(s).map(o =>
        `<div><i style="background:${SC_COLORS[o.color]}"></i><span><b>${esc(o.label)}</b>${o.crit && o.crit !== o.label ? ` — ${esc(o.crit)}` : ''}</span></div>`).join('')}<div><i style="background:${SC_COLORS[4]}"></i>${scNA()}</div></details>` : '';
    return `<div class="sc-line"><select class="inp" data-scale="${i}" aria-label="${scTitle()} ${i+1}" ${f.busy ? 'disabled' : ''}>
      <option value="" disabled ${!s ? 'selected' : ''}>${scPick()}</option>
      ${choices.map(c => `<option value="${esc(scId(c))}" ${scId(s) === scId(c) ? 'selected' : ''}>${esc(scName(c))}</option>`).join('')}</select>
      ${items.length > 1 ? `<button type="button" class="bl-btn icon" data-sc-remove="${i}" aria-label="${L('Usuń skalę','Убрать шкалу','Remove scale')}">${ic('x',18)}</button>` : ''}</div>${preview}`;
  };
  return fld(scTitle(), (items.length ? items : [null]).map(row).join('') +
    (items.length && items.every(scValid) && items.length < catalog.length ?
      `<button class="bl-btn sc-more" type="button" data-sc-more="1">+ ${L('Dodaj skalę','Добавить шкалу','Add scale')}</button>` : ''), 'req sc-picker');
}
function scAnswers(f, a) {
  const v = a ? f.pa?.[a.id] : f.fv;
  return scCurrent(f).map((s,i) => {
    if (!scValid(s)) return '';
    const options = scChoices(s).concat({label:scNA(),color:4});
    const buttons = options.map(({label,crit,color},j) => {
      const n = j === options.length-1 ? -1 : j;
      return `<button type="button" class="sc-answer" data-sc-answer="${i}" data-index="${n}" data-animal="${esc(a?.id || '')}" aria-pressed="${v?.ratings?.[i] === n}"><i style="background:${SC_COLORS[color]}"></i><span class="sc-txt"><span>${esc(label)}</span>${crit && crit !== label ? `<small>${esc(crit)}</small>` : ''}</span><b></b></button>`;
    }).join('');
    return fld(esc(scName(s)), `<div class="sc-options">${buttons}</div>`, 'req sc-field' + (f.err && (f.target !== 'place' || scAnswered(v)) && !scLabel(s,v?.ratings?.[i]) ? ' miss' : ''));
  }).join('');
}
function scScoreFields(f) {
  if (f.target === 'place' && !f.edit) return '';
  if (f.target !== 'multi') return scPicker(f) + scAnswers(f);
  return scPicker(f) + (scCurrent(f).some(scValid) ? `<div class="injl">${tgt().map(a =>
    `<section class="inj"><div class="injh"><span class="bl-av sm2">${esc(anInit(a))}</span><b>${esc(suffix(a) || anTitle(a))}</b></div>${scAnswers(f,a)}</section>`).join('')}</div>` : '');
}
function scChange(f,i,s) {
  const list = scCurrent(f).slice();
  if (s === undefined) list.splice(i,1); else list[i] = s;
  f.fv.scales = list;
  for (const v of [f.fv,...Object.values(f.pa || {})]) {
    if (!v.ratings) continue;
    if (s === undefined) v.ratings.splice(i,1); else v.ratings[i] = null;
  }
  f.err = '';
}
document.addEventListener('change', e => {
  const b = e.target.closest('[data-scale]'), f = F();
  if (!b || !f || f.busy) return;
  const s = scCatalog().find(c => scId(c) === b.value);
  if (s) { scChange(f,+b.dataset.scale,s); render(); }
});
function scClick(d,f) {
  if (f.busy) return;
  if (d.scMore) scChange(f,scCurrent(f).length,null);
  else if (d.scRemove != null) scChange(f,+d.scRemove);
  else {
    const v = d.animal ? (f.pa[d.animal] ||= {}) : f.fv;
    (v.ratings ||= [])[+d.scAnswer] = +d.index;
    f.err = '';
  }
  render();
}
const scLegacy = f => f.kind === 'score' && !!f.edit?.f.v && !f.fv.scales;
const scAnswered = v => v?.ratings?.some(Number.isInteger);
function scError(f) {
  if (f.edit && !['score','watch'].includes(f.kind)) return '';
  if (!['watch','score'].includes(f.kind) && !(f.kind === 'injury' && f.fv.watch) && !(f.kind === 'arrive' && f.fv.quar)) return '';
  if (scLegacy(f)) return '';
  const list = scCurrent(f);
  if (!list.length || !list.every(scValid) || new Set(list.map(scId)).size !== list.length) return scPick();
  if (f.kind !== 'score') return '';
  const rows = f.target === 'animal' ? [f.fv] : tgt().map(a => f.pa?.[a.id]).filter(v => f.target !== 'place' || scAnswered(v));
  if (!rows.length || rows.some(v => list.some((s,i) => !scLabel(s,v?.ratings?.[i]))))
    return L('Wybierz odpowiedź dla każdej skali','Выбери ответ для каждой шкалы','Select an answer for each scale');
  return '';
}
// Validate before place.js changes the target and schedule.js consumes the time fields.
const _saveScales = saveForm;
saveForm = async function () {
  const f = F(); if (!f || f.busy) return;
  const error = scError(f);
  if (error) {
    f.err = error; render();
    requestAnimationFrame(() => document.querySelector('.formbody [data-scale]:has(option[value=""]:checked),.formbody .sc-field.miss')?.scrollIntoView({block:'center'}));
    return;
  }
  return _saveScales();
};
function scMatches(x,r) {
  if (x.k !== 'score' || x.department !== r.department || key(x.bird) !== key(r.bird) || x.at < r.at) return false;
  return x.f.of ? x.f.of === r.id : !x.f.scales && !r.f.scales;
}
function scWatchList(r,scores) {
  if (scList(r.f).length) return scList(r.f);
  const last = scores.slice().reverse().find(x => x.f.of === r.id && scList(x.f).length);
  return scList(last?.f);
}
function scOpen(id) {
  const task = activeWatches().find(x => x.r.id === id);
  if (!task || !canWrite()) return;
  const a = anByName(task.r.bird);
  if (!a) return toast(L('Brak karty zwierzęcia','Карточка животного не найдена','Animal card missing'));
  const scales = scWatchList(task.r,task.scores);
  newAdd({kind:'score',step:'form',from:'direct',target:'animal',ani:a.id,department:task.r.department,fv:{of:id,scales}});
  render();
}
// Only compare identical criteria for the same animal within one observation.
function scDetails(r,out) {
  const v = r.f, list = scList(v);
  if (r.k === 'watch' && list.length) out.push([scTitle(),scNames(v)]);
  if (r.k !== 'score' || !list.length) return;
  const previous = v.of ? D.rec.filter(x => x.k === 'score' && x.f.of === v.of && x.department === r.department &&
    key(x.bird) === key(r.bird) && x.at < r.at).sort((a,b) => b.at-a.at) : [];
  list.forEach((s,i) => {
    const n = v.ratings?.[i], label = scLabel(s,n);
    let change = '';
    if (n >= 0 && typeof s === 'string' && !['stool','parenting'].includes(s)) {
      for (const x of previous) {
        const j = scList(x.f).indexOf(s), old = x.f.ratings?.[j];
        if (j < 0 || !(old >= 0) || old == null) continue;
        change = ' · ' + (n === old ? L('bez zmian','без изменений','unchanged') :
          n < old ? L('poprawa','улучшение','improved') : L('pogorszenie','ухудшение','worsened'));
        break;
      }
    }
    out.push([scName(s),label+change]);
  });
}

// Site settings. Only an admin can publish a template. Existing records keep their copy.
function scEditor(d) {
  const title = L('Skale obserwacji','Шкалы наблюдения','Observation scales');
  const x = d.scDraft, list = d.templates;
  const remove = L('Usuń','Убрать','Remove');
  const rows = list.map((s,i) => `<div class="sc-line"><b>${esc(s.name)}</b><button type="button" class="bl-btn" data-sc-admin="retire" data-i="${i}">${remove}</button></div>`).join('');
  const button = (cmd,txt) => `<button type="button" class="bl-btn" data-sc-admin="${cmd}">${txt}</button>`;
  if (!x) return `<div class="msec">${title}</div>${rows}${button('create',L('+ Nowa skala','+ Новая шкала','+ New scale'))}`;
  const name = L('Nazwa skali','Название шкалы','Scale name'), option = L('Odpowiedź','Ответ','Answer');
  const colors = [L('Zielony','Зелёный','Green'),L('Żółty','Жёлтый','Yellow'),L('Pomarańczowy','Оранжевый','Orange'),L('Czerwony','Красный','Red'),L('Szary','Серый','Grey')];
  return `<div class="msec">${title}</div>${rows}<div class="sc-editor">
    <input class="inp" data-sc-text="-1" aria-label="${name}" placeholder="${name}" maxlength="64" value="${esc(x.name)}">
    ${x.options.map((o,i) => `<div class="sc-line"><input class="inp" data-sc-text="${i}" aria-label="${option} ${i+1}" placeholder="${option} ${i+1}" maxlength="100" value="${esc(o.label)}">
    <select class="inp" data-sc-color="${i}" aria-label="${L('Kolor','Цвет','Colour')} ${i+1}">${colors.map((c,j) => `<option value="${j}" ${j===o.color?'selected':''}>${c}</option>`).join('')}</select>
    ${x.options.length>2 ? `<button class="bl-btn icon" aria-label="${remove}" data-sc-admin="minus" data-i="${i}">${ic('x',16)}</button>` : ''}</div>`).join('')}
    <div class="bl-chips">${x.options.length<8 ? button('plus','+ '+option) : ''}${button('cancel',L('Anuluj','Отмена','Cancel'))}${button('finish',L('Dodaj','Добавить','Add'))}</div></div>`;
}
function scAdmin(d,b) {
  const cmd = b?.dataset.scAdmin || 'save', i = +b?.dataset.i;
  d.err = '';
  if (cmd === 'retire') d.templates.splice(i,1);
  if (cmd === 'create') d.scDraft = {id:'own-'+uuid(),name:'',options:[{label:'',color:0},{label:'',color:3}]};
  if (cmd === 'cancel') delete d.scDraft;
  if (cmd === 'minus') d.scDraft.options.splice(i,1);
  if (cmd === 'plus') d.scDraft.options.push({label:'',color:4});
  if (cmd === 'finish' || cmd === 'save') {
    const x = d.scDraft;
    if (!scValid(x) || new Set(x.options.map(o => key(o.label))).size !== x.options.length ||
        [...Object.keys(SC_BASE),...d.templates].some(s => key(scName(s)) === key(x.name))) {
      d.err = L('Podaj unikalną nazwę i różne odpowiedzi','Укажи уникальное название и разные ответы','Enter a unique name and distinct answers');
      return false;
    }
    d.templates.push(x); delete d.scDraft;
  }
  return true;
}
document.addEventListener('input',e => {
  const d = st.look, a = e.target.dataset;
  if (!d?.scDraft || !a || !isAdmin() || d.busy) return;
  if (a.scText === '-1') d.scDraft.name = e.target.value;
  else if (a.scText != null) d.scDraft.options[+a.scText].label = e.target.value;
  if (a.scColor != null) d.scDraft.options[+a.scColor].color = +e.target.value;
});
// Localized text for server-side reports, without a second copy of the scale catalogue.
function scReport(v) {
  const list = scList(v);
  if (!list.length) return;
  v.scaleText = ['pl','ru','en'].map((_,k) => list.map((s,i) => {
    const n = v.ratings?.[i], builtin = typeof s === 'string';
    const name = builtin ? SC_BASE[s][0][k] : s.name;
    if (n == null) return name;
    const label = n === -1 ? ['Nie udało się ocenić','Не удалось оценить','Unable to assess'][k] :
      builtin ? SC_BASE[s][n+1][k] : s.options[n].label;
    return name + ': ' + label;
  }).join(' · '));
}
