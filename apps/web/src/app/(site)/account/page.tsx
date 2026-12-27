import { AccountDashboard } from '~/features/account/account-dashboard';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { readPage } from '~/server/content';
import { OpenPageView } from '~/views/content-page';
import type { SearchParams } from '~/views/types';

interface AccountPageProps {
    readonly searchParams: SearchParams;
}

export default async function AccountPage({ searchParams }: AccountPageProps) {
    await searchParams;
    const page = await readPage(accountAddress(AccountSection.Overview));

    return page === null || page.needsPassword ? (
        <AccountDashboard heading="" intro="" searchParams={searchParams} />
    ) : (
        <OpenPageView page={page} searchParams={searchParams} />
    );
}
