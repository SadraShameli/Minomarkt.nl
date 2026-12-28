import { isProblem } from '@minomarkt/shared/shapes/answers';
import { CodeInput } from '@minomarkt/shared/shapes/basics';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { connection } from 'next/server';

import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { orderingOffText } from '~/components/problem-text/checkout';
import { readShopWords } from '~/components/problem-text/read-shop-words';
import { TestOrderForm } from '~/features/pickup-status';
import { checkOrderPass } from '~/server/shop';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('checkout.testOrder');
    return {
        referrer: 'strict-origin',
        robots: { follow: false, index: false },
        title: t('title'),
    };
}

async function readFault(link: CodeInput | undefined): Promise<string | null> {
    const words = await readShopWords();
    if (link === undefined) {
        return orderingOffText(null, words);
    }
    const pass = await checkOrderPass(link);
    if (isProblem(pass)) {
        return words.faults('general');
    }
    return pass.works ? null : orderingOffText(null, words);
}

export default async function TestOrderPage({
    searchParams,
}: PageProps<'/[locale]/afrekenen/testbestelling'>) {
    await connection();
    const link = CodeInput.safeParse(await searchParams).data;
    const [fault, t] = await Promise.all([
        readFault(link),
        getTranslations('checkout.testOrder'),
    ]);

    return (
        <main>
            <Panels>
                <Panel tone={PanelTone.Light}>
                    <PageTitle className="mb-space-20-24" title={t('title')} />
                    {link && fault === null ? (
                        <PartMessages parts={['checkout']}>
                            <TestOrderForm code={link.code} />
                        </PartMessages>
                    ) : (
                        <p>{fault}</p>
                    )}
                </Panel>
            </Panels>
        </main>
    );
}
