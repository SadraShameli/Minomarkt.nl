<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Sms;

use App\Core\Config\OptionsRepository;
use App\Core\Http\JsonHttpClient;
use App\Core\Http\JsonHttpRequest;
use App\Core\Http\JsonHttpResponse;

final readonly class BirdGateway implements SmsGatewayInterface
{
    private const CATEGORY = 'transactional';

    private const ERROR_MAX_LENGTH = 200;

    private OptionsRepository $options;

    public function __construct(
        private JsonHttpClient $http = new JsonHttpClient(),
        ?OptionsRepository $options = null,
    ) {
        $this->options = $options ?? OptionsRepository::instance();
    }

    public function isConfigured(): bool
    {
        return $this->apiKey() !== '' && $this->sender() !== '';
    }

    public function send(string $phone, string $message): bool|\WP_Error
    {
        if (!$this->isConfigured()) {
            return new \WP_Error('sms_not_configured', 'Bird API key/sender missing');
        }

        $number = PhoneNumber::fromInput($phone);
        if ($number === null) {
            return new \WP_Error('sms_invalid_phone', 'Phone number is not a valid MSISDN');
        }

        $region = BirdRegion::fromApiKey($this->apiKey());
        if ($region === null) {
            return new \WP_Error('sms_unknown_region', 'Bird API key has no known region prefix (bk_eu1_ or bk_us1_)');
        }

        $result = $this->http->send(new JsonHttpRequest(
            method: 'POST',
            url: $region->messagesUrl(),
            headers: ['Authorization' => 'Bearer ' . $this->apiKey()],
            body: [
                'from' => $this->sender(),
                'to' => $number->e164(),
                'text' => $message,
                'category' => self::CATEGORY,
            ],
        ));

        if (is_wp_error($result)) {
            return $result;
        }

        if (!$result->isSuccess()) {
            return new \WP_Error(
                'sms_send_failed',
                $this->describe($result),
                ['status' => $result->status],
            );
        }

        return true;
    }

    private function describe(JsonHttpResponse $response): string
    {
        $error = is_array($response->body['error'] ?? null) ? $response->body['error'] : [];
        $parts = array_filter(
            [
                sprintf('HTTP %d', $response->status),
                trim((string) ($error['code'] ?? '')),
                trim((string) ($error['message'] ?? '')),
            ],
            static fn (string $part): bool => $part !== '',
        );

        return mb_substr(implode(' ', $parts), 0, self::ERROR_MAX_LENGTH);
    }

    private function apiKey(): string
    {
        return trim($this->options->api()->birdApiKey());
    }

    private function sender(): string
    {
        return trim($this->options->api()->birdSender());
    }
}
