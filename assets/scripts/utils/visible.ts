export function isVisible(element: Element): boolean {
    return typeof element.checkVisibility === 'function'
        ? element.checkVisibility({
              checkVisibilityCSS: true,
              visibilityProperty: true,
          })
        : element.getClientRects().length > 0 &&
              getComputedStyle(element).visibility === 'visible';
}
