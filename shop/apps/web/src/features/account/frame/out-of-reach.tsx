import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { buttonVariants } from '~/components/ui/button';

import { ACCOUNT_TEXT } from './account-frame';

export function AccountOutOfReach({ address }: { readonly address: string }) {
    return (
        <main>
            <Panels>
                <Panel isTall tone={PanelTone.Sand}>
                    <PageTitle title="Mijn account" />
                    <p className={ACCOUNT_TEXT} role="alert">
                        {GENERAL_FAULT}
                    </p>
                    <a
                        className={buttonVariants({
                            className: 'mt-space-24',
                            variant: 'dark',
                        })}
                        href={address}
                    >
                        Probeer opnieuw
                    </a>
                </Panel>
            </Panels>
        </main>
    );
}
