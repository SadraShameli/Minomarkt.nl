import {
    type ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { ButtonText, Sign, STATE_SIGNS } from '@minomarkt/emails/chat/texts';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { amountText } from '@minomarkt/shared/amounts';
import { shortDayText, shortMomentText } from '@minomarkt/shared/format';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import { AskedKind } from './access';
import type { ShopContext } from './context';
import { type ListPlace, subjectIn } from './list-place';
import type { ScreenButton } from './screen';

const BETWEEN = ' · ';
const NUMBERED = /^#?(\d{1,9})(?:\s+([\s\S]+))?$/;

export interface NumberedWords {
    readonly number: string;
    readonly rest: string;
}

export function toScreen(
    code: ScreenCode,
    text: string,
    subject = '',
    page = 1,
): ScreenButton {
    return {
        data: writeButton({ code, kind: ButtonKind.Screen, page, subject }),
        text,
    };
}

export function refreshButton(
    code: ScreenCode,
    subject = '',
    page = 1,
): ScreenButton {
    return toScreen(
        code,
        `${Sign.Refresh} ${ButtonText.Refresh}`,
        subject,
        page,
    );
}

export function toAction(
    code: ActionCode,
    text: string,
    subject = '',
): ScreenButton {
    return {
        data: writeButton({ code, kind: ButtonKind.Action, subject }),
        text,
    };
}

export function wordsOf({ shop: { asked } }: ShopContext): string {
    return asked.kind === AskedKind.Command ? asked.words : '';
}

export function readNumbered(words: string): NumberedWords | null {
    const found = NUMBERED.exec(words.trim());
    return found?.[1]
        ? { number: found[1], rest: found[2]?.trim() ?? '' }
        : null;
}

export function countText(count: number): string {
    return count === 1 ? '1 bestelling' : `${count} bestellingen`;
}

function shortName(name: string): string {
    const [first = '', ...others] = name.split(' ');
    const last = others.at(-1);
    return last ? `${first} ${Array.from(last)[0]}.` : first;
}

export function orderListLine({
    customerNote,
    hasStaffNote,
    name,
    number,
    pickup,
    placedAt,
    state,
    toCollectCents,
    totalCents,
}: OrderInShort): string {
    const isOpen = TO_BE_PICKED_UP.includes(state);
    const line = [
        `${STATE_SIGNS[state]} #${number}`,
        ...(pickup === null
            ? [
                  `Besteld op ${shortMomentText(placedAt)}`,
                  'Geen afhaaltijd bekend',
              ]
            : [`Afhalen ${shortDayText(pickup.day)} ${pickup.start}`]),
        ORDER_STATE_NAMES[state],
        isOpen ? fromPerson(shortName(name)) : '',
        amountText(totalCents),
        toCollectCents > 0
            ? `nog te ontvangen ${amountText(toCollectCents)}`
            : '',
    ]
        .filter(Boolean)
        .join(BETWEEN);
    return customerNote !== '' || hasStaffNote ? `${line} ${Sign.Note}` : line;
}

export function orderButton(
    { number, state }: Pick<OrderInShort, 'number' | 'state'>,
    place: ListPlace | null = null,
): ScreenButton {
    return toScreen(
        ScreenCode.Order,
        `${STATE_SIGNS[state]} ${number}`,
        subjectIn(number, place),
        place?.page,
    );
}

export function brokenLines(
    broken: readonly { readonly number: string }[],
): string[] {
    return broken.map(
        ({ number }) =>
            `${Sign.Warning} Bestelling #${number} kan niet worden getoond.`,
    );
}
