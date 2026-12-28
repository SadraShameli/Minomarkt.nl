import { AccountDashboard as AccountBlock } from '~/blocks/account-dashboard/account-dashboard';
import { AccountDashboard } from '~/features/account/account-dashboard';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { readPage } from '~/server/content/pages';
import { neededBlock } from '~/views/parts/page-blocks';
import { ScreenBlock } from '~/views/screen-block';

export default async function AccountPage({
    searchParams,
}: PageProps<'/[locale]/account'>) {
    await searchParams;
    const page = await readPage(accountAddress(AccountSection.Overview));

    return page === null || page.needsPassword ? (
        <AccountDashboard heading="" intro="" searchParams={searchParams} />
    ) : (
        <ScreenBlock
            block={neededBlock(page.blocks, 'account-dashboard')}
            page={page}
            searchParams={searchParams}
            View={AccountBlock}
        />
    );
}
