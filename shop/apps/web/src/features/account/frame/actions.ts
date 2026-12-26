'use server';

import { redirect } from 'next/navigation';

import { clearSession } from '~/server/session';

import { accountAddress, AccountSection } from './sections';

export async function endSession(): Promise<void> {
    await clearSession();
}

export async function signOut(): Promise<void> {
    await clearSession();
    redirect(accountAddress(AccountSection.Overview));
}
