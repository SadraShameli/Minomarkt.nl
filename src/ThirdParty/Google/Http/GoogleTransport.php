<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\Http;

use App\Core\Http\JsonHttpClient;
use App\Core\Http\JsonHttpRequest;
use App\Core\Http\JsonHttpResponse;
use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class GoogleTransport
{
    private const int TIMEOUT_SECONDS = 30;

    public function __construct(private JsonHttpClient $http)
    {
    }

    public function send(GoogleOperation $operation, string $url, ?GooglePayload $body = null, #[\SensitiveParameter] string $accessToken = ''): JsonHttpResponse
    {
        $response = $this->http->send(new JsonHttpRequest(
            method: $operation->method(),
            url: $url,
            headers: $accessToken !== '' ? ['Authorization' => 'Bearer ' . $accessToken] : [],
            body: $body?->jsonSerialize(),
            timeoutSeconds: self::TIMEOUT_SECONDS,
            bodyFormat: $operation->bodyFormat(),
        ));

        if ($response instanceof \WP_Error) {
            throw new GoogleRequestFailed($operation, 0);
        }
        if (!$response->isSuccess()) {
            throw new GoogleRequestFailed($operation, $response->status);
        }

        return $response;
    }
}
