import { Alert } from '@medusajs/ui';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import { useTranslation } from 'react-i18next';

import { Block } from '../../../components/reports/report.tsx';

const DIFFERENCES = 'Verschillen';
const CHECK = 'Controle';

function isCheck({ title }: ReportBlock): boolean {
    return title === CHECK || title === DIFFERENCES;
}

export function Check({ view }: { readonly view: ReportView }) {
    const { t } = useTranslation('reports');
    const differences = view.blocks.find(({ title }) => title === DIFFERENCES);
    if (differences !== undefined) {
        return (
            <>
                <Alert variant="warning">{t('tax.differ')}</Alert>
                <Block block={differences} />
            </>
        );
    }
    return view.blocks
        .filter(isCheck)
        .map((block) => <Block block={block} key={block.title} />);
}

export function withoutCheck({ blocks }: ReportView): ReportBlock[] {
    return blocks.filter((block) => !isCheck(block));
}
