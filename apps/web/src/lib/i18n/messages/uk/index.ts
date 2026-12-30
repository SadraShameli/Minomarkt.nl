import type { Translated } from '@minomarkt/shared/translated';

import type { dutchMessages } from '~/lib/i18n/messages/nl';

import { account } from './account';
import { articles } from './articles';
import { cart } from './cart';
import { checkout } from './checkout';
import { common } from './common';
import { consent } from './consent';
import { dish } from './dish';
import { faults } from './faults';
import { findability } from './findability';
import { frame } from './frame';
import { link } from './link';
import { menu } from './menu';
import { menuBoard } from './menu-board';
import { menuSheets } from './menu-sheets';
import { menuStarts } from './menu-starts';
import { offers } from './offers';
import { opening } from './opening';
import { order } from './order';
import { pages } from './pages';
import { problems } from './problems';
import { requests } from './requests';
import { search } from './search';
import { signIn } from './sign-in';

export const ukrainianMessages: Translated<typeof dutchMessages> = {
    account,
    articles,
    cart,
    checkout,
    common,
    consent,
    dish,
    faults,
    findability,
    frame,
    link,
    menu,
    menuBoard,
    menuSheets,
    menuStarts,
    offers,
    opening,
    order,
    pages,
    problems,
    requests,
    search,
    signIn,
};
