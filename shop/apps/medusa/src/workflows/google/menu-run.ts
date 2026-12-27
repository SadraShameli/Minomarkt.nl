import { GoogleAction, type GoogleFault } from '~/lib/google/errors';

import type { GoogleMenu } from './build-menu.ts';
import { type FaultyDish, MenuFault } from './menu-fault.ts';

export const MenuRunState = {
    Busy: 'busy',
    Failed: 'failed',
    Incomplete: 'incomplete',
    NotConnected: 'not_connected',
    Off: 'off',
    Preview: 'preview',
    Sent: 'sent',
} as const;

export type MenuRunState = (typeof MenuRunState)[keyof typeof MenuRunState];

export type MenuFailure =
    | { readonly dish: FaultyDish | null; readonly fault: MenuFault }
    | {
          readonly action: string;
          readonly fault: GoogleFault;
          readonly status: number | null;
      };

export type MenuRun =
    | {
          readonly categories: number;
          readonly dishes: number;
          readonly menu: GoogleMenu;
          readonly state: typeof MenuRunState.Preview;
      }
    | {
          readonly categories: number;
          readonly dishes: number;
          readonly state: typeof MenuRunState.Sent;
      }
    | {
          readonly failure: MenuFailure;
          readonly state: typeof MenuRunState.Failed;
      }
    | {
          readonly fault: GoogleFault;
          readonly state: typeof MenuRunState.NotConnected;
      }
    | {
          readonly state:
              | typeof MenuRunState.Busy
              | typeof MenuRunState.Incomplete
              | typeof MenuRunState.Off;
      };

const ACTION_NAMES: Readonly<Record<string, string>> = {
    [GoogleAction.ReadLocation]: 'de locatie lezen',
    [GoogleAction.ReadMenu]: 'de menukaart lezen',
    [GoogleAction.SendMenu]: 'de menukaart bijwerken',
    [GoogleAction.SignIn]: 'aanmelden',
};

const FAULT_TEXTS: Readonly<Record<MenuFault, (dish: string) => string>> = {
    [MenuFault.ChoicesTooLong]: (dish) =>
        `De keuzes van ${dish} zijn te lang voor Google.`,
    [MenuFault.LocationWrong]: () =>
        'De locatie is niet geschikt voor een Google-menukaart.',
    [MenuFault.NoFixedPrice]: (dish) =>
        `${dish} heeft geen vaste prijs voor Google.`,
    [MenuFault.OtherAddress]: () =>
        'De menukaart bij Google komt van een ander adres. Controleer die eerst met de hand.',
    [MenuFault.PageWrong]: () =>
        'De menupagina ontbreekt, heeft niet precies één menublok of heeft geen zichtbare gerechten.',
    [MenuFault.SeveralMenus]: () =>
        'Google heeft meerdere menukaarten. Controleer ze eerst met de hand.',
    [MenuFault.SiteSilent]: () =>
        'De menupagina kan nu niet worden gelezen. Het volgende uur proberen we het opnieuw.',
};

function numbersOf({
    categories,
    dishes,
}: {
    readonly categories: number;
    readonly dishes: number;
}): string {
    return [
        `${categories} ${categories === 1 ? 'categorie' : 'categorieën'}`,
        `${dishes} ${dishes === 1 ? 'gerecht' : 'gerechten'}`,
    ].join(', ');
}

function failureText(failure: MenuFailure): string {
    if ('dish' in failure) {
        return FAULT_TEXTS[failure.fault](failure.dish?.name ?? '');
    }
    const { action, status } = failure;
    return `Google: ${ACTION_NAMES[action] ?? action} is mislukt (${status ?? 'geen verbinding'}). Controleer de rechten en verbind Google zo nodig opnieuw.`;
}

export function menuRunText(run: MenuRun): string {
    switch (run.state) {
        case MenuRunState.Busy: {
            return 'De menukaart wordt al bijgewerkt. Probeer het later opnieuw.';
        }
        case MenuRunState.Failed: {
            return failureText(run.failure);
        }
        case MenuRunState.Incomplete: {
            return 'De menukaart gaat niet naar Google: de Google-instellingen zijn niet compleet.';
        }
        case MenuRunState.NotConnected: {
            return 'De menukaart gaat niet naar Google: er is geen werkende verbinding met Google.';
        }
        case MenuRunState.Off: {
            return 'De menukaart gaat niet naar Google: de koppeling staat uit.';
        }
        case MenuRunState.Preview: {
            return `Voorbeeld. Er is niets naar Google gestuurd: ${numbersOf(run)}.`;
        }
        case MenuRunState.Sent: {
            return `Google heeft de menukaart geaccepteerd: ${numbersOf(run)}.`;
        }
    }
}
