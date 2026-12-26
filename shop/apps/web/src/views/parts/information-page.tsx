import {
    aboutPageNode,
    contactPageNode,
    pageTitle,
    StructuredData,
    textDescription,
} from '~/features/findability';
import type { OpenPage } from '~/server/content';

import { wordsOf } from './page-words';
import { readShopFacts } from './read-shop-facts';

export async function InformationPage({
    makeNode,
    page,
}: {
    readonly makeNode: typeof aboutPageNode | typeof contactPageNode;
    readonly page: OpenPage;
}) {
    const facts = await readShopFacts();
    if (facts === null) {
        return null;
    }
    const {
        address,
        madeAt = null,
        photo,
        searchDescription,
        searchTitle,
        title,
        updatedAt,
    } = page;
    const node = makeNode(
        {
            address,
            changedAt: updatedAt,
            description: textDescription({
                searchDescription,
                summary: '',
                text: wordsOf(page),
            }),
            headline: title,
            madeAt,
            name: pageTitle({ name: title, searchTitle }),
            photo,
        },
        facts,
    );

    return <StructuredData address={address} nodes={[node]} />;
}
