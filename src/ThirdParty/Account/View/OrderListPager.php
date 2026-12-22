<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Listing\PageAddress;
use App\Listing\Pager;
use App\Listing\PagerItem;

final readonly class OrderListPager implements PageAddress
{
    public function __construct(
        public int $currentPage,
        public int $totalPages,
        private string $baseUrl,
        private string $anchor = '',
    ) {
    }

    public static function pageFromSubpath(string $subpath): int
    {
        if (preg_match('#^pagina/(\d+)$#', $subpath, $matches) !== 1) {
            return 1;
        }

        return max(1, (int) $matches[1]);
    }

    /**
     * @return array{previousUrl: string, nextUrl: string, items: list<PagerItem>}
     */
    public function toArray(): array
    {
        $pager = Pager::of($this->currentPage, $this->totalPages, $this);

        return [
            'previousUrl' => $pager->previousUrl ?? '',
            'nextUrl' => $pager->nextUrl ?? '',
            'items' => $pager->items ?? [],
        ];
    }

    public function forPage(int $page): string
    {
        if ($page <= 1) {
            return $this->baseUrl . $this->fragment();
        }

        return trailingslashit($this->baseUrl) . 'pagina/' . $page . '/' . $this->fragment();
    }

    private function fragment(): string
    {
        return $this->anchor !== '' ? '#' . $this->anchor : '';
    }
}
