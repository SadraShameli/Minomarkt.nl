import { toHandle } from '@medusajs/framework/utils';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { reportSections } from '@minomarkt/emails/chat/report';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';

import { readProblem } from '../../lib/problem.ts';
import {
    type Category,
    readCategories,
    readDeposits,
} from '../../workflows/reports/read/deposits.ts';
import { HOME_BUTTON } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import { toScreen, wordsOf } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import {
    PAGE_SIZE,
    pageOf,
    type Screen,
    type ScreenButton,
} from '../screen.ts';

const CATEGORIES = 'categories.';

const CATEGORIES_BUTTON = toScreen(
    ScreenCode.Deposits,
    'Productcategorieën',
    CATEGORIES,
);

const REPORT_BUTTON = toScreen(ScreenCode.Deposits, ButtonText.Back);

function refreshButton(subject: string, page: number): ScreenButton {
    return toScreen(
        ScreenCode.Deposits,
        `${Sign.Refresh} ${ButtonText.Refresh}`,
        subject,
        page,
    );
}

function unknownCategory(name: string): Screen {
    return {
        back: [HOME_BUTTON],
        isPrivate: true,
        isProtected: false,
        rows: [[CATEGORIES_BUTTON]],
        sections: [
            {
                lines: [
                    `${Sign.Search} ${
                        name === ''
                            ? 'Ik kan deze productcategorie niet vinden.'
                            : `Ik kan de productcategorie “${name}” niet vinden.`
                    }`,
                ],
            },
        ],
        sign: Sign.Deposit,
        title: 'Statiegeld',
    };
}

export function categoriesScreen(
    categories: readonly Category[],
    wanted: number,
): Screen {
    const { items, page, total } = pageOf(categories, wanted);
    return {
        back: [REPORT_BUTTON, refreshButton(CATEGORIES, page)],
        isPrivate: true,
        isProtected: false,
        items: items.map(({ id, name }) =>
            toScreen(ScreenCode.Deposits, name, id),
        ),
        pages: {
            code: ScreenCode.Deposits,
            page,
            subject: CATEGORIES,
            total,
        },
        sections: [
            {
                lines: [
                    categories.length === 0
                        ? 'Er zijn geen productcategorieën.'
                        : 'Kies een categorie.',
                ],
            },
        ],
        sign: Sign.Deposit,
        title: 'Statiegeld · productcategorieën',
    };
}

async function showReport(
    { shop: { scope } }: ShopContext,
    category: string,
    wanted: number,
): Promise<Screen> {
    const view = await readDeposits(scope, {
        category: category || null,
        period: null,
    });
    const { page, sections, total } = reportSections(view, wanted, PAGE_SIZE);
    return {
        back: [
            category === '' ? HOME_BUTTON : REPORT_BUTTON,
            refreshButton(category, page),
        ],
        isPrivate: true,
        isProtected: false,
        pages: {
            code: ScreenCode.Deposits,
            page,
            subject: category,
            total,
        },
        rows: [[CATEGORIES_BUTTON]],
        sections,
        sign: Sign.Deposit,
        title: view.title,
    };
}

async function orUnknown(
    name: string,
    work: () => Promise<Screen>,
): Promise<Screen> {
    try {
        return await work();
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return unknownCategory(name);
    }
}

async function show(
    context: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    return subject === CATEGORIES
        ? categoriesScreen(await readCategories(context.shop.scope), page)
        : orUnknown('', () => showReport(context, subject, page));
}

async function openTyped(context: ShopContext): Promise<Screen> {
    const typed = wordsOf(context);
    if (typed === '') {
        return showReport(context, '', 1);
    }
    const wanted = toHandle(typed);
    const found = (await readCategories(context.shop.scope)).find(
        ({ handle, name }) => handle === wanted || toHandle(name) === wanted,
    );
    return found === undefined
        ? unknownCategory(typed)
        : showReport(context, found.id, 1);
}

const part: TelegramPart = {
    command: {
        name: 'statiegeld',
        open: openTyped,
        screen: ScreenCode.Deposits,
    },
    screens: [{ code: ScreenCode.Deposits, open: show, role: Role.Staff }],
};

export default part;
