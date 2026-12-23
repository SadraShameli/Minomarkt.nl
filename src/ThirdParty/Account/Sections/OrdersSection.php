<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Helpers\OrderSummary;
use App\Listing\ListAddress;
use App\Listing\ListChoices;
use App\Listing\Listing;
use App\Listing\ListSearch;
use App\Listing\ListSlice;
use App\Listing\Pager;
use App\Listing\SearchWords;
use App\Order\CustomerOrders;
use App\ThirdParty\ACF\Blocks\BlockCart;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\AccountListParameter;
use App\ThirdParty\Account\OrderChoice;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;

final class OrdersSection extends AbstractAccountSection
{
    public const SLUG = 'bestellingen';

    private const PER_PAGE = 10;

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
        $orders = new CustomerOrders(get_current_user_id());
        $all = $orders->idsActiveFirst();
        $context = ['orderFoodUrl' => BlockCart::resolveContinueShoppingUrl()];
        if ($all === []) {
            return $this->view('woocommerce/myaccount/orders.twig', [...$context, 'list' => null, 'orders' => []]);
        }

        $search = AccountListParameter::Search->requested();
        $active = OrderChoice::tryFrom(AccountListParameter::Choice->requested());
        $found = $orders->matching($all, SearchWords::of($search));
        $perChoice = [];
        foreach (OrderChoice::cases() as $choice) {
            $perChoice[$choice->value] = array_values(array_intersect($found, $orders->ids($choice->statuses())));
        }

        $chosen = $active !== null ? $perChoice[$active->value] : $found;
        $slice = ListSlice::of($chosen, AccountListParameter::Page->requestedPage(), self::PER_PAGE);
        $address = new ListAddress(self::url(), AccountListParameter::Page->value, [
            AccountListParameter::Search->value => $search,
            AccountListParameter::Choice->value => $active->value ?? '',
        ]);

        return $this->view('woocommerce/myaccount/orders.twig', [
            ...$context,
            'orders' => array_map(OrderSummary::fromOrder(...), $orders->load($slice->items)),
            'list' => new Listing(
                url: $address->url,
                count: sprintf(_n('%d bestelling', '%d bestellingen', count($chosen), 'minomarkt'), count($chosen)),
                isFiltered: $search !== '' || $active !== null,
                search: new ListSearch(AccountListParameter::Search->value, $search, __('Zoek op gerecht of bestelnummer', 'minomarkt')),
                choices: ListChoices::withAll(
                    __('Status', 'minomarkt'),
                    AccountListParameter::Choice->value,
                    $address,
                    OrderChoice::labels(),
                    $active->value ?? '',
                    array_keys(array_filter($perChoice)),
                ),
                pager: Pager::of($slice->page, $slice->pages, $address),
            ),
        ]);
    }

    public static function url(): string
    {
        return trailingslashit((string) wc_get_page_permalink('myaccount')) . self::SLUG . '/';
    }
}
