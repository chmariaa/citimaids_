<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class SystemNotificationMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * @param  array<int, string>  $bodyLines
     * @param  array<string, string>  $metaItems
     */
    public function __construct(
        public string $subjectLine,
        public string $headline,
        public array $bodyLines = [],
        public array $metaItems = [],
        public string $badgeText = 'Notification',
        public string $businessName = 'CitiMaids Cleaning Services',
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->subjectLine,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.notification',
        );
    }
}
