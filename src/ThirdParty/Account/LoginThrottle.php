<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final class LoginThrottle implements Bootable
{
    /** @var array<int, string> */
    private const ENUMERATION_CODES = ['invalid_username', 'invalid_email', 'incorrect_password', 'authentication_failed'];

    public function boot(): void
    {
        add_action('wp_login_failed', [$this, 'recordFailure'], 10, 1);
        add_filter('woocommerce_process_login_errors', [$this, 'blockIfLimited'], 10, 3);
        add_filter('authenticate', [$this, 'guardAuthentication'], 1000, 3);
        add_filter('login_errors', [$this, 'plainLockedMessage']);
    }

    public function plainLockedMessage(string $message): string
    {
        return str_contains($message, self::lockedMessage()) ? self::lockedMessage() : $message;
    }

    public function recordFailure(string $username): void
    {
        FixedWindowLimiter::hit(RateLimitScope::LoginIp, ClientAddress::forRateLimiting());

        $actor = self::normalize($username);
        if ($actor !== '') {
            FixedWindowLimiter::hit(RateLimitScope::LoginUser, $actor);
        }
    }

    public function blockIfLimited(\WP_Error $errors, string $username, string $password): \WP_Error
    {
        $actor = self::normalize($username);

        $limited = FixedWindowLimiter::isLimited(RateLimitScope::LoginIp, ClientAddress::forRateLimiting())
            || ($actor !== '' && FixedWindowLimiter::isLimited(RateLimitScope::LoginUser, $actor));

        if ($limited) {
            $errors->add('mino_login_locked', self::lockedMessage());
        }

        return $errors;
    }

    public function guardAuthentication(\WP_User|\WP_Error|null $user, string $username, string $password): \WP_User|\WP_Error|null
    {
        if ($username === '' || $password === '') {
            return $user;
        }

        $actor = self::normalize($username);
        $limited = FixedWindowLimiter::isLimited(RateLimitScope::LoginIp, ClientAddress::forRateLimiting())
            || ($actor !== '' && FixedWindowLimiter::isLimited(RateLimitScope::LoginUser, $actor));

        if ($limited) {
            return new \WP_Error('mino_login_locked', self::lockedMessage());
        }

        if (!$user instanceof \WP_Error || !in_array($user->get_error_code(), self::ENUMERATION_CODES, true)) {
            return $user;
        }

        return new \WP_Error('mino_login_failed', self::genericMessage());
    }

    private static function normalize(string $value): string
    {
        return strtolower(trim($value));
    }

    private static function lockedMessage(): string
    {
        return RateLimitScope::LoginIp->message();
    }

    private static function genericMessage(): string
    {
        return __('Onjuiste gebruikersnaam, e-mailadres of wachtwoord.', 'minomarkt');
    }
}
