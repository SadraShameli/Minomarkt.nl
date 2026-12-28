import { toHandle } from '@medusajs/framework/utils';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import { Role } from '@minomarkt/shared/values/people';

import { HOME_BUTTON, orMissing } from '~/telegram/answer';
import type { ShopContext } from '~/telegram/context';
import { refreshButton, toScreen, wordsOf } from '~/telegram/order-list';
import type { Pressed, TelegramPart } from '~/telegram/part';
import { pageOf, type Screen } from '~/telegram/screen';
import { reportScreen } from '~/telegram/screens/report';
import {
    type Category,
    readCategories,
    readDeposits,
} from '~/workflows/reports/read/deposits';

const CATEGORIES = 'categories.';

const CATEGORIES_BUTTON = toScreen(
    ScreenCode.Deposits,
    'Productcategorieën',
    CATEGORIES,
);

const REPORT_BUTTON = toScreen(ScreenCode.Deposits, ButtonText.Back);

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

function categoriesScreen(
    categories: readonly Category[],
    wanted: number,
): Screen {
    const { items, page, total } = pageOf(categories, wanted);
    return {
        back: [
            REPORT_BUTTON,
            refreshButton(ScreenCode.Deposits, CATEGORIES, page),
        ],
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
    page: number,
): Promise<Screen> {
    const view = await readDeposits(scope, {
        category: category || null,
        period: null,
    });
    return reportScreen(view, {
        back: category === '' ? HOME_BUTTON : REPORT_BUTTON,
        code: ScreenCode.Deposits,
        page,
        rows: [[CATEGORIES_BUTTON]],
        sign: Sign.Deposit,
        subject: category,
    });
}

async function show(
    context: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    return subject === CATEGORIES
        ? categoriesScreen(await readCategories(context.shop.scope), page)
        : orMissing(
              () => showReport(context, subject, page),
              () => unknownCategory(''),
          );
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
