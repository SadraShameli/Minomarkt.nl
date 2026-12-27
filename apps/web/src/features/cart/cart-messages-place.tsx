import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getLocale } from 'next-intl/server';

import { readSettings } from '~/server/shop';

import { CartMessages } from './cart-messages';
import { offerAmount } from './welcome/welcome-state';

export async function CartMessagesPlace() {
    const [locale, settings] = await Promise.all([
        getLocale(),
        readSettings(),
    ]);

    return (
        <CartMessages
            welcomeAmount={
                !isProblem(settings) && settings.welcome.enabled
                    ? offerAmount(settings.welcome, locale)
                    : null
            }
        />
    );
}
