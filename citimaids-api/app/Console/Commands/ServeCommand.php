<?php

namespace App\Console\Commands;

use Illuminate\Foundation\Console\ServeCommand as BaseServeCommand;
use Symfony\Component\Console\Attribute\AsCommand;

use function Illuminate\Support\php_binary;

#[AsCommand(name: 'serve')]
class ServeCommand extends BaseServeCommand
{
    /**
     * Start the PHP development server with upload limits sized for video/photo portfolio assets.
     *
     * @return array<int, string>
     */
    protected function serverCommand()
    {
        $server = file_exists(base_path('server.php'))
            ? base_path('server.php')
            : base_path('vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php');

        return [
            php_binary(),
            '-d',
            'upload_max_filesize=64M',
            '-d',
            'post_max_size=64M',
            '-d',
            'max_execution_time=120',
            '-S',
            $this->host().':'.$this->port(),
            $server,
        ];
    }
}
