import { AccountDashboard } from '~/features/account/account-dashboard';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { readPage } from '~/server/content/pages';
import { OpenPageView } from '~/views/content-page';

export default async function AccountPage({
    searchParams,
}: PageProps<'/[locale]/account'>) {
    await searchParams;
    const page = await readPage(accountAddress(AccountSection.Overview));

    return page === null || page.needsPassword ? (
        <AccountDashboard heading="" intro="" searchParams={searchParams} />
    ) : (
        <OpenPageView page={page} searchParams={searchParams} />
    );
}
