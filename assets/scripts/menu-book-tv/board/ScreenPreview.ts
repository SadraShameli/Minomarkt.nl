import type { FileType } from '~/scripts/menu-book-tv/format';

export interface ScreenPreview {
    fileType: FileType;
    title: string;
    url: string | null;
}
