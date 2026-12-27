import type { ReactNode } from 'react';

import { type PageAction, PageActions } from '~/components/page/page-actions';
import { Photo } from '~/components/photo/photo';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { unbroken } from '~/lib/unbroken';
import type { TextView } from '~/server/content-view';

import { SiteText, TEXT_PHOTO_SIZES } from './site-text';

const PARAGRAPHS = /\n\s*\n/;
const PHOTO_SHAPE = 4 / 3;
const PART = 'mt-space-20-24 first:mt-0';

function SectionText({ text }: { readonly text: string | TextView }) {
    return typeof text === 'string' ? (
        <div className="max-w-[38em]">
            {text.split(PARAGRAPHS).map((paragraph, place) => (
                <p
                    className="whitespace-pre-line not-first:mt-space-11-12"
                    key={place}
                >
                    {unbroken(paragraph)}
                </p>
            ))}
        </div>
    ) : (
        <SiteText
            className="typeset-answer max-w-[38em] [--typeset-flow:var(--spacing-space-11-12)]"
            text={text}
        />
    );
}

function SectionPhotos({ photos }: { readonly photos: readonly PhotoView[] }) {
    const [first, ...others] = photos;

    return others.length === 0 ? (
        first && (
            <div className={PART}>
                <Photo
                    className="block h-auto max-h-[70svh] max-w-full rounded-corner-24-28 object-cover"
                    photo={first}
                    sizes={TEXT_PHOTO_SIZES}
                />
            </div>
        )
    ) : (
        <div
            className={`${PART} grid grid-cols-[repeat(auto-fit,minmax(min(100%,var(--spacing-size-190-220)),1fr))] gap-space-11-12`}
        >
            {photos.map((photo) => (
                <div
                    className="relative aspect-4/3 max-h-[70svh] overflow-clip rounded-corner-24-28"
                    key={photo.id}
                >
                    <Photo
                        boxShape={PHOTO_SHAPE}
                        photo={photo}
                        sizes={TEXT_PHOTO_SIZES}
                    />
                </div>
            ))}
        </div>
    );
}

export interface SectionProps {
    readonly actions?: readonly PageAction[];
    readonly children?: ReactNode;
    readonly lines?: readonly ReactNode[];
    readonly photos?: readonly PhotoView[];
    readonly text?: string | TextView | null;
    readonly title?: string;
}

export function Section({
    actions = [],
    children,
    lines = [],
    photos = [],
    text = null,
    title = '',
}: SectionProps) {
    return (
        <>
            {title !== '' && (
                <h2 className="mb-space-14-16 text-[calc(clamp(30px,3.3vw,48px)*var(--title-scale))] leading-none font-extrabold tracking-[-0.03em]">
                    {unbroken(title)}
                </h2>
            )}
            {text !== null && text !== '' && <SectionText text={text} />}
            {lines.length > 0 && (
                <ul className="grid gap-2 not-first:mt-space-14-16">
                    {lines.map((line, place) => (
                        <li
                            className="relative ps-space-23-28 before:absolute before:start-1 before:top-[0.58em] before:size-[9px] before:rounded-pill before:bg-primary-600"
                            key={place}
                        >
                            {typeof line === 'string' ? unbroken(line) : line}
                        </li>
                    ))}
                </ul>
            )}
            <SectionPhotos
                photos={photos.map((photo) => ({
                    ...photo,
                    alternativeText: photo.alternativeText || title,
                }))}
            />
            {children && <div className={PART}>{children}</div>}
            <PageActions actions={actions} className="mt-space-20-24" />
        </>
    );
}
