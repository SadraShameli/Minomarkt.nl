import type { ComponentType } from 'react';

import { ButtonsExample } from './examples/buttons';
import { CardsExample } from './examples/cards';
import { DetailsExample } from './examples/details';
import { DrawingsExample } from './examples/drawings';
import { EntrancesExample } from './examples/entrances';
import { FieldsExample } from './examples/fields';
import { FoodDrawingsExample } from './examples/food-drawings';
import { FooterExample } from './examples/footer';
import { HeaderExample } from './examples/header';
import { HoursExample } from './examples/hours';
import { IconsExample } from './examples/icons';
import { ListsExample } from './examples/lists';
import { MessagesExample } from './examples/messages';
import { NavigationExample } from './examples/navigation';
import { NoticeExample } from './examples/notice';
import { OpeningsExample } from './examples/openings';
import { OrderBarExample } from './examples/order-bar';
import { OrderDrawingsExample } from './examples/order-drawings';
import { OrdersExample } from './examples/orders';
import { PeopleDrawingsExample } from './examples/people-drawings';
import { PhoneMenuExample } from './examples/phone-menu';
import { RowsExample } from './examples/rows';
import { WaitingExample } from './examples/waiting';
import { WindowsExample } from './examples/windows';

export type Example = ComponentType | null;

interface ListedExample {
    readonly name: string;
    readonly title: string;
    readonly Example: Example;
}

export const EXAMPLES: readonly ListedExample[] = [
    { name: 'buttons', title: 'Knoppen en labels', Example: ButtonsExample },
    { name: 'fields', title: 'Velden', Example: FieldsExample },
    { name: 'windows', title: 'Vensters', Example: WindowsExample },
    {
        name: 'navigation',
        title: 'Navigatie en uitklappen',
        Example: NavigationExample,
    },
    {
        name: 'cards',
        title: 'Kaarten, tabellen en waarschuwingen',
        Example: CardsExample,
    },
    { name: 'messages', title: 'Meldingen', Example: MessagesExample },
    { name: 'icons', title: 'Iconen', Example: IconsExample },
    { name: 'drawings', title: 'Tekeningen', Example: DrawingsExample },
    { name: 'entrances', title: 'Binnenkomen', Example: EntrancesExample },
    {
        name: 'details',
        title: 'Details bij het binnenkomen',
        Example: DetailsExample,
    },
    {
        name: 'food-drawings',
        title: 'Tekeningen van eten',
        Example: FoodDrawingsExample,
    },
    {
        name: 'order-drawings',
        title: 'Tekeningen van bestellen',
        Example: OrderDrawingsExample,
    },
    {
        name: 'people-drawings',
        title: 'Tekeningen van mensen en contact',
        Example: PeopleDrawingsExample,
    },
    {
        name: 'openings',
        title: 'Openingen van een pagina',
        Example: OpeningsExample,
    },
    { name: 'rows', title: 'Rijen en stappen', Example: RowsExample },
    { name: 'lists', title: 'Lijsten', Example: ListsExample },
    {
        name: 'hours',
        title: 'Openingstijden en contact',
        Example: HoursExample,
    },
    { name: 'notice', title: 'Berichtpagina', Example: NoticeExample },
    { name: 'header', title: 'Bovenbalk', Example: HeaderExample },
    {
        name: 'phone-menu',
        title: 'Menu op een telefoon',
        Example: PhoneMenuExample,
    },
    { name: 'order-bar', title: 'Bestelbalk', Example: OrderBarExample },
    { name: 'footer', title: 'Voettekst', Example: FooterExample },
    { name: 'waiting', title: 'Wachten', Example: WaitingExample },
    { name: 'orders', title: 'Bestellingen', Example: OrdersExample },
];
