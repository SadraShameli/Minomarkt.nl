<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Config\OptionsRepository;
use App\Core\Http\JsonHttpClient;
use App\Core\Http\JsonHttpRequest;

final class PostcodeLookup
{
    private const TRANSIENT_TTL = MONTH_IN_SECONDS;

    public function __construct(
        private readonly JsonHttpClient $http = new JsonHttpClient(),
        private readonly OptionsRepository $options = new OptionsRepository(),
    ) {
    }

    /**
     * @return array{street: string, city: string, postcode: string, houseNumber: string, houseNumberSuffix: string, municipality: string, province: string, lat: float|null, lng: float|null}|\WP_Error
     */
    public function lookup(string $postcode, string $houseNumber, string $houseNumberSuffix = ''): array|\WP_Error
    {
        $postcode = strtoupper(preg_replace('/\s+/', '', $postcode) ?? '');
        if (!preg_match('/^\d{4}[A-Z]{2}$/', $postcode)) {
            return new \WP_Error('invalid_postcode', __('Ongeldige postcode.', 'minomarkt'), ['status' => 400]);
        }

        $cleanNumber = preg_replace('/\D/', '', $houseNumber) ?? '';
        if ($cleanNumber === '') {
            return new \WP_Error('invalid_house_number', __('Huisnummer ontbreekt.', 'minomarkt'), ['status' => 400]);
        }

        $store = Cache::for(CacheGroup::Postcode, self::TRANSIENT_TTL);
        $cacheKey = md5($postcode . '|' . $cleanNumber . '|' . $houseNumberSuffix);
        $cached = $store->get($cacheKey);
        if (is_array($cached)) {
            return $this->normalizeResult($cached, $postcode, $cleanNumber, $houseNumberSuffix);
        }

        $apiKey = $this->apiKey();
        $apiSecret = $this->apiSecret();
        if ($apiKey === '' || $apiSecret === '') {
            return new \WP_Error('not_configured', __('Adressen zoeken werkt nu niet. Vul je straat en plaats zelf in.', 'minomarkt'), ['status' => 503]);
        }

        $url = sprintf(
            'https://api.postcode.eu/nl/v1/addresses/postcode/%s/%s%s',
            rawurlencode($postcode),
            rawurlencode($cleanNumber),
            $houseNumberSuffix !== '' ? '/' . rawurlencode($houseNumberSuffix) : '',
        );

        $result = $this->http->send(new JsonHttpRequest(
            method: 'GET',
            url: $url,
            headers: ['Authorization' => 'Basic ' . base64_encode($apiKey . ':' . $apiSecret)],
            timeoutSeconds: 5,
        ));

        if (is_wp_error($result)) {
            return $result;
        }

        if ($result->status === 404) {
            return new \WP_Error('not_found', __('Adres niet gevonden.', 'minomarkt'), ['status' => 404]);
        }

        if (!$result->isSuccess()) {
            return new \WP_Error('upstream_error', __('Adressen zoeken werkt nu niet. Vul je straat en plaats zelf in.', 'minomarkt'), ['status' => 502]);
        }

        if ($result->body === []) {
            return new \WP_Error('invalid_response', __('Adressen zoeken werkt nu niet. Vul je straat en plaats zelf in.', 'minomarkt'), ['status' => 502]);
        }

        $normalized = $this->normalizeResult($result->body, $postcode, $cleanNumber, $houseNumberSuffix);

        $store->set($cacheKey, $normalized);

        return $normalized;
    }

    /**
     * @param array<mixed, mixed> $source
     * @return array{street: string, city: string, postcode: string, houseNumber: string, houseNumberSuffix: string, municipality: string, province: string, lat: float|null, lng: float|null}
     */
    private function normalizeResult(array $source, string $postcode, string $cleanNumber, string $houseNumberSuffix): array
    {
        return [
            'street' => (string) ($source['street'] ?? ''),
            'city' => (string) ($source['city'] ?? ''),
            'postcode' => $postcode,
            'houseNumber' => $cleanNumber,
            'houseNumberSuffix' => $houseNumberSuffix,
            'municipality' => (string) ($source['municipality'] ?? ''),
            'province' => (string) ($source['province'] ?? ''),
            'lat' => isset($source['latitude']) ? (float) $source['latitude'] : null,
            'lng' => isset($source['longitude']) ? (float) $source['longitude'] : null,
        ];
    }

    private function apiKey(): string
    {
        return $this->options->api()->postcodeApiKey();
    }

    private function apiSecret(): string
    {
        return $this->options->api()->postcodeApiSecret();
    }
}
