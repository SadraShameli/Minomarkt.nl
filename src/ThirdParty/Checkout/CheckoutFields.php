<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Order\Order;
use App\Order\OrderMeta;
use App\ThirdParty\Notifications\Sms\PhoneNumber;
use Timber\Timber;

final class CheckoutFields implements Bootable
{
    private const array UNUSED_BILLING_FIELDS = [
        'billing_city',
        'billing_company',
        'billing_postcode',
        'billing_address_1',
        'billing_address_2',
        'billing_state',
    ];

    public function boot(): void
    {
        add_filter('woocommerce_checkout_fields', [$this, 'addPickupFields']);
        add_filter('woocommerce_checkout_required_field_notice', [$this, 'requiredNotice'], 10, 3);
        add_filter('woocommerce_checkout_posted_data', [$this, 'normalizeContactDetails']);
        add_action('woocommerce_after_checkout_validation', [$this, 'validatePhone'], 10, 2);
        add_action('woocommerce_review_order_after_payment', [$this, 'renderPickupAck']);
        add_action('woocommerce_checkout_process', [$this, 'validatePickupAck']);
        add_action('woocommerce_checkout_create_order', [$this, 'persistFieldsOnOrder'], 10, 2);
        add_action('woocommerce_admin_order_data_after_billing_address', [$this, 'renderAdminFields']);
        add_filter('woocommerce_terms_and_conditions_page_id', '__return_zero');
        add_filter('woocommerce_checkout_show_terms', '__return_false');
    }

    public function requiredNotice(string $notice, string $label, string $key): string
    {
        foreach (WC()->checkout()->get_checkout_fields() as $fields) {
            if (is_string($fields[$key]['label'] ?? null)) {
                return sprintf(__('%s is een verplicht veld.', 'minomarkt'), $fields[$key]['label']);
            }
        }

        return $notice;
    }

    /**
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public function normalizeContactDetails(array $data): array
    {
        if (is_user_logged_in()) {
            $user = wp_get_current_user();
            $data['billing_email'] = $user->user_email;
        } else {
            $data['billing_email'] = '';
        }

        return $data;
    }

    /**
     * @param array<string, mixed> $data
     */
    public function validatePhone(array $data, \WP_Error $errors): void
    {
        $phone = is_string($data['billing_phone'] ?? null) ? $data['billing_phone'] : '';
        if ($phone === '' || PhoneNumber::fromInput($phone) !== null || $errors->get_error_message('billing_phone_validation') !== '') {
            return;
        }

        $errors->add(
            'billing_phone_validation',
            __('Vul een geldig telefoonnummer in, zodat we je over je afhaalbestelling kunnen bereiken.', 'minomarkt'),
            CheckoutRejection::InvalidPhone->noticeData(['id' => 'billing_phone']),
        );
    }

    /**
     * @param array<string, array<string, mixed>> $fields
     * @return array<string, array<string, mixed>>
     */
    public function addPickupFields(array $fields): array
    {
        unset($fields['order']['order_comments']);
        foreach (self::UNUSED_BILLING_FIELDS as $field) {
            unset($fields['billing'][$field]);
        }

        unset($fields['billing']['billing_email']);

        if (isset($fields['billing']['billing_first_name'])) {
            $fields['billing']['billing_first_name']['priority'] = 10;
            $fields['billing']['billing_first_name']['required'] = true;
        }

        if (isset($fields['billing']['billing_last_name'])) {
            $fields['billing']['billing_last_name']['priority'] = 20;
            $fields['billing']['billing_last_name']['required'] = false;
        }

        if (isset($fields['billing']['billing_phone'])) {
            $fields['billing']['billing_phone'] = CheckoutFieldLayout::Wide->apply($fields['billing']['billing_phone']);
            $fields['billing']['billing_phone']['priority'] = 40;
            $fields['billing']['billing_phone']['required'] = true;
        }

        $fields['order']['pickup_notes'] = [
            'type' => 'textarea',
            'label' => __('Opmerkingen', 'minomarkt'),
            'placeholder' => __('Bijv. extra vet eraf, grof gehakt, etc.', 'minomarkt'),
            'required' => false,
            'class' => ['form-row-wide'],
            'priority' => 10,
        ];

        return $fields;
    }

    public function renderPickupAck(): void
    {
        $checked = isset($_POST['mino_pickup_ack']) && (string) $_POST['mino_pickup_ack'] === '1';
        echo (string) Timber::compile('components/checkout-pickup-ack.twig', ['checked' => $checked]);
    }

    public function validatePickupAck(): void
    {
        $checked = isset($_POST['mino_pickup_ack']) && (string) $_POST['mino_pickup_ack'] === '1';
        if (!$checked) {
            wc_add_notice(
                __('Bevestig dat je begrijpt dat dit een afhaalbestelling is voordat je doorgaat.', 'minomarkt'),
                'error',
                CheckoutRejection::PickupAckMissing->noticeData(['id' => 'mino_pickup_ack']),
            );
        }
    }

    /**
     * @param \WC_Order $order
     * @param array<string, mixed> $data
     */
    public function persistFieldsOnOrder(\WC_Order $order, array $data): void
    {
        $notes = isset($_POST['pickup_notes']) ? sanitize_textarea_field(wp_unslash((string) $_POST['pickup_notes'])) : '';
        if ($notes !== '') {
            $order->update_meta_data(OrderMeta::PICKUP_NOTES->value, $notes);
        }
    }

    public function renderAdminFields(\WC_Order $order): void
    {
        $wrapped = Order::from($order);
        $rows = [
            __('Naam afhaler', 'minomarkt') => $wrapped->collectorName(),
            __('Telefoon afhaler', 'minomarkt') => $wrapped->collectorPhone(),
            __('Opmerkingen', 'minomarkt') => $wrapped->customerNote(),
        ];

        foreach ($rows as $label => $value) {
            if ($value === '') {
                continue;
            }
            printf(
                '<p><strong>%s:</strong> %s</p>',
                esc_html((string) $label),
                esc_html((string) $value),
            );
        }
    }

}
