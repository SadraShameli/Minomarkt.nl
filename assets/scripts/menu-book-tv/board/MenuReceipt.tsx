import clsx from 'clsx';
import { useEffect, useId, useState } from 'react';

import { ExportPhase } from '~/scripts/menu-book-tv/export';
import { FileType } from '~/scripts/menu-book-tv/format';
import { MenuLabel, useLabels } from '~/scripts/menu-book-tv/menu';
import { footerRegion, footerTop, isInside } from '~/scripts/order-bar';

import { useBoard } from './BoardContext';
import { BoardWords } from './BoardWords';
import { Icon } from './Icon';
import { ReceiptAction, ReceiptExtra } from './ReceiptAction';
import { ReceiptLine } from './ReceiptLine';
import { ThemeChoice } from './ThemeChoice';

const BESIDE_QUERY = '(min-width: 62.5625em)';
const FOOTER = '.mino-footer';

function useMedia(query: string): boolean {
    const [matches, setMatches] = useState(
        () => window.matchMedia(query).matches,
    );
    useEffect(() => {
        const media = window.matchMedia(query);
        const update = (): void => setMatches(media.matches);
        media.addEventListener('change', update);

        return () => media.removeEventListener('change', update);
    }, [query]);

    return matches;
}

function useFooterInView(): boolean {
    const [isInView, setIsInView] = useState(false);
    useEffect(() => {
        const footer = document.querySelector<HTMLElement>(FOOTER);
        const update = (): void =>
            setIsInView(
                footer !== null && isInside([footerRegion(footerTop(footer))]),
            );
        update();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        const sizes = new ResizeObserver(update);
        sizes.observe(document.body);

        return () => {
            sizes.disconnect();
            window.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
        };
    }, []);

    return isInView;
}

export function MenuReceipt() {
    const labels = useLabels();
    const { actions, board, job, printTypes } = useBoard();
    const isBeside = useMedia(BESIDE_QUERY);
    const isAway = useFooterInView() && !isBeside;
    const [isOpen, setIsOpen] = useState(false);
    const detailsId = useId();
    const { chosen, chosenDesigns, screens } = board;
    const isEmpty = chosen.length === 0;
    const hasPages = (isEmpty ? screens : chosen).some(
        ({ format }) => format.page !== null,
    );
    const showsDetails = isBeside || isOpen;
    const title = (
        <span className="mino-menu-receipt__summary">
            <strong className="mino-menu-receipt__title">
                {labels.text(MenuLabel.ReceiptTitle)}
            </strong>
            <span className="mino-menu-receipt__count">
                {isEmpty
                    ? labels.text(MenuLabel.ReceiptEmpty)
                    : labels.fill(MenuLabel.ReceiptCount, chosen.length)}
            </span>
        </span>
    );

    return (
        <section
            aria-label={labels.text(MenuLabel.ReceiptTitle)}
            className={clsx(
                'mino-menu-receipt',
                isAway && 'mino-menu-receipt--away',
                isOpen && 'mino-menu-receipt--open',
                (job.phase === ExportPhase.Busy ||
                    job.phase === ExportPhase.Failed) &&
                    'mino-menu-receipt--working',
            )}
            inert={isAway}
        >
            <span
                aria-hidden="true"
                className="mino-menu-receipt__slot"
                data-mino-receipt-target
            />
            <div className="mino-menu-receipt__paper">
                {isBeside ? (
                    <h2 className="mino-menu-receipt__head">{title}</h2>
                ) : (
                    <button
                        aria-controls={detailsId}
                        aria-expanded={isOpen}
                        className="mino-menu-receipt__head"
                        data-mino-receipt-target
                        onClick={() => setIsOpen(!isOpen)}
                        type="button"
                    >
                        {title}
                        <Icon
                            className="mino-menu-receipt__chevron"
                            name="chevron"
                        />
                    </button>
                )}
                <div className="mino-menu-receipt__fold" id={detailsId}>
                    <div
                        className="mino-menu-receipt__details"
                        inert={!showsDetails}
                    >
                        <ThemeChoice className="mino-theme-choice--full" />
                        {isEmpty ? (
                            <p className="mino-menu-receipt__hint">
                                {new BoardWords(labels).hint(board.designs)}
                            </p>
                        ) : (
                            <ul className="mino-menu-receipt__lines">
                                {showsDetails &&
                                    chosenDesigns.map((line) => (
                                        <ReceiptLine
                                            key={line.design.key}
                                            {...line}
                                        />
                                    ))}
                            </ul>
                        )}
                        {hasPages && (
                            <div
                                aria-label={labels.text(
                                    MenuLabel.ReceiptFormats,
                                )}
                                className="mino-menu-receipt__formats"
                                role="group"
                            >
                                <span className="mino-menu-receipt__label">
                                    {labels.text(MenuLabel.ReceiptFormats)}
                                </span>
                                {FileType.printable.map((type) => (
                                    <button
                                        aria-pressed={printTypes.includes(type)}
                                        className="mino-menu-receipt__format"
                                        key={type.extension}
                                        onClick={() =>
                                            actions.togglePrintType(type)
                                        }
                                        type="button"
                                    >
                                        <Icon name="check" />
                                        {type.label}
                                    </button>
                                ))}
                            </div>
                        )}
                        {!isBeside && (
                            <ReceiptExtra className="mino-menu-receipt__inner-extra" />
                        )}
                    </div>
                </div>
                <ReceiptAction />
            </div>
        </section>
    );
}
