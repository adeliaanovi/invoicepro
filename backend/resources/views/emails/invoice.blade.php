@php
    $templateConfig = is_array($templateConfig ?? null) ? $templateConfig : [];
    $templateType = $templateConfig['template_type'] ?? 'classic';
$invoiceTitle = $templateConfig['invoice_title'] ?? 'INVOICE';
$invoiceSubtitle = $templateConfig['invoice_subtitle'] ?? '';
$invoiceNumber = $invoice->invoice_number;

    $headerColor = $templateConfig['header_color'] ?? '#0f172a';
    $accentColor = $templateConfig['accent_color'] ?? '#2563eb';
    $textColor = $templateConfig['text_color'] ?? '#1e293b';
    $tableColor = $templateConfig['table_color'] ?? '#f8fafc';

    $showLogo = $templateConfig['show_logo'] ?? true;
    $logoUrl = $templateConfig['logo_url'] ?? $safeLogoUrl;
    $showCustomer = $templateConfig['show_customer'] ?? true;
$showItems = $templateConfig['show_items'] ?? true;
$showTotals = $templateConfig['show_totals'] ?? true;
$showNotes = $templateConfig['show_notes'] ?? true;
$showFooter = $templateConfig['show_footer'] ?? true;
$showSignature = $templateConfig['show_signature'] ?? true;
$signatureUrl = $templateConfig['signature_url'] ?? '';
$signatureName = $templateConfig['signature_name'] ?? '';
$signaturePosition = $templateConfig['signature_position'] ?? '';

$footerTitle = $templateConfig['footer_title'] ?? 'Terima kasih';
$footerText = $templateConfig['footer_text'] ?? 'Terima kasih atas kepercayaannya.';

$headerAlign = $templateConfig['header_align'] ?? 'left';
$density = $templateConfig['density'] ?? 'comfortable';
$tableStyle = $templateConfig['table_style'] ?? 'striped';
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>Invoice #{{ $invoice->invoice_number }}</title>
    <style>
        body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
        table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
        img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
        body {
    margin: 0;
    padding: 0;
    width: 100% !important;
    background-color: #f1f5f9;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    color: {{ $textColor }};
}
      .wrapper {
    width: 100%;
    background-color: #f1f5f9;
    padding: 28px 12px;
    box-sizing: border-box;
}

.container {
    width: 100%;
    max-width: 640px;
    margin: 0 auto;
    background-color: #ffffff;
    border-radius: {{ ($templateConfig['border_radius'] ?? 'medium') === 'small' ? 10 : (($templateConfig['border_radius'] ?? 'medium') === 'large' ? 26 : 16) }}px;
    overflow: hidden;
    box-shadow: 0 4px 18px rgba(15, 23, 42, 0.06);
}
        .header {
    background: {{ $headerColor }};
    padding: {{ $density === 'compact' ? '18px 20px' : ($density === 'spacious' ? '32px 36px' : '24px 28px') }};
    color: #ffffff;
}
        .header-title { font-size: 18px; font-weight: 700; color: #ffffff; margin: 0; line-height: 1.25; }
       .content {
    padding: {{ $density === 'compact' ? '20px' : ($density === 'spacious' ? '40px' : '28px') }};
}
        .badge { display: inline-block; padding: 4px 10px; font-size: 11px; font-weight: 600; text-transform: uppercase; border-radius: 9999px; letter-spacing: 0.5px; white-space: nowrap; }
        .badge-paid { background-color: #dcfce7; color: #166534; }
        .badge-pending { background-color: #fef3c7; color: #92400e; }
        .badge-draft { background-color: #f1f5f9; color: #475569; }
        .badge-sent { background-color: #e0e7ff; color: #3730a3; }
        .badge-overdue { background-color: #fee2e2; color: #991b1b; }
        .badge-cancelled { background-color: #f3f4f6; color: #6b7280; }
        .info-table { width: 100%; background-color:{{ $tableColor }}; border-radius: 8px; margin-bottom: 24px; }
        .info-col { vertical-align: top; padding: 12px 16px; font-size: 13px; }
        .items-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 16px;
    table-layout: fixed;
}

.items-table th {
    background-color: {{ $tableColor }};
    border-bottom: 2px solid {{ $accentColor }};
    padding: 10px 8px;
    font-size: 11px;
    font-weight: 700;
    color: {{ $textColor }};
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.items-table td {
    padding: 10px 8px;
    border-bottom: 1px solid #e2e8f0;
    font-size: 13px;
    vertical-align: top;
    word-break: break-word;
    color: {{ $textColor }};
}

/* Striped */
.items-table.striped tbody tr:nth-child(even) td {
    background-color: {{ $tableColor }};
}

/* Bordered */
.items-table.bordered th,
.items-table.bordered td {
    border: 1px solid {{ $accentColor }};
}

/* Clean */
.items-table.clean th {
    background-color: transparent;
    border-bottom: 1px solid {{ $accentColor }};
}

.items-table.clean td {
    border-bottom: 1px solid #e2e8f0;
}

        .col-item { text-align: left; }
        .col-qty { text-align: center; width: 45px; white-space: nowrap; }
        .col-price { text-align: right; width: 95px; white-space: nowrap; }
        .col-total { text-align: right; width: 105px; white-space: nowrap; }
        .totals-table {
    width: 100%;
    border-collapse: collapse;
}

.totals-table td {
    padding: 7px 8px;
    font-size: 13px;
}

.totals-label {
    color: {{ $textColor }};
    opacity: 0.72;
    text-align: right;
}

.totals-val {
    text-align: right;
    font-weight: 600;
    color: {{ $textColor }};
    white-space: nowrap;
}

.grand-total td {
    font-size: 15px;
    font-weight: 700;
    background-color: {{ $tableColor }};
    border-top: 2px solid {{ $accentColor }};
    padding-top: 12px !important;
    padding-bottom: 12px !important;
}

.grand-total .totals-label {
    color: {{ $textColor }} !important;
}

.grand-total .totals-val {
    color: {{ $accentColor }};
    font-size: 17px;
    font-weight: 900;
}

        .pay-button {
    display: inline-block;
    background-color: {{ $accentColor }};
    color: #ffffff !important;
    font-weight: 700;
    font-size: 14px;
    text-decoration: none;
    padding: 12px 24px;
    border-radius: 8px;
    margin-top: 12px;
    text-align: center;
}
.bank-box {
    background-color: {{ $tableColor }};
    border: 1px solid {{ $accentColor }};
    border-radius: {{ ($templateConfig['border_radius'] ?? 'medium') === 'small' ? 6 : (($templateConfig['border_radius'] ?? 'medium') === 'large' ? 16 : 10) }}px;
    padding: 16px;
    margin-top: 20px;
    font-size: 13px;
    color: {{ $textColor }};
}

.footer {
    background-color: {{ $tableColor }};
    padding: 20px 24px;
    border-top: 2px solid {{ $accentColor }};
    text-align: center;
    font-size: 12px;
    color: {{ $textColor }};
}


        /* Responsive Mobile Styles */
        @media only screen and (max-width: 600px) {
            .wrapper { padding: 0 !important; }
            .container { border-radius: 0 !important; width: 100% !important; max-width: 100% !important; }
            .header { padding: 18px 16px !important; }
            .header-title { font-size: 16px !important; }
            .content { padding: 20px 16px !important; }
            .info-col { display: block !important; width: 100% !important; box-sizing: border-box !important; padding: 10px 12px !important; }
            .items-table { font-size: 12px !important; }
            .items-table th { padding: 8px 4px !important; font-size: 10px !important; }
            .items-table td { padding: 8px 4px !important; font-size: 12px !important; }
            .col-qty { width: 32px !important; }
            .col-price { width: 70px !important; font-size: 11px !important; }
            .col-total { width: 78px !important; font-size: 12px !important; }
            .totals-spacer { display: none !important; width: 0 !important; }
            .totals-cell { width: 100% !important; }
            .totals-table { width: 100% !important; }
            .totals-label { text-align: left !important; width: 50% !important; }
            .totals-val { text-align: right !important; width: 50% !important; }
            .pay-button { display: block !important; width: 100% !important; box-sizing: border-box !important; padding: 12px 16px !important; }
            .footer { padding: 16px !important; }
        }
    </style>
</head>
<body>
    <div class="wrapper">
        <div class="container">
<!-- Header -->
@php
    $isCorporate = $templateType === 'corporate';
    $isSplitPanel = in_array($templateType, [
        'artistic', 'colorful', 'template-x'
    ], true);
    $isVintage = in_array($templateType, [
        'vintage', 'classic'
    ], true);
    $isSoftHeader = in_array($templateType, [
        'minimalist', 'editorial', 'clean', 'simple', 'magazine'
    ], true);
    $isLuxuryHeader = in_array($templateType, [
        'premium', 'luxury', 'elite', 'elegant'
    ], true);
    $isDarkHeader = in_array($templateType, [
        'dark', 'tech', 'neon'
    ], true);

    $headerBackground = $headerColor;
    $headerTextColor = '#FFFFFF';
    $headerBorder = $accentColor;

    if ($isSoftHeader) {
        $headerBackground = '#FFFFFF';
        $headerTextColor = $textColor;
    }

    if ($isLuxuryHeader) {
        $headerBackground = '#111827';
    }

    if ($isDarkHeader) {
        $headerBackground = '#111827';
        $headerTextColor = '#FFFFFF';
    }
@endphp

@if ($isCorporate)
    {{-- Corporate: sidebar kiri dan informasi invoice kanan --}}
    <table width="100%" cellpadding="0" cellspacing="0" border="0"
           style="border-bottom: 4px solid {{ $accentColor }};">
        <tr>
            <td width="35%" valign="top"
                style="background-color: {{ $headerColor }}; color: #FFFFFF; padding: 22px 16px;">
                @if ($showLogo && !empty($logoUrl))
                    <img src="{{ $logoUrl }}" alt="{{ $companyName }}"
                         style="max-width: 120px; max-height: 45px; display: block; margin-bottom: 14px;">
                @endif

                <div style="font-size: 15px; font-weight: 700;">
                    {{ $companyName }}
                </div>

                <div style="font-size: 10px; margin-top: 8px; line-height: 1.6;">
                    {{ $companyAddress }}
                </div>
            </td>

            <td width="65%" valign="middle" align="right"
                style="padding: 22px 18px; background-color: #FFFFFF;">
                <div style="font-size: 11px; color: {{ $textColor }};">
                    {{ $invoiceSubtitle }}
                </div>
                <h1 style="font-size: 27px; margin: 6px 0; color: {{ $textColor }};">
                    {{ $invoiceTitle }}
                </h1>
                <div style="font-size: 12px; font-weight: 700; color: {{ $accentColor }};">
                    #{{ $invoiceNumber }}
                </div>
            </td>
        </tr>
    </table>

@elseif ($isSplitPanel)
    {{-- Artistic, Colorful, Template X: dua panel --}}
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
            <td width="60%" valign="middle"
                style="background-color: {{ $headerColor }}; color: #FFFFFF; padding: 24px 18px;">
                @if ($showLogo && !empty($logoUrl))
                    <img src="{{ $logoUrl }}" alt="{{ $companyName }}"
                         style="max-width: 120px; max-height: 42px; display: block; margin-bottom: 12px;">
                @endif

                <div style="font-size: 14px; font-weight: 700;">
                    {{ $companyName }}
                </div>

                <h1 style="font-size: 26px; margin: 12px 0 4px; color: #FFFFFF;">
                    {{ $invoiceTitle }}
                </h1>

                <div style="font-size: 10px;">
                    {{ $invoiceSubtitle }}
                </div>
            </td>

            <td width="40%" valign="middle" align="center"
                style="background-color: {{ $accentColor }}; color: #FFFFFF; padding: 20px 12px;">
                <div style="font-size: 10px; letter-spacing: 1px;">
                    INVOICE NUMBER
                </div>
                <div style="font-size: 17px; font-weight: 700; margin-top: 8px;">
                    #{{ $invoiceNumber }}
                </div>
            </td>
        </tr>
    </table>

@elseif ($isVintage)
    {{-- Vintage / Classic: border dan tipografi klasik --}}
    <div style="border: 3px double {{ $accentColor }}; padding: 22px 16px; text-align: center;">
        @if ($showLogo && !empty($logoUrl))
            <img src="{{ $logoUrl }}" alt="{{ $companyName }}"
                 style="max-width: 120px; max-height: 45px; display: block; margin: 0 auto 10px;">
        @endif

        <div style="font-family: Georgia, serif; font-size: 16px; font-weight: 700; color: {{ $textColor }};">
            {{ $companyName }}
        </div>

        <div style="font-family: Georgia, serif; font-size: 10px; color: {{ $textColor }}; margin-top: 5px;">
            {{ $invoiceSubtitle }}
        </div>

        <h1 style="font-family: Georgia, serif; font-size: 28px; color: {{ $textColor }}; margin: 12px 0 5px;">
            {{ $invoiceTitle }}
        </h1>

        <div style="font-size: 12px; color: {{ $accentColor }}; font-weight: 700;">
            #{{ $invoiceNumber }}
        </div>
    </div>

@else
    {{-- Header standar untuk template lainnya --}}
    <div style="background-color: {{ $headerBackground }};
                color: {{ $headerTextColor }};
                padding: 24px;
                border-bottom: 4px solid {{ $headerBorder }};
                border-radius: {{ ($templateConfig['border_radius'] ?? 'medium') === 'small' ? 6 : (($templateConfig['border_radius'] ?? 'medium') === 'large' ? 18 : 10) }}px;
                text-align: {{ $headerAlign }};">

        <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
                <td valign="middle"
                    align="{{ $headerAlign === 'center' ? 'center' : 'left' }}">

                    @if ($showLogo && !empty($logoUrl))
                        <img src="{{ $logoUrl }}" alt="{{ $companyName }}"
                             style="max-width: 130px; max-height: 45px; display: block; margin-bottom: 10px; {{ $headerAlign === 'center' ? 'margin-left: auto; margin-right: auto;' : '' }}">
                    @endif

                    <div style="font-size: 14px; font-weight: 700;">
                        {{ $companyName }}
                    </div>

                    @if (!empty($companyAddress))
                        <div style="font-size: 10px; margin-top: 5px;">
                            {{ $companyAddress }}
                        </div>
                    @endif
                </td>

                <td valign="middle" align="right">
                    <div style="font-size: 10px; margin-bottom: 5px;">
                        {{ $invoiceSubtitle }}
                    </div>

                    <h1 style="font-size: 25px; margin: 0; color: {{ $headerTextColor }};">
                        {{ $invoiceTitle }}
                    </h1>

                    <div style="font-size: 12px; font-weight: 700; margin-top: 7px;">
                        #{{ $invoiceNumber }}
                    </div>
                </td>
            </tr>
        </table>
    </div>
@endif
<div class="content">
                <!-- Status & Greeting -->
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 20px;">
                    <tr>
                        <td style="vertical-align: middle;">
                            <p style="margin: 0 0 4px 0; font-size: 14px; color: #475569;">Yth. Bapak/Ibu <strong>{{ $customerName }}</strong>,</p>
                            <p style="margin: 0; font-size: 13px; color: #64748b;">Berikut rincian tagihan invoice Anda.</p>
                        </td>
                        <td align="right" style="vertical-align: middle;">
                            @php
                                $statusBadgeClass = match($invoice->status) {
                                    'paid' => 'badge-paid',
                                    'sent' => 'badge-sent',
                                    'overdue' => 'badge-overdue',
                                    'cancelled' => 'badge-cancelled',
                                    default => 'badge-pending',
                                };
                                $statusLabel = match($invoice->status) {
                                    'paid' => 'Lunas',
                                    'sent' => 'Terkirim',
                                    'overdue' => 'Jatuh Tempo',
                                    'cancelled' => 'Dibatalkan',
                                    default => 'Menunggu Pembayaran',
                                };
                            @endphp
                            <span class="badge {{ $statusBadgeClass }}">{{ $statusLabel }}</span>
                        </td>
                    </tr>
                </table>
@if (!empty($isOneDayDeadline))
    <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-left: 4px solid #f59e0b; padding: 12px 16px; border-radius: 8px; margin-bottom: 20px; font-size: 13px; color: #92400e; line-height: 1.5;">
        <strong style="color: #b45309; display: block; margin-bottom: 2px;">Perhatian: Batas Waktu Pembayaran 1 Hari</strong>
        Batas waktu pembayaran untuk invoice ini adalah <strong>1 hari</strong> (Jatuh tempo: <strong>{{ $formattedDueDate ?? ($invoice->due_date ? \Carbon\Carbon::parse($invoice->due_date)->translatedFormat('d F Y') : '-') }}</strong>). Mohon segera menyelesaikan pembayaran Anda sebelum tanggal jatuh tempo.
    </div>
@endif
<!-- Meta Details -->
<table cellpadding="0" cellspacing="0" border="0" class="info-table">
    <tr>
        @if ($showCustomer)
            <td width="50%" class="info-col">
                <strong style="color: #64748b; font-size: 11px; text-transform: uppercase; display: block; margin-bottom: 4px;">Ditagihkan Kepada:</strong>
                <span style="color: #0f172a; font-weight: 600; font-size: 14px; display: block;">{{ $customerName }}</span>

                @if (!empty($customerEmail))
                    <span style="color: #64748b; font-size: 13px; display: block; word-break: break-all;">{{ $customerEmail }}</span>
                @endif

                @if (!empty($customerAddress))
                    <span style="color: #64748b; font-size: 12px; display: block; margin-top: 2px;">{{ $customerAddress }}</span>
                @endif
            </td>
        @endif

        <td width="{{ $showCustomer ? '50%' : '100%' }}" class="info-col">
            <strong style="color: #64748b; font-size: 11px; text-transform: uppercase; display: block; margin-bottom: 4px;">Informasi Invoice:</strong>
            <div style="font-size: 13px; line-height: 1.6;">
                <span style="color: #64748b;">No. Invoice:</span>
                <strong style="color: #0f172a;">#{{ $invoice->invoice_number }}</strong><br>

                <span style="color: #64748b;">Tgl Terbit:</span>
                <span style="color: #334155;">{{ $invoice->issue_date ? \Carbon\Carbon::parse($invoice->issue_date)->translatedFormat('d M Y') : '-' }}</span><br>

                <span style="color: #64748b;">Jatuh Tempo:</span>
                <strong style="color: {{ !empty($isOneDayDeadline) ? '#dc2626' : '#334155' }};">{{ $formattedDueDate ?? ($invoice->due_date ? \Carbon\Carbon::parse($invoice->due_date)->translatedFormat('d M Y') : '-') }}</strong>
            </div>
        </td>
    </tr>
</table>

                @if ($showItems)
                <!-- Items Table -->
                <table class="items-table {{ $tableStyle }}" cellpadding="0" cellspacing="0" border="0">
                    <thead>
                        <tr>
                            <th class="col-item">Item / Deskripsi</th>
                            <th class="col-qty">Qty</th>
                            <th class="col-price">Harga</th>
                            <th class="col-total">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach ($invoice->items as $item)
                            @php
                                $itemSubtotal = $item->subtotal ?? (($item->quantity ?? 1) * ($item->unit_price ?? 0));
                            @endphp
                            <tr>
                                <td class="col-item">
                                    <strong style="color: #0f172a; display: block;">{{ $item->product_name ?? 'Item' }}</strong>
                                    @if (!empty($item->description))
                                        <div style="font-size: 12px; color: #64748b; margin-top: 2px; line-height: 1.35;">{{ $item->description }}</div>
                                    @endif
                                </td>
                                <td class="col-qty" style="color: #475569;">
                                    {{ $item->quantity + 0 }} {{ $item->unit ?? '' }}
                                </td>
                                <td class="col-price" style="color: #475569;">
                                    {{ $currency === 'IDR' ? 'Rp ' . number_format((float) $item->unit_price, 0, ',', '.') : $currency . ' ' . number_format((float) $item->unit_price, 2, '.', ',') }}
                                </td>
                                <td class="col-total" style="font-weight: 600; color: #0f172a;">
                                    {{ $currency === 'IDR' ? 'Rp ' . number_format((float) $itemSubtotal, 0, ',', '.') : $currency . ' ' . number_format((float) $itemSubtotal, 2, '.', ',') }}
                                </td>
                            </tr>
                        @endforeach
                    </tbody>
               </table>
@endif


              @if ($showTotals)
    <!-- Totals Section -->
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top: 14px;">
                    <tr>
                        <td class="totals-spacer" style="width: 45%;"></td>
                        <td class="totals-cell" style="width: 55%; vertical-align: top;">
                            <table class="totals-table" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    <td class="totals-label">Subtotal:</td>
                                    <td class="totals-val">{{ $formattedSubtotal }}</td>
                                </tr>
                                @if ((float) $invoice->discount > 0)
                                    <tr>
                                        <td class="totals-label">Diskon:</td>
                                        <td class="totals-val" style="color: #dc2626;">-{{ $formattedDiscount }}</td>
                                    </tr>
                                @endif
                                @if ((float) $invoice->tax > 0)
                                    <tr>
                                        <td class="totals-label">Pajak:</td>
                                        <td class="totals-val" style="color: #475569;">+{{ $formattedTax }}</td>
                                    </tr>
                                @endif
                                <tr class="grand-total">
                                    <td class="totals-label" style="font-weight: 700; color: #0f172a;">Total:</td>
                                    <td class="totals-val">{{ $formattedTotal }}</td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
              @endif


                <!-- Rekening Bank jika tersedia -->
                @if (!empty($bankDetails) && !empty($bankDetails['bank_account_number']))
                    <div class="bank-box">
                        <strong style="color: {{ $textColor }}; font-size: 13px; display: block; margin-bottom: 8px;">Informasi Transfer Bank:</strong>
                        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 13px;">
                            @if (!empty($bankDetails['bank_name']))
                                <tr>
                                    <td width="110" style="color: #64748b; padding: 2px 0;">Bank:</td>
                                    <td style="font-weight: 600; color: #0f172a; padding: 2px 0;">{{ $bankDetails['bank_name'] }}</td>
                                </tr>
                            @endif
                            @if (!empty($bankDetails['bank_account_number']))
                                <tr>
                                    <td style="color: #64748b; padding: 2px 0;">No. Rekening:</td>
                                    <td style="font-weight: 600; color: #0f172a; padding: 2px 0;">{{ $bankDetails['bank_account_number'] }}</td>
                                </tr>
                            @endif
                            @if (!empty($bankDetails['bank_account_name']))
                                <tr>
                                    <td style="color: #64748b; padding: 2px 0;">Atas Nama:</td>
                                    <td style="font-weight: 600; color: #0f172a; padding: 2px 0;">{{ $bankDetails['bank_account_name'] }}</td>
                                </tr>
                            @endif
                        </table>
                    </div>
                @endif
<!-- Tombol Pembayaran Invoice -->
@if (!empty($paymentUrl))
    <table width="100%" cellpadding="0" cellspacing="0" border="0"
           role="presentation"
           style="width:100%; margin:24px 0 20px;">
        <tr>
            <td align="center" style="text-align:center;">
                <table cellpadding="0" cellspacing="0" border="0"
                       role="presentation">
                    <tr>
                        <td align="center"
                            bgcolor="{{ $accentColor }}"
                            style="background-color:{{ $accentColor }};
                                   border-radius:8px;
                                   text-align:center;">
                            <a href="{{ $paymentUrl }}"
                               target="_blank"
                               style="display:inline-block;
                                      padding:14px 28px;
                                      font-family:Arial,Helvetica,sans-serif;
                                      font-size:14px;
                                      line-height:20px;
                                      font-weight:700;
                                      color:#ffffff !important;
                                      text-decoration:none;
                                      border-radius:8px;">
                                Bayar Invoice Sekarang
                            </a>
                        </td>
                    </tr>
                </table>

                <p style="margin:12px 0 0;
                          font-family:Arial,Helvetica,sans-serif;
                          font-size:12px;
                          line-height:18px;
                          color:{{ $textColor }};">
                    Klik tombol di atas untuk melihat status pembayaran
                    dan mengunggah bukti transfer Anda.
                </p>
            </td>
        </tr>
    </table>
@endif

                @if ($showSignature && (!empty($signatureUrl) || !empty($signatureName)))
   <div style="margin-top: 28px; text-align: {{ $headerAlign === 'center' ? 'center' : 'right' }};">
        @if (!empty($signatureUrl))
            <img
                src="{{ $signatureUrl }}"
                alt="Tanda tangan"
                style="max-width: 140px; max-height: 70px; object-fit: contain; display: inline-block;"
            >
        @endif

        @if (!empty($signatureName))
            <p style="margin: 6px 0 0; font-size: 13px; font-weight: 700; color: {{ $textColor }};">
                {{ $signatureName }}
            </p>
        @endif

        @if (!empty($signaturePosition))
           <p style="margin: 2px 0 0; font-size: 12px; color: {{ $textColor }}; opacity: .7;">
                {{ $signaturePosition }}
            </p>
        @endif
    </div>
@endif
                <!-- Notes / Terms -->
                @if ($showNotes && (!empty($invoice->notes) || !empty($invoice->terms)))
                    <div style="margin-top: 20px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 14px;">
                        @if (!empty($invoice->notes))
                            <p style="margin: 0 0 6px 0;"><strong>Catatan:</strong> {{ $invoice->notes }}</p>
                        @endif
                        @if (!empty($invoice->terms))
                            <p style="margin: 0;"><strong>Syarat & Ketentuan:</strong> {{ $invoice->terms }}</p>
                        @endif
                    </div>
                @endif
            </div>

            @if ($showFooter)
    <!-- Footer -->
            <div class="footer">
                <p style="margin: 0 0 4px 0; font-weight: 600; color: #334155;">{{ $companyName }}</p>
                @if (!empty($footerTitle))
    <p style="margin: 8px 0 4px; font-weight: 700; color: {{ $textColor }};">
        {{ $footerTitle }}
    </p>
@endif

@if (!empty($footerText))
    <p style="margin: 0 0 8px; font-size: 12px; color: #64748b;">
        {{ $footerText }}
    </p>
@endif
                <p style="margin: 0; color: #94a3b8; font-size: 12px; line-height: 1.4;">
                    {{ $companyAddress ?: '' }}
                    @if (!empty($companyPhone)) &bull; Telp: {{ $companyPhone }} @endif
                    @if (!empty($companyEmail)) &bull; Email: {{ $companyEmail }} @endif
                </p>
                <p style="margin: 10px 0 0 0; color: #cbd5e1; font-size: 11px;">
                    Email ini dibuat secara otomatis oleh sistem {{ config('app.name', 'InvoicePro') }}.
                </p>
           </div>
@endif
</div>
</div>
</body>
</html>