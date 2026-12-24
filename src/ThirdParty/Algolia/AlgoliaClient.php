<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

use App\Core\Config\Section\AlgoliaOptions;
use App\Core\Http\JsonHttpClient;
use App\Core\Http\JsonHttpRequest;
use App\Core\Http\JsonHttpResponse;

final readonly class AlgoliaClient
{
    private const string INDEXES_PATH = '/1/indexes/';

    private const string HEADER_APPLICATION_ID = 'X-Algolia-Application-Id';

    private const string HEADER_API_KEY = 'X-Algolia-API-Key';

    private const string METHOD_GET = 'GET';

    private const string METHOD_POST = 'POST';

    private const string METHOD_PUT = 'PUT';

    private const string METHOD_DELETE = 'DELETE';

    private const string TASK_ID = 'taskID';

    private const string TASK_STATUS = 'status';

    private const string TASK_PUBLISHED = 'published';

    private const string ERROR_MESSAGE = 'message';

    private const string OPERATION_MOVE = 'move';

    private const int SERVER_ERROR = 500;

    private const int TASK_POLL_ATTEMPTS = 480;

    private const int TASK_POLL_INTERVAL_MICROSECONDS = 250000;

    private function __construct(
        private string $appId,
        private string $apiKey,
        private JsonHttpClient $http = new JsonHttpClient(),
    ) {
    }

    public static function forSearch(AlgoliaOptions $options): self
    {
        return new self($options->appId(), $options->searchApiKey());
    }

    public static function forIndexing(AlgoliaOptions $options): self
    {
        return new self($options->appId(), $options->adminApiKey());
    }

    /**
     * @param array<string, mixed> $params
     * @return array<string, mixed>
     */
    public function search(string $indexName, array $params): array
    {
        return $this->send(AlgoliaHostRole::Read, self::METHOD_POST, $this->indexPath($indexName, '/query'), $params);
    }

    /**
     * @param list<AlgoliaBatchOperation> $operations
     */
    public function batch(string $indexName, array $operations): int
    {
        return $this->write(self::METHOD_POST, $this->indexPath($indexName, '/batch'), [
            'requests' => array_map(static fn (AlgoliaBatchOperation $operation): array => $operation->toArray(), $operations),
        ]);
    }

    /**
     * @param array<string, mixed> $settings
     */
    public function setSettings(string $indexName, array $settings): int
    {
        return $this->write(self::METHOD_PUT, $this->indexPath($indexName, '/settings'), $settings);
    }

    /**
     * @param list<array<string, mixed>> $synonyms
     */
    public function replaceSynonyms(string $indexName, array $synonyms): int
    {
        $path = $this->indexPath($indexName, '/synonyms/batch') . '?' . http_build_query(['replaceExistingSynonyms' => 'true']);

        return $this->write(self::METHOD_POST, $path, $synonyms);
    }

    public function moveIndex(string $sourceIndexName, string $destinationIndexName): int
    {
        return $this->write(self::METHOD_POST, $this->indexPath($sourceIndexName, '/operation'), [
            'operation' => self::OPERATION_MOVE,
            'destination' => $destinationIndexName,
        ]);
    }

    public function deleteIndex(string $indexName): int
    {
        return $this->write(self::METHOD_DELETE, $this->indexPath($indexName, ''));
    }

    public function waitForTask(string $indexName, int $taskId): void
    {
        $path = $this->indexPath($indexName, '/task/' . $taskId);

        for ($attempt = 0; $attempt < self::TASK_POLL_ATTEMPTS; $attempt++) {
            $task = $this->send(AlgoliaHostRole::Write, self::METHOD_GET, $path);
            if (($task[self::TASK_STATUS] ?? null) === self::TASK_PUBLISHED) {
                return;
            }

            usleep(self::TASK_POLL_INTERVAL_MICROSECONDS);
        }

        throw new AlgoliaRequestFailed(self::METHOD_GET, $path, 'the task was not published in time');
    }

    /**
     * @param array<array-key, mixed>|null $body
     * @return array<string, mixed>
     */
    private function send(AlgoliaHostRole $role, string $method, string $path, ?array $body = null): array
    {
        $failure = 'no host was tried';

        foreach ($role->hosts($this->appId) as $host) {
            $response = $this->http->send(new JsonHttpRequest(
                method: $method,
                url: 'https://' . $host . $path,
                headers: [
                    self::HEADER_APPLICATION_ID => $this->appId,
                    self::HEADER_API_KEY => $this->apiKey,
                ],
                body: $body,
                timeoutSeconds: $role->timeoutSeconds(),
            ));

            if ($response instanceof \WP_Error) {
                $failure = $host . ': ' . $response->get_error_message();

                continue;
            }

            if ($response->isSuccess()) {
                return $response->body;
            }

            if ($response->status < self::SERVER_ERROR) {
                throw new AlgoliaRequestFailed($method, $path, $this->errorMessage($response), $response->status);
            }

            $failure = $host . ': HTTP ' . $response->status;
        }

        throw new AlgoliaRequestFailed($method, $path, $failure);
    }

    /**
     * @param array<array-key, mixed>|null $body
     */
    private function write(string $method, string $path, ?array $body = null): int
    {
        $taskId = $this->send(AlgoliaHostRole::Write, $method, $path, $body)[self::TASK_ID] ?? null;
        if (!is_int($taskId)) {
            throw new AlgoliaRequestFailed($method, $path, 'the response has no task ID');
        }

        return $taskId;
    }

    private function errorMessage(JsonHttpResponse $response): string
    {
        $message = $response->body[self::ERROR_MESSAGE] ?? null;

        return 'HTTP ' . $response->status . (is_string($message) ? ' ' . $message : '');
    }

    private function indexPath(string $indexName, string $suffix): string
    {
        return self::INDEXES_PATH . rawurlencode($indexName) . $suffix;
    }
}
