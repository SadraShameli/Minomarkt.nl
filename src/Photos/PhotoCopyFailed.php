<?php

declare(strict_types=1);

namespace App\Photos;

final class PhotoCopyFailed extends \RuntimeException
{
    public static function because(string $file, \WP_Error $error): self
    {
        return new self(sprintf('%s: %s', wp_basename($file), $error->get_error_message()));
    }

    public static function notWritable(string $path): self
    {
        return new self(sprintf('%s kan niet worden geschreven', $path));
    }
}
