<?php

declare(strict_types=1);

namespace App\Cli;

use App\Cli\Cache\EdgeCacheFlusher;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;
use App\Photos\Avif;
use App\Photos\AvifFolders;
use App\Photos\PhotoCopier;
use App\Photos\PhotoCopyFailed;
use App\Photos\PhotoQueue;
use App\Photos\PhotoTally;
use App\Photos\StoredPhoto;

abstract class PhotosCommand extends Command
{
    private const string LOCK = 'photos';

    protected function whenFree(\Closure $work): void
    {
        if (!Avif::canBeMade()) {
            \WP_CLI::error('Imagick op deze server kan geen AVIF maken.');

            return;
        }

        DatabaseLock::run(
            DatabaseLockScope::PhotoCopies,
            self::LOCK,
            $work,
            static fn () => \WP_CLI::log('Er worden al foto\'s gemaakt, deze beurt overgeslagen.'),
        );
    }

    protected function complete(StoredPhoto $photo, PhotoCopier $copier): bool
    {
        try {
            $isDone = $copier->complete($photo);
        } catch (PhotoCopyFailed $error) {
            \WP_CLI::warning(sprintf('Foto %d overgeslagen: %s', $photo->id, $error->getMessage()));
            $isDone = true;
        }
        if ($isDone) {
            PhotoQueue::remove($photo->id);
        }

        return $isDone;
    }

    protected function finish(PhotoTally $made): void
    {
        if ($made->files() > 0) {
            (new EdgeCacheFlusher())->flush();
            AvifFolders::removeUnused();
        }
    }

    protected static function size(int $bytes): string
    {
        return sprintf('%.1f MB', $bytes / MB_IN_BYTES);
    }
}
