'use server';

import { redirect } from 'next/navigation';

import { forgetCart } from '~/features/cart/server/cart-cookie';
import { clearSession } from '~/server/session';

import { accountAddress, AccountSection } from './sections';

export async function endSession(): Promise<void> {
    await clearSession();
    await forgetCart();
}

export async function signOut(): Promise<void> {
    await endSession();
    redirect(accountAddress(AccountSection.Overview));
}
