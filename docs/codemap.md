# Карта кода (создаётся `python3 tools/codemap.py`, руками не править)

Модули `v2/js/` в порядке загрузки (index.html). Код, выполняемый при загрузке, может опираться только на модули выше.
Имена с `_` в начале (сохранённая прежняя версия функции) не показаны. Подробности о модулях — `docs/modules.md`.

## Цепочки переопределений

Функция → где объявлена → какие модули её оборачивают (в порядке загрузки; последний работает снаружи).

- `moreScreen` — views → qrcard, settings, exports, notify, ntfpause, reports, appname, feedback, tags, research, testmode
- `animalCard` — views → groups, ux3, qrcard, settings, expect, anprint, fedform, qrcopy, rxstart, tags
- `genericForm` — forms → breed, temp, schedule, feeding, plans, weigh, fedform, euth, mynotes, watchdays
- `recCard` — views → ux, ux3, notify, ux4, plans, planntf, tasks, euth, mynotes
- `speciesCard` — views → polish, refs, ux, pc, ux3, report, frame, expect, spdesc
- `nowScreen` — views → ux3, qrcard, exports, notify, reports, feedback, tags, research
- `taskHTML` — views → schedule, ux2, notify, ux4, plans, euth, mynotes, studyplan
- `stepWhat` — forms → temp, ux2, place, plans, tasks, kindmenu, entry
- `calEvents` — model → ux, ux2, ux3, expect, plans, calicons
- `render` — main → avatars, departments, sync, feedback, frames, testmode
- `taskCards` — views → schedule, ux3, plans, euth, mynotes, studyplan
- `addRecord` — base → notify, planntf, fedform, ids, mynotes
- `animalRows` — views → picker, tags, ids, course
- `currentScreen` — main → drugs, pc, ux3, calpc
- `medForm` — forms → schedule, ux, ux3, rxstart
- `stepWho` — forms → picker, ux2, tags, asearch
- `addSheet` — forms → polish, ux2, addnew
- `animalEdit` — forms → groups, ux, ux3
- `animalsByPlace` — views → picker, tags, ids
- `arriveForm` — forms → groups, ux3, ids
- `fieldHTML` — forms → place, weigh, watchdays
- `freeForm` — forms → weather, dept, mynotes
- `go` — main → polish, pc, ux4
- `listScreen` — views → ux3, tags, asearch
- `planForm` — plans → planntf, planfeed, fedform
- `putRow` — base → groups, ux3, ids
- `saveArrive` — forms → groups, ux3, ids
- `updateRecord` — base → fedform, ids, mynotes
- `whenPhoto` — forms → ux2, ux3, arrdate
- `loginScreen` — views → ux, appname
- `logsScreen` — views → report, jsort
- `openEd` — forms → ux3, addnew
- `photoBlock` — views → weightchart, research
- `placeCard` — views → temp, ux2
- `placeTree` — views → ux, ux2
- `recHTML` — views → polish, mynotes
- `recWho` — model → ux, plans
- `recsByDay` — views → ux, place
- `saveEd` — forms → groups, ux3
- `saveUser` — forms → ux3, testmode
- `stepMenu` — forms → qrcard, addnew
- `userSheet` — forms → ux3, testmode
- `usersScreen` — views → ux3, testmode
- `_modules` — qrcode → qrcode
- `arrAge` — ux3 → arrdate
- `batchHTML` — place → plans
- `buildF` — forms → rxstart
- `calDayCounts` — views → calicons
- `cardCat` — ux2 → ux3
- `clogScreen` — views → clognav
- `confirmBox` — main → polish
- `ddApply` — select → ux4
- `dropRecord` — base → mynotes
- `ensureUrls` — base → ux2
- `frLayer` — frame → frame
- `journalDays` — views → jsort
- `lightbox` — views → frame
- `loadAll` — base → sync
- `mSheet` — forms → settings
- `medList` — forms → ux
- `moveForm` — forms → select
- `ntfCardBlock` — notify → mynotes
- `ntfScreen` — notify → ntfpause
- `ntfShow` — notify → appname
- `perAnimal` — forms → place
- `photosFor` — views → drugs
- `plEntry` — plans → planfeed
- `speciesEdit` — forms → ux3
- `stBlock` — ids → course
- `stSvg` — ids → course
- `subscribe` — base → sync
- `suffix` — model → groups
- `syncSig` — sync → testmode
- `targetChip` — forms → place
- `tgt` — forms → place
- `uploadPhoto` — base → photohq
- `watchMenu` — forms → ux4

## Модули

### orient.js

orient.js — v2: a phone stays upright (loads before main.js).

Объявляет: `isPhoneDev`, `phoneUpright`, `lockUp`, `resumeUpright`, `ptXY`, `ptFrac`

### ds.js

@ds-bundle: {"format":4,"namespace":"BirdLog","components":[]} */

### base.js

base.js — v2: config, helpers, language, state, loading and saving data (Supabase)

Объявляет: `SB_URL`, `SB_KEY`, `BUCKET`, `LOGIN_DOMAIN`, `DAY`, `$`, `esc`, `ic`, `uuid`, `store`, `lang`, `L`, `LA`, `LOC`, `fTime`, `fDate`, `fDay`, `fWeekday`, `midnight`, `today0`, `dayKey`, `ymd`, `relDay`, `key`, `num`, `sb`, `D`, `role`, `canWrite`, `isAdmin`, `inTest`, `canEditRec`, `nameOf`, `HOOKS`, `hook`, `hooksOf`, `must`, `fetchAll`, `NATIVE`, `fromRec`, `LOAD`, `loadAll`, `reloadT`, `subscribe`, `errText`, `addRecord`, `updateRecord`, `dropRecord`, `putRow`, `putAnimal`, `putPlace`, `putSpecies`, `addComment`, `dropComment`, `callAdmin`, `thumbOf`, `urls`, `ensureUrls`, `shrink`, `uploadPhoto`

Подключается к точкам: `saveCheck`, `saveWith`, `title`, `details`, `detailsOnly`

### model.js

model.js — v2: names, record kinds and groups, what is going on now, calendar events, missing data

Объявляет: `spName`, `spBy`, `spInfo`, `isMammal`, `speciesGroup`, `isBird`, `groupIcon`, `speciesGroupLabel`, `infoTx`, `initials`, `plName`, `plById`, `plByName`, `plPath`, `plPathName`, `plKids`, `plDesc`, `anActive`, `anById`, `anByName`, `lastMoves`, `anEncl`, `anOfPlace`, `grpTotal`, `SFX`, `suffix`, `sexSym`, `anTitle`, `anLine`, `anInit`, `GROUPS`, `KINDS`, `kGroup`, `WHAT`, `MED_ROUTES`, `medRoute`, `medRouteLabel`, `OPT`, `pick`, `FREQ_N`, `recWho`, `recTitle`, `placeAt`, `placeRecFor`, `recsOf`, `recsOfPlace`, `gone`, `until`, `rxStart`, `rxBase`, `rxStopped`, `rxPlanned`, `activeTreatments`, `statusAnimalKey`, `statusRecordKey`, `treatmentStatusRecords`, `watchDayToday`, `watchFreqText`, `activeWatches`, `activeIncub`, `activeDiets`, `deptReminders`, `youngRecords`, `calEvents`, `gaps`

### views.js

views.js — v2: screens (Now, Journal, Calendar, More), cards (animal, place, species, record), photos, login

Объявляет: `badge`, `head`, `offlineBar`, `emptyBox`, `topbar`, `taskCards`, `givenTodayHTML`, `taskHTML`, `NOW_STATUS`, `nowStatusData`, `counters`, `nowScreen`, `nowStatusScreen`, `seen`, `markSeen`, `noteParts`, `ICON_ME`, `noteHTML`, `recHTML`, `recsByDay`, `journalRows`, `sharedJournalHTML`, `journalDays`, `logsScreen`, `calDayCounts`, `calScreen`, `moreScreen`, `roleName`, `animalRows`, `anHay`, `animalsByPlace`, `placeTree`, `listScreen`, `IUCNC`, `IUCNN`, `phOf`, `photosFor`, `phUrl`, `thumb`, `photoBlock`, `gallery`, `lightbox`, `archiveScreen`, `archiveBar`, `animalCard`, `placeCard`, `speciesCard`, `recCard`, `recDetails`, `recDetailsBase`, `gapsScreen`, `devText`, `clogScreen`, `usersScreen`, `loginScreen`

### forms.js

forms.js — v2: add flow (menu → who → what → form), per-type forms, transfer, arrival, departure, offspring, edits, saving

Объявляет: `SR`, `micBtn`, `tid`, `area`, `inpt`, `fld`, `getP`, `setP`, `staffList`, `F`, `tgt`, `tgtMammal`, `tgtBird`, `targetChip`, `FS`, `fieldHTML`, `descLbl`, `perAnimal`, `atMs`, `localDT`, `whenPhoto`, `saveBtn`, `stepMenu`, `stepWho`, `stepWhat`, `medList`, `medForm`, `moveForm`, `leaveForm`, `freeForm`, `genericForm`, `arriveForm`, `kidsForm`, `addSheet`, `newAdd`, `openEdit`, `clean`, `buildF`, `fullNote`, `saveForm`, `saveRecord`, `uniqName`, `saveArrive`, `startKids`, `saveKids`, `undo`, `quick`, `treatMenu`, `watchMenu`, `IUCNK`, `PLKINDS`, `lockBtn`, `ro`, `efld`, `ein`, `etx`, `lockTip`, `openEd`, `animalEdit`, `placeEdit`, `OPT_PL`, `TRK2`, `trGet`, `speciesEdit`, `edSheet`, `setTr`, `saveEd`, `mSheet`, `csvExport`, `userSheet`, `saveUser`

### breed.js

breed.js — v2: parents and young in the Birth and Hatching forms (extends forms.js: genericForm, fieldHTML, saveForm, recDetails).

Объявляет: `BREED`, `isYoung`, `breedPrefill`, `breedFields`

Оборачивает: `genericForm`

Подключается к точкам: `saveWith`, `details`

### temp.js

temp.js — v2: temperature in enclosures — "Указать температуру" record for a place and a temperature chart on the place card

Объявляет: `tFmt`, `tempRecs`, `TPER`, `TW`, `tempPts`, `tempGeom`, `tempChart`, `tempHover`

Оборачивает: `stepWhat`, `genericForm`, `placeCard`

Подключается к точкам: `saveCheck`, `title`

### weather.js

weather.js — v2: "Pogoda / Погода" in free notes. Stored as a department record: type dept, f.kind = 5 (index in OPT.dept),

Объявляет: `WX`, `WX_KEYS`, `isWx`, `wxLine`

Оборачивает: `freeForm`

Подключается к точкам: `saveCheck`, `title`, `details`

### groups.js

groups.js — v2: a group without an exact count. grp = {m:0, f:0, u:0, j:0, unk:true, about:'~20'} (about is optional text).

Объявляет: `gUnk`, `gAbout`, `gEst`, `UNK_LBL`, `gToggle`, `ABOUT_PH`, `GRP_FIELD`, `aboutField`, `GRP_X`, `grpMark`, `splitLabel`, `splitAllowed`, `splitKinds`, `openSplitGroup`, `splitGroupSheet`, `closeSplitGroup`, `saveSplitGroup`

Оборачивает: `arriveForm`, `animalEdit`, `putRow`, `saveArrive`, `saveEd`, `suffix`, `animalCard`

### avatars.js

avatars.js — v2: the round avatar of an animal / enclosure shows its newest card photo instead of the letters

Объявляет: `UUID_RE`, `avPhotoRow`, `avPhoto`, `avAnimal`, `avPlace`, `avPic`, `avFor`, `fillAvatars`, `avSpecies`, `avRecord`

Оборачивает: `render`

### dept.js

dept.js — v2: free note (department record, type dept) — own fields for each kind, like weather.js does for «Pogoda».

Объявляет: `DEPT_OTHER`, `DEPT_F`, `DEPT_PH`, `deptKeys`, `deptVal`

Оборачивает: `freeForm`

Подключается к точкам: `saveCheck`, `title`, `details`

### picker.js

picker.js — v2: «Which animal?» list in the add flow: sort switch on top (by enclosure / by name / favourites),

Объявляет: `FAV_STAR`, `favs`, `setFavs`, `anPlaceName`

Оборачивает: `animalRows`, `animalsByPlace`, `stepWho`

### polish.js

polish.js — v2: small interface touches.

Оборачивает: `recHTML`, `addSheet`, `speciesCard`, `go`, `confirmBox`

### schedule.js

schedule.js — v2: «Now» and timed doses.

Объявляет: `SLOTS`, `timesLbl`, `timesBlock`, `slotAt`

Оборачивает: `medForm`, `genericForm`, `taskCards`, `taskHTML`

Подключается к точкам: `saveCheck`, `details`

### tints.js

tints.js — v2: a soft colour per kind of window, to find your way at a glance:

Объявляет: `WIN_TINT`, `markTint`

### links.js

links.js — v2: one sign for «go to another card» — an ↗ arrow in a small circle (a «›» chevron stays for opening / paging).

Объявляет: `GO_ARROW`, `goLink`, `plByText`, `spByText`, `markLinks`

### refs.js

refs.js — v2: sources of a species card. species.info.sources = [{t: title, url}] (the number is the position, from 1);

Объявляет: `SRC_ARROW`, `srcHost`

Оборачивает: `speciesCard`

### drugs.js

drugs.js — v2: drug catalogue. «More → Drugs» (list + search) → drug card: photos, active substance, form, strength, routes, maker,

Объявляет: `drugsOn`, `DRUG_TX`, `drBy`, `drUses`, `drPhoto`, `drAv`, `drSub`, `drugsScreen`, `drugCard`, `drLocked`, `drRo`, `drLockBtn`, `dfld`, `drugForm`, `DRUG_COLS`, `deleteDrug`, `saveDrug`

Оборачивает: `photosFor`, `currentScreen`

### ux.js

ux.js — v2: form and card touches.

Объявляет: `qnorm`, `qhit`, `MERGE_KINDS`, `GEN_KEYS`, `accRowRe`, `markEmptyFields`, `CLR_SEL`, `CLR_X`, `addClearButtons`

Оборачивает: `recWho`, `recsByDay`, `speciesCard`, `medList`, `medForm`, `placeTree`, `recCard`, `animalEdit`, `loginScreen`, `calEvents`

### ux2.js

ux2.js — v2: further small touches (continues ux.js; loads right after it).

Объявляет: `cinFit`, `URL_TTL`, `dropOldUrls`, `phRetry`, `CARD_CAT`, `cardCat`, `undoLastGiveButton`, `plSeen`, `pmvStart`, `pmvTitle`, `pmvTile`, `plSince`

Оборачивает: `ensureUrls`, `taskHTML`, `placeCard`, `placeTree`, `stepWhat`, `stepWho`, `calEvents`, `whenPhoto`, `addSheet`

Подключается к точкам: `saveWith`

### pc.js

pc.js — v2: computer and tablet layout (window ≥ 700px). On a phone nothing changes.

Объявляет: `PC_W`, `PC_DET`, `PC_NAV`, `pcMark`, `pcFixList`, `pcHero`, `pcCalItems`, `pcCal`, `pcDay`, `pcSpeciesWide`, `pcSize`

Оборачивает: `speciesCard`, `currentScreen`, `go`

### ux3.js

ux3.js — v2: further touches (continues ux2.js; loads after pc.js).

Объявляет: `brdUniq`, `brdSp`, `brdKids`, `brdNames`, `brdObs`, `brdStats`, `dni`, `brdOurs`, `guessFix`, `pcWas`, `lifeYears`, `ageStages`, `agePl`, `ageY`, `ageParts`, `ageUnit`, `ageNum`, `ageFmt`, `ageRange`, `fDateY`, `arrAge`, `arrAt`, `arrBorn`, `arrSave`, `pwGen`, `PWK`, `pwAt`, `loadPw`, `ageFromAnimal`, `edAge`, `AGE_PATCH`, `SPG`, `spView`

Оборачивает: `recCard`, `speciesCard`, `calEvents`, `medForm`, `taskCards`, `arriveForm`, `whenPhoto`, `saveArrive`, `animalCard`, `speciesEdit`, `usersScreen`, `userSheet`, `saveUser`, `cardCat`, `openEd`, `animalEdit`, `putRow`, `saveEd`, `listScreen`, `currentScreen`, `nowScreen`

### qrcode.js

QR Code Generator for JavaScript (qrcode-generator 1.4.4) - Copyright (c) 2009 Kazuhiko Arase - MIT license

Объявляет: `qrcode`, `PAD0`, `PAD1`, `makeImpl`, `modules`, `setupPositionProbePattern`, `getBestMaskPattern`, `minLostPoint`, `pattern`, `lostPoint`, `setupTimingPattern`, `setupPositionAdjustPattern`, `pos`, `row`, `col`, `setupTypeNumber`, `bits`, `mod`, `setupTypeInfo`, `data`, `mapData`, `inc`, `bitIndex`, `byteIndex`, `maskFunc`, `dark`, `mask`, `createBytes`, `offset`, `maxDcCount`, `maxEcCount`, `dcdata`, `ecdata`, `dcCount`, `ecCount`, `rsPoly`, `rawPoly`, `modPoly`, `modIndex`, `totalCodeCount`, `index`, `createData`, `rsBlocks`, `buffer`, `totalDataCount`, `newData`, `typeNumber`, `bytes`, `c`, `QRMode`, `QRErrorCorrectionLevel`, `QRMaskPattern`, `QRUtil`, `PATTERN_POSITION_TABLE`, `G15`, `G18`, `G15_MASK`, `getBCHDigit`, `digit`, `d`, `a`, `moduleCount`, `sameCount`, `count`, `darkCount`, `ratio`, `QRMath`, `EXP_TABLE`, `LOG_TABLE`, `qrPolynomial`, `num`, `QRRSBlock`, `RS_BLOCK_TABLE`, `qrRSBlock`, `getRsBlockTable`, `rsBlock`, `length`, `list`, `totalCount`, `dataCount`, `qrBitBuffer`, `bufIndex`, `qrNumber`, `i`, `strToNum`, `chatToNum`, `qrAlphaNum`, `s`, `getCode`, `qr8BitByte`, `toUTF8Array`, `utf8`, `charcode`

Оборачивает: `_modules`

### qrcard.js

qrcard.js — v2: QR code of the animal card (loads after ux3.js; uses qrcode.js).

Объявляет: `QR_SITE`, `qrUrl`, `QR_OPEN`, `qrWait`, `qrOpen`, `qrMake`, `qrSvg`, `qrLines`, `qrCanvas`, `qrFile`, `qrBlob`, `qrDownload`, `QRS_K`, `qrLoad`, `QRS`, `QRL`, `qrSave`, `qrPrintMany`, `qrPrint`, `qrStep`, `qrOpts`, `qrListScreen`, `qrPicker`, `qrAdd`, `qrShare`, `JSQR_SRC`, `SCAN`, `scanLib`, `scanId`, `scanMsg`, `scanStop`, `scanFound`, `scanOpen`

Оборачивает: `animalCard`, `nowScreen`, `moreScreen`, `stepMenu`

### report.js

report.js — v2: PDF documents (through the browser's print window → «Save as PDF»; loads after qrcard.js).

Объявляет: `REP_G`, `repDateL`, `repNow`, `repFoot`, `repRows`, `repImgs`, `repRec`, `spDoc`, `collectionTitle`, `collectionAge`, `collectionSex`, `collectionDoc`, `repRange`, `repList`, `logDoc`, `repOpen`, `repLayer`, `repBtn`, `repQuick`, `repPrint`

Оборачивает: `speciesCard`, `logsScreen`

### settings.js

settings.js — v2: site settings set by the admin, the same for everyone (table app_settings, key 'look').

Объявляет: `LOOK_C`, `LOOK_F`, `LOOK_N`, `LOOK_DEF`, `lookOk`, `lookCss`, `LOOK`, `lookVal`, `lookApply`, `lookSave`, `NM`, `nmEsc`, `nmIndex`, `NM_SKIP`, `nmColor`, `matesKey`, `matesOpen`

Оборачивает: `moreScreen`, `mSheet`, `animalCard`

### frame.js

frame.js — v2: photos of the cards (loads after settings.js).

Объявляет: `frNorm`, `frPos`, `frStyle`, `frLocked`, `frMap`, `frRow`, `frGet`, `frCan`, `frSrc`, `frBtn`, `frLayer`, `frApply`, `frLive`, `frSave`, `frDrag`, `frEnd`, `cardPhotoActions`, `photoActionBusy`

Оборачивает: `speciesCard`, `lightbox`, `frLayer`

### expect.js

expect.js — v2: expected births and expected events in the animal card (loads after frame.js).

Объявляет: `gestStats`, `matingParents`, `expectedBirths`, `animalExpected`

Оборачивает: `calEvents`, `speciesCard`, `animalCard`

Подключается к точкам: `details`

### select.js

select.js — v2: long lists where only one item can be chosen become a drop-down (loads after expect.js).

Объявляет: `ddLim`, `DD`, `ddNorm`, `ddSig`, `ddFilter`, `ddSearch`, `ddApply`, `pkInfo`, `pkDesc`, `pkRoots`, `pkPath`, `pkDept`, `pkRow`, `pkTree`, `placePick`, `ppT`, `pkT`

Оборачивает: `moveForm`

### departments.js

Department grants belong to accounts. Muting a granted department is a personal preference.

Объявляет: `JOURNAL_DEPARTMENTS`, `departmentName`, `departmentLabel`, `ownDepartments`, `mutedDepartments`, `visibleDepartments`, `deptBadge`, `departmentButtons`, `treatmentDepartments`, `departmentPicker`, `writeDepartment`, `readDepartmentAccess`, `departmentSignature`, `checkDepartmentAccess`, `changeDepartmentFilter`, `departmentSettings`, `labelDepartmentRows`

Оборачивает: `render`

### sync.js

---------- keeping data fresh ----------

Объявляет: `SYNC`, `syncSig`, `syncAll`, `syncWake`, `syncBtn`

Оборачивает: `loadAll`, `subscribe`, `render`

### feeding.js

Feeding plans recur daily until the selected end or a manual stop.

Объявляет: `FEED_MAX`, `isFeedTime`, `feedTimes`, `feedTimesLabel`, `feedTimeLabel`, `feedFormKind`, `feedDayBoundary`, `feedDayCount`, `feedModes`, `feedModeLabel`, `feedDurationLabel`, `feedDuration`, `feedDraft`, `feedingFields`, `feedingPlans`, `feedPending`, `feedActionKey`, `feedSlotAt`, `feedReady`, `feedTaskMinute`, `feedingCards`, `refreshFeedingTasks`, `feedingDetails`, `feedCanStop`, `feedStopLabel`, `feedStopAttrs`, `feedStopButton`, `feedingMenu`, `feedingRecordId`, `saveFeedingAction`

Оборачивает: `genericForm`

Подключается к точкам: `saveCheck`, `details`

### exports.js

exports.js — v2: «More» → «Print and export» (a screen of its own, scr 'exp'; like «QR codes to print»).

Объявляет: `EXP`, `expSave`, `EXP_SETS`, `EXP_PER`, `expRange`, `expPerLabel`, `expSex`, `expRows`, `expName`, `XL_CRC`, `xlCrc`, `xlZip`, `xlEsc`, `xlCol`, `xlCell`, `expXlsx`, `expDownload`, `expTsv`, `expTable`, `expScreen`

Оборачивает: `nowScreen`, `moreScreen`

### notify.js

notify.js — v2: notifications (push) — subscriptions of one user, sent only to that user's devices where they are on.

Объявляет: `NTF`, `NTF_VAPID`, `ntfDevId`, `NTD`, `ntfKey`, `ntfPush`, `ntfRefresh`, `ntfSub`, `ntfOnce`, `ntfThis`, `ntfHere`, `ntfHas`, `ntfPeople`, `ntfGiven`, `ntfDep`, `ntfByTxt`, `ntfWhoLbl`, `ntfWho`, `ntfGive`, `ntfUngive`, `ntfLabel`, `ntfRec`, `ntfTimes`, `ntfTk`, `ntfLive`, `ntfTaskName`, `ntfIcon`, `ntfEach`, `NT_LEADS`, `ntfWhen`, `ntfNext`, `ntfTaskSub`, `ntfWarn`, `ntfTaskBody`, `ntfTaskBlock`, `ntfAfterList`, `ntfName`, `ntfBell`, `NT_EV`, `ntfSubsBody`, `ntfSheet`, `ntfCtx`, `ntfCardBlock`, `NT_SCR`, `ntfOpen`, `ntfRow`, `ntfOnceRow`, `NT_EVS`, `NT_KICON`, `ntfScreen`, `ntfEnable`, `ntfDevSet`, `ntfPut`, `ntfDrop`, `ntfSample`, `ntfShow`, `NTF_OPEN`, `ntfLink`, `ntfAtEnd`, `ntfFormKind`, `ntfFormTimed`, `ntfNames`, `ntfFold`, `ntfCompact`, `ntfFormBlock`, `ntfIntoForm`

Оборачивает: `nowScreen`, `moreScreen`, `recCard`, `addRecord`, `taskHTML`

### ntfpause.js

ntfpause.js — «Urlop od powiadomień»: an account can pause all its pushes (every device) for some days; afterwards they come

Объявляет: `NTP`, `ntpActive`, `ntpDay`, `ntpAt`, `ntpSet`, `NTP_MOON`, `ntpBlock`, `ntpPanel`

Оборачивает: `ntfScreen`, `moreScreen`

### ux4.js

ux4.js — v2: further small touches (continues ux3.js; loads after exports.js, before main.js). New small changes go here.

Объявляет: `ux4Size`, `ux4Acts`, `scrollEl`

Оборачивает: `watchMenu`, `recCard`, `taskHTML`, `go`, `ddApply`

### place.js

place.js — v2: a record for an enclosure goes to the cards of its animals (loads after ux4.js, before main.js).

Объявляет: `PLACE_ONE`, `plAnimals`, `plOn`, `plMany`, `plList`, `batchHTML`

Оборачивает: `tgt`, `targetChip`, `fieldHTML`, `perAnimal`, `stepWhat`, `recsByDay`

Подключается к точкам: `saveWith`

### plans.js

plans.js — v2: regular procedures («Zadania okresowe») and «did it happen?» questions for expected events (loads after place.js, before main.js).

Объявляет: `PLK_ICON`, `pDay`, `dPlus`, `mFirst`, `plName2`, `plWhen`, `plX`, `plEnded`, `plOccs`, `plAnis`, `plDone`, `plRequired`, `plState`, `plTasks`, `plCard`, `plActs`, `EXQ_NEXT`, `exqTasks`, `plFit`, `planForm`, `nAnimals`, `batchOf`, `batchTitle`, `plFind`, `plEntry`, `plMark`, `stoolSchedule`, `stoolState`, `stoolButtons`, `stoolTasks`, `stoolPlanCard`, `tomorrowStool`

Оборачивает: `taskHTML`, `taskCards`, `calEvents`, `stepWhat`, `genericForm`, `recWho`, `recCard`, `batchHTML`

Подключается к точкам: `saveWith`, `title`, `detailsOnly`, `saveCheck`

### weigh.js

weigh.js — v2: «Ważenie» (weighing) is its own kind, apart from «Zabieg» (procedure) (loads after plans.js, before main.js).

Объявляет: `wFmt`, `procOnlyWeigh`, `wgKey`, `wgDay`, `wgInit`, `wgNext`, `wgBlocks`, `wgMonth`, `wgPicker`, `wgRows`

Оборачивает: `fieldHTML`, `genericForm`

Подключается к точкам: `title`, `saveWith`

### planntf.js

planntf.js — v2: reminders (push) for regular procedures (plans.js, notify.js; loads after weigh.js, before main.js).

Объявляет: `pnOn`, `pnSub`, `pnFix`, `pnFormBlock`

Оборачивает: `recCard`, `planForm`, `addRecord`

### anprint.js

anprint.js — v2: the animal card — journal filter by group and a PDF of the card (report.js preview / print; loads after planntf.js, before main.js).

Объявляет: `anfOn`, `anfIn`, `anRecsAll`, `anfChips`, `anParse`, `anDoc`, `animalCardBase`, `anpLayer`, `anTog`

Оборачивает: `animalCard`

### planfeed.js

planfeed.js — v2: «Karmienie» (feeding) as a regular procedure (plans.js), e.g. snakes fed once every few weeks (loads after anprint.js, before main.js).

Оборачивает: `plEntry`, `planForm`

### fedform.js

fedform.js — v2: the feeding record (kind 'fed') has its own page (loads after planfeed.js, before addnew.js).

Объявляет: `FD_FOOD`, `FED_PLAN`, `fedSizes`, `fedHasState`, `FD_QU`, `fedQty`, `fedFood`, `fedFoods`, `fedLine`, `fedPct`, `FD_OTHER`, `fedIsList`, `fedFoodFields`, `fedForm`, `fedClean`, `FED_X`

Оборачивает: `genericForm`, `addRecord`, `updateRecord`, `planForm`, `animalCard`

Подключается к точкам: `saveWith`, `saveCheck`, `title`, `details`

### addnew.js

addnew.js — v2: «+» menu → «Dodaj nowe» (add new) → a second list: new animal (arrival), new enclosure / place, new species, new drug

Объявляет: `AN_NEW`

Оборачивает: `stepMenu`, `addSheet`, `openEd`

### clognav.js

clognav.js — «Więcej» → «Dziennik zmian»: each row opens what it is about (animal, record, species, place, drug, the photo's owner;

Объявляет: `clTarget`, `clGo`

Оборачивает: `clogScreen`

### qrcopy.js

qrcopy.js — «Kopiuj link» in the card QR sheet (qrcard.js): copies the same address as the QR code (opens the card after signing in).

Объявляет: `qrCopy`

Оборачивает: `animalCard`

### reports.js

reports.js — v2: e-mail reports of the journal (admin only). «Więcej» → «Raporty e-mail» (scr 'reports'): list of reports,

Объявляет: `RP_TYPES`, `rpType`, `RP_FREQ`, `RP_WD`, `RP`, `rpWhen`, `rpWhat`, `rpInventory`, `reportsScreen`, `rpSheet`, `rpDev`, `rpOpen`, `rpRead`, `rpSave`, `rpDelete`, `rpTest`

Оборачивает: `nowScreen`, `moreScreen`

### arrdate.js

arrdate.js — arrival form: the two dates are named plainly («Data urodzenia» under the age, «Data przybycia» at the bottom).

Объявляет: `ARR_BORN`, `arrBd`, `arrForm`

Оборачивает: `arrAge`, `whenPhoto`

### appname.js

appname.js — the app is called «ZooJournal» (manifests, page titles, e-mail reports). The old name «Dziennik działu ptaków /

Объявляет: `APP_NAME`, `APP_OLD`, `appName`

Оборачивает: `loginScreen`, `moreScreen`, `ntfShow`

### appshare.js

appshare.js — «Więcej»: a share button in the header (before «refresh»). On a phone it opens the system share sheet with the

Объявляет: `APP_URL`, `shareBtn`, `appShare`

### photoswipe.js

photoswipe.js — photo viewer: swipe left / right (or the arrows on a computer, keyboard ← →) goes to the next / previous

Объявляет: `psList`, `psDir`, `psGo`, `psCurrent`, `psDownload`, `PS_DL`, `psDecorate`, `psT`

### photozoom.js

photozoom.js — zoom and full screen in every photo viewer (.lbx).

Объявляет: `PZ_MAX`, `pzA`, `pzImg`, `pzBusy`, `pzClamp`, `pzApply`, `pzZoomAt`, `pzSetFull`, `PZ_FS`, `PZ_FSX`, `pzDecorate`, `pzStart`, `pzEnd`

### photohq.js

photohq.js — «Document / X-ray» photos with less compression. Next to every «Add photo» button (photo section of a card and

Объявляет: `HQ_MAX`, `hqTxt`, `hqTip`, `HQ_IC`, `hqShrink`, `hqDecorate`

Оборачивает: `uploadPhoto`

### weightchart.js

weightchart.js — «Wykres masy» on the animal card, right before the photos (after «W tej samej wolierze»).

Объявляет: `wcKey`, `wcOpen`, `wcG`, `wcPoints`, `wcFmtW`, `wcFmtD`, `wcTrend`, `wcSvg`, `weightBlock`

Оборачивает: `photoBlock`

### rxstart.js

rxstart.js — «Pierwsze podanie» in the «Nowe zlecenie» form (model.js rxStart / rxPlanned): today (default), tomorrow or any later date.

Объявляет: `rxOnce`, `rxDay`, `rxField`, `rxPlanHTML`

Оборачивает: `medForm`, `buildF`, `animalCard`

### scrollbars.js

scrollbars.js — computers and laptops (a mouse or touchpad: hover + fine pointer): a thin scrollbar on the right of every

### updcheck.js

updcheck.js — «Jest nowa wersja»: while the app stays open (a computer tab left open for days, a phone app in the background), it

Объявляет: `UPD`, `updVersion`, `updCheck`, `updBar`

### calicons.js

calicons.js — calendar: three kinds of marks in a day.

Объявляет: `CAL_TODO_K`, `calIsTodo`, `calTodoRows`

Оборачивает: `calEvents`, `calDayCounts`

### calpc.js

Computer calendar (screens at least 1000px wide): the month fills the left column, the chosen day's list sits in the right

Объявляет: `calPCWide`, `calPCBig`

Оборачивает: `currentScreen`

### spdesc.js

Species card order: header (photo, name, names, status) → «W dziale» → «Opis gatunku» → photos → department notes → latest records.

Объявляет: `spdescOpen`

Оборачивает: `speciesCard`

### feedback.js

Shared app feedback. Fetch on entry, independently of journal sync.

Оборачивает: `moreScreen`, `nowScreen`, `render`

### panes.js

Use the existing desktop columns. Move live controls once per render so

Объявляет: `paneMedia`, `pcPanes`

### frames.js

Owner's rule (17.12.2026): elements that belong to one task sit together in one frame (section.arrcard).

Объявляет: `FR_BREAK`, `frKey`, `frKind`, `frameForm`, `frFields`, `frameAll`

Оборачивает: `render`

### tasks.js

tasks.js — «Zaplanuj» (owner's design, 18.12.2026): the first button of every category in «Co zapisać?» plans that category's

Объявляет: `TK_ACTS`, `tkGroup`, `tkKinds`, `tkResult`

Оборачивает: `stepWhat`, `recCard`

### kindmenu.js

«Co zapisać?» (owner's design, 18.12.2026): a search field on top; the favourites as a list under it, then «Ostatnio» (the last 3 kinds for these animals); then the four categories —

Объявляет: `KW_KEY`, `kwFavs`, `kwSave`, `kwId`, `kwNorm`, `KW_SYN`, `KW_IC`, `KW_STAR`, `kwFilter`

Оборачивает: `stepWhat`

### entry.js

entry.js — data entry polish (owner's list, 18.12.2026):

Объявляет: `EN_REQ`, `EN_KEY`, `enDraft`, `EN_LIVE`, `enSave`, `enName`, `enTip`, `enLast`, `enLastLine`, `EN_FILL`, `enApply`, `EN_T`

Оборачивает: `stepWhat`

Подключается к точкам: `title`, `details`

### tags.js

tags.js — card tags (owner's request, 18.12.2026). Each department has its own list (table card_tags: name, colour, sort);

Объявляет: `tagsOn`, `TAG_C`, `tagDep`, `tagsOfDep`, `tagById`, `anTags`, `tagChip`, `tagsScreen`, `tagSheet`, `tagFilter`, `tagSave`

Оборачивает: `moreScreen`, `nowScreen`, `animalCard`, `animalRows`, `animalsByPlace`, `stepWho`, `listScreen`

### charts.js

charts.js — the owner's request (19.12.2026): a chart on a card shows the last month; «Rozwiń» (or «Wszystkie …: N» under it)

Объявляет: `CH_MONTH`, `chMonth`, `CH_PER`, `chOptKey`, `chOpt`, `chSetOpt`, `CH_SRC`, `chRange`, `CW`, `chDim`, `chGeom`, `chSvg`, `chSheet`, `chHover`

### scales.js

Observation scales. Built-in IDs and ordered response indices are persistent.

Объявляет: `SC_BASE`, `SC_SHORT`, `SC_COL`, `SC_ACTIVE`, `SC_COLORS`, `scTitle`, `scPick`, `scNA`, `scId`, `scValid`, `scName`, `scChoices`, `scShort`, `scShortPl`, `scList`, `scNames`, `scLabel`, `scSummary`, `scSuggested`, `scCurrent`, `scCatalog`, `scPicker`, `scAnswers`, `scScoreFields`, `scChange`, `scClick`, `scLegacy`, `scAnswered`, `scError`, `scMatches`, `scWatchList`, `scOpen`, `scDetails`, `scEditor`, `scAdmin`, `scReport`

Подключается к точкам: `saveCheck`

### ids.js

ids.js — Nr ZIMS, Nr KW and «Stan zwierzęcia» as real fields of every animal (owner's request 19.12.2026, after Maciek's report:

Объявляет: `ID_FIELDS`, `ID_X`, `scStatePl`, `stateFromScore`, `ST_NOMINAL`, `stScores`, `stSeries`, `ST_LINE`, `stSvg`, `stKey`, `stOpen`, `stLevel`, `stTrend`, `ST_TR`, `stWorst`, `stBlock`

Оборачивает: `arriveForm`, `putRow`, `saveArrive`, `addRecord`, `updateRecord`, `animalRows`, `animalsByPlace`

### course.js

course.js — «Przebieg» (Angelika's proposal, owner's go 19.12.2026): animals whose condition keeps getting worse despite treatment

Объявляет: `CRS`, `crsBy`, `crsHist`, `crsNow`, `crsHint`, `crsBox`, `crsDoc`

Оборачивает: `stBlock`, `animalRows`, `stSvg`

Подключается к точкам: `title`

### asearch.js

asearch.js — advanced animal search (owner's request 19.12.2026). The quick search (animals list, «Które zwierzę?») finds by tags too

Объявляет: `AS_SORT`, `asNew`, `asFacts`, `asFields`, `asSnippet`, `asResults`, `asVal`, `asScreen`, `asBtn`, `asT`

Оборачивает: `listScreen`, `stepWho`

### euth.js

euth.js — «Wniosek o eutanazję» (owner, 20.12.2026). The last button in «Co zapisać? → Zdrowie» (owner, 21.12.2026).

Объявляет: `euLast`, `euDay`, `euXs`, `euDayOf`, `euMs`, `euCancel`, `euLeave`, `euState`, `euOpen`, `euWhen`, `euStateLine`, `euActs`, `euForm`, `euWho`, `euSheet`, `EU_ORG`, `EU_MON`, `euLongDate`, `euWhere`, `euCut`, `euHealth`, `euDoc`

Оборачивает: `genericForm`, `taskCards`, `taskHTML`, `recCard`

Подключается к точкам: `saveCheck`, `details`

### notes.js

notes.js — «Notatka» in every category (owner, 20.12.2026): a neutral note, the second button of each category in «Co zapisać?»

Объявляет: `NOTE_KINDS`, `isNoteKind`

Подключается к точкам: `saveCheck`

### mynotes.js

mynotes.js — private notes and note reminders (owner, 21.12.2026).

Объявляет: `MY_KINDS`, `myEd`, `myRec`, `mySplit`, `myWho`, `myNoPriv`, `myPut`, `myRemTxt`, `myIsPriv`, `myRem`, `myRow`, `myCompact`, `myFormOk`, `myDue`

Оборачивает: `addRecord`, `updateRecord`, `dropRecord`, `genericForm`, `freeForm`, `taskCards`, `taskHTML`, `recHTML`, `recCard`, `ntfCardBlock`

Подключается к точкам: `title`, `saveCheck`, `details`

### watchdays.js

watchdays.js — observation on chosen days (owner, 20.12.2026): «Jak często» gets «Wybrane dni tygodnia» (freq 6, f.wd = [0..6], Monday = 0)

Объявляет: `WD7`, `wdaysField`

Оборачивает: `genericForm`, `fieldHTML`

Подключается к точкам: `saveCheck`

### jsort.js

jsort.js — the journal's order within a day (owner, 20.12.2026): «Czas» (newest first, as before) or «Zwierzę / woliera»:

Объявляет: `jsSubject`, `jsRow`, `jsortOn`, `jsFit`, `jsStick`, `jsScrollPane`, `jsStickInit`

Оборачивает: `journalDays`, `logsScreen`

### research.js

research.js — «Badania» (owner's request, 25.12.2026): studies of several types, each with its own data, charts and report.

Объявляет: `RS_TYPES`, `rsOn`, `rsLoad`, `rsBy`, `rsFoods`, `rsParts`, `rsPart`, `rsOfAnimal`, `rsPName`, `rsMs`, `rsBorn`, `rsLife`, `rsN0`, `rsNoOf`, `rsDateOf`, `rsT`, `rsEntries`, `rsNum`, `rsQ`, `rsG`, `rsD`, `rsDayW`, `rsMix`, `rsCanEdit`, `RS_CONF`, `rsConf`, `rsConfTx`, `rsDays`, `rsWeights`, `RSC`, `rsStep`, `rsScale`, `rsPlan`, `rsBlank`, `rsPlanTx`, `rsAvg`, `rsAvgOn`, `rsAvgOf`, `rsAvgTx`, `rsAvgTog`, `rsChart`, `rsDayText`, `rsRead`, `rsLegend`, `studiesScreen`, `rsCur`, `rsPhotos`, `rsEPhotos`, `rsPic`, `rsFoodCard`, `rsShutKey`, `rsSec`, `rsCount`, `rsNoted`, `rsWhat`, `rsNotes`, `rsPlotSection`, `rsDaysSection`, `rsFoodSection`, `rsAnimalPart`, `rsPlanTitle`, `rsTile`, `rsMenu`, `rsMobileCard`, `rsCard`, `rsFoldKey`, `rsBlock`, `rsNewFood`, `rsOpenForm`, `rsStamp`, `rsOne`, `rsYoung`, `rsHit`, `rsFormSheet`, `rsTime`, `rsVal`, `rsPut`, `rsDbErr`, `rsSaveForm`, `rsRow`, `rsEStamp`, `rsNow`, `rsOpenEntry`, `rsNoteEdit`, `rsEntrySheet`, `rsEntryRows`, `rsSaveEntry`, `rsDoc`, `rsViewer`, `rsDirty`, `rsClose`

Оборачивает: `photoBlock`, `nowScreen`, `moreScreen`

### studyplan.js

studyplan.js — «Plan karmienia» of a study (owner's request, 25.12.2026; see research.js): feeding times for one day or a period, with a push reminder.

Объявляет: `RSP_NEAR`, `rspOf`, `rspAt`, `rspAmount`, `rspPlanDay`, `rspSlots`, `rspToday`, `rspPortion`, `rspAgo`, `rspSeen`, `rspDays`, `rspSection`, `rspSources`, `rspCandidates`, `rspChoose`, `rspShortcut`, `rspStamp`, `rspOpen`, `rspClean`, `rspIn`, `rspHas`, `rspHours`, `rspTimes`, `rspSum`, `rspPortions`, `rspSheet`, `rspSave`, `rspClose`

Оборачивает: `taskCards`, `taskHTML`

### demo.js

demo.js — the examples of the test department (testmode.js): demoFill() deletes everything in the department 'test' and adds made-up

Объявляет: `DEMO_DEP`, `demoClear`, `demoPicture`, `demoData`, `demoFill`

### testmode.js

testmode.js — the test department (owner's request, 22.12.2026; migration 20261222_test_department.sql). Loads after demo.js, before main.js.

Объявляет: `tmReady`, `tmSwitch`, `tmSelf`, `tmFill`, `TM_CLOSED`

Оборачивает: `userSheet`, `usersScreen`, `moreScreen`, `saveUser`, `render`, `syncSig`

### main.js

main.js — v2: state, render, navigation (phone Back moves through screens), events, sign-in, theme, language

Объявляет: `st`, `initialScreen`, `app`, `urlTried`, `mqDark`, `applyTheme`, `toastT`, `toast`, `NAVK`, `navOf`, `overlayOpen`, `addDirty`, `closeTop`, `go`, `NAV`, `navKey`, `bottomNav`, `confirmBox`, `askConfirm`, `askDone`, `currentScreen`, `render`, `inT`, `later`, `rec0`, `dictate`, `togg`, `sx0`, `booted`, `boot`
