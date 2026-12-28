import * as z from 'zod';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ActionButton } from '~/components/page/page-actions';
import { Panel, PanelTone } from '~/components/page/panels';
import { Photo } from '~/components/photo/photo';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { cn } from '~/lib/utils';
import type { ContentBlock } from '~/server/content-view';
import { actionOf } from '~/views/parts/actions';
import { LinkValue, TextValue, Words } from '~/views/parts/block-values';
import { PanelText } from '~/views/parts/panel-text';
import { PanelTitle } from '~/views/parts/panel-title';

const Values = z.object({ button: LinkValue, text: TextValue, title: Words });

const PHOTO_SIZES =
    '(max-width: 50em) calc(50vw - 26px), min(25vw - 46px, 312px)';

export function MenuOrder({
    block,
    id,
    photos,
}: {
    readonly block: ContentBlock;
    readonly id: string | undefined;
    readonly photos: readonly PhotoView[];
}) {
    const { button, text, title } = Values.parse(block);
    const action = actionOf(button);

    return (
        <Panel
            className="desktop:grid desktop:grid-cols-2 desktop:items-center desktop:gap-x-18 desktop:gap-y-8"
            id={id}
            tone={PanelTone.Terra}
        >
            <div>
                <PanelTitle>{title}</PanelTitle>
                <PanelText
                    className="mt-3 mb-4 max-w-[32ch] desktop:mt-5 desktop:mb-7.5 desktop:text-[21px]"
                    text={text}
                />
                {action && (
                    <Enter
                        effect={EntranceEffect.Rise}
                        render={<ActionButton link={action} />}
                    />
                )}
            </div>
            {photos.length > 0 && (
                <div
                    className={cn(
                        'mt-[23px] grid grid-cols-2 gap-[11px] desktop:mt-0 desktop:gap-5',
                        photos.length === 1 && 'max-w-[520px] grid-cols-1',
                    )}
                >
                    {photos.map((photo) => (
                        <Enter
                            className="relative aspect-square overflow-clip rounded-[24px] desktop:rounded-[36px]"
                            effect={EntranceEffect.Drawing}
                            key={photo.id}
                        >
                            <Photo
                                boxShape={1}
                                photo={photo}
                                sizes={PHOTO_SIZES}
                            />
                        </Enter>
                    ))}
                </div>
            )}
        </Panel>
    );
}
