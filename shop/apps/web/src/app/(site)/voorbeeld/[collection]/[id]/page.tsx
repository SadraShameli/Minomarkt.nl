import { RichText } from '@payloadcms/richtext-lexical/react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { ComponentProps, ComponentType } from 'react';

import { LivePreview } from '~/content/admin/live-preview';
import { blockViews } from '~/content/lists/made-views';
import { environment } from '~/environment';
import {
    type ContentBlock,
    type OpenPage,
    readDraft,
} from '~/server/content';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Voorbeeld',
};

type BlockView = ComponentType<{
    readonly block: ContentBlock;
    readonly page: OpenPage;
    readonly place: 'part';
}>;

const VIEWS = blockViews as Readonly<Record<string, BlockView | undefined>>;

type TextOfEditor = ComponentProps<typeof RichText>['data'];

export default async function PreviewPage({
    params,
}: {
    readonly params: Promise<{ collection: string; id: string }>;
}) {
    await connection();
    const { collection, id } = await params;
    const page = await readDraft(collection, id);
    if (page === null) {
        notFound();
    }
    return (
        <main>
            <LivePreview serverUrl={environment.SITE_ADDRESS} />
            <h1>{page.title}</h1>
            {page.text !== null && (
                <RichText data={page.text as unknown as TextOfEditor} />
            )}
            {page.blocks.map((block) => {
                const View = VIEWS[block.blockType];
                return (
                    View !== undefined && (
                        <View
                            block={block}
                            key={block.id}
                            page={page}
                            place="part"
                        />
                    )
                );
            })}
        </main>
    );
}
