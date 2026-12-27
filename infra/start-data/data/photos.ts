export type PhotoFolder = {
    key: string;
    name: string;
    parent: string | null;
};

export type Photo = {
    key: string;
    file: string;
    folder: PhotoFolderKey;
    alternativeText: string | null;
};

const folderList = [
    { key: 'gerechten', name: 'Gerechten', parent: null },
    { key: 'warm', name: 'Warm', parent: 'gerechten' },
    { key: 'koud', name: 'Koud', parent: 'gerechten' },
    { key: 'dranken', name: 'Dranken', parent: 'koud' },
    { key: 'pakketten', name: 'Pakketten', parent: null },
    { key: 'winkel', name: 'Winkel', parent: null },
    { key: 'tekeningen', name: 'Tekeningen', parent: null },
] as const satisfies readonly PhotoFolder[];

export type PhotoFolderKey = (typeof folderList)[number]['key'];

export const photoFolders: readonly PhotoFolder[] = folderList;

const photoList = [
    {
        key: 'pizza-zonnewijzer',
        file: 'pizza-zonnewijzer.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een pizza met gekleurde groente',
    },
    {
        key: 'pizza-kompas',
        file: 'pizza-kompas.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een pizza met champignons en ui',
    },
    {
        key: 'calzone-vuurtoren',
        file: 'calzone-vuurtoren.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een dichtgevouwen pizza',
    },
    {
        key: 'kumpir-wolkenveld',
        file: 'kumpir-wolkenveld.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een gevulde aardappel met groente',
    },
    {
        key: 'kumpir-duinpad',
        file: 'kumpir-duinpad.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een gevulde aardappel met rode kool',
    },
    {
        key: 'plaatbrood-molenwiek',
        file: 'plaatbrood-molenwiek.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een plat brood met gehakt',
    },
    {
        key: 'plaatbrood-regenboog',
        file: 'plaatbrood-regenboog.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een plat brood met paprika',
    },
    {
        key: 'rol-noorderwind',
        file: 'rol-noorderwind.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een rol met kip en sla',
    },
    {
        key: 'rol-tuinhek',
        file: 'rol-tuinhek.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een rol met groente',
    },
    {
        key: 'bak-driehoog',
        file: 'bak-driehoog.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een bak friet met vlees',
    },
    {
        key: 'bak-groentedek',
        file: 'bak-groentedek.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een bak friet met groente',
    },
    {
        key: 'schaal-kampvuur',
        file: 'schaal-kampvuur.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een schaal met spiesen en rijst',
    },
    {
        key: 'feestschaal-lantaarn',
        file: 'feestschaal-lantaarn.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een grote schaal om te delen',
    },
    {
        key: 'gehakt-per-kilo',
        file: 'gehakt-per-kilo.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een schaal gegrild gehakt',
    },
    {
        key: 'burger-tractor',
        file: 'burger-tractor.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een burger met kaas',
    },
    {
        key: 'burger-moestuin',
        file: 'burger-moestuin.webp',
        folder: 'warm',
        alternativeText: 'Tekening van een groene burger',
    },
    {
        key: 'salade-vijver',
        file: 'salade-vijver.webp',
        folder: 'koud',
        alternativeText: 'Tekening van een kom salade met tomaat',
    },
    {
        key: 'salade-boomgaard',
        file: 'salade-boomgaard.webp',
        folder: 'koud',
        alternativeText: 'Tekening van een kom salade met fruit',
    },
    {
        key: 'taart-honingraat',
        file: 'taart-honingraat.webp',
        folder: 'koud',
        alternativeText: 'Tekening van een stuk honingtaart',
    },
    {
        key: 'pudding-schemer',
        file: 'pudding-schemer.webp',
        folder: 'koud',
        alternativeText: 'Tekening van een pudding in laagjes',
    },
    {
        key: 'limonade-vlierwolk',
        file: 'limonade-vlierwolk.webp',
        folder: 'dranken',
        alternativeText: 'Tekening van een blikje vlierlimonade',
    },
    {
        key: 'thee-ochtendmist',
        file: 'thee-ochtendmist.webp',
        folder: 'dranken',
        alternativeText: 'Tekening van een glas ijsthee',
    },
    {
        key: 'yoghurtdrank-sneeuw',
        file: 'yoghurtdrank-sneeuw.webp',
        folder: 'dranken',
        alternativeText: 'Tekening van een glas yoghurtdrank',
    },
    {
        key: 'water-bron',
        file: 'water-bron.webp',
        folder: 'dranken',
        alternativeText: 'Tekening van een blikje water',
    },
    {
        key: 'linnen-tas',
        file: 'linnen-tas.webp',
        folder: 'winkel',
        alternativeText: 'Tekening van een linnen tas',
    },
    {
        key: 'pakket-duo',
        file: 'pakket-duo.webp',
        folder: 'pakketten',
        alternativeText: 'Tekening van twee burgers en twee blikjes',
    },
    {
        key: 'pakket-duo-vierkant',
        file: 'pakket-duo-vierkant.webp',
        folder: 'pakketten',
        alternativeText: 'Tekening van twee burgers en twee blikjes',
    },
    {
        key: 'pakket-gezin',
        file: 'pakket-gezin.webp',
        folder: 'pakketten',
        alternativeText: "Tekening van twee pizza's, een salade en een blikje",
    },
    {
        key: 'pakket-lunch',
        file: 'pakket-lunch.webp',
        folder: 'pakketten',
        alternativeText: 'Tekening van twee rollen, een salade en ijsthee',
    },
    {
        key: 'pakket-feest',
        file: 'pakket-feest.webp',
        folder: 'pakketten',
        alternativeText: 'Tekening van twee schalen, taart en ijsthee',
    },
    {
        key: 'zaak',
        file: 'zaak.webp',
        folder: 'winkel',
        alternativeText: 'Tekening van de voorkant van een winkel',
    },
    {
        key: 'keuken',
        file: 'keuken.webp',
        folder: 'winkel',
        alternativeText: null,
    },
    {
        key: 'logo-proefkeuken',
        file: 'logo-proefkeuken.svg',
        folder: 'tekeningen',
        alternativeText: 'Logo van de proefkeuken',
    },
    {
        key: 'logo-molen',
        file: 'logo-molen.svg',
        folder: 'tekeningen',
        alternativeText: 'Logo met een molen',
    },
    {
        key: 'logo-boot',
        file: 'logo-boot.svg',
        folder: 'tekeningen',
        alternativeText: 'Logo met een zeilboot',
    },
] as const satisfies readonly Photo[];

export type PhotoKey = (typeof photoList)[number]['key'];

export const photos: readonly (Photo & { key: PhotoKey })[] = photoList;
