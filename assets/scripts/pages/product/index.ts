import { DirectOrder } from './direct-order';
import { initPhotoChoice } from './photo-choice';
import { initReviewForm } from './review-form';

export function init(root: HTMLElement): void {
    DirectOrder.mount();
    initPhotoChoice(root);
    initReviewForm(root);
}
