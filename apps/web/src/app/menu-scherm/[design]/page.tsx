import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Viewport } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { cache } from 'react';

import { DESIGNS } from '~/features/menu-designs/designs/registry';
import { PageQuestion } from '~/features/menu-designs/files/design-page';
import { loadDesigns } from '~/features/menu-designs/menu/load-designs';
import type { SearchParams } from '~/views/types';

import { PrintSheets } from './print-sheets';

interface DesignPageProps {
    readonly params: Promise<{ readonly design: string }>;
    readonly searchParams: SearchParams;
}

const readDesign = cache(async (address: string) => {
    await connection();
    const loaded = await loadDesigns();
    if (isProblem(loaded)) {
        throw new Error(`The menu could not be read: ${loaded.code}`);
    }
    const design = loaded.designs.find((one) => one.address === address);
    if (design === undefined) {
        notFound();
    }
    return { design, menu: loaded.menu };
});

export async function generateViewport({
    params,
}: DesignPageProps): Promise<Viewport> {
    const { design } = await readDesign((await params).design);
    return {
        initialScale: undefined,
        width: DESIGNS[design.key].format.widthPx,
    };
}

export default async function DesignPage({
    params,
    searchParams,
}: DesignPageProps) {
    const question = PageQuestion.safeParse(await searchParams);
    if (!question.success) {
        notFound();
    }
    const { design, menu } = await readDesign((await params).design);
    const { screens, theme } = question.data;

    return (
        <PrintSheets
            asked={screens}
            designKey={design.key}
            menu={menu}
            theme={theme}
            values={design.values}
        />
    );
}
