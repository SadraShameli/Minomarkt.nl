'use client';

import { useChosenPages } from '~/components/frame/chosen-pages';

import { ButtonLink, type ButtonLinkProps } from './button-link';

export function OrderPageLink(props: Omit<ButtonLinkProps, 'as' | 'href'>) {
    return <ButtonLink {...props} href={useChosenPages().order} />;
}
