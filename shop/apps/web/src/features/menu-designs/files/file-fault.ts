import { word } from '../words';

export interface FileFault {
    readonly photo?: string;
    readonly text: string;
}

export const NOT_MADE: FileFault = { text: word('failed_other') };

export const TOO_MANY_FILES: FileFault = {
    text: 'Te veel aanvragen. Probeer het later opnieuw.',
};

export function photoFault(photo: string): FileFault {
    return {
        photo,
        text:
            photo === ''
                ? word('failed_photo')
                : word('failed_photo_of', photo),
    };
}
