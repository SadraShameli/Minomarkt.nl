<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

final class MailPhoto
{
    private const int SIZE = 136;

    private const int QUALITY = 82;

    private const string DIRECTORY = 'mino-mail';

    private const string MIME_TYPE = 'image/jpeg';

    private const string FALLBACK_SIZE = 'thumbnail';

    private const string LOG_FORMAT = '[Mino mail photo] attachment %d has no JPEG version (%s), the thumbnail is used instead';

    public static function forProduct(\WC_Product $product): string
    {
        $attachmentId = (int) $product->get_image_id();
        if ($attachmentId <= 0) {
            return '';
        }

        return self::jpegUrl($attachmentId) ?? (string) wp_get_attachment_image_url($attachmentId, self::FALLBACK_SIZE);
    }

    private static function jpegUrl(int $attachmentId): ?string
    {
        $source = get_attached_file($attachmentId);
        if (!is_string($source) || !is_file($source)) {
            error_log(sprintf(self::LOG_FORMAT, $attachmentId, 'missing file'));

            return null;
        }

        $uploads = wp_get_upload_dir();
        $path = sprintf('/%s/%d-%d.jpg', self::DIRECTORY, $attachmentId, (int) filemtime($source));
        $target = $uploads['basedir'] . $path;

        if (!is_file($target)) {
            $error = self::write($source, $target);
            if ($error !== null) {
                error_log(sprintf(self::LOG_FORMAT, $attachmentId, $error));

                return null;
            }
        }

        return $uploads['baseurl'] . $path;
    }

    private static function write(string $source, string $target): ?string
    {
        if (!wp_mkdir_p(dirname($target))) {
            return 'folder is not writable';
        }

        $editor = wp_get_image_editor($source);
        if ($editor instanceof \WP_Error) {
            return $editor->get_error_message();
        }

        $editor->set_quality(self::QUALITY);
        $resized = $editor->resize(self::SIZE, self::SIZE, true);
        if ($resized instanceof \WP_Error) {
            return $resized->get_error_message();
        }

        $saved = $editor->save(sprintf('%s-%s.jpg', $target, wp_generate_password(8, false)), self::MIME_TYPE);
        if ($saved instanceof \WP_Error) {
            return $saved->get_error_message();
        }

        return rename($saved['path'], $target) ? null : 'file could not be moved';
    }
}
