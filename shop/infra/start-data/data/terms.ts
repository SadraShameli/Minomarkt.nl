import { TermKind } from '@minomarkt/shared/values/catalogue';

import type { PhotoKey } from './photos.ts';

export type Term = {
    key: string;
    kind: TermKind;
    name: string;
    address: string;
    description: string;
    drawing: PhotoKey | null;
    position: number;
};

const termList = [
    { key: 'gluten', kind: TermKind.Allergen, name: 'Gluten', address: 'gluten', description: 'Zit in tarwe, rogge, gerst en haver.', drawing: 'kenmerk-gluten', position: 1 },
    { key: 'melk', kind: TermKind.Allergen, name: 'Melk', address: 'melk', description: 'Zit in kaas, yoghurt en room.', drawing: 'kenmerk-melk', position: 2 },
    { key: 'ei', kind: TermKind.Allergen, name: 'Ei', address: 'ei', description: 'Zit in mayonaise en sommige soorten deeg.', drawing: 'kenmerk-ei', position: 3 },
    { key: 'noten', kind: TermKind.Allergen, name: 'Noten', address: 'noten', description: 'Zoals walnoot, amandel en pistache.', drawing: null, position: 4 },
    { key: 'sesam', kind: TermKind.Allergen, name: 'Sesamzaad', address: 'sesamzaad', description: 'Zit op broodjes en in tahin.', drawing: null, position: 5 },
    { key: 'soja', kind: TermKind.Allergen, name: 'Soja', address: 'soja', description: 'Zit in tofu en sojasaus.', drawing: null, position: 6 },
    { key: 'mosterd', kind: TermKind.Allergen, name: 'Mosterd', address: 'mosterd', description: 'Zit in mosterd en in sommige sauzen.', drawing: null, position: 7 },
    { key: 'kaas', kind: TermKind.Ingredient, name: 'Kaas', address: 'kaas', description: 'Gerechten met kaas.', drawing: null, position: 1 },
    { key: 'tomaat', kind: TermKind.Ingredient, name: 'Tomaat', address: 'tomaat', description: 'Gerechten met tomaat.', drawing: null, position: 2 },
    { key: 'ui', kind: TermKind.Ingredient, name: 'Ui', address: 'ui', description: 'Gerechten met ui.', drawing: null, position: 3 },
    { key: 'champignon', kind: TermKind.Ingredient, name: 'Champignon', address: 'champignon', description: 'Gerechten met champignons.', drawing: null, position: 4 },
    { key: 'paprika', kind: TermKind.Ingredient, name: 'Paprika', address: 'paprika', description: 'Gerechten met paprika.', drawing: null, position: 5 },
    { key: 'kip', kind: TermKind.Ingredient, name: 'Kip', address: 'kip', description: 'Gerechten met kip.', drawing: null, position: 6 },
    { key: 'rund', kind: TermKind.Ingredient, name: 'Rundvlees', address: 'rundvlees', description: 'Gerechten met rundvlees.', drawing: null, position: 7 },
    { key: 'honing', kind: TermKind.Ingredient, name: 'Honing', address: 'honing', description: 'Gerechten met honing.', drawing: null, position: 8 },
    { key: 'vegetarisch', kind: TermKind.Diet, name: 'Vegetarisch', address: 'vegetarisch', description: 'Zonder vlees en vis.', drawing: 'kenmerk-vegetarisch', position: 1 },
    { key: 'veganistisch', kind: TermKind.Diet, name: 'Veganistisch', address: 'veganistisch', description: 'Zonder producten van dieren.', drawing: null, position: 2 },
] as const satisfies readonly Term[];

export type TermKey = (typeof termList)[number]['key'];

export const terms: readonly (Term & { key: TermKey })[] = termList;
