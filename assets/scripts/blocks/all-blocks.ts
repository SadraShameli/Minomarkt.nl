import './bundle';
import './cart';
import './counter';
import './google-map';
import './slider';
import './wishlist';

if (document.querySelector('[data-mino-menu-book-tv]')) {
    void import('~/scripts/menu-book-tv/mount');
}
