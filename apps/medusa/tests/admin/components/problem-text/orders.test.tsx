import { problemText } from '@minomarkt/emails/chat/problems';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { render } from '@testing-library/react';
import { useTranslation } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';

import { orderProblemText } from '~/admin/components/problem-text/orders';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

function Shown({ problem }: { readonly problem: ShopProblem | null }) {
    const { t } = useTranslation('orders');
    return <p>{orderProblemText(problem, t)}</p>;
}

function textOf(problem: ShopProblem | null): string {
    return render(<Shown problem={problem} />).container.textContent;
}

describe('why entering or changing is refused', () => {
    it('has the same sentence about the sale as Telegram', () => {
        const problem: ShopProblem = {
            code: ProblemCode.NotEnoughStock,
            values: { item: { id: 'dish_soup', name: 'Soep' }, left: 0 },
        };
        expect(textOf(problem)).toBe('Soep is uitverkocht.');
        expect(textOf(problem)).toBe(problemText(problem));
    });

    it.each([
        [null, 'problems.no_answer'],
        [
            {
                code: ProblemCode.DetailsMissing,
                values: { fields: [{ fault: 'required', field: 'email' }] },
            },
            'entry.needsEmail',
        ],
        [
            {
                code: ProblemCode.TotalChanged,
                values: { changes: [], newCents: 1200, oldCents: 1000 },
            },
            'problems.total_changed',
        ],
        [
            {
                code: ProblemCode.ChangedMeanwhile,
                values: { at: null, person: null, start: null, state: null },
            },
            'problems.changed_meanwhile',
        ],
    ] satisfies [ShopProblem | null, string][])(
        'has its own sentence for the page: %o',
        (problem, key) => {
            expect(textOf(problem)).toBe(key);
        },
    );
});
