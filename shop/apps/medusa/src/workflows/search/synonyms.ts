const SAME: readonly (readonly string[])[] = [
    ['kip', 'chicken'],
    ['rund', 'rundvlees', 'beef'],
    ['kalf', 'kalfsvlees'],
    ['lam', 'lamsvlees'],
    ['shoarma', 'shawarma', 'sjoarma'],
    ['patat', 'patatje', 'friet', 'frieten', 'frietjes', 'frites'],
    ['vega', 'vegetarisch', 'vegetarische', 'vegetarian', 'veggie'],
    ['turkse pizza', 'lahmacun'],
    ['wrap', 'wraps', 'durum'],
    ['broodje', 'broodjes', 'sandwich'],
    ['burger', 'hamburger'],
    ['cheeseburger', 'kaasburger'],
    ['wings', 'vleugels', 'kippenvleugels', 'kipvleugels'],
    ['sis', 'spies', 'spiesje', 'shish'],
    ['spareribs', 'ribs', 'ribbetjes'],
    [
        'champignons',
        'champignon',
        'paddenstoelen',
        'paddenstoel',
        'mushroom',
    ],
    ['kaas', 'cheese'],
    ['pittig', 'pittige', 'spicy', 'pikant', 'jalapeno'],
    ['dranken', 'drank', 'drinken', 'drankje', 'frisdrank', 'fris'],
    ['ice tea', 'ijsthee'],
    ['energy', 'energiedrank', 'energydrank'],
    ['nagerechten', 'nagerecht', 'toetje', 'dessert'],
    ['pakket', 'pakketten', 'deal', 'menu', 'aanbieding'],
];

const ALSO_FINDS: Readonly<Record<string, readonly string[]>> = {
    kebab: ['doner'],
    vis: ['tonijn', 'garnalen', 'mosselen', 'ansjovis'],
    rundvlees: ['rosbief', 'biefstuk'],
    beef: ['rosbief', 'biefstuk'],
};

export interface Synonym {
    readonly term: string;
    readonly found: readonly string[];
}

export const SYNONYMS: readonly Synonym[] = [
    ...SAME.flatMap((words) =>
        words.map((term) => ({
            term,
            found: words.filter((word) => word !== term),
        })),
    ),
    ...Object.entries(ALSO_FINDS).map(([term, found]) => ({ term, found })),
];
