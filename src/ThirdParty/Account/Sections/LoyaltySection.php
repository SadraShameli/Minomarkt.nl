<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Core\Config\OptionsRepository;
use App\Helpers\PanelTone;
use App\Listing\ListAddress;
use App\Listing\ListChoices;
use App\Listing\Listing;
use App\Listing\ListSlice;
use App\Listing\Pager;
use App\Shop\ShopFacts;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\AccountListParameter;
use App\ThirdParty\Account\PointsChoice;
use App\ThirdParty\Account\SectionPlacement;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\LoyaltyAmount;
use App\ThirdParty\Account\View\LoyaltyGoal;
use App\ThirdParty\Account\View\LoyaltyRow;
use App\ThirdParty\Account\View\LoyaltyRules;
use App\ThirdParty\Account\View\LoyaltyView;
use App\ThirdParty\Account\View\NavigationLabel;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;
use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\LoyaltyEntry;
use App\ThirdParty\Loyalty\LoyaltyRedemption;
use App\ThirdParty\Loyalty\PendingOrderPoints;
use App\ThirdParty\Loyalty\PendingPoints;

final class LoyaltySection extends AbstractAccountSection
{
    public const SLUG = 'loyaliteit';

    private const PER_PAGE = 10;

    private const OVERVIEW_ID = 'puntenoverzicht';

    public function slug(): string
    {
        return self::SLUG;
    }

    public function label(): string
    {
        return __('Mino Punten', 'minomarkt');
    }

    public function icon(): string
    {
        return 'line/coin';
    }

    public function priority(): int
    {
        return 45;
    }

    public function navigationLabel(): NavigationLabel
    {
        return new NavigationLabel(__('Punten', 'minomarkt'), __('Mino', 'minomarkt'));
    }

    public function placement(): SectionPlacement
    {
        return OptionsRepository::instance()->loyalty()->isEnabled() ? SectionPlacement::Navigation : SectionPlacement::Hidden;
    }

    public function heading(): SectionHeading
    {
        return new SectionHeading(
            $this->label(),
            __('Spaar Mino Punten met elke bestelling en wissel ze in voor korting.', 'minomarkt'),
        );
    }

    public function tone(): PanelTone
    {
        return OptionsRepository::instance()->loyalty()->isEnabled() ? PanelTone::Dark : PanelTone::Sand;
    }

    public function render(string $subpath): AccountPage
    {
        $options = OptionsRepository::instance()->loyalty();
        if (!$options->isEnabled()) {
            return $this->view(
                'woocommerce/myaccount/loyalty.twig',
                ['view' => null, 'orderUrl' => ShopFacts::shopUrl()],
                new SectionHeading($this->label()),
                SectionDrawing::Coin,
            );
        }

        $userId = get_current_user_id();
        $account = LoyaltyAccount::loadFor($userId);
        $balance = $account->balance();
        $items = [...PendingPoints::forUser($userId), ...array_reverse($account->entries())];
        $active = PointsChoice::tryFrom(AccountListParameter::Choice->requested());
        $chosen = $active !== null ? array_values(array_filter($items, $active->includes(...))) : $items;
        $slice = ListSlice::of($chosen, AccountListParameter::Page->requestedPage(), self::PER_PAGE);

        return $this->view('woocommerce/myaccount/loyalty.twig', [
            'view' => new LoyaltyView(
                balance: $balance,
                value: $balance > 0 ? LoyaltyAmount::value($balance, $options->pointValue()) : '',
                goal: LoyaltyGoal::of($options, $balance, (new LoyaltyRedemption(OptionsRepository::instance()))->redeemableValue()),
                rules: LoyaltyRules::of($options, $account),
                rows: array_map(
                    static fn (PendingOrderPoints|LoyaltyEntry $item): LoyaltyRow => $item instanceof PendingOrderPoints
                        ? self::pendingRow($item, $options->pointValue())
                        : self::entryRow($item, $options->pointValue(), $userId),
                    $slice->items,
                ),
                list: $items !== [] ? self::listing($items, count($chosen), $active, $slice) : null,
                overviewId: self::OVERVIEW_ID,
                orderUrl: ShopFacts::shopUrl(),
            ),
        ]);
    }

    public static function url(): string
    {
        return trailingslashit((string) wc_get_page_permalink('myaccount')) . self::SLUG . '/';
    }

    /**
     * @param list<PendingOrderPoints|LoyaltyEntry> $items
     * @param ListSlice<PendingOrderPoints|LoyaltyEntry> $slice
     */
    private static function listing(array $items, int $count, ?PointsChoice $active, ListSlice $slice): Listing
    {
        $address = new ListAddress(self::url() . '#' . self::OVERVIEW_ID, AccountListParameter::Page->value, [
            AccountListParameter::Choice->value => $active->value ?? '',
        ]);
        $available = array_filter(PointsChoice::cases(), static fn (PointsChoice $choice): bool => array_any($items, $choice->includes(...)));

        return new Listing(
            url: $address->url,
            count: sprintf(_n('%d regel', '%d regels', $count, 'minomarkt'), $count),
            isFiltered: $active !== null,
            search: null,
            choices: ListChoices::withAll(
                __('Soort', 'minomarkt'),
                AccountListParameter::Choice->value,
                $address,
                PointsChoice::labels(),
                $active->value ?? '',
                array_values(array_map(static fn (PointsChoice $choice): string => $choice->value, $available)),
            ),
            pager: Pager::of($slice->page, $slice->pages, $address),
        );
    }

    private static function pendingRow(PendingOrderPoints $pending, float $pointValue): LoyaltyRow
    {
        return new LoyaltyRow(
            label: __('Onderweg', 'minomarkt'),
            icon: 'line/clock',
            moment: __('Bijgeschreven na afhalen', 'minomarkt'),
            points: LoyaltyAmount::points($pending->points),
            value: LoyaltyAmount::value($pending->points, $pointValue),
            orderNumber: (string) $pending->order->get_order_number(),
            orderUrl: OrderDetailSection::urlFor($pending->order->get_id()),
            isPending: true,
        );
    }

    private static function entryRow(LoyaltyEntry $entry, float $pointValue, int $userId): LoyaltyRow
    {
        $order = $entry->orderId > 0 ? self::ownOrder($entry->orderId, $userId) : null;

        return new LoyaltyRow(
            label: $entry->type->label(),
            icon: $entry->type->icon(),
            moment: self::formatDate($entry->date),
            points: LoyaltyAmount::points($entry->points),
            value: LoyaltyAmount::value($entry->points, $pointValue),
            orderNumber: $order !== null ? (string) $order->get_order_number() : '',
            orderUrl: $order !== null ? OrderDetailSection::urlFor($order->get_id()) : '',
        );
    }

    private static function ownOrder(int $orderId, int $userId): ?\WC_Order
    {
        $order = wc_get_order($orderId);
        if (!$order instanceof \WC_Order || $userId <= 0 || (int) $order->get_customer_id() !== $userId) {
            return null;
        }

        return $order;
    }

    private static function formatDate(string $date): string
    {
        $parsed = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $date, wp_timezone());
        if ($parsed === false) {
            return $date;
        }

        return (string) wp_date('j F Y', $parsed->getTimestamp());
    }
}
