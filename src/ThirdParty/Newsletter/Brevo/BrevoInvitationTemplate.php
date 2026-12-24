<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter\Brevo;

use App\Core\Http\JsonHttpClient;
use App\Core\Http\JsonHttpRequest;
use App\Core\Http\JsonHttpResponse;
use App\ThirdParty\Newsletter\NewsletterInvitation;

final readonly class BrevoInvitationTemplate
{
    private const string OPTION = 'mino_brevo_invitation_template';

    private const string NAME = 'Mino nieuwsbrief bevestigen';

    private const string TAG = 'optin';

    private const string LINK = '{{ params.DOIurl }}';

    private const string SENDER = 'nieuwsbrief@minomarkt.nl';

    private const int LIST_LIMIT = 1000;

    /**
     * @param array<string, string> $headers
     */
    public function __construct(
        private JsonHttpClient $http,
        private string $url,
        private array $headers,
    ) {
    }

    public function id(): int
    {
        return (int) get_option(self::OPTION, 0);
    }

    public function install(): int
    {
        $body = [
            'templateName' => self::NAME,
            'subject' => NewsletterInvitation::subject(),
            'htmlContent' => NewsletterInvitation::html(self::LINK),
            'sender' => ['name' => wp_specialchars_decode((string) get_bloginfo('name'), ENT_QUOTES), 'email' => self::SENDER],
            'tag' => self::TAG,
            'isActive' => true,
        ];

        $id = $this->existingId();
        if ($id > 0) {
            $this->send('PUT', '/' . $id, $body);
        } else {
            $id = (int) ($this->send('POST', '', $body)->body['id'] ?? 0);
        }

        $stored = $this->send('GET', '/' . $id)->body;
        if ($id <= 0 || ($stored['isActive'] ?? null) !== true || ($stored['doiTemplate'] ?? null) !== true) {
            throw new \RuntimeException(sprintf('Brevo does not accept template %d as a double opt-in template.', $id));
        }
        update_option(self::OPTION, $id, false);

        return $id;
    }

    private function existingId(): int
    {
        $templates = $this->send('GET', '?limit=' . self::LIST_LIMIT)->body['templates'] ?? [];
        $templates = is_array($templates) ? array_filter($templates, is_array(...)) : [];
        $known = array_find($templates, fn (array $template): bool => (int) ($template['id'] ?? 0) === $this->id())
            ?? array_find($templates, static fn (array $template): bool => ($template['name'] ?? '') === self::NAME);

        return (int) ($known['id'] ?? 0);
    }

    /**
     * @param array<string, mixed>|null $body
     */
    private function send(string $method, string $path, ?array $body = null): JsonHttpResponse
    {
        $response = $this->http->send(new JsonHttpRequest(method: $method, url: $this->url . $path, headers: $this->headers, body: $body));
        if ($response instanceof \WP_Error) {
            throw new \RuntimeException($response->get_error_message());
        }
        if (!$response->isSuccess()) {
            throw new \RuntimeException(sprintf('Brevo answered %s %s with HTTP %d.', $method, $path, $response->status));
        }

        return $response;
    }
}
