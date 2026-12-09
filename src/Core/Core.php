<?php

declare(strict_types=1);

namespace App\Core;

final class Core implements Bootable
{
    public function boot(): void
    {
        add_filter('upload_dir', [$this, 'remoteUploads']);
        add_filter('robots_txt', [$this, 'appendSitemap'], 99);
    }

    /**
     * @param array<string, mixed> $dir
     *
     * @return array<string, mixed>
     */
    public function remoteUploads(array $dir): array
    {
        if (!defined('REMOTE_UPLOADS')) {
            return $dir;
        }

        $dir['baseurl'] = constant('REMOTE_UPLOADS');

        return $dir;
    }

    public function appendSitemap(string $output): string
    {
        $line = 'Sitemap: ' . home_url('/sitemap.xml');
        if (str_contains($output, $line)) {
            return $output;
        }

        return rtrim($output) . "\n\n" . $line . "\n";
    }
}
