import * as z from 'zod';

import { FaultReason } from '../board/board-state';
import { word } from '../words';

export const FileFault = z.object({
    photo: z.string().optional(),
    reason: z.enum([FaultReason.Photo, FaultReason.Other]),
    text: z.string(),
});
export type FileFault = z.infer<typeof FileFault>;

export const NOT_MADE: FileFault = {
    reason: FaultReason.Other,
    text: word('failed_other'),
};

export function photoFault(photo: string): FileFault {
    return photo === ''
        ? { reason: FaultReason.Photo, text: word('failed_photo') }
        : {
              photo,
              reason: FaultReason.Photo,
              text: word('failed_photo_of', photo),
          };
}

export const TOO_MANY_FILES: FileFault = {
    reason: FaultReason.Other,
    text: 'Te veel aanvragen. Probeer het later opnieuw.',
};
