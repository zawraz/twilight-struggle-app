import { describe, expect, it } from 'vitest'
import { CARDS } from '../lib/cards'
import { formatAverage } from '../lib/stats'
import { en } from './en'
import i18n, { LANGUAGE_STORAGE_KEY, loadLanguage } from '.'
import { pl } from './pl'

const PLURAL = /_(zero|one|two|few|many|other)$/

/** Every key, dotted, with plural forms folded into their base key. */
function keys(messages: object, prefix = ''): Set<string> {
  const out = new Set<string>()
  for (const [key, value] of Object.entries(messages)) {
    const path = `${prefix}${key.replace(PLURAL, '')}`
    if (typeof value === 'object' && value !== null) keys(value, `${path}.`).forEach((k) => out.add(k))
    else out.add(path)
  }
  return out
}

function fakeStorage(entries: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(entries))
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size
    },
  }
}

describe('messages', () => {
  it('has every Polish text in English and nothing English alone', () => {
    expect([...keys(en)].sort()).toEqual([...keys(pl)].sort())
  })
})

describe('Polish counts', () => {
  it.each([
    [0, '0 rzutów'],
    [1, '1 rzut'],
    [2, '2 rzuty'],
    [4, '4 rzuty'],
    [5, '5 rzutów'],
    [11, '11 rzutów'],
    [12, '12 rzutów'],
    [14, '14 rzutów'],
    [21, '21 rzutów'],
    [22, '22 rzuty'],
    [104, '104 rzuty'],
    [112, '112 rzutów'],
  ])('%i → %s', (count, text) => {
    expect(i18n.t('count.rolls', { count, lng: 'pl' })).toBe(text)
  })

  it.each([
    [0, '0 kart'],
    [1, '1 karta'],
    [2, '2 karty'],
    [5, '5 kart'],
    [12, '12 kart'],
    [22, '22 karty'],
  ])('%i → %s', (count, text) => {
    expect(i18n.t('count.cards', { count, lng: 'pl' })).toBe(text)
  })

  it('inflects each count nested in a sentence on its own', () => {
    expect(i18n.t('cards.drewReshuffled', { count: 1, back: 5, lng: 'pl' })).toBe(
      'Odrzucono 1 karta, przetasowano: wraca 5 kart',
    )
  })
})

describe('English counts', () => {
  it.each([
    [0, '0 cards'],
    [1, '1 card'],
    [2, '2 cards'],
  ])('%i → %s', (count, text) => {
    expect(i18n.t('count.cards', { count, lng: 'en' })).toBe(text)
  })

  it('names Ops as players do: 1 Op, 2 Ops', () => {
    expect(i18n.t('cards.ops', { count: 1, lng: 'en' })).toBe('1 Op')
    expect(i18n.t('cards.ops', { count: 3, lng: 'en' })).toBe('3 Ops')
    expect(i18n.t('cards.ops', { count: 3, lng: 'pl' })).toBe('3 PO')
  })
})

describe('loadLanguage', () => {
  it('keeps the language chosen before', () => {
    expect(loadLanguage(fakeStorage({ [LANGUAGE_STORAGE_KEY]: 'en' }), ['pl-PL'])).toBe('en')
    expect(loadLanguage(fakeStorage({ [LANGUAGE_STORAGE_KEY]: 'pl' }), ['en-US'])).toBe('pl')
  })

  it("follows the phone's language before any choice: Polish on a Polish phone, English elsewhere", () => {
    expect(loadLanguage(fakeStorage(), ['pl-PL'])).toBe('pl')
    expect(loadLanguage(fakeStorage(), ['en-GB', 'pl'])).toBe('pl')
    expect(loadLanguage(fakeStorage(), ['de-DE'])).toBe('en')
    expect(loadLanguage(fakeStorage({ [LANGUAGE_STORAGE_KEY]: 'fr' }), ['de-DE'])).toBe('en')
  })
})

describe('card names', () => {
  it('gives every card a name in both languages, none shared by two cards', () => {
    for (const lng of ['pl', 'en'] as const) {
      const names = CARDS.map((card) => card.names[lng])
      expect(names.every((name) => name.trim().length > 0)).toBe(true)
      expect(new Set(names).size).toBe(names.length)
    }
  })

  it('uses the names printed on the English cards', () => {
    const en = (stub: string) => CARDS.find((card) => card.stub === stub)!.names.en
    expect(en('romanian-abdication')).toBe('Romanian Abdication')
    expect(en('red-scare-purge')).toBe('Red Scare/Purge')
    expect(en('aldrich-ames-remix')).toBe('Aldrich Ames Remix')
  })
})

describe('formatAverage', () => {
  it('writes the decimal point as each language does', () => {
    expect(formatAverage(3.5, 'pl')).toBe('3,50')
    expect(formatAverage(3.5, 'en')).toBe('3.50')
  })
})
