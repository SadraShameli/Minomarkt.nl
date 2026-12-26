import { MessageKind } from '@minomarkt/shared/values/message-kinds';

export type RequestMailKind =
    | typeof MessageKind.FormReceipt
    | typeof MessageKind.ShopFormDoubtful
    | typeof MessageKind.ShopFormNew
    | typeof MessageKind.ShopFormNewsletter;

export const RequestNote = {
    Received: 'received',
    FoundReal: 'found_real',
    ReceiptSkipped: 'receipt_skipped',
    ShopMailSkipped: 'shop_mail_skipped',
} as const;

export type RequestNote = (typeof RequestNote)[keyof typeof RequestNote];

export function skippedNote(kind: RequestMailKind): RequestNote {
    return kind === MessageKind.FormReceipt
        ? RequestNote.ReceiptSkipped
        : RequestNote.ShopMailSkipped;
}
