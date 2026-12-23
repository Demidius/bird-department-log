# Поля записи журнала

Всё, что лежит в `records.f` и `my_notes.f` (в форме — `f.fv`). Одно имя — один смысл.

Перед новым полем: поищи имя здесь; занято — возьми другое и добавь строку. `python3 tools/fields.py` проверяет код (это же делает `tests/test_fields.py`):
падает, если имени нет в таблице или его начал использовать новый модуль. «форма» — поле живёт только до сохранения.

| Поле | Виды записей | Смысл | Модули |
|---|---|---|---|
| `act` | plan_x, euth_x, plan | что сделано с задачей или заявкой: move / skip / end; у plan — вид записи, который откроется при выполнении | euth, plans, tasks |
| `ag` | форма arrive | ввод возраста (ag0, ag1…), в записи не хранится | ux3 |
| `ani` | plan, env, temp | имена животных, которых касается запись места или задача | model, place, planntf, plans, tasks |
| `astat` | dept (Awaria) | состояние поломки | dept |
| `ate` | fed | сколько съедено (индекс → 0–100 %) | fedform |
| `ato` | dept (Awaria) | кому сообщили | dept |
| `aurg` | dept (Awaria) | срочность | dept |
| `awhat` | dept (Awaria) | что сломалось | dept |
| `awhere` | dept (Awaria) | где сломалось | dept |
| `batch` | любые | общий id записей, сохранённых одним действием | forms, place, plans |
| `bd` | форма arrive | дата рождения (bd0, bd1…), уходит в карточку | arrdate, ux3 |
| `beh` | obs | что замечено в поведении | forms |
| `by` | proc, expo, plan | кто выполнил (имена); у plan — кому поручено (id аккаунтов) | forms, plans |
| `byId` | expo | id тех, кто переносил | forms |
| `c` | course | ключ отметки «Przebieg»; пусто — отметка снята | course, euth |
| `care` | birth | забота матери | forms |
| `cause` | leave | причина смерти | forms |
| `cnt` | форма arrive | сколько прибыло: одно / несколько / группа | forms, ids, ux3 |
| `cond` | lay | состояние яиц | forms |
| `cycle` | stool_delay | запись Wypróżnienie, от которой считается интервал | plans |
| `d` | plan | дата разовой задачи | plans, tasks |
| `day` | euth | планируемый день | euth |
| `days` | tstart | сколько дней лечить | course, forms, main, model, rxstart, ux3 |
| `done` | dept и заметки | когда напоминание отмечено «Gotowe» (мс) | mynotes |
| `dose` | tstart, tdose | доза | entry, euth, forms, main, rxstart |
| `drug` | tstart, tdose, tend | лекарство | course, drugs, entry, euth, forms, main, model, notify, rxstart, schedule, settings, ux, ux2 |
| `dur` | enr | длительность, минут | forms |
| `euth` | leave | заявка на эвтаназию, по которой выбыло | euth |
| `ev` | exq | какое событие ещё не наступило | plans |
| `fact` | fed | активность во время еды | fedform |
| `fcond` | fed | общее состояние во время еды | fedform |
| `feedDay` | feed_given | день кормления | feeding |
| `feedDuration` | feed, incub | сколько дней докармливать / «incub» — до конца насиживания | feeding, forms |
| `feedPlan` | feed_given, feed_end | запись, назначившая дополнительное кормление | feeding |
| `feedTime` | feed_given | время кормления по плану | feeding |
| `feedTimes` | feed, incub | времена дополнительного кормления | feeding, forms, notify |
| `fhow` | fed, plan | как подан корм | fedform |
| `fly` | fledge | лётные качества | forms |
| `food` | fed, plan | корм | entry, fedform |
| `fqty` | fed, plan | количество корма | entry, fedform |
| `fqu` | fed, plan | единица количества: g / kg / szt | entry, fedform |
| `frej` | fed | как отказывалось | fedform |
| `freq` | tstart, watch | как часто (индекс списка) | forms, model, rxstart, schedule, watchdays |
| `freqmode` | plan | 0 — раз в N единиц, 1 — N раз за единицу | plans |
| `from` | expo, arrive, tstart, plan | откуда (место / индекс источника); у tstart и plan — дата начала | arrdate, entry, forms, model, rxstart |
| `fsize` | fed, plan | размер корма | fedform |
| `fstate` | fed, plan | состояние корма | fedform |
| `fsup` | fed, plan | подкормка | entry, fedform |
| `g` | форма arrive | численность группы (gm, gf, gu, gj), уходит в карточку | forms |
| `gabout` | форма arrive | «примерно сколько» в группе, уходит в карточку | groups |
| `gap` | plan (Wypróżnienie) | наибольший интервал | plans |
| `gapUnit` | plan (Wypróżnienie) | единица интервала |  |
| `gby` | dept (Gospodarka) | кто делал | dept |
| `gunk` | форма arrive | группа без точной численности, уходит в карточку | groups |
| `gwhere` | dept (Gospodarka) | где | dept |
| `gwork` | dept (Gospodarka) | что сделано | dept |
| `item` | enr | что за предмет или задание | forms |
| `k` | все | вид записи, если в базе type = obs | base, demo, ids |
| `kid` | hatch, birth | создать карточки детёнышей | forms |
| `kids` | hatch, birth | имена созданных карточек | breed, ux |
| `kind` | proc, enr, diet, dept | подвид (индекс списка своего вида) | dept, forms, main, model, mynotes, place, plans, tasks, views, weather, weigh |
| `m` | proc, injury | 1 — списки для млекопитающих | place, plans |
| `mark` | proc | новая метка или кольцо, текстом | forms |
| `md` | watch, plan | watch — дни месяца (список); plan — день месяца (число) | model, plans, watchdays |
| `mnote` | dept | заметка из меню «+» | mynotes |
| `multiId` | любые | общий id одной записи для нескольких животных | forms, views |
| `n` | lay, incub, hatch, birth, fledge, plan | количество; у plan — раз в N единиц; в форме arrive n0, n1… — имена | forms, plans |
| `n0` | форма arrive | имя группы, уходит в карточку | forms, ids, ux3 |
| `necro` | leave | сделано вскрытие | forms |
| `nest` | lay | где яйца | forms |
| `next` | lay | что дальше с яйцами | forms |
| `noani` | env, temp, knote, dept | запись места не показывать у животных | model, place |
| `nt` | любые | время не указано, известен только день | exports, report, views, weigh |
| `occ` | plan_x, proc и другие выполнения | день (ключ) повторения задачи | plans |
| `of` | score, wend, exq, euth_x | запись, к которой относится | asearch, euth, forms, model, plans, scales, ux2 |
| `open` | tstart | лечение «до отмены» | ux3 |
| `org` | arrive | учреждение или человек, откуда прибыло | forms |
| `par` | hatch, birth | имена родителей | breed, expect, feeding |
| `parentPlan` | stool_delay | задача, которую отложили | plans |
| `phen` | dept (Pogoda) | явления погоды | weather |
| `pk` | plan | вид задачи: 0 купание, 1 взвешивание, 2 своя, 3 кормление, 4 Wypróżnienie | demo, entry, fedform, planfeed, plans, tasks |
| `place` | любые | запись о месте: его название | avatars, demo, euth, feeding, forms, ids, jsort, links, model, mynotes, planfeed, plans, polish, report, tasks, temp, views |
| `plan` | plan_x, proc и другие выполнения | задача, которую выполнили или изменили | plans, views |
| `pm` | plan | как часто: 0 разово, 1 период, 2 дни недели, 3 дни месяца, 4 повтор, 5 интервал | entry, plans |
| `pname` | plan, proc | своё название задачи | plans |
| `prec` | dept (Pogoda) | осадки | weather |
| `priv` | заметки | личная заметка (хранится в my_notes) | mynotes |
| `quar` | форма arrive | поставить на наблюдение после прибытия | forms, scales |
| `r` | форма arrive | кольца (r0, r1…), уходят в карточку | forms, ids, ux3 |
| `ratings` | score | оценки по шкалам из scales (индексы, −1 — не удалось оценить) | asearch, forms, ids, scales |
| `react` | enr | реакция животного | forms |
| `reason` | tstart | повод лечения | entry, forms |
| `regurg` | fed | срыгнуло | fedform |
| `rem` | заметки | напомнить с этого дня (ГГГГ-ММ-ДД) | mynotes |
| `rep` | dept | напоминать каждую неделю | forms, model, mynotes, weather |
| `res` | proc | результат | forms |
| `result` | tend | итог лечения, старые записи |  |
| `rn` | dept (Deratyzacja) | сколько станций или ловушек | dept |
| `route` | tstart, tdose | путь введения | entry, forms, main, rxstart |
| `rprep` | dept (Deratyzacja) | препарат | dept |
| `rsign` | dept (Deratyzacja) | следы грызунов | dept |
| `rway` | dept (Deratyzacja) | способ | dept |
| `rwhere` | dept (Deratyzacja) | где | dept |
| `rx` | tdose, tend | назначение (tstart), к которому относится | entry, forms, main |
| `s` | plan | начало повторений |  |
| `sample` | plan | проба на анализ: {mat, lab} | tasks |
| `sby` | dept (Dostawa) | кто принял | dept |
| `scales` | watch, score, injury, arrive | шкалы: ключи или копии своих шкал | asearch, entry, forms, ids, scales, ux2 |
| `scaleText` | watch, score | шкалы и оценки словами на трёх языках (для писем) |  |
| `scol` | stool | цвет | entry, forms |
| `scons` | stool | консистенция | entry, forms |
| `seen` | injury, mate | injury — кто заметил (id или «_»); mate — что видели (индекс) | forms, main |
| `seenx` | injury | кто заметил, вписано вручную | forms |
| `sev` | injury | насколько серьёзно | forms, model, views |
| `sfrom` | dept (Dostawa) | поставщик | dept |
| `sky` | dept (Pogoda) | небо | weather |
| `slab` | форма plan | кому отдать пробу, в записи sample.lab | plans |
| `slot` | score | время дня, старые записи |  |
| `smat` | форма plan | материал пробы, в записи sample.mat | plans, tasks |
| `smix` | stool | примеси | entry, forms |
| `sp` | форма arrive | вид животного, уходит в запись | forms, main |
| `sqty` | dept (Dostawa) | сколько привезли | dept |
| `sstate` | dept (Dostawa) | состояние поставки | dept |
| `st` | hatch, birth | состояние детёнышей | forms, ids |
| `sw` | форма заметки | участники личной заметки, в базе — колонка shared_with | mynotes |
| `swhat` | dept (Dostawa) | что привезли | dept |
| `t` | temp, dept (Pogoda) | температура, °C | charts, temp, ux2, weather |
| `times` | tstart, watch | времена приёма или наблюдения | notify, schedule |
| `times_per` | plan | сколько раз за единицу (freqmode 1) | plans |
| `tm` | tstart, watch | времена в форме (tm0, tm1…), в записи times | schedule |
| `tm0` | tstart, watch | первое время в форме | schedule |
| `tm1` | tstart, watch | второе время, старые записи |  |
| `tm2` | tstart, watch | третье время, старые записи |  |
| `to` | expo, arrive, plan, plan_x, euth_x, stool_delay | куда (место) или новая дата / конец периода | euth, forms, model, plans, ux2 |
| `tone` | obs | хорошо / нейтрально / плохо | forms |
| `unit` | plan | единица повтора: недели / месяцы |  |
| `until` | watch, diet, plan | до когда (индекс списка; у plan — дата) | asearch, forms, main, model, views |
| `v` | score | старая оценка 1–5 | entry, forms |
| `via` | записи животных | место, из записи которого создана | model, place, plans, views |
| `w` | weigh, proc, expo | масса | forms, place, plans, weigh, weightchart |
| `watch` | injury | поставить под наблюдение | forms, main, scales, watchdays |
| `wd` | plan, watch | дни недели (0 — понедельник) | model, plans, watchdays |
| `wfreq` | форма injury, arrive | как часто наблюдать, уходит в watch | forms, main, watchdays |
| `what` | injury, env, diet | что случилось / изменили / именно | forms, views |
| `where` | injury | где на теле | forms |
| `who` | incub | кто насиживает | forms |
| `why` | leave, tend, expo, watch, diet | причина (индекс списка своего вида) | entry, forms, model, report, views |
| `wind` | dept (Pogoda) | ветер | weather |
| `wing` | expo | на каком крыле кольцо или подрезка | forms |
| `with` | mate | с кем | expect, forms |
| `wmd` | форма injury | дни месяца наблюдения, уходит в watch | forms, watchdays |
| `wu` | weigh, proc, expo | единица массы: g / kg | forms, main, place, plans, weigh, weightchart |
| `wuntil` | форма injury, arrive | сколько наблюдать, уходит в watch | forms, main |
| `wwd` | форма injury | дни недели наблюдения, уходит в watch | forms, watchdays |
| `z` | форма arrive | Nr ZIMS (z0, z1…), уходит в карточку | ids |
