# Заметки по данным видов (что найдено, что нет, что сомнительно)

Дописывать после каждого наполнения. Читать, только если задача про эти виды.

## Внесённые списки
- «Mieszkańcy hali wolnych lotów» (табличка в зоопарке): Ptilinopus superbus, Ducula bicolor, Caloenas nicobarica, Ptilinopus melanospilus, Goura cristata, Ducula aenea (подвид paulina), Eurypyga helias, Foudia madagascariensis, Polyplectron malacense, Pycnonotus jocosus, Otidiphaps nobilis, Sturnia sinensis, Oriolus oriolus, Gallicolumba rufigula, Cotinga cayana, Hydrornis guajanus.

## Сроки (ноябрь 2026, по источникам; при диапазоне — нижняя граница)
- `fledge_days`: G. crinigera 15 (15–16), Caloenas 30 (зоопарк Эдинбурга «около месяца»; AmP/Bell 1981 — 37), Goura 30 (данные по роду), Ptilinopus superbus 7, Ducula bicolor 21, Upupa 26 (26–29), Oriolus 16 (16–20), Pycnonotus 11 (11–18), Foudia 13 (13–15), Lamprotornis regius 21, Guira 12 (12–15), Polihierax 27 (27–40), Ramphastos dicolorus 43, Trogon collaris 18 (слабый источник), Eurypyga 17 (17–24, в неволе 21), Cyanerpes 14, P. porphyreus 15 (15–16), Treron waalia 12, P. melanospilus 10 (10–14); выводковые (уходят сразу) Tringa, Calidris pugnax, Eudromia — 1.
- `gest_days`: Tolypeutes matacus 120 (в одном источнике 114), Tragulus javanicus 140 (140–155).
- `incub_days` дополнительно: Ducula bicolor 25 (25–30), Foudia 13 (13–17), Treron waalia 14, Ptilinopus magnificus 18.

## Не найдено (оставлено пустым)
- Выход из гнезда: Afropavo, Alectroenas, Cotinga, Ducula aenea, Gallicolumba rufigula, Hydrornis, Otidiphaps (только явно ошибочный источник), Paroaria, Polyplectron, Psophia (есть только по родственному виду), Ptilinopus magnificus, P. occipitalis, P. pulchellus, Ramphocelus, Starnoenas, Sturnia.
- Насиживание: Ducula aenea, Sturnia sinensis (у Ducula bicolor позже найдено — 25).
- Кормление в зоопарке / содержание / здоровье у новых видов.

## Под вопросом
- МСОП: Ducula aenea (поставлено NT), Polyplectron malacense (поставлено EN).
- Насиживание иволги 15–18 дней.


## Ptaszarnia - uzupełnienie z 23.11.2026
- `Acridotheres melanopterus`: szpak czarnoskrzydły / black-winged myna; status EN wg IUCN 2021 (https://doi.org/10.2305/IUCN.UK.2021-3.RLTS.T22710909A201845082.en). Jawa i Bali potwierdzone w publikacji https://academic.oup.com/condor/article/124/2/duac004/6526420 . Okres inkubacji i pobyt piskląt w gnieździe: brak pewnych danych gatunkowych, pola puste.
- `Rhynchocyon petersi`: sorkonos czarno-rdzawy; gatunek potwierdzony w warszawskim ZOO: https://www.pap.pl/aktualnosci/mini-slon-nowym-mieszkancem-stolecznego-zoo . Zoo Basel podaje ciążę ok. 40 dni: https://www.zoobasel.ch/de/tiere/tierlexikon/tierbeschreibung/560/ruesselhuendchen/ . Animal Diversity Web opisuje siedlisko i dietę: https://animaldiversity.org/accounts/Rhynchocyon_petersi/ . Niektóre wiadomości medialne podają ok. 50 dni - rozbieżność; w bazie 40 dni wg zoo i literatury naukowej.
- `Himantopus himantopus`: szczudłak, inkubacja 22-25 dni wg Perth Zoo https://perthzoo.wa.gov.au/animal/black-winged-stilt (RSPB podaje 22-26 dni). Czas opuszczenia gniazda pozostawiony pusty.
- `Streptopelia turtur`: turkawka zwyczajna; BTO podaje inkubację 14-16 i okres do wylotu z gniazda zazwyczaj 18-19 dni: https://www.bto.org/learn/about-birds/birdfacts/turtle-dove . Animal Diversity Web podaje krótszy wiek opuszczenia gniazda, dlatego za źródło liczb przyjęto BTO.
- Do wyjaśnienia: „senegalski ziemny gołąb” (woliera 7) - nieustalona nazwa łacińska; „stepówki” (woliera 19) - nieustalony gatunek; „obżuchy” (woliera 4) - nieczytelne z dyktowania. Nie dodano tych zwierząt do kolekcji.
- `Treron waalia` w wolierze 5 i `Calidris pugnax` w wolierze 15: liczebność nieznana; odnotowane w uwagach wolier, nie dodano sztucznej liczebności grup.


## Korekty po potwierdzeniu właściciela (23.11.2026)
- Woliera 7 (Ptaszarnia): „senegalski gołąb naziemny” z dyktowania oznacza `Starnoenas cyanocephala`, w kolekcji `Modrogłowik`. Pięć osobników: samiec, samica, trzy osobniki o nieustalonej płci.
- Woliera 19 (Ptaszarnia): „stepówki” oznacza `Pterocles alchata` (stepówka białobrzucha, белобрюхий рябок), 6 osobników o nieustalonej płci. Nazewnictwo: https://mto-kr.pl/dmdocuments/polskienazewnictwoptakowswiata.pdf oraz https://www.egir.ru/bird/132.html . LC w BirdLife https://datazone.birdlife.org/species/factsheet/pin-tailed-sandgrouse-pterocles-alchata . Inkubacja 20-22 dni i zdolność do lotu około 25 dni: https://www.zootier-lexikon.org/voegel-aves/tauben-und-flughuehner/flughuehner/spiessflughuhn-pterocles-alchata . Pisklęta opuszczają gniazdo niedługo po wykluciu; z tego powodu pole `fledge_days` pozostawiono puste (różnica między opuszczeniem gniazda a uzyskaniem zdolności do lotu). Informacje o siedlisku, diecie i lęgach: https://seo.org/ave/ganga-iberica/ . Zdjęcie Commons: https://commons.wikimedia.org/wiki/File:Pin-tailed_sandgrouse.jpg , autor Ubm007, CC BY-SA 4.0.
- Woliera 4: „obżuchy” z dyktowania odnosi się do `Gallicolumba crinigera` (`Wyspiarek płowobrzuchy`, минданаосский куриный голубь); osobniki już były w kolekcji, nie dodano duplikatów.
- Woliera 15: właściciel potwierdził 15 osobników `Calidris pugnax` (batalion); utworzono grupę 15 i zastąpiono poprzednią uwagę o nieznanej liczebności.

## Hala Wolnych Lotów (26.11.2026)
- `Loriculus galgulus` (zwisogłówka koroniasta, малайский лорикуляс): utworzono kartę gatunku. Dwa dorosłe samce i jeden młody osobnik o nieustalonej płci, trzy osobne karty. Bez dat wyklucia i przybycia.
- LC według [BirdLife International](https://datazone.birdlife.org/species/factsheet/blue-crowned-hanging-parrot-loriculus-galgulus). Inkubacja 19–22 dni według [Zootier-Lexikon](https://www.zootier-lexikon.org/voegel-aves/papageienvoegel/wachsschnabel-papageien/fledermauspapagei-loriculus-galgulus); [Zoo Frankfurt](https://www.zoo-frankfurt.de/de/tiere-von-a-z-detailansicht/animal/tiere-von-a-z-detailansicht/blaukroenchen) podaje ok. 20–22 dni. Wylot po ok. 35 dniach według [World Parrot Trust](https://parrots.org/encyclopedia/blue-crowned-hanging-parrot/), pierwsze lęgi w niewoli w wieku ok. 2 lat według [AnAge](https://genomics.senescence.info/species/entry.php?species=Loriculus_galgulus). Brak potwierdzonych danych o lokalnej diecie i zdrowiu. [Zdjęcie Lip Kee Yap, CC BY-SA 2.0](https://commons.wikimedia.org/wiki/File:Loriculus_galgulus_-Tanglin_Halt,_Singapore_-male-8_(2).jpg).

## Woliera żurawi (26.11.2026)
- W mniejszej części utworzono kartę dorosłej samicy gęsi małej. W większej części utworzono osobne karty dorosłego kulona, kulika wielkiego i czajki o nieustalonej płci.
- Utworzono podstawowe karty gatunków `Anser erythropus`, `Numenius arquata` i `Vanellus vanellus`. Nazwy polskie pochodzą z [listy Komisji Faunistycznej](https://komisjafaunistyczna.pl/lista/). Statusy globalne to odpowiednio VU, NT i NT. [CMS](https://www.cms.int/species/anser-erythropus), [BirdLife International](https://www.birdlife.org/news/2024/07/26/migratory-bird-of-the-month-eurasian-curlew/), [IUCN](https://doi.org/10.2305/IUCN.UK.2025-2.RLTS.T22693949A205921412.en).

## Gady i ptasznik — 10 gatunków (08.12.2026)
- Uzupełniono: Astrochelys radiata, Brachylophus fasciatus, Brachypelma hamorii, Chalcides ocellatus, Corallus hortulanus, Eublepharis macularius, Hemidactylus turcicus, Iguana iguana, Malayopython reticulatus, Mauremys reevesii. Źródła głównie Animal Diversity Web, Wikipedia, strony zoo (Columbus, Saginaw, Kijów), HKU, Lovich et al. 2011 (IUCN TFTSG) — dopisane na końcu list źródeł kart.
- Inkubacja (dolna granica, zakres w `incub_range`): Astrochelys 145 (145–231), Brachylophus 160 (160–170), Eublepharis 45 (45–53 w 28 °C; Wikipedia 35–89), Hemidactylus 40 (ok. 31 °C), Iguana 90 (90–120), Malayopython 60 (60–90), Mauremys 50 (50–80 w naturze).
- Dojrzałość (`mature_years`): Corallus 3, Eublepharis 1,5, Hemidactylus 1 (samce; samice ok. 1,5), Iguana 3, Malayopython 3,5 (samce; samice ok. 4), Mauremys 6 (populacja chińska).
- Nie wpisano: `gest_days` u Corallus hortulanus (ADW podaje sprzeczne 175–200 i „średnio 225”), ciąża Chalcides ocellatus (brak danych). Zdrowie — tylko Hemidactylus (salmonella, pasożyty) i Iguana (choroba metaboliczna kości); u reszty brak źródeł. Żywienie w ZOO / utrzymanie — brak źródeł dla Corallus (karmienie), Hemidactylus, Malayopython, Mauremys, Eublepharis (utrzymanie).
- Zagrożeń w naturze nie wpisywano do pola „zdrowie”.


## Uzupełnienie 10 kart (09.12.2026)
- Vanellus vanellus: siedlisko, pokarm, lęgi i inkubacja 22-28 dni wg Animal Diversity Web. Pisklęta szybko opuszczają gniazdo, czasu uzyskania lotności nie wpisano jako czasu opuszczenia gniazda.
- Cardinalis cardinalis: inkubacja 11-13 dni, opuszczenie gniazda 7-13 dni wg Cornell Lab of Ornithology.
- Ptilinopus pulchellus: inkubacja 15-18 dni i długość życia do 15 lat wg Louisville Zoo. Termin opuszczenia gniazda pozostaje nieuzupełniony.
- Pantherophis guttatus, Pogona vitticeps, Testudo hermanni, Tiliqua scincoides, Sternotherus odoratus, Python regius, Stigmochelys pardalis: uzupełniono informacje o diecie i, gdzie źródło pozwalało, o zachowaniu lub środowisku wg Animal Diversity Web. Pozostałe pola wymagają dalszej weryfikacji. Źródła dodano do kart.


## Kolejne 10 kart (09.12.2026)
- Uzupełniono Natrix natrix, Morelia spilota, Testudo horsfieldii, Physignathus cocincinus, Pseudemys nelsoni, Trachemys venusta, Trachemys scripta scripta, Tarentola mauritanica, Sceloporus occidentalis i Pantherophis alleghaniensis. Źródła dodano do kart, nie zmieniając istniejących danych.
- Testudo horsfieldii: inkubacja 80-110 dni, dojrzałość 3-5 lat wg Gdańskiego Ogrodu Zoologicznego. Physignathus cocincinus: inkubacja 60-75 dni wg Smithsonian National Zoo. Terminów pozostałych gatunków nie wpisano bez odpowiednich danych.
- Pantherophis alleghaniensis: taksonomia i zakres gatunku uległy zmianie, przyjęto ujęcie New York State 2025 opisujące klad centralny. Starsze źródła mogą stosować tę nazwę do innych populacji.
- Pseudemys nelsoni: nazwa handlowa żółw hieroglifowy bywa używana dla różnych żółwi Pseudemys. Karta gatunku odnosi się do łacińskiej nazwy P. nelsoni. Źródło PIWet wiąże nazwę hieroglifowy także z P. concinna hieroglyphica: https://web.piwet.pulawy.pl/celab-info/?cmd=cslow2_lst%7C21001 . Nie zmieniono identyfikacji zwierzęcia.
- Dane o zdrowiu i utrzymaniu oraz niektóre inne pola pozostają do weryfikacji.

## Kanarek domowy (Serinus canaria forma domestica) - 2026-12-09

- Karta dotyczy formy hodowlanej; informacje o zasięgu odnoszą się do dzikiego przodka. Status IUCN dzikiego gatunku nie został przypisany formie domowej.
- Źródła: https://www.zoobratislava.sk/en/animals/animal-lexicon/birds/domestic-canary/ ; https://www.rvc.ac.uk/Media/Default/Beaumont%20Sainsbury%20Animal%20Hospital/EXOTICS/Animal%20Care%20Factsheets/Canary%20care%20-%20Nov%202023%20vb.pdf ; https://www.aviary.org/birds-habitats/our-birds/page/6/ ; https://datazone.birdlife.org/species/factsheet/island-canary-serinus-canaria ; https://seo.org/ave/serin-canario/ .
- Zdjęcie: Yavor Momchilov Uzunov, Wikimedia Commons, CC0. Trzy osobniki dodano do izolacji ptaszarni; płeć i wiek pozostają nieznane.

## Siniak (Columba oenas) - 2026-12-09

- Dodano kartę gatunku i jednego osobnika do Woliery 6 (Siniaki) w Azylu; płeć i wiek nieznane.
- Źródła: https://www.wildlifetrusts.org/wildlife-explorer/birds/pigeons-and-doves/stock-dove ; https://www.mapa.gob.es/es/ganaderia/temas/gestion-cinegetica/kcd_speciesaccounts_2021_11_14_tcm30-652349.pdf ; https://www.bto.org/learn/about-birds/birdfacts/stock-dove ; https://genomics.senescence.info/species/entry.php?species=Columba_oenas ; https://datazone.birdlife.org/country/factsheet/syria .
- Inkubacja 16–18 dni, opuszczenie gniazda 20–30 dni. Średnia długość życia na wolności około 3 lat, nie maksymalna. Zdjęcie: jim.gifford, CC BY-SA 2.0, https://commons.wikimedia.org/wiki/File:ColumbaOenas.jpg .
- Dane dotyczące żywienia i utrzymania w zoo, zdrowia i rozpoznawania płci nie zostały uzupełnione z braku sprawdzonych źródeł dla gatunku.

## 15.12.2026 - Anodorhynchus hyacinthinus
- Гиацинтовый ара (Ara hiacyntowa). В карточке 9 источников, фото Jan Helebrant (Commons, CC0). Инкубация 27–30 дней по EAZA, в Пантанале Instituto Arara Azul указывает 28–30. Для вылета принято около 107 дней по наблюдениям [Instituto Arara Azul](https://www.institutoararaazul.org.br/especies/arara-azul/), [WPT](https://parrots.org/encyclopedia/hyacinth-macaws/) указывает 14 недель.
- Для половой зрелости взята нижняя граница EAZA (5–6 лет, рис. 20), оценки расходятся (SeaWorld 2–4 года). Первое размножение в природе в 7–9 лет по Instituto Arara Azul. Сроки жизни ориентировочные, подтверждённый рекорд и средние отдельно для природы и зоопарков не установлены. Сведения о кормлении по WPT, местный рацион не указан.

## 17.12.2026 - Ptilinopus greyi
- Owocożer czerwonobrzuchy. [Zoo Leipzig](https://www.zoo-leipzig.de/tier/greyfruchttaube/) указывает 1 яйцо и 18 дней насиживания. Срок вылета, половую зрелость и продолжительность жизни подтвердить не удалось. Фото JJ Harrison (CC BY-SA 3.0). Остальные источники в карточке.

## 17.12.2026 - Tangara mexicana
- Tangarka żółtobrzucha. [University of the West Indies](https://sta.uwi.edu/fst/lifesciences/sites/default/files/lifesciences/documents/ogatt/Tangara_mexicana%20-%20Turquoise%20Tanager.pdf) указывает 12–14 дней насиживания. Срок вылета, возраст половой зрелости и продолжительность жизни не подтверждены. Фото lwolfartist (CC BY 2.0). Остальные источники в карточке.

## Gady i płazy — uzupełnienie 30.12.2026
- Morelia viridis — Pyton zielony, zielony piton nadrzewny; LC (IUCN 2018), CITES II. Modern species limits: [Reptile Database](https://reptile-database.reptarium.cz/Morelia/viridis); incubation 45–56 days from zoo information. Medical field intentionally left empty; no sufficiently reliable species-specific source found.
- Phyllobates vittatus — Liściołaz paskowany; VU, CITES II. Incubation 9–18 days ([Zoo Kraków](https://zoo-krakow.pl/zwierze/lisciolaz-paskowany/) and [Zoo Zürich](https://zoo.ch/naturschutz/lexikon/gestreifter-blattsteiger)).
- Dendrobates tinctorius — Drzewołaz malarski; LC, CITES II. Egg hatching approx. 14–28 days, not the longer larval development; [natural history](https://pmc.ncbi.nlm.nih.gov/articles/PMC6753930/), [tadpole transport](https://pmc.ncbi.nlm.nih.gov/articles/PMC6647546/). Both dart frog cards distinguish general dendrobatid husbandry guidance from species-specific measurements.
- Existing three empty species cards filled in Polish, Russian and English via app.ai_species, using verified zoo, scientific and taxonomic sources and credited Commons photos; no existing fields overwritten.
