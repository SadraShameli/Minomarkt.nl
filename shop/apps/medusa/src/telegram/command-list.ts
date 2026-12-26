import { Role } from '@minomarkt/shared/values/people';

import type { ShopContext } from './context.ts';
import type { Screen } from './screen.ts';

export const CommandGroup = {
    Orders: 'Bestellingen',
    Stock: 'Voorraad',
    Reports: 'Rapporten',
    Management: 'Beheer',
    Forms: 'Formulieren',
    Other: 'Overig',
} as const;

export type CommandGroup = (typeof CommandGroup)[keyof typeof CommandGroup];

interface About {
    readonly description: string;
    readonly group: CommandGroup;
    readonly name: string;
    readonly oldNames?: readonly string[];
    readonly role: Role;
    readonly usage: string;
}

export const COMMANDS = [
    {
        description: 'Open het hoofdmenu van de Mino-bot.',
        group: CommandGroup.Other,
        name: 'menu',
        role: Role.Staff,
        usage: '/menu',
    },
    {
        description: 'Bekijk de bestellingen die vandaag worden afgehaald.',
        group: CommandGroup.Orders,
        name: 'vandaag',
        oldNames: ['today'],
        role: Role.Staff,
        usage: '/vandaag',
    },
    {
        description: 'Bekijk bestellingen die nog niet zijn afgehandeld.',
        group: CommandGroup.Orders,
        name: 'open',
        oldNames: ['pending'],
        role: Role.Staff,
        usage: '/open',
    },
    {
        description:
            'Kies een bestelling uit de lijst of open die met het bestelnummer.',
        group: CommandGroup.Orders,
        name: 'bestelling',
        oldNames: ['order'],
        role: Role.Staff,
        usage: '/bestelling [nummer]',
    },
    {
        description:
            'Bekijk recente bestellingen of zoek op nummer, naam, telefoonnummer of product.',
        group: CommandGroup.Orders,
        name: 'zoek',
        role: Role.Staff,
        usage: '/zoek [zoekterm]',
    },
    {
        description: 'Voeg een interne notitie toe aan een bestelling.',
        group: CommandGroup.Orders,
        name: 'notitie',
        oldNames: ['note'],
        role: Role.Staff,
        usage: '/notitie nummer tekst',
    },
    {
        description:
            'Kies een bestelling om de notities te lezen of stuur een bestelnummer mee.',
        group: CommandGroup.Orders,
        name: 'notities',
        oldNames: ['notes'],
        role: Role.Staff,
        usage: '/notities [nummer]',
    },
    {
        description:
            'Selecteer de bestellingen die je hebt meegegeven en bevestig je selectie.',
        group: CommandGroup.Orders,
        name: 'opgehaald',
        oldNames: ['pickupall'],
        role: Role.Staff,
        usage: '/opgehaald',
    },
    {
        description: 'Bekijk welke producten en opties uitstaan op de website.',
        group: CommandGroup.Stock,
        name: 'voorraad',
        oldNames: ['uitverkocht'],
        role: Role.Staff,
        usage: '/voorraad',
    },
    {
        description:
            'Zoek een product of optie om het uit te zetten op de website.',
        group: CommandGroup.Stock,
        name: 'uit',
        role: Role.Staff,
        usage: '/uit zoekterm',
    },
    {
        description:
            'Zoek een product of optie om het op de website weer aan te zetten.',
        group: CommandGroup.Stock,
        name: 'aan',
        role: Role.Staff,
        usage: '/aan [zoekterm]',
    },
    {
        description:
            'Bekijk de planning van vandaag en wat uitstaat op de website.',
        group: CommandGroup.Reports,
        name: 'ochtend',
        oldNames: ['dag'],
        role: Role.Staff,
        usage: '/ochtend',
    },
    {
        description:
            'Bekijk de omzet en afhandeling van de bestellingen van vandaag.',
        group: CommandGroup.Reports,
        name: 'avond',
        role: Role.Staff,
        usage: '/avond',
    },
    {
        description: 'Bekijk omzet en bestelcijfers over de beschikbare periodes.',
        group: CommandGroup.Reports,
        name: 'cijfers',
        oldNames: ['stats'],
        role: Role.Staff,
        usage: '/cijfers [van tot]',
    },
    {
        description:
            'Bekijk bestellingen, websitebezoek, Google zoeken en het bedrijfsprofiel per dag, week of maand.',
        group: CommandGroup.Reports,
        name: 'analyse',
        oldNames: ['analytics'],
        role: Role.Owner,
        usage: '/analyse',
    },
    {
        description:
            'Bekijk afhaaltijden, vrije plaatsen en geplande sluitingen.',
        group: CommandGroup.Orders,
        name: 'afhalen',
        role: Role.Staff,
        usage: '/afhalen [datum]',
    },
    {
        description: 'Open het beheermenu voor de eigenaar.',
        group: CommandGroup.Management,
        name: 'beheer',
        role: Role.Owner,
        usage: '/beheer',
    },
    {
        description:
            'Sluit afhalen op een gekozen datum. Je kunt een reden invullen.',
        group: CommandGroup.Management,
        name: 'sluiten',
        role: Role.Owner,
        usage: '/sluiten datum [reden]',
    },
    {
        description: 'Leeg de caches van de website na bevestiging.',
        group: CommandGroup.Management,
        name: 'cache',
        role: Role.Owner,
        usage: '/cache',
    },
    {
        description: 'Vernieuw de botverbinding en de lijst met opdrachten.',
        group: CommandGroup.Management,
        name: 'webhook',
        role: Role.Owner,
        usage: '/webhook',
    },
    {
        description:
            'Blader door klantaccounts of zoek een klant en bekijk het saldo van Mino Punten.',
        group: CommandGroup.Management,
        name: 'klant',
        role: Role.Staff,
        usage: '/klant [zoekterm]',
    },
    {
        description: 'Voeg Mino Punten toe aan een klant of trek punten af.',
        group: CommandGroup.Management,
        name: 'punten',
        role: Role.Owner,
        usage: '/punten klant [punten] [reden]',
    },
    {
        description: 'Bekijk recente kortingscodes of maak een nieuwe code aan.',
        group: CommandGroup.Management,
        name: 'coupon',
        role: Role.Owner,
        usage: '/coupon [lijst|nieuw]',
    },
    {
        description:
            'Verplaats het afhaalmoment van een bestelling naar een andere dag of tijd.',
        group: CommandGroup.Management,
        name: 'verzet',
        oldNames: ['reschedule'],
        role: Role.Owner,
        usage: '/verzet nummer [datum] [tijd]',
    },
    {
        description:
            'Bekijk de wachtrij of stuur een bon opnieuw naar de printer.',
        group: CommandGroup.Management,
        name: 'printer',
        role: Role.Staff,
        usage: '/printer [status [nummer]|opnieuw nummer]',
    },
    {
        description:
            'Lees inzendingen en wissel tussen inbox, spam en prullenbak.',
        group: CommandGroup.Forms,
        name: 'formulieren',
        role: Role.Staff,
        usage: '/formulieren [dagen]',
    },
    {
        description:
            'Bekijk per voorbestelproduct de afhaaldatum, besteldeadline en voorraad.',
        group: CommandGroup.Stock,
        name: 'preorders',
        role: Role.Staff,
        usage: '/preorders',
    },
    {
        description:
            'Bekijk statiegeld per product of filter op productcategorie.',
        group: CommandGroup.Stock,
        name: 'statiegeld',
        role: Role.Staff,
        usage: '/statiegeld [categorie]',
    },
    {
        description:
            'Bekijk beoordelingsverzoeken en beoordelingen die op controle wachten.',
        group: CommandGroup.Reports,
        name: 'reviews',
        role: Role.Staff,
        usage: '/reviews',
    },
    {
        description:
            'Bekijk hoeveel punten klanten sparen, inwisselen en nog hebben.',
        group: CommandGroup.Reports,
        name: 'puntenstats',
        role: Role.Owner,
        usage: '/puntenstats [dagen]',
    },
    {
        description:
            'Bekijk wie toegang heeft tot de bot en welke rol iedereen heeft.',
        group: CommandGroup.Management,
        name: 'wie',
        role: Role.Owner,
        usage: '/wie',
    },
    {
        description:
            'Bekijk recente beheeracties en filter eventueel op hun uitkomst.',
        group: CommandGroup.Management,
        name: 'log',
        role: Role.Owner,
        usage: '/log [uitkomst|bestelling nummer|medewerker naam]',
    },
    {
        description:
            'Bekijk welke opdrachten je kunt gebruiken en wat ze doen.',
        group: CommandGroup.Other,
        name: 'hulp',
        oldNames: ['help'],
        role: Role.Staff,
        usage: '/hulp',
    },
] as const satisfies readonly About[];

export type CommandName = (typeof COMMANDS)[number]['name'];

export interface Command {
    readonly name: CommandName;
    readonly open: (context: ShopContext) => Promise<Screen>;
}
