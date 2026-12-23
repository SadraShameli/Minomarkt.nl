<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class ProfileStore
{
    private const string DIRECTORY_VARIABLE = 'MINO_PROFILE_DIR';

    private const string DEFAULT_DIRECTORY = 'profiles';

    private const string EXTENSION = '.profile.gz';

    private const string PARTIAL = '.partial';

    private const int COMPRESSION = 6;

    public function __construct(
        public string $directory,
        public ProfileLimits $limits,
    ) {
    }

    public static function fromEnvironment(): self
    {
        $configured = getenv(self::DIRECTORY_VARIABLE);

        return new self(
            is_string($configured) && $configured !== '' ? rtrim($configured, '/') : dirname(ABSPATH) . '/' . self::DEFAULT_DIRECTORY,
            ProfileLimits::fromEnvironment(),
        );
    }

    public function prepare(): void
    {
        self::attempt(function (): void {
            if (!is_dir($this->directory)) {
                mkdir($this->directory, 0700, true);
            }
            $this->assertPrivate();
            if (!is_writable($this->directory)) {
                throw new ProfileStorageFailed(sprintf('%s is not writable', $this->directory));
            }
        });
    }

    public function write(string $run, Profile $profile): void
    {
        self::attempt(function () use ($run, $profile): void {
            $this->assertPrivate();
            $content = gzencode(json_encode($profile, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE | JSON_UNESCAPED_SLASHES), self::COMPRESSION);
            if ($content === false || !$this->usage()->fits(strlen($content), $this->limits)) {
                throw new ProfileStorageFailed('the folder reached its limit');
            }

            $folder = $this->directory . '/' . $run;
            if (!is_dir($folder) && !mkdir($folder, 0700) && !is_dir($folder)) {
                throw new ProfileStorageFailed(sprintf('cannot create %s', $folder));
            }

            $this->put(sprintf('%s/%s-%s-%s%s', $folder, gmdate('His'), substr(hash('sha256', (string) gethostname()), 0, 8), bin2hex(random_bytes(4)), self::EXTENSION), $content);
        });
    }

    public function usage(): ProfileUsage
    {
        $files = 0;
        $bytes = 0;
        foreach ($this->runs() as $run) {
            $files += $run->usage->files;
            $bytes += $run->usage->bytes;
        }

        return new ProfileUsage($files, $bytes);
    }

    /**
     * @return list<ProfileRun>
     */
    public function runs(): array
    {
        $runs = [];
        foreach (is_dir($this->directory) ? scandir($this->directory, SCANDIR_SORT_DESCENDING) ?: [] : [] as $name) {
            if (RunName::isValid($name)) {
                $files = $this->files($name);
                $runs[] = new ProfileRun($name, new ProfileUsage(count($files), (int) array_sum(array_map(filesize(...), $files))));
            }
        }

        return $runs;
    }

    /**
     * @return \Generator<int, Profile>
     */
    public function read(string $run): \Generator
    {
        foreach ($this->files($run) as $file) {
            $content = gzdecode((string) file_get_contents($file));
            $data = $content === false ? null : json_decode($content, true);
            $profile = is_array($data) ? Profile::fromArray($data) : null;
            if ($profile !== null) {
                yield $profile;
            }
        }
    }

    public function delete(string $run): void
    {
        $folder = $this->directory . '/' . $run;
        if (!RunName::isValid($run) || !is_dir($folder)) {
            return;
        }

        foreach ([...$this->files($run), ...(glob($folder . '/*' . self::PARTIAL) ?: [])] as $file) {
            unlink($file);
        }
        rmdir($folder);
    }

    /**
     * @return list<string>
     */
    public function deleteOlderThan(int $now): array
    {
        $oldest = RunName::create($now - $this->limits->keepDays * DAY_IN_SECONDS, '');
        $deleted = [];
        foreach ($this->runs() as $run) {
            if (strcmp($run->name, $oldest) < 0) {
                $this->delete($run->name);
                $deleted[] = $run->name;
            }
        }

        return $deleted;
    }

    /**
     * @return list<string>
     */
    private function files(string $run): array
    {
        return RunName::isValid($run) ? glob($this->directory . '/' . $run . '/*' . self::EXTENSION) ?: [] : [];
    }

    private function put(string $path, string $content): void
    {
        $partial = $path . self::PARTIAL;
        try {
            if (file_put_contents($partial, $content) !== strlen($content)) {
                throw new ProfileStorageFailed('the disk is full');
            }
            chmod($partial, 0600);
            rename($partial, $path);
        } finally {
            if (is_file($partial)) {
                unlink($partial);
            }
        }
    }

    private function assertPrivate(): void
    {
        $folder = realpath($this->directory);
        if ($folder === false || str_starts_with($folder . '/', rtrim((string) realpath(ABSPATH), '/') . '/')) {
            throw new ProfileStorageFailed(sprintf('%s is missing or inside the public folder', $this->directory));
        }
    }

    /**
     * @param \Closure(): void $work
     */
    private static function attempt(\Closure $work): void
    {
        set_error_handler(static fn (int $level, string $message): never => throw new ProfileStorageFailed($message));
        try {
            $work();
        } finally {
            restore_error_handler();
        }
    }
}
