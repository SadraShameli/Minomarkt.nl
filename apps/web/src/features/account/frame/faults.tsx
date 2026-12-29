import { useTranslations } from 'next-intl';

import { ButtonLink } from '~/components/page/button-link';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';

import { ACCOUNT_TEXT } from './account-looks';

export function AccountListFault({ address }: { readonly address: string }) {
    const faults = useTranslations('faults');
    const t = useTranslations('account.frame');

    return (
        <>
            <p className={ACCOUNT_TEXT} role="alert">
                {faults('general')}
            </p>
            <ButtonLink
                as="a"
                className="mt-space-20-24"
                href={address}
                variant="dark"
            >
                {t('retry')}
            </ButtonLink>
        </>
    );
}

export function AccountOutOfReach({ address }: { readonly address: string }) {
    const faults = useTranslations('faults');
    const t = useTranslations('account.frame');

    return (
        <Panels>
            <Panel isTall tone={PanelTone.Sand}>
                <PageTitle title={t('titles.account')} />
                <p className={ACCOUNT_TEXT} role="alert">
                    {faults('general')}
                </p>
                <ButtonLink
                    as="a"
                    className="mt-space-20-24"
                    href={address}
                    variant="dark"
                >
                    {t('retry')}
                </ButtonLink>
            </Panel>
        </Panels>
    );
}
