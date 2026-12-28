import * as z from 'zod';

import { Words } from '~/views/parts/block-values';
import { DrawingList, PartValues } from '~/views/parts/drawing-list';
import { Section } from '~/views/parts/section';
import type { BlockProps } from '~/views/types';

const Values = z.object({ parts: PartValues, title: Words });

export function SplitIcon({ block }: BlockProps) {
    const { parts, title } = Values.parse(block);

    return (
        <Section title={title}>
            {parts.length > 0 && <DrawingList isNarrow parts={parts} />}
        </Section>
    );
}
