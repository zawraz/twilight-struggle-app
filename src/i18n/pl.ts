// Every word the app shows or announces, in Polish: the terms of the Polish edition ("Zimna Wojna").
// Plural keys follow Intl.PluralRules for Polish: _one (1), _few (2–4, 22–24…), _many (0, 5–21…), _other (fractions).
// A count nested in a longer text goes through $t(count.cards, …), so it inflects with its number.

export const pl = {
  appTitle: 'Zimna Wojna',
  end: 'Zakończ grę',
  newGame: 'Nowa gra',
  confirmQuestion: 'Potwierdź?',
  undo: 'Cofnij',
  cancel: 'Anuluj',
  close: 'Zamknij',
  sides: { ussr: 'ZSRR', us: 'USA' },
  tabs: { log: 'Dziennik', cards: 'Karty' },

  count: {
    cards_one: '{{count}} karta',
    cards_few: '{{count}} karty',
    cards_many: '{{count}} kart',
    cards_other: '{{count}} karty',
    rolls_one: '{{count}} rzut',
    rolls_few: '{{count}} rzuty',
    rolls_many: '{{count}} rzutów',
    rolls_other: '{{count}} rzutu',
  },

  /** The language chips in the filter panel: each named in its own language. */
  language: {
    label: 'Język',
    pl: 'Polski',
    en: 'English',
    plShort: 'PL',
    enShort: 'EN',
  },

  cards: {
    turn: 'Tura',
    turnOf: 'Tura {{turn}} z 10',
    nextTurn: 'Następna tura',
    /** The next-turn button for a while after a new turn: a tap takes it back. */
    reshuffled: 'Przetasowano: wraca $t(count.cards, {"count": {{count}} })',
    deckRanOut: 'Talia wyczerpana, nie ma czego przetasować',
    deck: 'Talia',
    deckCount: 'Talia: $t(count.cards, {"count": {{count}} })',
    inHand: 'Na ręce',
    /** A card this player marked as held, with a long press; seen on this device only. */
    myHand: 'Na mojej ręce',
    /** A card this player marked as held by the other player, with a shorter hold; seen on this device only. */
    theirHand: 'Na ręce przeciwnika',
    /** Keyed by card number, quoted so the key types read them as text. */
    pickTitle: {
      '43': 'Negocjacje SALT: karta do ręki',
      '77': '„Nie pytajcie…”: odrzucone karty',
      '108': 'Teheran: odrzucone karty',
      '26': 'Utworzenie CIA: karty na ręce przeciwnika',
      '62': 'Samotny Strzelec: karty na ręce przeciwnika',
      '98': 'Aldrich Ames: karty na ręce przeciwnika',
    },
    picked: '{{count}} / {{max}}',
    ok: 'OK',
    pick: 'Wybierz: {{name}}',
    drewWithout: 'Odrzucono $t(count.cards, {"count": {{count}} }), dobrano bez tasowania',
    drewReshuffled:
      'Odrzucono $t(count.cards, {"count": {{count}} }), przetasowano: wraca $t(count.cards, {"count": {{back}} })',
    tehran: 'Teheran: odrzucono $t(count.cards, {"count": {{count}} })',
    tehranReshuffled:
      'Przetasowano: wraca $t(count.cards, {"count": {{back}} }). Teheran: odrzucono $t(count.cards, {"count": {{count}} })',
    toHand: 'Do ręki: {{name}}',
    nothingTaken: 'Negocjacje SALT: bez karty',
    seenInHand: 'Na ręce przeciwnika: $t(count.cards, {"count": {{count}} })',
    states: { available: 'Dostępne', in_play: 'W grze', discarded: 'Odrzucone', removed: 'Usunięte' },
    withShuttle: 'z kartą w grze',
    state: { available: 'dostępna', in_play: 'w grze', discarded: 'odrzucona', removed: 'usunięta' },
    counts: 'Stan kart',
    countFor: '{{state}}: ZSRR {{ussr}}, USA {{us}}, neutralne {{neutral}}',
    withInPlay: '{{count}}; w grze: Dyplomacja Wahadłowa',
    sides: { ussr: 'ZSRR', us: 'USA', neutral: 'N' },
    phases: { early: 'Początek', mid: 'Apogeum', late: 'Schyłek' },
    filters: 'Filtry',
    showHand: 'Pokaż karty na ręce',
    sections: {
      filters: 'Filtry',
      view: 'Widok',
      settings: 'Ustawienia',
    },
    filterGroups: {
      player: 'Strona',
      phase: 'Faza',
      state: 'Stan',
      order: 'Układ',
      screen: 'Ekran',
      swipe: 'Gest',
      look: 'Karty',
      hold: 'Ręka',
      sound: 'Dźwięk',
    },
    clearFilters: 'Wyczyść',
    playedLast: 'Zagrane na dół',
    /** The order chip's visible label: its arrow says which way. */
    playedLastShort: 'Zagrane',
    singleScreen: 'Jeden ekran',
    multiScreen: 'Dwa ekrany',
    /** The screen chips' visible labels: their icons show the footer or its absence. */
    singleScreenShort: 'Jeden',
    multiScreenShort: 'Dwa',
    swipeCards: 'Przesunięcie zmienia kartę',
    swipeScreens: 'Przesunięcie zmienia ekran',
    /** The swipe chips' visible labels: what a sideways swipe moves. */
    swipeCardsShort: 'Karty',
    swipeScreensShort: 'Ekrany',
    shortHoldTheirs: 'Krótkie przytrzymanie: na ręce przeciwnika',
    shortHoldMine: 'Krótkie przytrzymanie: na mojej ręce',
    /** The hold chips' visible labels: whose hand a short hold marks a card as in. */
    shortHoldTheirsShort: 'Przeciwnik',
    shortHoldMineShort: 'Moja',
    dimPlayed: 'Przyciemnij zagrane',
    /** The dimming chip's visible label. */
    dimPlayedShort: 'Przyciemnij',
    sound: 'Dźwięk przy zagraniu karty i rzucie, na obu telefonach',
    /** The sound chip's visible label: what makes a sound. */
    soundShort: 'Karty i rzuty',
    /** The footer tabs of the two-screen mode, each showing one half of the list; not shown, the tabs carry icons. */
    piles: { available: 'Dostępne / W grze', played: 'Odrzucone / Usunięte' },
    /** Swiping between the screens, the hand is a third one, after both halves of the list. */
    handScreen: 'Karty na ręce',
    list: 'Karty',
    noMatches: 'Brak kart',
    /** A scoring card's ops column. */
    scoring: '–',
    scoringCard: 'karta punktacji',
    ops: '{{count}} PO',
    important: 'Ważna',
    permanent: 'Usuwana po zagraniu zdarzenia',
    discard: 'Odrzuć: {{name}}',
    remove: 'Usuń: {{name}}',
    putInPlay: 'Zagraj zdarzenie, zostaje w grze: {{name}}',
    restore: 'Przywróć: {{name}}',
    restoreLabel: 'Przywróć',
    changed: '{{name}}: {{state}}',
    /** The header strip with the last card played, from either phone. */
    lastAction: 'Ostatni ruch',
    noLastAction: 'Brak',
    /** The moves before the last one, shown when the strip is tapped open. */
    earlierMoves: 'Wcześniejsze ruchy',
    undoLast: 'Cofnij: {{what}}',
  },

  /** New Game's question: a game on this phone alone, or the one both phones share. */
  newGameDialog: {
    title: 'Nowa gra',
    offline: 'Offline',
    offlineHint: 'Gra tylko na tym telefonie',
    online: 'Online',
    onlineHint: 'Otwiera nowy pokój wspólny dla obu telefonów, z kodem do pokazania drugiemu graczowi.',
    promo: '+ Pakt Bagdadzki i Stan Wojenny',
    start: 'Rozpocznij',
    cancel: 'Anuluj',
  },

  /** The people icon: this phone's sync, and the way into the online game. */
  sync: {
    open: 'Gra online',
    title: 'Gra online',
    close: 'Zamknij',
    online: 'Ten telefon: online',
    offline: 'Ten telefon: offline',
    roomCode: 'Kod pokoju',
    opening: 'Otwieranie pokoju…',
    connected: 'Połączono',
    disconnected: 'Brak połączenia: zmiany zostaną wysłane po powrocie. Możesz też wyjść i grać dalej offline.',
    loading: 'Wczytywanie gry, zmiany na razie zablokowane',
    missing: 'Tego pokoju już nie ma. Wyjdź z niego i zacznij nową grę online.',
    leave: 'Wyjdź i graj offline',
    left: 'Pokój opuszczony: grasz offline',
    codeLabel: 'Dołącz do pokoju',
    codeHint: 'Wpisz czteroznakowy kod z telefonu drugiego gracza. Własny pokój otworzysz przez Nowa gra → Online.',
    badCode: 'To nie jest kod pokoju: kody mają wielkie litery, cyfry 2–9 i # @ & + = ? ! %',
    checking: 'Szukanie pokoju…',
    none: 'Nie ma pokoju {{code}}. Sprawdź kod z drugim graczem.',
    /** An ended online game can't be joined: there is nothing left to play. */
    ended: 'Gra w tym pokoju jest zakończona (tura {{turn}}). Nową zaczniesz przez Nowa gra → Online.',
    unreachable: 'Brak połączenia z serwerem',
    found: 'Gra online: tura {{turn}}, ostatnia zmiana {{ago}}',
    agoNow: 'przed chwilą',
    agoMinutes: '{{count}} min temu',
    agoHours: '{{count}} godz. temu',
    join: 'Dołącz',
    joinWarning: 'Gra na tym telefonie zostanie zastąpiona i nie da się jej odzyskać.',
    joined: 'Dołączono do pokoju {{code}}',
    opened: 'Pokój {{code}} otwarty: pokaż kod drugiemu graczowi',
  },

  fourOps: {
    title: 'Karty 4 PO',
    add: 'Dodaj kartę 4 PO: {{side}}',
    remove: 'Odejmij kartę 4 PO: {{side}}',
    count: 'Zagrane karty 4 PO: {{side}}',
    whoPlayed: 'Kto zagrał kartę 4 PO?',
    playedBy: '{{text}} ({{side}})',
  },

  /** A roll-tracking section; each label that names a side takes it as {{side}}. */
  success: {
    title: 'Rzuty na sukces',
    /** The one wheel both players submit from. */
    wheel: 'Rzut na sukces',
    submit: 'Potwierdź rzut na sukces: {{side}}',
    log: 'Ostatnie rzuty na sukces: {{side}}',
    result: 'Suma',
    resultFor: 'Suma: {{side}}',
  },

  /** The popups behind the (i) by each roll section's title. */
  successInfo: {
    open: 'Jak działają rzuty na sukces?',
    title: 'Rzuty na sukces',
    how: 'Udany rzut: + liczba ścianek, które dałyby porażkę. Nieudany: − liczba ścianek, które dałyby sukces.',
    example: 'Wyścig kosmiczny (1–4): sukces +2, porażka −4.',
    why: 'Każdy rzut jest wart średnio 0. Suma na koniec gry pokazuje, kto miał więcej szczęścia: plus to fart, minus to pech.',
  },

  diceInfo: {
    open: 'Do czego służą zwykłe rzuty?',
    title: 'Zwykłe rzuty',
    how: 'Zapisuj tu zwykłe rzuty kością, głównie przy zamachach stanu i wywieraniu presji.',
    why: 'Na koniec gry pokazuje średnią rzutów każdej strony. Oczekiwana średnia to 3,5: więcej to fart, mniej to pech.',
  },

  dice: {
    title: 'Zwykłe rzuty',
    wheel: 'Rzut kością',
    submit: 'Potwierdź rzut kością: {{side}}',
    log: 'Ostatnie rzuty kością: {{side}}',
    result: 'Średnia',
    resultFor: 'Średnia: {{side}}',
  },

  /** Realignment odds: the footer bar and the sheet it slides up. */
  pressure: {
    title: 'Wywieranie presji',
    bonus: 'Modyfikator: {{bonus}}',
    bonusLabel: 'Modyfikator',
    ops: '{{count}} PO',
    successes: 'Sukcesy',
    /** "58 %": a whole percent, spaced as Polish writes it. */
    percent: '{{value}} %',
  },

  lastRolls: 'Ostatnie 3 rzuty:',
  noRolls: 'Brak rzutów',
  added: 'Dodano {{value}}',
  tour: {
    open: 'Przewodnik',
    title: 'Przewodnik',
    exit: 'Zakończ przewodnik',
    next: 'Dalej',
    finish: 'Koniec',
    retry: 'Nie tym razem: spróbuj jeszcze raz.',
    hints: {
      tooShort: 'Za krótko: karta została oznaczona jako karta przeciwnika. Trzymaj, aż dłoń zrobi się szara.',
    },
    progress: '{{section}} / {{total}} · {{title}}',
    sections: {
      start: 'Początek gry',
      cards: 'Zakładka Karty',
      roll: 'Rzut na sukces',
      hands: 'Tura 3: karty na rękach',
      end: 'Koniec gry',
      online: 'Gra online',
    },
    steps: {
      welcome:
        'Ten przewodnik rozegra z Tobą krótką partię, krok po kroku. Twoja gra zostaje odłożona i wróci taka, jaka była, gdy przewodnik się skończy.',
      startNew: 'Zacznij grę: dotknij zielonego przycisku Nowa gra.',
      pickOffline: 'Wybierz Offline: gra jest tylko na tym telefonie. Gra online będzie na końcu.',
      turnDeck:
        'Tura i talia: karty, które zostały do dobrania po rozdaniu obu rąk. Strzałka po prawej zaczyna następną turę.',
      openSettings: 'Dotknij suwaków, żeby otworzyć ustawienia.',
      closeSettings:
        'Tu filtrujesz listę według strony, okresu i stanu, wybierasz jej układ i język. Dotknij suwaków jeszcze raz, żeby je zamknąć.',
      counts: 'Ile kart jest dostępnych, odrzuconych i usuniętych: ZSRR na czerwono, USA na niebiesko, neutralne na końcu.',
      tapCard: 'Tura 1 zaczyna się od nagłówków. ZSRR zagrywa w nagłówku kartę {{card}}: dotknij jej.',
      discardCard: 'Dotknij złotego przycisku: karta trafia na stos kart odrzuconych.',
      swipeRemove:
        'USA zagrywa w nagłówku kartę {{card}}. Jej wydarzenie ma gwiazdkę, więc karta odpada z gry: przesuń ją w prawo, żeby ją usunąć.',
      swipeFour: 'Runda akcji 1: ZSRR zagrywa kartę {{card}} dla PO. Przesuń ją w lewo, żeby ją odrzucić.',
      whoPlayed: 'To karta za 4 PO, więc aplikacja pyta, kto ją zagrał, do licznika w Dzienniku. Dotknij ZSRR.',
      swipeMistake: 'Teraz USA zagrywa kartę {{card}}: przesuń ją w lewo.',
      undo: 'Powiedzmy, że to nie ta karta. Dotknij Cofnij: dwa ostatnie ruchy da się cofnąć.',
      earlierClose: 'Pod ostatnim ruchem są ruchy przed nim, od najnowszego, żeby obaj gracze mogli sprawdzić, co wpisano. Dotknij ostatniego ruchu, żeby je schować.',
      earlierOpen: 'Dotknij go jeszcze raz, żeby je pokazać.',
      footerPlayed: 'Lista jest podzielona na dwa ekrany. Dotknij prawej zakładki, żeby zobaczyć karty odrzucone i usunięte.',
      footerBack: 'Dotknij lewej zakładki, żeby wrócić do kart dostępnych.',
      arabIsraeliWar: 'Runda akcji 2: ZSRR zagrywa kartę {{card}} jako wydarzenie. Nie ma gwiazdki, więc karta trafia na stos kart odrzuconych: przesuń ją w lewo.',
      logTab: '{{card}} wymaga rzutu kością, który zapisuje się w Dzienniku: dotknij go.',
      spin: '{{card}} udaje się na 4–6, minus 1, bo USA kontroluje Izrael: czyli na 5–6. ZSRR wyrzucił 6. Cztery ścianki dałyby porażkę, więc sukces jest wart +4. Przekręć koło na +4.',
      confirmRoll: 'Zapisz go dla ZSRR: dotknij czerwonego znacznika.',
      rollSum:
        'Gdyby rzut się nie udał, wpisalibyście −2: minus jeden za każdą ściankę, która dałaby sukces. Liczone w ten sposób rzuty wychodzą w ciągu gry średnio na 0, więc suma każdej strony pokazuje, ile miała szczęścia. Sumy są ukryte do końca gry.',
      fourOps: 'Karty za 4 PO zagrane przez każdą ze stron. ZSRR ma 1, za kartę {{card}}: policzyła się sama. + i − poprawiają licznik ręcznie.',
      openSheet: 'Planujesz wywieranie presji? Dotknij Wywieranie presji.',
      sheetSwipe:
        'Szanse na usunięcie co najmniej tylu wpływów, według PO karty. Każda zakładka to łączny modyfikator: przesuń tabelę w lewo, żeby zobaczyć następną.',
      sheetClose: 'Przeciągnij arkusz w dół, żeby go zamknąć.',
      turnTwo:
        'Przewijamy do końca tury 2: zagrano 28 z 38 kart Początku wojny, więc zostaje 10: 8 w talii i po jednej karcie, którą zachował każdy z graczy. Aplikacja liczy karty faktycznie zagrane w każdej turze, więc wie, ile kart rozdaje się na początku następnej.',
      nextTurn: 'Dotknij strzałki, żeby zacząć turę 3.',
      reshuffled:
        '10 kart to za mało, żeby rozdać 16, więc stos kart odrzuconych przetasowano w nową talię. 10 kart, które zostały, rozdano wcześniej: każda ma złotą dłoń, bo jest na ręce jednego z graczy.',
      openHand: 'Przycisk z dłonią obok zakładek zapalił się, bo o niektórych kartach wiadomo już, że są na ręce. Dotknij go, żeby zobaczyć tylko te karty.',
      markTheirs:
        'Weźmy kartę {{card}}: złota dłoń mówi, że jest na ręce, a zachował ją ZSRR. Krótkie przytrzymanie, około pół sekundy, oznacza kartę jako kartę na ręce przeciwnika w ten sam sposób.',
      markMine: 'Teraz Twoja karta: {{card}} jest na Twojej ręce. Przytrzymaj ją ponad półtorej sekundy, aż dłoń zrobi się szara, i puść: zostanie oznaczona jako Twoja.',
      playCia: 'Zagraj kartę {{card}} jako wydarzenie: przesuń ją w prawo.',
      tickReveal: 'ZSRR pokazuje Ci swoją rękę. Lista podaje tylko karty, o których jeszcze nie wiadomo, że są na ręce. Zaznacz kartę {{card}}.',
      revealOk: 'Dotknij OK.',
      revealed: 'Karta {{card}} też ma teraz dłoń. Karta zachowuje dłoń, aż zostanie zagrana.',
      lastTurn: 'Przewijamy do końca tury 10, ze wszystkimi rzutami z gry w Dzienniku. Czas ją zakończyć.',
      endGame: 'Dotknij Zakończ grę, a potem jeszcze raz, żeby potwierdzić.',
      results: 'Sumy obu stron są odkryte: ZSRR {{ussr}}, USA {{us}}. Plus to szczęście, minus to pech.',
      houseRule:
        'Możecie użyć ich w zasadzie domowej, ustalonej przed grą: na przykład strona, która miała mniej szczęścia, dostaje 1 dodatkowy PZ za każde 5 punktów różnicy między sumami.',
      onlineNew: 'Na koniec gra na dwóch telefonach. Dotknij Nowa gra.',
      onlinePick: 'Wybierz Online: otwiera pokój wspólny dla obu telefonów.',
      onlineDot:
        'Pokój jest otwarty: zielona kropka mówi, że ten telefon jest w nim i ma połączenie. (W przewodniku nic nie trafia na serwer.)',
      openPanel: 'Dotknij przycisku z ludźmi.',
      panelCode: 'Przeczytaj ten kod drugiemu graczowi: wpisze go w tym samym panelu na swoim telefonie.',
      join: 'Teraz ten telefon gra za drugi. Tam ten sam panel przyjmuje kod: tu jest już wpisany, a pokój znaleziony. Dotknij Dołącz, a potem jeszcze raz, żeby potwierdzić: gra na tym telefonie zostanie zastąpiona.',
      finish: 'To wszystko! Oba telefony mają teraz jedną wspólną grę i każdy ruch widać na obu. Tylko dłonie zaznaczone przez Ciebie zostają na Twoim telefonie: drugi gracz ich nie widzi. Dotknij Koniec, żeby wrócić do swojej gry.',
    },
  },
}

export type Messages = typeof pl
