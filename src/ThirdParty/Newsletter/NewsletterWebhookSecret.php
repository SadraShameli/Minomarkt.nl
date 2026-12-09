<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\Rest\NewsletterWebhookController;

final class NewsletterWebhookSecret implements Bootable
{
    public const FIELD_SECRET = 'newsletter_webhook_secret';

    public const FIELD_URL = 'newsletter_webhook_url';

    public function boot(): void
    {
        add_action('acf/save_post', [$this, 'onOptionsSaved'], 20);
        add_filter('acf/prepare_field/name=' . self::FIELD_URL, [$this, 'prepareUrlField']);
    }

    public function onOptionsSaved(string|int $postId): void
    {
        if ($postId !== 'options') {
            return;
        }

        if (trim((string) get_field(self::FIELD_SECRET, 'option')) !== '') {
            return;
        }

        update_field(self::FIELD_SECRET, $this->generateSecret(), 'option');
    }

    /**
     * @param array<string, mixed>|false $field
     * @return array<string, mixed>|false
     */
    public function prepareUrlField(array|false $field): array|false
    {
        $options = OptionsRepository::instance()->newsletter();
        $secret = $options->webhookSecret();
        if ($field === false || $secret === '') {
            return $field;
        }

        $field['message'] = '<code>' . esc_html(NewsletterWebhookController::url($options->provider(), $secret)) . '</code>';

        return $field;
    }

    private function generateSecret(): string
    {
        return bin2hex(random_bytes(16));
    }
}
