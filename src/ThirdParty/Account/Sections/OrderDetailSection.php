<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Helpers\PanelTone;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\SectionPlacement;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\OrderDetailView;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;

final class OrderDetailSection extends AbstractAccountSection
{
    public const SLUG = 'bestelgegevens';

    public function slug(): string
    {
        return self::SLUG;
    }

    public function label(): string
    {
        return __('Bestelgegevens', 'minomarkt');
    }

    public function icon(): string
    {
        return 'line/receipt';
    }

    public function priority(): int
    {
        return 25;
    }

    public function placement(): SectionPlacement
    {
        return SectionPlacement::Hidden;
    }

    public function navParentSlug(): string
    {
        return OrdersSection::SLUG;
    }

    public function wcEndpoint(): string
    {
        return 'view-order';
    }

    public function tone(): PanelTone
    {
        return PanelTone::Dark;
    }

    public function render(string $subpath): AccountPage
    {
        $orderId = (int) trim($subpath, '/');
        $order = $orderId > 0 ? self::ownOrder($orderId) : null;

        return $this->view('woocommerce/myaccount/order.twig', [
            'order' => $order === null ? null : OrderDetailView::fromOrder($order),
            'ordersUrl' => OrdersSection::urlFor(),
            'emptyText' => $orderId > 0
                ? __('Bekijk en volg de status van je bestellingen.', 'minomarkt')
                : __('Selecteer een bestelling om de status te volgen.', 'minomarkt'),
        ], match (true) {
            $order !== null => new SectionHeading(
                (string) wc_get_order_status_name($order->get_status()),
                sprintf(
                    /* translators: %s: order number */
                    __('Bestelling #%s', 'minomarkt'),
                    (string) $order->get_order_number(),
                ) . ' · ' . wp_date('j F Y · H:i', (int) $order->get_date_created()?->getTimestamp()),
            ),
            $orderId > 0 => new SectionHeading(__('Bestelling niet gevonden.', 'minomarkt')),
            default => new SectionHeading($this->label()),
        }, $order === null ? SectionDrawing::Bag : null);
    }

    public static function urlFor(int $orderId): string
    {
        $root = trailingslashit((string) wc_get_page_permalink('myaccount'));

        return $root . self::SLUG . '/' . $orderId . '/';
    }

    private static function ownOrder(int $orderId): ?\WC_Order
    {
        $order = wc_get_order($orderId);
        $userId = get_current_user_id();

        return $order instanceof \WC_Order && $userId > 0 && (int) $order->get_customer_id() === $userId ? $order : null;
    }
}
