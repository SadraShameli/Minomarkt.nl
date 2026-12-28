export const ListGroup = {
    Dishes: 'products',
    Packages: 'bundles',
    Articles: 'articles',
    Pages: 'pages',
} as const;

export type ListGroup = (typeof ListGroup)[keyof typeof ListGroup];

export const GROUP_TITLES: Readonly<Record<ListGroup, string>> = {
    [ListGroup.Dishes]: 'Gerechten',
    [ListGroup.Packages]: 'Pakketten',
    [ListGroup.Articles]: 'Kennisbank',
    [ListGroup.Pages]: 'Pagina’s',
};
