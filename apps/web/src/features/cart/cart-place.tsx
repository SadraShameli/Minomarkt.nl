import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { ReactNode } from 'react';

import { readSettings } from '~/server/shop';

import { CartProvider } from './cart-provider';

export async function CartPlace({
    children,
}: {
    readonly children: ReactNode;
}) {
    const settings = await readSettings();

    return (
        <CartProvider
            depositMode={
                isProblem(settings) ? null : settings.ordering.depositMode
            }
        >
            {children}
        </CartProvider>
    );
}
