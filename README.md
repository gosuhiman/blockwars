# Blockwars

Gra 3D w przeglądarce o ludziku z klocków, który walczy z potworami w pięciu światach. Wszystkie pomysły na grę pochodzą od młodego projektanta, a kod powstał w rozmowie z Claude Code.

**Zagraj w przeglądarce: https://jurek.win/**

*A small browser 3D game (three.js, no build step) about a blocky hero fighting monsters across five worlds. The in-game text is in Polish.*

## Jak uruchomić lokalnie

Gra to zwykłe pliki statyczne. Nie trzeba niczego instalować poza Node.js.

```
node server.js
```

Potem otwórz `http://localhost:8080`. Serwer działa tylko na tym komputerze (127.0.0.1).

Zamiast `server.js` można użyć dowolnego serwera plików statycznych. Otwarcie `index.html` prosto z dysku nie zadziała, bo przeglądarka nie wczyta wtedy modułów.

## Sterowanie

| Klawisz | Co robi |
| --- | --- |
| W A S D lub strzałki | ruch |
| 2 × szybko klawisz ruchu | szybszy bieg i pływanie |
| Spacja | skok, a w locie wznoszenie |
| T | wejście do domku, powrót do wioski |
| A / D / F / G w domku | teleport: pustynia / morze / dżungla / Świątynia Śmierci |
| prawy klawisz myszki | cios |
| lewy klawisz myszki | otwarcie skrzyni |
| Y | wypicie mikstury (latanie przez 10 sekund) |
| P | postawienie wieżyczki |
| O | postawienie lepszej wieżyczki |
| I | potwory nie mogą bić bohatera (drugie naciśnięcie wyłącza) |

## Światy

- **Wioska:** domki, przez które teleportujesz się do innych światów.
- **Pustynia:** kaktusy, które kłują (5 serc), i piramidy z przejściem do skrzyni.
- **Morze:** wyspy z palmami i woda, po której się pływa. Na jednej wysepce stoi skrzynia.
- **Dżungla:** gęsty las ze skrzynią ukrytą na kamiennej płycie. Jest tu obóz potworów (20 dużych, 30 bombowych, 40 latających i 50 zwykłych), które stoją, dopóki nie podejdziesz blisko. W środku obozu stoi namiot, a w nim leży klucz. Jest tu też czarny domek z kratami: z kluczem prowadzi do bossa. Obóz widać z daleka po złotym świetle, a czarny domek po czerwonym. Żółte strzałki na ziemi pokazują drogę do klucza, a potem do czarnego domku.
- **Świątynia Śmierci:** portale, z których co 20 sekund wychodzi potwór, a co minutę duży potwór. Przy każdym portalu stoi skrzynia.
- **Kraina Bossa:** skały i lawa. Mieszka tu tylko boss. Wejście jest przez czarny domek w dżungli.

## Potwory

Portale nie robią nowych potworów, kiedy na mapie jest ich już 10. Kiedy pokonasz wszystkie potwory w jednym świecie, po 10 sekundach przychodzą tam nowe.

| Potwór | Serca | Zabiera | Co umie |
| --- | --- | --- | --- |
| czarny | 5 | 2 | goni bohatera |
| duży niebieski z mieczem | 10 | 8 | jest wolniejszy, ale sięga dalej |
| fioletowy z miksturą | 5 | 2 | lata, a po pokonaniu zostawia miksturę |
| niebieski w podartym ubraniu | 5 | 2 | żyje w morzu, na lądzie traci 1 serce co 2 sekundy |
| w pomarańczowym ubraniu, z bombami | 5 | 2, bomba 3 | trzyma się z daleka i co 3 sekundy rzuca bombę, przed którą można uciec |
| boss z lawy | 200 | 19, nabój 5 | co 2 sekundy strzela nabojem z lawy; po pokonaniu już nie wraca |

## Bohater

- Ma 20 serc. Po 5 sekundach spokoju wracają 2 serca.
- Po naciśnięciu klawisza I żaden potwór nie może go bić (ani dotykiem, ani bombą, ani nabojem). Drugie naciśnięcie I to wyłącza. Kaktusy kłują zawsze.
- Kiedy straci wszystkie serca, wraca tam, gdzie był 3 minuty temu, i ma znowu pełne serca. Miecze i inne rzeczy zostają.
- Za pokonanego potwora dostaje 3 serca. Na mapach leżą też serduszka do zebrania.
- Każda skrzynia daje tarczę na 10 sekund i 2 super skoki. Po super skoku następny cios jest podwójny.
- Za 5 dużych i 20 małych potworów dostaje tarczę na 60 sekund.
- Łowy: za 2 duże albo 40 małych, albo 20 fioletowych, albo 20 bombowych potworów dostaje lepszą wieżyczkę. Jest złota, a jej strzał zabiera 5 serc. Stawia się ją klawiszem O. Lepsza wieżyczka znika po 5 minutach, a następną można postawić dopiero 2 minuty później.
- Za 1 dużego, 2 fioletowe albo 5 małych potworów dostaje 2 wieżyczki. Wieżyczka strzela co sekundę i zabiera 2 serca, a potwory mogą ją zniszczyć. Zwykła wieżyczka znika po 2 minutach. W Krainie Bossa wieżyczki nie znikają.

## Miecze

| Miecz | Gdzie | Zabiera |
| --- | --- | --- |
| pięść | od początku | 2 serca |
| miecz dżungli | dżungla | 3 serca, a w podskoku 10 |
| złoty | piramidy na pustyni | 4 serca |
| diamentowy | Świątynia Śmierci | 5 serc |
| szary z klejnotami | wysepka na morzu | 6 serc |

Lepszy miecz nie zamienia się na gorszy, a moc ciosu w podskoku z miecza dżungli zostaje na zawsze.

## Technikalia

- `index.html`: strona i napisy na ekranie.
- `src/`: cała gra, podzielona na pliki. `src/main.js` to start i główna pętla, `src/worlds/` to światy, a `src/monsters/` to potwory.
- `server.js`: mały serwer do podglądu, bez zależności.
- `tests/smoke.mjs`: test zasad gry bez przeglądarki, uruchamiany przez `node tests/smoke.mjs`.
- `.github/workflows/pages.yml`: publikacja na GitHub Pages po każdym wypchnięciu na `main`. Szczegóły są w [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
- `CLAUDE.md`: zasady pracy nad grą z Claude Code.
- `vendor/three.module.js`: [three.js](https://threejs.org/) w wersji 0.170.0 (licencja MIT).

Gra działa tylko w przeglądarce. Nie ma kont ani zapisów, a sama gra nie łączy się z siecią. Strona ma tylko licznik odwiedzin Cloudflare Web Analytics, który nie używa ciasteczek. Wszystkie modele są zbudowane z klocków w kodzie, a dźwięki powstają w Web Audio.
