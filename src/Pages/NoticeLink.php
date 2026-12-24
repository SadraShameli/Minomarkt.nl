<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\HeaderBarContext;
use App\Shop\ShopFacts;

final readonly class NoticeLink
{
    private const string STORE_PATH = 'winkel';

    private function __construct(
        public PageLink $link,
        public Drawing $drawing,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function all(): array
    {
        $store = get_page_by_path(self::STORE_PATH);
        $links = [
            new self(new PageLink(__('Menu', 'minomarkt'), ShopFacts::menuUrl()), Drawing::Pizza),
            new self(new PageLink(__('Onze winkel', 'minomarkt'), $store instanceof \WP_Post ? (string) get_permalink($store) : ''), Drawing::Groceries),
            new self(new PageLink(__('Contact', 'minomarkt'), HeaderBarContext::contactUrl()), Drawing::Phone),
        ];

        return array_values(array_filter($links, static fn (self $item): bool => $item->link->url !== ''));
    }
}
