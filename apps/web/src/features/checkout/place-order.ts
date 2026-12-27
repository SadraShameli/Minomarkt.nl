import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { WayToPay } from '@minomarkt/shared/values/order';

import { cartProblemText } from '~/components/problem-text/cart';
import {
    CheckoutField,
    checkoutProblemTexts,
    ProblemPlace,
} from '~/components/problem-text/checkout';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import type { KeptCart } from '~/features/cart/cart-answer';
import {
    measureAddPaymentInfo,
    measureCheckoutRejected,
} from '~/features/measuring';
import type { ChosenWay } from '~/features/order';

import type { CheckoutEntry } from './schema';

export interface OrderRefusal {
    readonly kept: KeptCart | null | undefined;
    readonly problem: ShopProblem;
}

export type OrderAnswer = OrderRefusal | { readonly next: string };

export type EntryField = keyof CheckoutEntry;

export interface FieldFault {
    readonly field: EntryField;
    readonly text: string;
}

export interface ShownRefusal {
    readonly faults: readonly FieldFault[];
    readonly messages: readonly string[];
}

const MOST_TRIES = 2;
const REST_BEFORE_ASKING_AGAIN_MS = 2000;

const POINTS_GONE =
    'Je Mino Punten-saldo is net gewijzigd en niet toereikend voor deze korting. We hebben de korting verwijderd; controleer het totaal en rond je bestelling opnieuw af.';

const NO_ANSWER_TEXTS: Readonly<Record<WayToPay, string>> = {
    [WayToPay.Cash]:
        'Er ging iets mis. Probeer het opnieuw. Twijfel je of je bestelling binnen is? Bel ons dan even.',
    [WayToPay.Online]:
        'Er ging iets mis. Kijk eerst of er al geld is afgeschreven voordat je opnieuw bestelt.',
};

const TIME_CODES: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.DayClosed,
    ProblemCode.NoTimeLeft,
    ProblemCode.PreorderOtherDay,
    ProblemCode.TimeFull,
    ProblemCode.TimeInvalid,
    ProblemCode.TimeNotOffered,
]);

export function restBeforeAskingAgain(): Promise<void> {
    return new Promise((resolve) => {
        setTimeout(resolve, REST_BEFORE_ASKING_AGAIN_MS);
    });
}

type AnyAnswer =
    | { readonly kept?: unknown; readonly problem: ShopProblem }
    | { readonly next: string };

function hasNoAnswer(answer: AnyAnswer): boolean {
    return (
        'problem' in answer &&
        answer.problem.code === ProblemCode.Busy &&
        answer.kept === undefined
    );
}

export async function askForOrder<Sent, Answer extends AnyAnswer>(
    submit: (sent: Sent) => Promise<Answer | null>,
    sent: Sent,
): Promise<Answer | null> {
    for (let tries = 1; ; tries += 1) {
        const answer = await submit(sent).catch(() => null);
        if (answer !== null && !hasNoAnswer(answer)) {
            return answer;
        }
        if (tries === MOST_TRIES) {
            return null;
        }
        await restBeforeAskingAgain();
    }
}

export function noAnswerText(way: WayToPay): string {
    return NO_ANSWER_TEXTS[way];
}

export function changesTimes({ code }: ShopProblem): boolean {
    return TIME_CODES.has(code);
}

function entryFieldOf(field: CheckoutField): EntryField {
    return field === CheckoutField.Time ? CheckoutField.Pickup : field;
}

export function shownRefusal(problem: ShopProblem): ShownRefusal {
    if (problem.code === ProblemCode.CouponEmail) {
        return {
            faults: [
                {
                    field: CheckoutField.Email,
                    text: cartProblemText(problem) ?? GENERAL_FAULT,
                },
            ],
            messages: [],
        };
    }
    if (problem.code === ProblemCode.PointsTooFew) {
        return { faults: [], messages: [POINTS_GONE] };
    }
    const texts = checkoutProblemTexts(problem);
    if (texts === null) {
        return {
            faults: [],
            messages: [cartProblemText(problem) ?? GENERAL_FAULT],
        };
    }
    return {
        faults: texts.flatMap((shown) =>
            shown.place === ProblemPlace.Field
                ? [{ field: entryFieldOf(shown.field), text: shown.text }]
                : [],
        ),
        messages: texts.flatMap(({ place, text }) =>
            place === ProblemPlace.Field ? [] : [text],
        ),
    };
}

export function cartFaults({
    lines,
    packages,
    problems,
}: Pick<CartView, 'lines' | 'packages' | 'problems'>): string[] {
    const all = [
        ...problems,
        ...lines.flatMap((line) => line.problems),
        ...packages.flatMap((copy) => [
            ...copy.problems,
            ...copy.lines.flatMap((line) => line.problems),
        ]),
    ];
    return [
        ...new Set(
            all
                .filter(({ code }) => code !== ProblemCode.CouponEmail)
                .flatMap((problem) => {
                    const { faults, messages } = shownRefusal(problem);
                    return [...faults.map(({ text }) => text), ...messages];
                }),
        ),
    ];
}

export function contentOf({
    lines,
    packages,
}: Pick<CartView, 'lines' | 'packages'>): string {
    const all = [...lines, ...packages.flatMap((copy) => copy.lines)];
    return JSON.stringify([
        all.map(({ choices, dishId, id, pieces }) => [
            id,
            dishId,
            pieces,
            choices.map(({ choiceId }) => choiceId),
        ]),
        packages.map(({ key, pieces }) => [key, pieces]),
    ]);
}

export function measureSentOrder(
    cart: CartView,
    chosen: ChosenWay | null,
): void {
    if (chosen !== null) {
        measureAddPaymentInfo(cart, chosen);
    }
}

export function measureRefusal(problem: ShopProblem): void {
    if (problem.code !== ProblemCode.CartAlreadyOrdered) {
        measureCheckoutRejected(problem);
    }
}

export function measureAnswer(answer: OrderAnswer | null): void {
    if (answer === null) {
        measureCheckoutRejected(null);
    } else if ('problem' in answer) {
        measureRefusal(answer.problem);
    }
}
