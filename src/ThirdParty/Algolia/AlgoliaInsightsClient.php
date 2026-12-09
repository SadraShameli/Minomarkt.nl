<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

use App\Core\Config\Section\AlgoliaOptions;
use App\Core\Http\JsonHttpClient;
use App\Core\Http\JsonHttpRequest;

final readonly class AlgoliaInsightsClient
{
    private const string EVENTS_URL = 'https://insights.algolia.io/1/events';

    private const string HEADER_APPLICATION_ID = 'X-Algolia-Application-Id';

    private const string HEADER_API_KEY = 'X-Algolia-API-Key';

    private const string METHOD_POST = 'POST';

    private const int TIMEOUT_SECONDS = 5;

    public function __construct(
        private AlgoliaOptions $options,
        private JsonHttpClient $http = new JsonHttpClient(),
    ) {
    }

    /**
     * @param list<array<string, mixed>> $events
     */
    public function pushEvents(array $events): void
    {
        $response = $this->http->send(new JsonHttpRequest(
            method: self::METHOD_POST,
            url: self::EVENTS_URL,
            headers: [
                self::HEADER_APPLICATION_ID => $this->options->appId(),
                self::HEADER_API_KEY => $this->options->searchApiKey(),
            ],
            body: ['events' => $events],
            timeoutSeconds: self::TIMEOUT_SECONDS,
        ));

        if ($response instanceof \WP_Error) {
            throw new AlgoliaRequestFailed(self::METHOD_POST, self::EVENTS_URL, $response->get_error_message());
        }

        if (!$response->isSuccess()) {
            throw new AlgoliaRequestFailed(self::METHOD_POST, self::EVENTS_URL, 'HTTP ' . $response->status, $response->status);
        }
    }
}
