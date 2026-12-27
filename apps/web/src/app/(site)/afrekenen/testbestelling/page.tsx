import { CodeInput, isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { connection } from 'next/server';

import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { orderingOffText } from '~/components/problem-text/checkout';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { TestOrderForm } from '~/features/pickup-status';
import { checkOrderPass } from '~/server/shop';
import type { SearchParams } from '~/views/types';

export const metadata: Metadata = {
    referrer: 'strict-origin',
    robots: { follow: false, index: false },
    title: 'Testbestelling',
};

async function readFault(link: CodeInput | undefined): Promise<string | null> {
    if (link === undefined) {
        return orderingOffText(null);
    }
    const pass = await checkOrderPass(link);
    if (isProblem(pass)) {
        return GENERAL_FAULT;
    }
    return pass.works ? null : orderingOffText(null);
}

export default async function TestOrderPage({
    searchParams,
}: {
    readonly searchParams: SearchParams;
}) {
    await connection();
    const link = CodeInput.safeParse(await searchParams).data;
    const fault = await readFault(link);

    return (
        <main>
            <Panels>
                <Panel tone={PanelTone.Light}>
                    <PageTitle
                        className="mb-space-20-24"
                        title="Testbestelling"
                    />
                    {link && fault === null ? (
                        <TestOrderForm code={link.code} />
                    ) : (
                        <p>{fault}</p>
                    )}
                </Panel>
            </Panels>
        </main>
    );
}
