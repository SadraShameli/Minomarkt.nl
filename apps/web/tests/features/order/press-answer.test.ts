import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { shopWordsIn } from '@minomarkt/web/tests/shop-words-in';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { AfterPress, afterRefusal } from '~/features/order/press-answer';
import { messagesIn } from '~/lib/i18n/messages';

function refused(problem: ShopProblem, locale: Locale = Locale.Dutch) {
    return afterRefusal(
        problem,
        translatorIn(locale, 'order'),
        shopWordsIn(locale),
    );
}

describe('after a refused press', () => {
    it('asks again with the same key when no answer came', () => {
        expect(refused({ code: ProblemCode.Busy, values: {} })).toMatchObject({
            after: AfterPress.Stay,
            isUnknown: true,
        });
    });

    it('says that there were too many', () => {
        expect(
            refused({
                code: ProblemCode.TooManyAttempts,
                values: { limit: LimitName.Reorder, waitSeconds: 60 },
            }),
        ).toMatchObject({
            isUnknown: false,
            text: 'Te veel aanvragen. Probeer het later opnieuw.',
        });
    });

    it('stays when ordering is off, so the order can still be paid', () => {
        expect(
            refused({
                code: ProblemCode.OrderingOff,
                values: { reopensAt: null },
            }),
        ).toMatchObject({
            after: AfterPress.Stay,
            text: 'Online bestellen staat op dit moment uit.',
        });
    });

    it.each(LOCALES)('speaks %s while the bank still checks', (locale) => {
        expect(
            refused(
                { code: ProblemCode.PaymentUnanswered, values: {} },
                locale,
            ),
        ).toMatchObject({ text: messagesIn(locale).order.press.bankChecks });
    });

    it('shows the order when it changed meanwhile', () => {
        expect(refused({ code: ProblemCode.NotFound, values: {} })).toEqual({
            after: AfterPress.LookAgain,
        });
    });
});
