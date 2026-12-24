<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

use App\Core\Bootable;
use App\Core\Config\ShopSwitch;
use App\Order\AttributionMeta;
use App\Order\OrderMeta;
use App\Order\OrderQuery;
use App\ThirdParty\Analytics\AnalyticsOrderMeta;

final class CustomerPrivacy implements Bootable
{
    private const ID = 'minomarkt-theme';

    private const string ORDER_ERASER = 'woocommerce-customer-orders';

    private const int AFTER_WOOCOMMERCE = 20;

    /** @param list<PersonalDataSource> $sources */
    public function __construct(
        private readonly array $sources,
        private readonly NewsletterContactErasure $newsletter = new NewsletterContactErasure(),
        private readonly OrderErasure $orders = new OrderErasure(),
    ) {
    }

    public function boot(): void
    {
        add_filter('wp_privacy_personal_data_exporters', [$this, 'registerExporter']);
        add_filter('wp_privacy_personal_data_erasers', [$this, 'registerEraser'], self::AFTER_WOOCOMMERCE);
        add_filter('pre_option_woocommerce_erasure_request_removes_order_data', static fn (): string => ShopSwitch::On->value);
        add_filter('woocommerce_privacy_export_order_personal_data_meta', [$this, 'exportOrderMeta']);
        add_filter('woocommerce_privacy_remove_order_personal_data_meta', [$this, 'removeOrderMeta']);
        add_filter('woocommerce_privacy_remove_order_personal_data_props', [$this, 'removeOrderFields']);
    }

    /**
     * @param array<string, mixed> $exporters
     * @return array<string, mixed>
     */
    public function registerExporter(array $exporters): array
    {
        $exporters[self::ID] = [
            'exporter_friendly_name' => __('Klantgegevens van de website', 'minomarkt'),
            'callback' => [$this, 'export'],
        ];

        return $exporters;
    }

    /**
     * @param array<string, mixed> $erasers
     * @return array<string, mixed>
     */
    public function registerEraser(array $erasers): array
    {
        $own = [self::ID => [
            'eraser_friendly_name' => __('Klantgegevens van de website', 'minomarkt'),
            'callback' => [$this, 'erase'],
        ]];
        $orders = [self::ORDER_ERASER => [
            'eraser_friendly_name' => __('Bestellingen', 'minomarkt'),
            'callback' => [$this, 'eraseOrders'],
        ]];

        return [...$own, ...$erasers, ...$orders];
    }

    /**
     * @return array{data: list<array{group_id: string, group_label: string, item_id: string, data: list<array{name: string, value: string}>}>, done: bool}
     */
    public function export(string $emailAddress): array
    {
        $data = [];
        $userId = $this->userIdFor($emailAddress);
        if ($userId !== null) {
            foreach ($this->sources as $source) {
                foreach ($source->export($userId) as $item) {
                    $data[] = $item->toArray();
                }
            }
        }

        return [
            'data' => $data,
            'done' => true,
        ];
    }

    /**
     * @return array{items_removed: bool, items_retained: bool, messages: list<string>, done: bool}
     */
    public function erase(string $emailAddress): array
    {
        $result = $this->newsletter->erase($emailAddress);
        $userId = $this->userIdFor($emailAddress);
        if ($userId !== null) {
            foreach ($this->sources as $source) {
                $result = $result->merge($source->erase($userId));
            }
            $result = $result->merge(self::accountLeft($userId));
        }

        return $result->toArray();
    }

    /**
     * @return array{items_removed: bool, items_retained: bool, messages: list<string>, done: bool}
     */
    public function eraseOrders(string $emailAddress): array
    {
        return $this->orders->erase(OrderQuery::idsOfCustomer($emailAddress, $this->userIdFor($emailAddress) ?? 0))->toArray();
    }

    /**
     * @param array<string, string> $fields
     * @return array<string, string>
     */
    public function removeOrderFields(array $fields): array
    {
        return [...$fields, 'customer_note' => 'longtext'];
    }

    /**
     * @param array<string, string> $meta
     * @return array<string, string>
     */
    public function exportOrderMeta(array $meta): array
    {
        $meta[OrderMeta::COLLECTOR_NAME->value] = __('Naam afhaler', 'minomarkt');
        $meta[OrderMeta::COLLECTOR_PHONE->value] = __('Telefoon afhaler', 'minomarkt');
        $meta[OrderMeta::PICKUP_NOTES->value] = __('Opmerkingen', 'minomarkt');
        $meta[AnalyticsOrderMeta::CLIENT_ID->value] = __('Google Analytics-nummer', 'minomarkt');
        $meta[AnalyticsOrderMeta::SESSION_ID->value] = __('Google Analytics-sessie', 'minomarkt');

        return $meta;
    }

    /**
     * @param array<string, string> $meta
     * @return array<string, string>
     */
    public function removeOrderMeta(array $meta): array
    {
        $meta[OrderMeta::COLLECTOR_NAME->value] = 'text';
        $meta[OrderMeta::COLLECTOR_PHONE->value] = 'phone';
        $meta[OrderMeta::PICKUP_NOTES->value] = 'longtext';
        $meta[AnalyticsOrderMeta::CLIENT_ID->value] = 'numeric_id';
        $meta[AnalyticsOrderMeta::SESSION_ID->value] = 'numeric_id';
        $meta[AttributionMeta::USER_AGENT->value] = 'text';

        return $meta;
    }

    private static function accountLeft(int $userId): ErasureResult
    {
        $openOrders = OrderQuery::activeForCustomer($userId) !== [];

        return new ErasureResult(false, true, [
            __('Het account zelf bestaat nog, met de naam, het e-mailadres en de gebruikersnaam.', 'minomarkt'),
            $openOrders
                ? __('Er is nog een open bestelling. Wacht tot die is opgehaald, verwijder de gegevens dan opnieuw en verwijder daarna het account.', 'minomarkt')
                : __('Verwijder het account bij Gebruikers: zoek op het e-mailadres en kies Verwijderen. Bestellingen blijven zonder naam bewaard.', 'minomarkt'),
        ]);
    }

    private function userIdFor(string $emailAddress): ?int
    {
        $user = get_user_by('email', $emailAddress);

        return $user instanceof \WP_User && $user->ID > 0 ? $user->ID : null;
    }
}
