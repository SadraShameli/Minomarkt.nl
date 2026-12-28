import { LinkParameter } from '@minomarkt/shared/link-parameters';

export const Parameter = {
    ...LinkParameter,
    Add: 'nieuw',
    Allergen: 'allergeen',
    Category: 'categorie',
    Design: 'ontwerp',
    Edit: 'bewerk',
    File: 'bestand',
    Ingredient: 'ingredient',
    Kind: 'soort',
    Label: 'kenmerk',
    Page: 'pagina',
    Return: 'terug',
    Selection: 'keuze',
    Theme: 'thema',
    Topic: 'onderwerp',
    Word: 'zoek',
} as const;
