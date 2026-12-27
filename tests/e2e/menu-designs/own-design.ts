import { ownName } from '../content/content-test.ts';
import type { ContentAdmin } from '../pages/content.ts';
import { type BoardDesign, DesignKind } from './board-steps.ts';

export async function makeCreme(
    content: ContentAdmin,
    settings: Readonly<Record<string, unknown>>,
): Promise<BoardDesign> {
    const name = ownName('Verzonnen scherm');
    await content.make('menu-designs', {
        _status: 'published',
        [DesignKind.Creme]: settings,
        design: DesignKind.Creme,
        name,
        on: true,
    });
    return { address: name.toLowerCase().replaceAll(' ', '-'), name };
}
