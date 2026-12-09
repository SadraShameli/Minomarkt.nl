<?php

declare(strict_types=1);

namespace App\Core\Http;

final class JsonHttpClient
{
    private const HTTP_DATE_FORMAT = 'D, d M Y H:i:s \G\M\T';

    public function send(JsonHttpRequest $request): JsonHttpResponse|\WP_Error
    {
        $args = [
            'method' => strtoupper($request->method),
            'timeout' => $request->timeoutSeconds,
            'headers' => array_merge(['Accept' => 'application/json'], $request->headers),
        ];

        if ($request->upload !== null) {
            $args['body'] = $request->upload->encode();
            $args['headers']['Content-Type'] = $request->upload->contentType();
        } elseif ($request->body !== null) {
            $encoded = match ($request->bodyFormat) {
                HttpBodyFormat::Json => wp_json_encode($request->body),
                HttpBodyFormat::Form => http_build_query($request->body),
            };
            if ($encoded === false) {
                return new \WP_Error(
                    'http_encode_failed',
                    sprintf('Failed to encode JSON body for %s', $request->url),
                );
            }
            $args['body'] = $encoded;
            $args['headers']['Content-Type'] = $request->bodyFormat->value;
        }

        $response = wp_remote_request($request->url, $args);
        if (is_wp_error($response)) {
            return $response;
        }

        $status = (int) wp_remote_retrieve_response_code($response);
        $rawBody = (string) wp_remote_retrieve_body($response);
        $decoded = $rawBody !== '' ? json_decode($rawBody, true) : [];
        if (!is_array($decoded)) {
            $decoded = [];
        }

        $retryAfter = wp_remote_retrieve_header($response, 'retry-after');

        return new JsonHttpResponse(status: $status, body: $decoded, retryAfterSeconds: is_string($retryAfter) ? self::retryDelay($retryAfter) : null);
    }

    private static function retryDelay(string $header): ?int
    {
        $header = trim($header);
        if (ctype_digit($header)) {
            $seconds = filter_var($header, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);

            return $seconds !== false ? $seconds : null;
        }
        if ($header === '') {
            return null;
        }
        $date = \DateTimeImmutable::createFromFormat(self::HTTP_DATE_FORMAT, $header, new \DateTimeZone('GMT'));

        return $date !== false ? max(0, $date->getTimestamp() - time()) : null;
    }
}
