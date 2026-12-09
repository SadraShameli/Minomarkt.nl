<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\AdminActionKey;
use App\Admin\Screen\ScreenRoute;
use App\ThirdParty\Notifications\Chat\ChatPlatform;

final class ActionRefCodec
{
    private const SEPARATOR = ':';

    private const OPAQUE_MARKER = '~';

    private const SIGNATURE_LENGTH = 16;

    private const BUCKET_SECONDS = DAY_IN_SECONDS;

    private const INLINE_ARGUMENT_PATTERN = '/^[A-Za-z0-9_.\-]*$/';

    private const TOKEN_PATTERN = '/^[0-9a-f]{32}$/';

    public static function encodeAction(AdminActionKey $key, string $argument, ChatPlatform $platform, string $secret, bool $fromOverlay = false): string
    {
        return self::encode(ActionRefVerb::Action->marker($fromOverlay), self::codeOf($key), $argument, 0, $platform, $secret);
    }

    public static function encodeNavigation(ScreenRoute $route, string $argument, int $page, ChatPlatform $platform, string $secret, bool $fromOverlay = false): string
    {
        return self::encode(ActionRefVerb::Navigate->marker($fromOverlay), self::codeOf($route), $argument, max(0, $page), $platform, $secret);
    }

    public static function encodeConfirm(string $confirmationToken, ChatPlatform $platform, string $secret, bool $fromOverlay = false): string
    {
        return self::encode(ActionRefVerb::Confirm->marker($fromOverlay), '', self::token($confirmationToken), 0, $platform, $secret);
    }

    public static function encodeCancel(string $confirmationToken, ChatPlatform $platform, string $secret, bool $fromOverlay = false): string
    {
        return self::encode(ActionRefVerb::Cancel->marker($fromOverlay), '', self::token($confirmationToken), 0, $platform, $secret);
    }

    public static function encodeDismiss(ChatPlatform $platform, string $secret): string
    {
        return self::encode(ActionRefVerb::Dismiss->marker(true), '', '', 0, $platform, $secret);
    }

    public static function decode(string $raw, ChatPlatform $platform, string $secret): ?ActionRef
    {
        if ($raw === '' || strlen($raw) > self::budget($platform)) {
            return null;
        }

        $parts = explode(self::SEPARATOR, $raw);
        if (count($parts) !== 5) {
            return null;
        }

        [$marker, $code, $argumentField, $pageField, $signature] = $parts;
        $verb = ActionRefVerb::fromMarker($marker);
        if ($verb === null || !self::verify(self::body($marker, $code, $argumentField, $pageField), $signature, $platform, $secret)) {
            return null;
        }

        $fromOverlay = ActionRefVerb::isOverlayMarker($marker);

        if ($pageField !== '' && !ctype_digit($pageField)) {
            return null;
        }

        $argument = self::argument($argumentField);
        if ($argument === null) {
            return null;
        }

        return match ($verb) {
            ActionRefVerb::Action => self::actionRef($code, $argument, $fromOverlay),
            ActionRefVerb::Navigate => self::navigationRef($code, $argument, (int) $pageField, $fromOverlay),
            ActionRefVerb::Confirm => $code === '' && preg_match(self::TOKEN_PATTERN, $argument) === 1 ? ActionRef::forConfirm($argument, $fromOverlay) : null,
            ActionRefVerb::Cancel => $code === '' && preg_match(self::TOKEN_PATTERN, $argument) === 1 ? ActionRef::forCancel($argument, $fromOverlay) : null,
            ActionRefVerb::Dismiss => $code === '' && $argument === '' ? ActionRef::forDismiss() : null,
        };
    }

    public static function budget(ChatPlatform $platform): int
    {
        return $platform->capabilities()->maxCallbackIdLength;
    }

    private static function encode(string $marker, string $code, string $argument, int $page, ChatPlatform $platform, string $secret): string
    {
        $pageField = $page > 0 ? (string) $page : '';

        if (preg_match(self::INLINE_ARGUMENT_PATTERN, $argument) === 1) {
            $inline = self::sign($marker, $code, $argument, $pageField, $platform, $secret);
            if (strlen($inline) <= self::budget($platform)) {
                return $inline;
            }
        }

        $opaque = self::sign($marker, $code, self::OPAQUE_MARKER . OpaqueArgumentStore::put($argument), $pageField, $platform, $secret);
        if (strlen($opaque) > self::budget($platform)) {
            throw new \LengthException(sprintf('Action reference exceeds the %d byte %s callback budget.', self::budget($platform), $platform->label()));
        }

        return $opaque;
    }

    private static function sign(string $marker, string $code, string $argumentField, string $pageField, ChatPlatform $platform, string $secret): string
    {
        $body = self::body($marker, $code, $argumentField, $pageField);

        return $body . self::SEPARATOR . self::signature($body, $platform, $secret, self::currentBucket());
    }

    private static function body(string $marker, string $code, string $argumentField, string $pageField): string
    {
        return implode(self::SEPARATOR, [$marker, $code, $argumentField, $pageField]);
    }

    private static function verify(string $body, string $signature, ChatPlatform $platform, string $secret): bool
    {
        $bucket = self::currentBucket();

        foreach ([$bucket, $bucket - 1] as $candidate) {
            if (hash_equals(self::signature($body, $platform, $secret, $candidate), $signature)) {
                return true;
            }
        }

        return false;
    }

    private static function signature(string $body, ChatPlatform $platform, string $secret, int $bucket): string
    {
        $raw = hash_hmac('sha256', implode('|', [$platform->value, $body, (string) $bucket]), $secret, true);

        return substr(rtrim(strtr(base64_encode($raw), '+/', '-_'), '='), 0, self::SIGNATURE_LENGTH);
    }

    private static function currentBucket(): int
    {
        return intdiv(time(), self::BUCKET_SECONDS);
    }

    private static function argument(string $field): ?string
    {
        if (!str_starts_with($field, self::OPAQUE_MARKER)) {
            return preg_match(self::INLINE_ARGUMENT_PATTERN, $field) === 1 ? $field : null;
        }

        return OpaqueArgumentStore::get(substr($field, strlen(self::OPAQUE_MARKER)));
    }

    private static function codeOf(CallbackCode $target): string
    {
        $code = $target->code();
        if ($target::fromCode($code) !== $target) {
            throw new \LogicException(sprintf('Callback code "%s" does not resolve back to %s::%s.', $code, $target::class, $target->name));
        }

        return $code;
    }

    private static function token(string $confirmationToken): string
    {
        if (preg_match(self::TOKEN_PATTERN, $confirmationToken) !== 1) {
            throw new \InvalidArgumentException('Confirmation tokens are 32 lowercase hexadecimal characters.');
        }

        return $confirmationToken;
    }

    private static function actionRef(string $code, string $argument, bool $fromOverlay): ?ActionRef
    {
        $key = AdminActionKey::fromCode($code);

        return $key !== null ? ActionRef::forAction($key, $argument, $fromOverlay) : null;
    }

    private static function navigationRef(string $code, string $argument, int $page, bool $fromOverlay): ?ActionRef
    {
        $route = ScreenRoute::fromCode($code);

        return $route !== null ? ActionRef::forNavigation($route, $argument, $page, $fromOverlay) : null;
    }
}
