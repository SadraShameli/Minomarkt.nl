import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { useTranslations } from 'next-intl';

import { Panel, PanelTone } from '~/components/page/panels';
import { AccountEmpty } from '~/features/account/frame/account-empty';
import { AccountFrame } from '~/features/account/frame/account-frame';
import { AccountListFault } from '~/features/account/frame/faults';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';

import { OwnSaved } from './own-saved';

interface SavedPageProps {
    readonly depositMode: DepositMode;
    readonly owner: Id;
    readonly showsPoints: boolean;
}

export function SavedPage({ depositMode, owner, showsPoints }: SavedPageProps) {
    const t = useTranslations('account');

    return (
        <AccountFrame section={AccountSection.Saved} showsPoints={showsPoints}>
            <Panel tone={PanelTone.Light}>
                <OwnSaved
                    depositMode={depositMode}
                    empty={<AccountEmpty title={t('saved.empty')} />}
                    fault={
                        <AccountListFault
                            address={accountAddress(AccountSection.Saved)}
                        />
                    }
                    owner={owner}
                    texts={{
                        kind: t('frame.kind'),
                        noneFound: t('saved.noneFound'),
                        pages: t('saved.pages'),
                        search: t('saved.search'),
                    }}
                />
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
