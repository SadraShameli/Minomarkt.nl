<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Helpers\OrderSummary;
use App\Order\OrderQuery;
use App\ThirdParty\ACF\Blocks\BlockCart;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\OrderListPager;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;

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
        return 'line/receipt';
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

    public function drawing(): SectionDrawing
    {
        return SectionDrawing::Bag;
    }

    public function render(string $subpath): AccountPage
    {
        $userId = get_current_user_id();
        $page = OrderListPager::pageFromSubpath($subpath);
        $past = OrderQuery::pastForCustomerPaged($userId, $page, self::PER_PAGE);

        if ($past->orders === [] && $page > 1) {
            $page = max(1, OrderQuery::pastForCustomerPaged($userId, 1, self::PER_PAGE)->totalPages);
            $past = OrderQuery::pastForCustomerPaged($userId, $page, self::PER_PAGE);
        }

        $active = $page === 1 ? OrderQuery::activeForCustomer($userId) : [];

        return $this->view('woocommerce/myaccount/orders.twig', [
            'orders' => array_map(OrderSummary::fromOrder(...), [...$active, ...array_values($past->orders)]),
            'pager' => (new OrderListPager($page, $past->totalPages, self::urlFor()))->toArray(),
            'orderFoodUrl' => BlockCart::resolveContinueShoppingUrl(),
        ]);
    }

    public static function urlFor(int $page = 1): string
    {
        $root = trailingslashit((string) wc_get_page_permalink('myaccount')) . self::SLUG . '/';

        return $page > 1 ? $root . 'pagina/' . $page . '/' : $root;
    }
}
