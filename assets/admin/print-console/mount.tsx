import { createRoot } from 'react-dom/client';

import { PrintConsole } from '~/admin/print-console/PrintConsole';
import { configSchema } from '~/printing/contracts';

export function mountPrintConsole(root: HTMLElement): void {
    const raw: unknown = JSON.parse(root.dataset.configJson ?? '{}');
    const config = configSchema.parse(raw);
    createRoot(root).render(<PrintConsole config={config} />);
}
