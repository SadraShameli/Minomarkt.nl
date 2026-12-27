import { word } from '~/features/menu-designs/words';

export interface FileFault {
    readonly photo?: string;
    readonly text: string;
}

export const NOT_MADE: FileFault = { text: word('failed_other') };

export const SIGNED_OUT: FileFault = { text: word('failed_signed_out') };

export function photoFault(photo: string): FileFault {
    return {
        photo,
        text:
            photo === ''
                ? word('failed_photo')
                : word('failed_photo_of', photo),
    };
}
