<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

final readonly class MolliePaymentReader
{
    private const string ENDPOINT = 'https://api.mollie.com/v2/payments/';

    private const string ID_PATTERN = '/^tr_[A-Za-z0-9]+$/D';

    private const string TEST_MODE = 'mollie-payments-for-woocommerce_test_mode_enabled';

    private const string TEST_KEY = 'mollie-payments-for-woocommerce_test_api_key';

    private const string LIVE_KEY = 'mollie-payments-for-woocommerce_live_api_key';

    private const int TIMEOUT_SECONDS = 8;

    /**
     * @throws PaymentUnreadable
     */
    public function find(string $paymentId): ?MolliePayment
    {
        $key = self::key();
        if ($key === '' || preg_match(self::ID_PATTERN, $paymentId) !== 1) {
            return null;
        }

        $response = wp_remote_get(self::ENDPOINT . $paymentId, [
            'timeout' => self::TIMEOUT_SECONDS,
            'headers' => ['Authorization' => 'Bearer ' . $key],
        ]);
        $status = (int) wp_remote_retrieve_response_code($response);
        if ($status === \WP_Http::NOT_FOUND) {
            return null;
        }
        $data = $status === \WP_Http::OK ? json_decode(wp_remote_retrieve_body($response), true) : null;
        if (!is_array($data)) {
            throw new PaymentUnreadable(sprintf('Payment %s could not be read: %s', $paymentId, is_wp_error($response) ? $response->get_error_code() : 'HTTP ' . $status));
        }

        return MolliePayment::fromResponse($data);
    }

    private static function key(): string
    {
        $key = get_option(get_option(self::TEST_MODE) === 'yes' ? self::TEST_KEY : self::LIVE_KEY, '');

        return is_string($key) ? trim($key) : '';
    }
}
