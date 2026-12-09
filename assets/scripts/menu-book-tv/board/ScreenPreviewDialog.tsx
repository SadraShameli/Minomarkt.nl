import { useEffect, useRef } from 'react';

import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';

import type { ScreenPreview } from './ScreenPreview';

export function ScreenPreviewDialog({
    onClose,
    preview,
}: {
    onClose: () => void;
    preview: ScreenPreview | null;
}) {
    const labels = useLabels();
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) {
            return;
        }
        if (preview && !dialog.open) {
            dialog.showModal();
        }
        if (!preview && dialog.open) {
            dialog.close();
        }
    }, [preview]);

    return (
        <dialog className="mino-tv__preview" onClose={onClose} ref={dialogRef}>
            <div className="mino-tv__preview-head">
                <span className="mino-tv__preview-title">{preview?.title}</span>
                <button
                    className="mino-tv__btn"
                    onClick={onClose}
                    type="button"
                >
                    {labels.text(MenuLabel.ScreenClose)}
                </button>
            </div>
            {preview?.url ? (
                preview.fileType.paged ? (
                    <iframe
                        className="mino-tv__preview-document"
                        src={preview.url}
                        title={preview.title}
                    />
                ) : (
                    <img
                        alt={preview.title}
                        className="mino-tv__preview-image"
                        src={preview.url}
                    />
                )
            ) : (
                <p className="mino-tv__preview-status">
                    {labels.text(MenuLabel.ScreenPreparing)}
                </p>
            )}
        </dialog>
    );
}
