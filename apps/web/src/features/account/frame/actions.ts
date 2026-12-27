'use server';

import { redirect } from 'next/navigation';

import { forgetCart } from '~/features/cart/server/cart-cookie';
import { clearSession, readSession } from '~/server/session';
import { endCustomerSession } from '~/server/shop';

import { accountAddress, AccountSection } from './sections';

export async function endSession(): Promise<void> {
    if ((await readSession()) !== null) {
        await endCustomerSession();
    }
    await clearSession();
    await forgetCart();
}

export async function signOut(): Promise<void> {
    await endSession();
    redirect(accountAddress(AccountSection.Overview));
}
