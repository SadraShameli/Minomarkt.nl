<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

use App\Core\Bootable;
use App\Helpers\LocalDevelopmentOrigin;

final class LocalCallback implements Bootable
{
    public const string ACTION = 'mino_google_signin_callback';

    private const int MAX_STATE_LENGTH = 256;

    private const int MAX_CODE_LENGTH = 4096;

    public function boot(): void
    {
        add_action('admin_post_' . self::ACTION, [$this, 'relay']);
        add_action('admin_post_nopriv_' . self::ACTION, [$this, 'relay']);
        $origin = LocalDevelopmentOrigin::configured(wp_get_environment_type());
        $provider = Provider::Google->instance();
        if ($origin !== null && $provider !== null) {
            $url = $origin . wp_make_link_relative(add_query_arg(RequestParameter::Action->value, self::ACTION, admin_url('admin-post.php')));
            $provider->getClient()->setRedirectUri($url);
            add_filter('nsl_redirect_uri_override', static fn (): array => [$url]);
        }
    }

    public function relay(): never
    {
        nocache_headers();
        header('Referrer-Policy: no-referrer');
        header('X-Robots-Tag: noindex, nofollow');
        $state = $_GET[RequestParameter::State->value] ?? '';
        $code = $_GET[RequestParameter::Code->value] ?? '';
        $provider = Provider::Google->instance();
        if (LocalDevelopmentOrigin::forRequest(wp_get_environment_type()) === null || $provider === null
            || !is_string($state) || strlen($state) > self::MAX_STATE_LENGTH || !is_string($code) || strlen($code) > self::MAX_CODE_LENGTH) {
            wp_safe_redirect(wc_get_page_permalink('myaccount'));
            exit;
        }
        $url = add_query_arg(RequestParameter::State->value, wp_unslash($state), $provider->getLoginUrl());
        if (isset($_GET[RequestParameter::Error->value])) {
            $url = add_query_arg([RequestParameter::Error->value => 'access_denied', RequestParameter::ErrorDescription->value => __('Inloggen met Google is geannuleerd.', 'minomarkt')], $url);
        } else {
            $url = add_query_arg(RequestParameter::Code->value, wp_unslash($code), $url);
        }
        wp_safe_redirect($url);
        exit;
    }
}
