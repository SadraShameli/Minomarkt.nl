<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Core\Http\JsonHttpClient;
use App\Core\Http\JsonHttpRequest;

final readonly class MeasurementProtocolClient
{
    private const int TIMEOUT_SECONDS = 5;

    public function __construct(private JsonHttpClient $http = new JsonHttpClient())
    {
    }

    public function send(Ga4Credentials $credentials, Ga4Hit $hit): bool
    {
        $response = $this->http->send(new JsonHttpRequest(
            method: 'POST',
            url: $credentials->collectUrl(),
            body: $hit->body(),
            timeoutSeconds: self::TIMEOUT_SECONDS,
        ));

        if ($response instanceof \WP_Error) {
            error_log(sprintf('[Mino GA4] %s for transaction %s failed: %s', $hit->event->value, $hit->transactionId, $response->get_error_message()));

            return false;
        }

        if (!$response->isSuccess()) {
            error_log(sprintf('[Mino GA4] %s for transaction %s rejected with HTTP %d', $hit->event->value, $hit->transactionId, $response->status));

            return false;
        }

        return true;
    }
}
