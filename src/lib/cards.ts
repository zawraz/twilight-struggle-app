// Every card on the Polish checklist ("Zimna Wojna", 3rd edition), in its order, with its name on the
// English (GMT Deluxe) and the Polish cards. The China Card never enters the deck, so it is not here.

import { currentLanguage, type Language } from '../i18n'

export type Phase = 'early' | 'mid' | 'late'
export type CardSide = 'ussr' | 'us' | 'neutral'

export interface Card {
  /** Official GMT card number. */
  id: number
  /** Position on the checklist: the list's default order. */
  order: number
  /** Official English name in kebab-case. */
  stub: string
  /** Bold on the checklist. */
  important: boolean
  /** The name printed on the card: English as on the GMT card, Polish as on the checklist; without the asterisk. */
  names: Record<Language, string>
  /** Ops value; 0 for scoring cards. */
  value: number
  phase: Phase
  player: CardSide
  /** Asterisk on the checklist: removed from the game once played as an event. */
  isPermanent: boolean
}

export const PHASES: readonly Phase[] = ['early', 'mid', 'late']
export const CARD_SIDES: readonly CardSide[] = ['ussr', 'us', 'neutral']

/** The turn each phase's cards join the draw deck. */
export const PHASE_START: Record<Phase, number> = { early: 1, mid: 4, late: 8 }

const R = 'ussr'
const U = 'us'
const N = 'neutral'

// [id, stub, English name, Polish name, side, value, asterisk, bold] — one row per checklist line.
type Row = [number, string, string, string, CardSide, number, boolean, boolean]

const EARLY: Row[] = [
  [3, 'middle-east-scoring', 'Middle East Scoring', 'Kulminacja napięć na Bliskim Wschodzie', N, 0, false, false],
  [1, 'asia-scoring', 'Asia Scoring', 'Kulminacja napięć w Azji', N, 0, false, false],
  [2, 'europe-scoring', 'Europe Scoring', 'Kulminacja napięć w Europie', N, 0, false, false],
  [10, 'blockade', 'Blockade', 'Blokada', R, 1, true, true],
  [19, 'truman-doctrine', 'Truman Doctrine', 'Doktryna Trumana', U, 1, true, false],
  [32, 'un-intervention', 'UN Intervention', 'Interwencja ONZ', N, 1, false, false],
  [12, 'romanian-abdication', 'Romanian Abdication', 'Michał I Rumuński Abdykuje', R, 1, true, false],
  [15, 'nasser', 'Nasser', 'Nasser', R, 1, true, false],
  // Not in the GMT 1–110 numbering: numbered after it.
  [111, 'baghdad-pact', 'Baghdad Pact', 'Pakt Bagdadzki', U, 1, true, false],
  [18, 'captured-nazi-scientist', 'Captured Nazi Scientist', 'Schwytanie nazistowskich naukowców', N, 1, true, false],
  [26, 'cia-created', 'CIA Created', 'Utworzenie CIA', U, 1, true, true],
  [30, 'decolonization', 'Decolonization', 'Dekolonizacja', R, 2, false, false],
  [8, 'fidel', 'Fidel', 'Fidel', R, 2, true, false],
  [20, 'olympic-games', 'Olympic Games', 'Igrzyska Olimpijskie', N, 2, false, false],
  [22, 'independent-reds', 'Independent Reds', 'Niezależni Komuniści', U, 2, true, false],
  [105, 'special-relationship', 'Special Relationship', 'Niezwykłe relacje', U, 2, false, false],
  [9, 'vietnam-revolts', 'Vietnam Revolts', 'Rewolty w Wietnamie', R, 2, true, false],
  [35, 'formosan-resolution', 'Formosan Resolution', 'Rezolucja w sprawie obrony Tajwanu', U, 2, true, false],
  [104, 'the-cambridge-five', 'The Cambridge Five', 'Siatka szpiegowska z Cambridge', R, 2, false, false],
  [24, 'indo-pakistani-war', 'Indo-Pakistani War', 'Wojna Indyjsko-Pakistańska', N, 2, false, false],
  [13, 'arab-israeli-war', 'Arab-Israeli War', 'Wojna Izraelsko-Arabska', R, 2, false, false],
  [11, 'korean-war', 'Korean War', 'Wojna w Korei', R, 2, true, false],
  [103, 'defectors', 'Defectors', 'Zdrajcy', U, 2, false, false],
  [17, 'de-gaulle-leads-france', 'De Gaulle Leads France', 'De Gaulle dochodzi do władzy we Francji', R, 3, true, false],
  [33, 'de-stalinization', 'De-Stalinization', 'Destalinizacja', R, 3, true, false],
  [25, 'containment', 'Containment', 'Doktryna Powstrzymywania', U, 3, true, false],
  [4, 'duck-and-cover', 'Duck and Cover', 'Kampania „Duck and Cover”', U, 3, false, true],
  [28, 'suez-crisis', 'Suez Crisis', 'Kryzys Sueski', R, 3, true, false],
  [29, 'east-european-unrest', 'East European Unrest', 'Niepokoje w Europie Wschodniej', U, 3, false, false],
  [106, 'norad', 'NORAD', 'NORAD', U, 3, true, false],
  [5, 'five-year-plan', 'Five Year Plan', 'Plan Pięcioletni', U, 3, false, true],
  [14, 'comecon', 'COMECON', 'RWPG', R, 3, true, false],
  [7, 'socialist-governments', 'Socialist Governments', 'Rządy Socjalistów', R, 3, false, false],
  [16, 'warsaw-pact-formed', 'Warsaw Pact Formed', 'Utworzenie Układu Warszawskiego', R, 3, true, false],
  [31, 'red-scare-purge', 'Red Scare/Purge', 'Czerwona panika/Czystki', N, 4, false, false],
  [21, 'nato', 'NATO', 'NATO', U, 4, true, false],
  [23, 'marshall-plan', 'Marshall Plan', 'Plan Marshalla', U, 4, true, false],
  [27, 'us-japan-mutual-defense-pact', 'US/Japan Mutual Defense Pact', 'Traktat o bezpieczeństwie USA i Japonii', U, 4, true, false],
  [34, 'nuclear-test-ban', 'Nuclear Test Ban', 'Zakaz prób jądrowych', N, 4, false, false],
]

const MID: Row[] = [
  [79, 'africa-scoring', 'Africa Scoring', 'Kulminacja napięć w Afryce', N, 0, false, false],
  [81, 'south-america-scoring', 'South America Scoring', 'Kulminacja napięć w Ameryce Południowej', N, 0, false, false],
  [37, 'central-america-scoring', 'Central America Scoring', 'Kulminacja napięć w Ameryce Środkowej', N, 0, false, false],
  [38, 'southeast-asia-scoring', 'Southeast Asia Scoring', 'Kulminacja napięć w Azji Płd.-Wsch.', N, 0, true, false],
  [54, 'allende', 'Allende', 'Allende', R, 1, true, false],
  [70, 'oas-founded', 'OAS Founded', 'Powołanie OPA', U, 1, true, false],
  [48, 'kitchen-debates', 'Kitchen Debates', 'Rozmowy kuchenne', U, 1, true, false],
  [45, 'summit', 'Summit', 'Rozmowy na Szczycie', N, 1, false, false],
  [72, 'sadat-expels-soviets', 'Sadat Expels Soviets', 'Sadat wyrzuca Sowietów', U, 1, true, false],
  [62, 'lone-gunman', 'Lone Gunman', 'Samotny Strzelec', R, 1, true, true],
  [64, 'panama-canal-returned', 'Panama Canal Returned', 'Zwrot Kanału Panamskiego', U, 1, true, false],
  [41, 'nuclear-subs', 'Nuclear Subs', 'Atomowe łodzie podwodne', U, 2, true, false],
  [74, 'the-voice-of-america', 'The Voice of America', 'Głos Ameryki', U, 2, false, false],
  [68, 'john-paul-ii-elected-pope', 'John Paul II Elected Pope', 'Jan Paweł II wybrany Papieżem', U, 2, true, false],
  [47, 'junta', 'Junta', 'Junta', N, 2, false, false],
  [108, 'our-man-in-tehran', 'Our Man in Tehran', 'Nasz człowiek w Teheranie', U, 2, true, false],
  [53, 'south-african-unrest', 'South African Unrest', 'Niepokoje w Afryce Południowej', R, 2, false, false],
  [65, 'camp-david-accords', 'Camp David Accords', 'Porozumienie Camp David', U, 2, true, false],
  [63, 'colonial-rear-guards', 'Colonial Rear Guards', 'Ruchy Antykolonialne', U, 2, false, false],
  [66, 'puppet-governments', 'Puppet Governments', 'Rządy Marionetkowe', U, 2, true, false],
  [67, 'grain-sales-to-soviets', 'Grain Sales to Soviets', 'Sprzedaż Zboża Sowietom', U, 2, false, true],
  [69, 'latin-american-death-squads', 'Latin American Death Squads', 'Szwadrony Śmierci w Ameryce Łacińskiej', N, 2, false, false],
  [75, 'liberation-theology', 'Liberation Theology', 'Teologia Wyzwolenia', R, 2, false, false],
  [52, 'portuguese-empire-crumbles', 'Portuguese Empire Crumbles', 'Upadek Imperium Portugalskiego', R, 2, true, false],
  [55, 'willy-brandt', 'Willy Brandt', 'Willy Brandt', R, 2, true, false],
  [71, 'nixon-plays-the-china-card', 'Nixon Plays the China Card', 'Wizyta Nixona w Chinach', U, 2, true, false],
  [49, 'missile-envy', 'Missile Envy', 'Zazdrość o rakiety „Missile Envy”', N, 2, false, true],
  [46, 'how-i-learned-to-stop-worrying', '"How I Learned to Stop Worrying"', '„Jak przestałem się martwić…”', N, 2, true, false],
  [80, 'one-small-step', '"One Small Step"', '„Jeden mały krok…”', N, 2, false, false],
  [42, 'quagmire', 'Quagmire', 'Bagno', R, 3, true, false],
  [107, 'che', 'Che', 'Che', R, 3, false, false],
  [51, 'brezhnev-doctrine', 'Brezhnev Doctrine', 'Doktryna Breżniewa', R, 3, true, false],
  [73, 'shuttle-diplomacy', 'Shuttle Diplomacy', 'Dyplomacja Wahadłowa', U, 3, false, false],
  [60, 'u2-incident', 'U2 Incident', 'Incydent z U2', R, 3, true, false],
  [76, 'ussuri-river-skirmish', 'Ussuri River Skirmish', 'Konflikt nad Ussuri', U, 3, true, false],
  [36, 'brush-war', 'Brush War', 'Konflikt zbrojny', N, 3, false, false],
  [40, 'cuban-missile-crisis', 'Cuban Missile Crisis', 'Kryzys kubański', N, 3, true, false],
  [43, 'salt-negotiations', 'SALT Negotiations', 'Negocjacje SALT', N, 3, true, false],
  [44, 'bear-trap', 'Bear Trap', 'Niedźwiedź w Potrzasku', U, 3, true, false],
  [61, 'opec', 'OPEC', 'OPEC', R, 3, false, false],
  [58, 'cultural-revolution', 'Cultural Revolution', 'Rewolucja Kulturalna', R, 3, true, false],
  [78, 'alliance-for-progress', 'Alliance for Progress', 'Sojusz dla postępu', U, 3, true, false],
  [39, 'arms-race', 'Arms Race', 'Wyścig zbrojeń', N, 3, false, false],
  [77, 'ask-not-what-your-country-can-do-for-you', '"Ask Not What Your Country Can Do For You"', '„Nie pytajcie co wasz kraj może zrobić dla was…”', U, 3, true, false],
  [59, 'flower-power', 'Flower Power', 'Dzieci Kwiaty', R, 4, true, false],
  [50, 'we-will-bury-you', 'We Will Bury You', 'Pogrzebiemy Was', R, 4, true, true],
  [56, 'muslim-revolution', 'Muslim Revolution', 'Rewolucja Muzułmańska', R, 4, false, false],
  [57, 'abm-treaty', 'ABM Treaty', 'Traktat ABM', N, 4, false, false],
]

const LATE: Row[] = [
  [93, 'iran-contra-scandal', 'Iran-Contra Scandal', 'Afera Iran-Contras', R, 2, true, false],
  [85, 'star-wars', 'Star Wars', 'Gwiezdne Wojny', U, 2, true, true],
  [109, 'yuri-and-samantha', 'Yuri and Samantha', 'Jurij i Samantha', R, 2, true, false],
  [95, 'latin-american-debt-crisis', 'Latin American Debt Crisis', 'Kryzys kredytowy w Ameryce Łacińskiej', R, 2, false, false],
  [91, 'ortega-elected-in-nicaragua', 'Ortega Elected in Nicaragua', 'Ortega wybrany w Nikaragui', R, 2, true, true],
  [84, 'reagan-bombs-libya', 'Reagan Bombs Libya', 'Reagan Bombarduje Libię', U, 2, true, false],
  [101, 'solidarity', 'Solidarity', 'Solidarność', U, 2, true, false],
  // Not in the GMT 1–110 numbering: numbered after it.
  [112, 'martial-law', 'Martial Law', 'Stan Wojenny', R, 2, true, false],
  [92, 'terrorism', 'Terrorism', 'Terroryzm', N, 2, false, true],
  [102, 'iran-iraq-war', 'Iran-Iraq War', 'Wojna Iracko-Irańska', N, 2, true, false],
  [88, 'marine-barracks-bombing', 'Marine Barracks Bombing', 'Zamach bombowy na koszary Marines', R, 2, true, false],
  [98, 'aldrich-ames-remix', 'Aldrich Ames Remix', 'Aldrich Ames', R, 3, true, true],
  [82, 'iranian-hostage-crisis', 'Iranian Hostage Crisis', 'Atak na ambasadę w Teheranie', R, 3, true, false],
  [94, 'chernobyl', 'Chernobyl', 'Czarnobyl', U, 3, true, false],
  [97, 'an-evil-empire', 'An Evil Empire', 'Imperium Zła', U, 3, true, false],
  [87, 'the-reformer', 'The Reformer', 'Reformator', R, 3, true, false],
  [86, 'north-sea-oil', 'North Sea Oil', 'Ropa na Morzu Północnym', U, 3, true, false],
  [99, 'pershing-ii-deployed', 'Pershing II Deployed', 'Rozmieszczenie rakiet Pershing II', R, 3, true, false],
  [110, 'awacs-sale-to-saudis', 'AWACS Sale to Saudis', 'Sprzedaż AWACS Saudyjczykom', U, 3, true, false],
  [83, 'the-iron-lady', 'The Iron Lady', 'Żelazna Dama', U, 3, true, false],
  [96, 'tear-down-this-wall', '"Tear Down this Wall"', '„Zburzcie ten mur”', U, 3, true, true],
  [100, 'wargames', 'Wargames', 'Gry Wojenne', N, 4, true, true],
  [90, 'glasnost', 'Glasnost', 'Głasnost', R, 4, true, false],
  [89, 'soviets-shoot-down-kal-007', 'Soviets Shoot Down KAL-007', 'Sowieci strącają KAL-007', U, 4, true, true],
]

export const CARDS: readonly Card[] = (
  [
    ['early', EARLY],
    ['mid', MID],
    ['late', LATE],
  ] as const
).flatMap(([phase, rows]) => rows.map((row) => ({ phase, row })))
  .map(({ phase, row: [id, stub, en, pl, player, value, isPermanent, important] }, index) => ({
    id,
    order: index + 1,
    stub,
    important,
    names: { en, pl },
    value,
    phase,
    player,
    isPermanent,
  }))

/** The promo cards, Baghdad Pact and Martial Law: a game played without them leaves them out of the deck. */
export const PROMO_CARDS: readonly number[] = [111, 112]
export const isPromo = (id: number): boolean => PROMO_CARDS.includes(id)

/** Whether a phase's cards have joined the deck by this turn. */
export const phaseStarted = (phase: Phase, turn: number) => turn >= PHASE_START[phase]

/** A card's name in the app's language, or in the one given. */
export const cardName = (card: Card, language: Language = currentLanguage()) => card.names[language]

/** A card's name by its number; empty for a number no card has. */
export const cardNameById = (id: number, language: Language = currentLanguage()) => {
  const card = CARDS.find((c) => c.id === id)
  return card ? cardName(card, language) : ''
}
