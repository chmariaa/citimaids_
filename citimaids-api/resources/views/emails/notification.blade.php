<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $subjectLine }}</title>
</head>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;box-shadow:0 4px 20px rgba(10,35,66,0.06);">
        <div style="background:linear-gradient(135deg,#0A2342 0%,#1E3A8A 100%);padding:24px 28px;color:#ffffff;">
            <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#93c5fd;margin-bottom:6px;">
                {{ $businessName }} · {{ $badgeText }}
            </div>
            <h1 style="margin:0;font-size:20px;font-weight:800;line-height:1.3;color:#ffffff;">
                {{ $headline }}
            </h1>
        </div>
        <div style="padding:24px 28px;">
            @foreach($bodyLines as $line)
                <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#334155;">{{ $line }}</p>
            @endforeach

            @if(!empty($metaItems))
                <table role="presentation" style="width:100%;border-collapse:collapse;margin-top:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
                    @foreach($metaItems as $label => $value)
                        <tr>
                            <td style="padding:10px 14px;font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;border-bottom:1px solid #e2e8f0;width:36%;">
                                {{ $label }}
                            </td>
                            <td style="padding:10px 14px;font-size:13.5px;font-weight:600;color:#0A2342;border-bottom:1px solid #e2e8f0;">
                                {{ $value }}
                            </td>
                        </tr>
                    @endforeach
                </table>
            @endif
        </div>
        <div style="padding:14px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
            Automated notification from {{ $businessName }}.
        </div>
    </div>
</body>
</html>
