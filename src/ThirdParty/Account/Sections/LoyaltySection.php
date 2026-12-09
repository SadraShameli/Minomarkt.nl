<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Core\Config\OptionsRepository;
use App\Helpers\LoyaltySummary;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\View\LoyaltyView;
use App\ThirdParty\Account\View\SectionHeading;
use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\LoyaltyRedemption;
use App\ThirdParty\Loyalty\PendingOrderPoints;
use App\ThirdParty\Loyalty\PendingPoints;

final class LoyaltySection extends AbstractAccountSection
{
    public const SLUG = 'loyaliteit';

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
        return 'coins';
    }

    public function priority(): int
    {
        return 45;
    }

    public function visibleInNav(): bool
    {
        return OptionsRepository::instance()->loyalty()->isEnabled();
    }

    public function heading(): SectionHeading
    {
        return new SectionHeading(
            $this->label(),
            __('Spaar Mino Punten met elke bestelling en wissel ze in voor korting.', 'minomarkt'),
        );
    }

    public function render(string $subpath): string
    {
        $userId = get_current_user_id();
        $summary = LoyaltySummary::forUser($userId);
        $account = LoyaltyAccount::loadFor($userId);
        $pointValue = OptionsRepository::instance()->loyalty()->pointValue();
        $redeemValue = (new LoyaltyRedemption(OptionsRepository::instance()))->redeemableValue();

        $orders = [];
        $entries = [];
        foreach (array_reverse($account->entries()) as $entry) {
            if ($entry->orderId > 0 && !array_key_exists($entry->orderId, $orders)) {
                $orders[$entry->orderId] = self::ownOrder($entry->orderId, $userId);
            }
            $order = $entry->orderId > 0 ? $orders[$entry->orderId] : null;

            $entries[] = [
                'label' => $entry->type->label(),
                'points' => $entry->points,
                'valueHtml' => $pointValue > 0 ? (string) wc_price($entry->points * $pointValue) : '',
                'date' => self::formatDate($entry->date),
                'orderNumber' => $order !== null ? (string) $order->get_order_number() : '',
                'orderUrl' => $order !== null ? OrderDetailSection::urlFor($order->get_id()) : '',
            ];
        }

        $pending = array_map(
            static fn (PendingOrderPoints $item): array => [
                'points' => $item->points,
                'valueHtml' => $pointValue > 0 ? (string) wc_price($item->points * $pointValue) : '',
                'orderNumber' => (string) $item->order->get_order_number(),
                'orderUrl' => OrderDetailSection::urlFor($item->order->get_id()),
            ],
            PendingPoints::forUser($userId),
        );

        return $this->view('woocommerce/myaccount/loyalty.twig', [
            'view' => new LoyaltyView(
                $summary->programEnabled,
                $summary->balance,
                $summary->balanceValueHtml,
                $entries,
                wc_format_localized_decimal((string) OptionsRepository::instance()->loyalty()->earnRate()),
                $summary->rewardPoints,
                $summary->rewardValueHtml,
                $summary->pointsToReward,
                $summary->progressPercent,
                $redeemValue > 0 ? (string) wc_price($redeemValue) : '',
                $pending,
            ),
        ], $summary->programEnabled ? $this->balanceHeading($summary) : null);
    }

    public static function url(): string
    {
        return trailingslashit((string) wc_get_page_permalink('myaccount')) . self::SLUG . '/';
    }

    private function balanceHeading(LoyaltySummary $summary): SectionHeading
    {
        $value = html_entity_decode(wp_strip_all_tags($summary->balanceValueHtml), ENT_QUOTES, 'UTF-8');

        return new SectionHeading(
            sprintf(_n('%d punt', '%d punten', $summary->balance, 'minomarkt'), $summary->balance),
            $value !== '' ? sprintf(__('Waarde ≈ %s', 'minomarkt'), $value) : $this->heading()->description,
            $this->label(),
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
