'use client';

import type { ReactElement, ReactNode } from 'react';

import { type AnsweredHere, List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { Pager } from '~/components/page/pager';
import { Parameter } from '~/lib/parameters';

import type { ShownList } from './shown-list';

export interface OwnListTexts {
    readonly kind: string;
    readonly noneFound: string;
    readonly pages: string;
    readonly search?: string;
}

interface OwnListProps {
    readonly address: string;
    readonly answeredHere: AnsweredHere;
    readonly children: ReactNode;
    readonly className?: string;
    readonly fault: ReactNode;
    readonly heading?: ReactElement;
    readonly list: ShownList | undefined;
    readonly texts: OwnListTexts;
}

export function OwnList({
    address,
    answeredHere,
    children,
    className,
    fault,
    heading,
    list,
    texts,
}: OwnListProps) {
    return (
        <List
            answeredHere={answeredHere}
            className={className}
            hasFailed={list === undefined}
        >
            {list === undefined ? (
                fault
            ) : (
                <>
                    <div>
                        <ListBar
                            choices={{
                                items: list.choices,
                                label: texts.kind,
                                parameter: Parameter.Kind,
                            }}
                            {...(texts.search !== undefined && {
                                search: {
                                    parameter: Parameter.Word,
                                    placeholder: texts.search,
                                    value: list.word,
                                },
                            })}
                            url={address}
                        />
                    </div>
                    <div>
                        <ListStatus
                            clearLabel={list.clearLabel}
                            count={list.count}
                            isClearShown={list.isFiltered}
                            url={address}
                        />
                    </div>
                    <ListResults>
                        {children || (
                            <ListEmpty
                                clearLabel={list.clearLabel}
                                text={list.advice}
                                title={texts.noneFound}
                                url={address}
                                {...(heading && { heading })}
                            />
                        )}
                        <Pager
                            addresses={list.pageAddresses}
                            current={list.page}
                            label={texts.pages}
                        />
                    </ListResults>
                </>
            )}
        </List>
    );
}
