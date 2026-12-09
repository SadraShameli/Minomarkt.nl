import { create } from 'qrcode';
import { useMemo } from 'react';

function modulePath(url: string): { path: string; size: number } {
    const { modules } = create(url, { errorCorrectionLevel: 'M' });
    const cells: string[] = [];
    for (let row = 0; row < modules.size; row++) {
        for (let column = 0; column < modules.size; column++) {
            if (modules.get(row, column)) {
                cells.push(`M${column} ${row}h1v1h-1z`);
            }
        }
    }
    return { path: cells.join(''), size: modules.size };
}

export function QrCode({ url }: { url: string }) {
    const { path, size } = useMemo(() => modulePath(url), [url]);

    return (
        <svg
            aria-label={url}
            className="mino-tv-qr"
            role="img"
            shapeRendering="crispEdges"
            viewBox={`0 0 ${size} ${size}`}
        >
            <path d={path} fill="currentColor" />
        </svg>
    );
}
