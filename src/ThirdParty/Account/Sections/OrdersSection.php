<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Helpers\OrderSummary;
use App\Order\OrderQuery;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\View\OrderListPager;
use App\ThirdParty\Account\View\SectionHeading;
use App\ThirdParty\Checkout\OrderStatuses;

final class OrdersSection extends AbstractAccountSection
{
    public const SLUG = 'bestellingen';

    private const PER_PAGE = 25;

    public function slug(): string
    {
        return self::SLUG;
    }

    public function label(): string
    {
        return __('Bestellingen', 'minomarkt');
    }

    public function icon(): string
    {
        return 'article';
    }

    public function priority(): int
    {
        return 20;
    }

    public function wcEndpoint(): string
    {
        return 'orders';
    }

    public function heading(): SectionHeading
    {
        return new SectionHeading(
            __('Mijn bestellingen', 'minomarkt'),
            __('Bekijk en volg de status van je bestellingen.', 'minomarkt'),
        );
    }

    public function render(string $subpath): string
    {
        $listing = $this->recentOrders(self::pageFromSubpath($subpath));

        return $this->view('woocommerce/myaccount/order-tracking.twig', [
            'order' => null,
            'orders' => $listing['orders'],
            'pager' => $listing['pager'],
            'timeline' => OrderStatuses::customerTimeline(),
        ]);
    }

    public static function urlFor(int $page = 1): string
    {
        $root = trailingslashit((string) wc_get_page_permalink('myaccount')) . self::SLUG . '/';

        return $page > 1 ? $root . 'pagina/' . $page . '/' : $root;
    }

    private static function pageFromSubpath(string $subpath): int
    {
        if (preg_match('#^pagina/(\d+)$#', $subpath, $matches) !== 1) {
            return 1;
        }

        $page = (int) $matches[1];

        return $page > 0 ? $page : 1;
    }

    /**
     * @return array{orders: array<int, array<string, mixed>>, pager: array<string, mixed>|null}
     */
    private function recentOrders(int $page): array
    {
        $userId = get_current_user_id();
        if ($userId === 0) {
            return ['orders' => [], 'pager' => null];
        }

        $result = OrderQuery::forCustomerPaged($userId, $page, self::PER_PAGE);

        if ($result->orders === [] && $page > 1) {
            $firstPage = OrderQuery::forCustomerPaged($userId, 1, self::PER_PAGE);
            $lastValidPage = max(1, $firstPage->totalPages);
            $result = $lastValidPage === 1 ? $firstPage : OrderQuery::forCustomerPaged($userId, $lastValidPage, self::PER_PAGE);
            $page = $lastValidPage;
        }

        $items = array_map(
            static fn (\WC_Order $order): array => OrderSummary::fromOrder($order)->toListArray(),
            $result->orders,
        );

        $pager = new OrderListPager($page, $result->totalPages, self::urlFor());

        return ['orders' => $items, 'pager' => $pager->toArray()];
    }
}
