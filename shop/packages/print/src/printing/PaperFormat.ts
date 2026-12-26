import type { PaperLayout as Layout } from '~/printing/protocol';

import { PaperLayout } from '~/printing/protocol';

export class PaperFormat {
    private static readonly labels: Readonly<Record<Layout, string>> = {
        [PaperLayout.A4]: 'A4',
        [PaperLayout.Thermal]: '80 mm',
    };

    static label(layout: Layout): string {
        return PaperFormat.labels[layout];
    }
}
