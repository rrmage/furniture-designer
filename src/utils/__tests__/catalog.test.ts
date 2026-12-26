import { describe, expect, it } from 'vitest';
import { translateCatalogItemName, translateCategory } from '../../i18n';
import { LOCALE_LIST } from '../../i18n/types';
import { FURNITURE_CATALOG } from '../catalog';
import { TEXTURES } from '../primitives';

describe('FURNITURE_CATALOG consistency and localization', () => {
  const allItems = FURNITURE_CATALOG.flatMap((category) => category.items);
  const textureNames = new Set(TEXTURES.map((t) => t.name));

  it('contains at least 80 distinct furniture, kitchen, bath, lighting, and decor items', () => {
    expect(FURNITURE_CATALOG.length).toBeGreaterThanOrEqual(9);
    expect(allItems.length).toBeGreaterThanOrEqual(80);
  });

  it('assigns unique types, names, valid dimensions, and valid materials to every item', () => {
    const types = new Set<string>();
    const names = new Set<string>();

    for (const item of allItems) {
      expect(item.type.trim().length).toBeGreaterThan(0);
      expect(item.name.trim().length).toBeGreaterThan(0);
      expect(types.has(item.type)).toBe(false);
      expect(names.has(item.name)).toBe(false);
      types.add(item.type);
      names.add(item.name);

      expect(item.width).toBeGreaterThan(0);
      expect(item.depth).toBeGreaterThan(0);
      expect(item.height).toBeGreaterThan(0);
      expect(item.price).toBeGreaterThanOrEqual(0);
      expect(item.color).toMatch(/^#[0-9a-fA-F]{6}$/);

      if (item.material) {
        expect(textureNames.has(item.material)).toBe(true);
      }
    }
  });

  it('translates all catalog categories and item names for every supported non-English locale', () => {
    const nonEnglishLocales = LOCALE_LIST.filter((loc) => loc.code !== 'en');
    const nonLatinLocales = new Set(['ru', 'uk', 'zh', 'ja']);

    for (const category of FURNITURE_CATALOG) {
      for (const locale of nonEnglishLocales) {
        const translatedCat = translateCategory(locale.code, category.category);
        expect(translatedCat.trim().length).toBeGreaterThan(0);
        if (nonLatinLocales.has(locale.code)) {
          expect(translatedCat).not.toBe(category.category);
        }

        for (const item of category.items) {
          const translatedItem = translateCatalogItemName(locale.code, item.name);
          expect(translatedItem.trim().length).toBeGreaterThan(0);
          if (nonLatinLocales.has(locale.code)) {
            expect(translatedItem).not.toBe(item.name);
          }
        }
      }
    }
  });
});
