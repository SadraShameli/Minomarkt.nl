import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';

import { readSettings } from '~/server/shop';

import { CartMessages } from './cart-messages';
import { offerAmount } from './welcome/welcome-state';

export async function CartMessagesPlace() {
    const settings = await readSettings();

    return (
        <CartMessages
            welcomeAmount={
                !isProblem(settings) && settings.welcome.enabled
                    ? offerAmount(settings.welcome)
                    : null
            }
        />
    );
}
