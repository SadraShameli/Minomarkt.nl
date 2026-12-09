import { PaperLayout } from '~/printing/protocol';
import { ReceiptError } from '~/printing/ReceiptError';

export class ReceiptPrinter {
    static init(): void {
        const print = (): void => {
            void document.fonts.ready.then(() => {
                ReceiptPrinter.preparePaper();
                document.body.dataset.minoReceiptReady = '1';
                if (document.body.dataset.minoReceiptAutoprint === '1') {
                    window.setTimeout(() => window.print(), 0);
                }
            });
        };
        if (document.readyState === 'complete') {
            print();
        } else {
            window.addEventListener('load', print, { once: true });
        }
    }

    private static preparePaper(): void {
        if (document.body.dataset.minoReceiptLayout !== PaperLayout.Thermal) {
            return;
        }
        const sheet = document.querySelector<HTMLLinkElement>(
            '[data-mino-receipt-styles]',
        )?.sheet;
        const page = Array.from(sheet?.cssRules ?? []).find(
            (rule): rule is CSSPageRule => rule instanceof CSSPageRule,
        );
        if (!page) {
            throw new ReceiptError('receipt page rules unavailable');
        }
        const width = document.body.getBoundingClientRect().width;
        const height =
            Math.ceil(document.body.getBoundingClientRect().height) + 1;
        page.style.setProperty('size', `${width}px ${height}px`);
    }
}

ReceiptPrinter.init();
