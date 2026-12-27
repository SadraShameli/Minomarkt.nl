import { isProblem } from '@minomarkt/shared/shapes/answers';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { PageQuestion } from '~/features/menu-designs/files/design-page';
import { loadDesigns } from '~/features/menu-designs/menu/load-designs';
import type { SearchParams } from '~/views/types';

import { PrintSheets } from './print-sheets';

export default async function DesignPage({
    params,
    searchParams,
}: {
    readonly params: Promise<{ readonly design: string }>;
    readonly searchParams: SearchParams;
}) {
    await connection();
    const [{ design: address }, asked] = await Promise.all([
        params,
        searchParams,
    ]);
    const question = PageQuestion.safeParse(asked);
    if (!question.success) {
        notFound();
    }
    const loaded = await loadDesigns();
    if (isProblem(loaded)) {
        throw new Error(`The menu could not be read: ${loaded.code}`);
    }
    const design = loaded.designs.find((one) => one.address === address);
    if (design === undefined) {
        notFound();
    }
    const { screens, theme } = question.data;

    return (
        <PrintSheets
            asked={screens}
            designKey={design.key}
            menu={loaded.menu}
            theme={theme}
            values={design.values}
        />
    );
}
