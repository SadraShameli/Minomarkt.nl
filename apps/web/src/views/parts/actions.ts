import type { PageAction } from '~/components/page/page-actions';
import { ButtonLook } from '~/content/fields/button';
import type { LinkView } from '~/server/content-view';

export function actionOf(link: LinkView | null): PageAction | null {
    return link === null || link.text.trim() === ''
        ? null
        : {
              isText: link.look === ButtonLook.Arrow,
              opensNewTab: link.newTab,
              title: link.text.trim(),
              url: link.address,
          };
}

export function actionsOf(links: readonly (LinkView | null)[]): PageAction[] {
    return links.map(actionOf).filter((action) => action !== null);
}
