import './bundle';
import './map-start';
import './wishlist';

if (document.querySelector('[data-mino-menu-book-tv]')) {
    void import('~/scripts/menu-book-tv/mount');
}
