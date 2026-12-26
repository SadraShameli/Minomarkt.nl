import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    ReportBlockKind,
    ReportValueKind,
    type ReportView,
} from '@minomarkt/shared/shapes/report';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '../../../src/lib/problem.ts';
import preorders from '../../../src/telegram/commands/preorders.ts';
import statiegeld from '../../../src/telegram/commands/statiegeld.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import type { TelegramPart } from '../../../src/telegram/part.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import { toMessage } from '../../../src/telegram/screen.ts';
import {
    readCategories,
    readDeposits,
} from '../../../src/workflows/reports/read/deposits.ts';
import { readPreorders } from '../../../src/workflows/reports/read/preorders.ts';

vi.mock('../../../src/workflows/reports/read/deposits.ts', () => ({
    readCategories: vi.fn(),
    readDeposits: vi.fn(),
}));
vi.mock('../../../src/workflows/reports/read/preorders.ts', () => ({
    readPreorders: vi.fn(),
}));

const DRINKS = {
    handle: 'dranken',
    id: 'pcat_01HZXINVENTED0000000000',
    name: 'Dranken',
};

function invented(title: string): ReportView {
    return {
        blocks: [
            {
                columns: ['Gerecht', 'Statiegeld'],
                kind: ReportBlockKind.Table,
                rows: Array.from({ length: 9 }, (_, place) => [
                    { kind: ReportValueKind.Text, value: `Cola ${place + 1}` },
                    { kind: ReportValueKind.Cents, value: 15 },
                ]),
                title: 'Gerechten',
            },
        ],
        contents: 'Prijzen van nu.',
        dateName: 'Stand van nu',
        madeAt: '2027-01-09T10:00:00.000Z',
        title,
    };
}

function contextWith(words: string): ShopContext {
    return {
        shop: {
            asked: { kind: 'command', name: 'statiegeld', words },
            person: { id: 'staff_sam', name: 'Sam', role: Role.Staff },
            scope: {} as MedusaContainer,
        },
    } as unknown as ShopContext;
}

async function send(part: TelegramPart, words = '') {
    const screen = await part.command?.open(contextWith(words));
    return screen ? toText(screen) : '';
}

async function press(subject: string, page = 1) {
    const handler = statiegeld.screens?.[0];
    if (!handler) {
        throw new Error('The deposits have no screen.');
    }
    return handler.open(contextWith(''), { page, subject });
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(readCategories).mockResolvedValue([DRINKS]);
    vi.mocked(readDeposits).mockResolvedValue(invented('Statiegeld'));
    vi.mocked(readPreorders).mockResolvedValue(invented('Voorbestellingen'));
});

describe('/statiegeld', () => {
    it('shows the report as it is, in pages', async () => {
        const text = await send(statiegeld);
        expect(text).toContain('Cola 8');
        expect(text).not.toContain('Cola 9');
        expect(text).toContain('Stand van nu · Prijzen van nu.');
        expect(text).toContain('[Productcategorieën]');
        expect(toText(await press('', 2))).toContain('Cola 9');
    });

    it.each(['dranken', 'Dranken'])('finds "%s"', async (words) => {
        await send(statiegeld, words);
        expect(readDeposits).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            { category: DRINKS.id, period: null },
        );
    });

    it('says which category it cannot find', async () => {
        expect(await send(statiegeld, 'Soep')).toContain(
            'Ik kan de productcategorie “Soep” niet vinden.',
        );
        expect(readDeposits).not.toHaveBeenCalled();
    });

    it('opens a category from the list, also when it is gone', async () => {
        const list = await press('categories.');
        expect(toText(list)).toContain('[Dranken]');
        expect(() => toMessage(list)).not.toThrow();
        vi.mocked(readDeposits).mockImplementationOnce(async () =>
            throwProblem(ProblemCode.NotFound, {}),
        );
        expect(toText(await press(DRINKS.id))).toContain(
            'Ik kan deze productcategorie niet vinden.',
        );
    });
});

describe('/preorders', () => {
    it('shows the report of P19', async () => {
        const text = await send(preorders);
        expect(text).toContain('Voorbestellingen');
        expect(text).toContain('[Pagina 1/2]');
        expect(text).toContain('[🔄 Vernieuwen]');
    });
});
