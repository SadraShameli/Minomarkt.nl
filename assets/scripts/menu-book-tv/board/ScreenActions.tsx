import type { FileExtension, FileType } from '~/scripts/menu-book-tv/format';

import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';
import { ActionMenu, type ActionMenuItem } from '~/scripts/ui/ActionMenu';

const FILE_TYPE_LABELS: Readonly<Record<FileExtension, MenuLabel>> = {
    pdf: MenuLabel.ScreenFormatPdf,
    png: MenuLabel.ScreenFormatPng,
};

export function ScreenActions({
    fileTypes,
    onDownload,
    onView,
}: {
    fileTypes: readonly FileType[];
    onDownload: (fileTypes: readonly FileType[]) => void;
    onView: () => void;
}) {
    const labels = useLabels();
    const download = labels.text(MenuLabel.ScreenDownload);
    const formatLabel = (fileType: FileType): string =>
        labels.text(FILE_TYPE_LABELS[fileType.extension]);

    const items: ActionMenuItem[] = [
        {
            key: 'view',
            label: labels.text(MenuLabel.ScreenView),
            onSelect: onView,
        },
        ...fileTypes.map((fileType) => ({
            key: fileType.extension,
            label: `${download} ${formatLabel(fileType)}`,
            onSelect: () => onDownload([fileType]),
        })),
    ];
    if (fileTypes.length > 1) {
        items.push({
            key: 'all',
            label: `${download} ${fileTypes.map(formatLabel).join(' + ')}`,
            onSelect: () => onDownload(fileTypes),
        });
    }

    return (
        <ActionMenu
            items={items}
            label={labels.text(MenuLabel.ScreenActions)}
        />
    );
}
