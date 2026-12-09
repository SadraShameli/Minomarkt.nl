import type { PaperLayout as Layout } from '~/printing/protocol';

import { PaperFormat } from '~/printing/PaperFormat';
import { PaperLayout } from '~/printing/protocol';

export function PaperSelect({
    value,
    onChange,
}: {
    value: Layout;
    onChange(layout: Layout): void;
}) {
    return (
        <select
            value={value}
            onChange={(event) => {
                const layout = Object.values(PaperLayout).find(
                    (entry) => entry === event.target.value,
                );
                if (layout) onChange(layout);
            }}
        >
            {Object.values(PaperLayout).map((layout) => (
                <option key={layout} value={layout}>
                    {PaperFormat.label(layout)}
                </option>
            ))}
        </select>
    );
}
