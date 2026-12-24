<?php

declare(strict_types=1);

namespace App\Pages;

use App\Addresses\SitePage;
use App\Shop\ShopFacts;

final readonly class NoticeLink
{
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
        $links = [
            new self(new PageLink(__('Menu', 'minomarkt'), ShopFacts::menuUrl()), Drawing::Pizza),
            new self(new PageLink(__('Onze winkel', 'minomarkt'), SitePage::Store->url()), Drawing::Groceries),
            new self(new PageLink(__('Contact', 'minomarkt'), SitePage::Contact->url()), Drawing::Phone),
        ];

        return array_values(array_filter($links, static fn (self $item): bool => $item->link->url !== ''));
    }
}
