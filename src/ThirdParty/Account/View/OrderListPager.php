<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

final readonly class OrderListPager
{
    private const WINDOW = 2;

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

    public function hasPages(): bool
    {
        return $this->totalPages > 1;
    }

    /**
     * @return array{hasPages: bool, currentPage: int, totalPages: int, prevUrl: string, nextUrl: string, items: array<int, array{type: string, page: int, url: string, isCurrent: bool}>}
     */
    public function toArray(): array
    {
        return [
            'hasPages' => $this->hasPages(),
            'currentPage' => $this->currentPage,
            'totalPages' => $this->totalPages,
            'prevUrl' => $this->currentPage > 1 ? $this->urlForPage($this->currentPage - 1) : '',
            'nextUrl' => $this->currentPage < $this->totalPages ? $this->urlForPage($this->currentPage + 1) : '',
            'items' => $this->items(),
        ];
    }

    /**
     * @return array<int, array{type: string, page: int, url: string, isCurrent: bool}>
     */
    private function items(): array
    {
        $items = [];
        $lastRendered = 0;

        for ($page = 1; $page <= $this->totalPages; ++$page) {
            $isEdge = $page === 1 || $page === $this->totalPages;
            $isNearCurrent = abs($page - $this->currentPage) <= self::WINDOW;

            if (!$isEdge && !$isNearCurrent) {
                continue;
            }

            if ($lastRendered > 0 && $page - $lastRendered > 1) {
                $items[] = ['type' => OrderListPagerItemType::Dots->value, 'page' => 0, 'url' => '', 'isCurrent' => false];
            }

            $items[] = [
                'type' => OrderListPagerItemType::Page->value,
                'page' => $page,
                'url' => $this->urlForPage($page),
                'isCurrent' => $page === $this->currentPage,
            ];
            $lastRendered = $page;
        }

        return $items;
    }

    private function urlForPage(int $page): string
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
