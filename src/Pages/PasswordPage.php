<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class PasswordPage
{
    private const string COOKIE = 'wp-postpass_';

    /**
     * @param list<PageLink> $trail
     */
    private function __construct(
        public NoticeFace $face,
        public string $fieldId,
        public string $action,
        public string $returnUrl,
        public string $error,
        public array $trail,
    ) {
    }

    public static function isShown(): bool
    {
        return is_singular() && post_password_required(get_queried_object_id());
    }

    public static function current(): self
    {
        $page = get_queried_object_id();
        $url = (string) get_permalink($page);

        return new self(
            face: new NoticeFace(
                __('Deze pagina is beveiligd', 'minomarkt'),
                __('Vul het wachtwoord in om de pagina te openen.', 'minomarkt'),
                Drawing::Lock,
            ),
            fieldId: 'mino-page-password-' . $page,
            action: site_url('wp-login.php?action=postpass', 'login_post'),
            returnUrl: $url,
            error: self::wasRefused($url) ? __("Dit wachtwoord klopt niet.\nProbeer het opnieuw.", 'minomarkt') : '',
            trail: [
                new PageLink(__('Home', 'minomarkt'), home_url('/')),
                new PageLink(__('Beveiligde pagina', 'minomarkt'), ''),
            ],
        );
    }

    private static function wasRefused(string $url): bool
    {
        $referer = wp_get_raw_referer();

        return defined('COOKIEHASH')
            && isset($_COOKIE[self::COOKIE . COOKIEHASH])
            && is_string($referer)
            && strtok($referer, '?') === strtok($url, '?');
    }
}
