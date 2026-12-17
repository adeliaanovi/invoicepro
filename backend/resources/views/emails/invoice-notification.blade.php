@php
    $templateConfig = is_array($templateConfig ?? null) ? $templateConfig : [];
    $currency = strtoupper($currency ?? $invoice->currency ?? 'IDR');
    $companyName = $companyName ?? config('app.name', 'InvoicePro');
    $customerName = $customerName ?? 'Pelanggan';
    $invoiceTitle = $templateConfig['invoice_title'] ?? 'INVOICE';
    $invoiceSubtitle = $templateConfig['invoice_subtitle'] ?? 'Tagihan Pembayaran';
    $showLogo = $templateConfig['show_logo'] ?? true;
    $logoUrl = $safeLogoUrl ?? ($templateConfig['logo_url'] ?? '');
    $showCustomer = $templateConfig['show_customer'] ?? true;
    $showItems = $templateConfig['show_items'] ?? true;
    $showTotals = $templateConfig['show_totals'] ?? true;
    $showNotes = $templateConfig['show_notes'] ?? true;
    $showFooter = $templateConfig['show_footer'] ?? true;
    $paymentStatus = $invoice->payment_status ?? 'unpaid';

$isCancelled = $invoice->status === 'cancelled';
$isOverdue = $invoice->status === 'overdue';

$statusLabel = match (true) {
    $isCancelled => 'DIBATALKAN',
    $isOverdue && $paymentStatus !== 'paid' => 'JATUH TEMPO',
    $paymentStatus === 'paid' => 'LUNAS',
    $paymentStatus === 'partially_paid' => 'DIBAYAR SEBAGIAN',
    default => 'MENUNGGU PEMBAYARAN',
};

$statusBg = match ($statusLabel) {
    'LUNAS' => '#DCFCE7',
    'DIBATALKAN' => '#E2E8F0',
    'JATUH TEMPO' => '#FEE2E2',
    'DIBAYAR SEBAGIAN' => '#FEF3C7',
    default => '#DBEAFE',
};

$statusColor = match ($statusLabel) {
    'LUNAS' => '#166534',
    'DIBATALKAN' => '#334155',
    'JATUH TEMPO' => '#991B1B',
    'DIBAYAR SEBAGIAN' => '#92400E',
    default => '#1D4ED8',
};

    $statusLabel = match($invoice->status) {
        'paid' => 'LUNAS',
        'sent' => 'TERKIRIM',
        'overdue' => 'JATUH TEMPO',
        'cancelled' => 'DIBATALKAN',
        default => 'MENUNGGU PEMBAYARAN',
    };
    $statusBg = match($invoice->status) {
        'paid' => '#DCFCE7',
        'overdue' => '#FEE2E2',
        'cancelled' => '#E2E8F0',
        default => '#DBEAFE',
    };
    $statusColor = match($invoice->status) {
        'paid' => '#166534',
        'overdue' => '#991B1B',
        'cancelled' => '#334155',
        default => '#1D4ED8',
    };
    $formatInvoiceDate = function ($date) {
        return $date ? \Carbon\Carbon::parse($date)->translatedFormat('d M Y') : '-';
    };
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="x-apple-disable-message-reformatting">
    <title>{{ $invoiceTitle }} {{ $invoice->invoice_number }}</title>
</head>
<body style="margin:0; padding:0; background-color:#F1F5F9; font-family:Arial, Helvetica, sans-serif; color:#1E293B;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F1F5F9" style="width:100%; border-collapse:collapse; background-color:#F1F5F9;">
        <tr>
            <td align="center" style="padding:28px 12px;">
                <!--[if mso]>
                <table role="presentation" width="620" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td>
                <![endif]-->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="width:100%; max-width:620px; border-collapse:separate; border-spacing:0; background-color:#FFFFFF; border:1px solid #E2E8F0; border-radius:14px; overflow:hidden;">
                    <tr>
                        <td bgcolor="#0F172A" style="padding:28px 32px; background-color:#0F172A;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                                <tr>
                                    <td align="left" valign="middle" style="vertical-align:middle;">
                                        @if ($showLogo && !empty($logoUrl))
                                            <img src="{{ $logoUrl }}" alt="{{ $companyName }}" width="120" style="display:block; max-width:120px; max-height:46px; width:auto; height:auto; border:0; margin:0 0 12px 0;">
                                        @endif
                                        <div style="font-size:17px; line-height:24px; font-weight:700; color:#FFFFFF;">{{ $companyName }}</div>
                                        @if (!empty($companyAddress))
                                            <div style="font-size:12px; line-height:18px; color:#CBD5E1; padding-top:4px;">{{ $companyAddress }}</div>
                                        @endif
                                    </td>
                                    <td align="right" valign="middle" style="vertical-align:middle; text-align:right; padding-left:12px;">
                                        <div style="font-size:12px; line-height:18px; font-weight:700; letter-spacing:1.5px; color:#BFDBFE;">{{ $invoiceTitle }}</div>
                                        <div style="font-size:21px; line-height:28px; font-weight:700; color:#FFFFFF; word-break:break-word;">{{ $invoice->invoice_number }}</div>
                                        @if (!empty($invoiceSubtitle))
                                            <div style="font-size:12px; line-height:18px; color:#CBD5E1;">{{ $invoiceSubtitle }}</div>
                                        @endif
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding:30px 32px 12px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                                <tr>
                                    <td align="left" valign="top">
                                        <div style="font-size:20px; line-height:28px; font-weight:700; color:#0F172A;">{{ $paymentStatus === 'paid' ? 'Pembayaran diterima' : ($paymentStatus === 'partially_paid' ? 'Pembayaran sebagian diterima' : 'Invoice untuk Anda') }}</div>
                                        <div style="font-size:14px; line-height:22px; color:#475569; padding-top:7px;">Yth. {{ $customerName }}, berikut rincian invoice Anda.</div>
                                    </td>
                                    <td align="right" valign="top" style="padding-left:10px;">
                                        <span style="display:inline-block; padding:7px 10px; border-radius:20px; background-color:{{ $statusBg }}; color:{{ $statusColor }}; font-size:10px; line-height:14px; font-weight:700; letter-spacing:.4px; white-space:nowrap;">{{ $statusLabel }}</span>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    @if (!empty($isOneDayDeadline) && $invoice->status !== 'paid')
                        <tr>
                            <td style="padding:12px 32px 4px 32px;">
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFF7ED" style="width:100%; border-collapse:collapse; background-color:#FFF7ED; border:1px solid #FED7AA;">
                                    <tr>
                                        <td style="padding:13px 15px; color:#9A3412; font-size:13px; line-height:20px;">
                                            <strong>Perhatian: Batas Waktu Pembayaran 1 Hari</strong><br>
                                            Batas pembayaran invoice ini adalah 1 hari (jatuh tempo: <strong>{{ $formattedDueDate ?? $formatInvoiceDate($invoice->due_date) }}</strong>).
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    @endif
                                        <tr>
                        <td style="padding:18px 32px 8px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F8FAFC" style="width:100%; border-collapse:collapse; background-color:#F8FAFC; border:1px solid #E2E8F0;">
                                <tr>
                                    @if ($showCustomer)
                                        <td width="50%" valign="top" style="width:50%; padding:16px; vertical-align:top;">
                                            <div style="font-size:10px; line-height:16px; font-weight:700; letter-spacing:.8px; color:#64748B; text-transform:uppercase;">Ditagihkan kepada</div>
                                            <div style="font-size:14px; line-height:21px; font-weight:700; color:#0F172A; padding-top:6px;">{{ $customerName }}</div>
                                            @if (!empty($customerEmail))
                                                <div style="font-size:12px; line-height:18px; color:#475569; padding-top:3px; word-break:break-word;">{{ $customerEmail }}</div>
                                            @endif
                                            @if (!empty($customerAddress))
                                                <div style="font-size:12px; line-height:18px; color:#64748B; padding-top:3px;">{{ $customerAddress }}</div>
                                            @endif
                                        </td>
                                    @endif
                                    <td width="{{ $showCustomer ? '50%' : '100%' }}" valign="top" style="width:{{ $showCustomer ? '50%' : '100%' }}; padding:16px; vertical-align:top; {{ $showCustomer ? 'border-left:1px solid #E2E8F0;' : '' }}">
                                        <div style="font-size:10px; line-height:16px; font-weight:700; letter-spacing:.8px; color:#64748B; text-transform:uppercase;">Informasi invoice</div>
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse; margin-top:6px;">
                                            <tr>
                                                <td style="padding:3px 8px 3px 0; font-size:12px; line-height:18px; color:#64748B;">Nomor</td>
                                                <td align="right" style="padding:3px 0; font-size:12px; line-height:18px; font-weight:700; color:#0F172A; word-break:break-word;">{{ $invoice->invoice_number }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:3px 8px 3px 0; font-size:12px; line-height:18px; color:#64748B;">Tanggal</td>
                                                <td align="right" style="padding:3px 0; font-size:12px; line-height:18px; color:#1E293B;">{{ $formatInvoiceDate($invoice->issue_date) }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:3px 8px 3px 0; font-size:12px; line-height:18px; color:#64748B;">Jatuh tempo</td>
                                                <td align="right" style="padding:3px 0; font-size:12px; line-height:18px; font-weight:700; color:{{ !empty($isOneDayDeadline) ? '#B91C1C' : '#1E293B' }};">{{ $formattedDueDate ?? $formatInvoiceDate($invoice->due_date) }}</td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    @if ($showItems)
                        <tr>
                            <td style="padding:22px 32px 4px 32px;">
                                <div style="font-size:15px; line-height:22px; font-weight:700; color:#0F172A; padding-bottom:12px;">Rincian item</div>
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%; border-collapse:collapse;">
                                    <thead>
                                        <tr bgcolor="#F1F5F9">
                                            <th align="left" style="padding:11px 8px; background-color:#F1F5F9; color:#475569; font-size:10px; line-height:15px; letter-spacing:.4px; text-transform:uppercase;">Deskripsi</th>
                                            <th align="center" style="padding:11px 5px; background-color:#F1F5F9; color:#475569; font-size:10px; line-height:15px; letter-spacing:.4px; text-transform:uppercase;">Qty</th>
                                            <th align="right" style="padding:11px 5px; background-color:#F1F5F9; color:#475569; font-size:10px; line-height:15px; letter-spacing:.4px; text-transform:uppercase;">Harga</th>
                                            <th align="right" style="padding:11px 8px; background-color:#F1F5F9; color:#475569; font-size:10px; line-height:15px; letter-spacing:.4px; text-transform:uppercase;">Jumlah</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @forelse ($invoice->items as $item)
                                            @php
                                                $itemSubtotal = $item->subtotal ?? (($item->quantity ?? 1) * ($item->unit_price ?? 0));
                                                $unitPriceText = $currency === 'IDR'
                                                    ? 'Rp ' . number_format((float) $item->unit_price, 0, ',', '.')
                                                    : $currency . ' ' . number_format((float) $item->unit_price, 2, '.', ',');
                                                $itemSubtotalText = $currency === 'IDR'
                                                    ? 'Rp ' . number_format((float) $itemSubtotal, 0, ',', '.')
                                                    : $currency . ' ' . number_format((float) $itemSubtotal, 2, '.', ',');
                                            @endphp
                                            <tr>
                                                <td valign="top" style="padding:13px 8px; border-bottom:1px solid #E2E8F0; vertical-align:top;">
                                                    <div style="font-size:12px; line-height:18px; font-weight:700; color:#1E293B;">{{ $item->product_name ?? 'Item' }}</div>
                                                    @if (!empty($item->description))
                                                        <div style="font-size:11px; line-height:16px; color:#64748B; padding-top:3px;">{{ $item->description }}</div>
                                                    @endif
                                                </td>
                                                <td align="center" valign="top" style="padding:13px 5px; border-bottom:1px solid #E2E8F0; font-size:11px; line-height:18px; color:#475569; vertical-align:top;">{{ $item->quantity + 0 }} {{ $item->unit ?? '' }}</td>
                                                <td align="right" valign="top" style="padding:13px 5px; border-bottom:1px solid #E2E8F0; font-size:11px; line-height:18px; color:#475569; vertical-align:top; white-space:nowrap;">{{ $unitPriceText }}</td>
                                                <td align="right" valign="top" style="padding:13px 8px; border-bottom:1px solid #E2E8F0; font-size:11px; line-height:18px; font-weight:700; color:#1E293B; vertical-align:top; white-space:nowrap;">{{ $itemSubtotalText }}</td>
                                            </tr>
                                        @empty
                                            <tr><td colspan="4" style="padding:16px 8px; font-size:12px; line-height:18px; color:#64748B; text-align:center;">Tidak ada item pada invoice ini.</td></tr>
                                        @endforelse
                                    </tbody>
                                </table>
                            </td>
                        </tr>
                    @endif

                    @if ($showTotals)
                        <tr>
                            <td align="right" style="padding:18px 32px 8px 32px;">
                                <table role="presentation" width="270" cellpadding="0" cellspacing="0" border="0" align="right" style="width:100%; max-width:270px; border-collapse:collapse;">
                                    <tr>
                                        <td style="padding:6px 0; font-size:12px; line-height:18px; color:#64748B;">Subtotal:</td>
                                        <td align="right" style="padding:6px 0; font-size:12px; line-height:18px; color:#1E293B;">{{ $formattedSubtotal }}</td>
                                    </tr>
                                    @if ((float) $invoice->discount > 0)
                                        <tr>
                                            <td style="padding:6px 0; font-size:12px; line-height:18px; color:#64748B;">Diskon</td>
                                            <td align="right" style="padding:6px 0; font-size:12px; line-height:18px; color:#B91C1C;">-{{ $formattedDiscount }}</td>
                                        </tr>
                                    @endif
                                    @if ((float) $invoice->tax > 0)
                                        <tr>
                                            <td style="padding:6px 0; font-size:12px; line-height:18px; color:#64748B;">Pajak:</td>
                                            <td align="right" style="padding:6px 0; font-size:12px; line-height:18px; color:#1E293B;">+{{ $formattedTax }}</td>
                                        </tr>
                                    @endif
                                    <tr>
                                        <td colspan="2" style="padding-top:8px; border-top:1px solid #CBD5E1;"></td>
                                    </tr>
                                    <tr>
                                        <td style="padding:9px 0; font-size:14px; line-height:20px; font-weight:700; color:#0F172A;">Total:</td>
                                        <td align="right" style="padding:9px 0; font-size:17px; line-height:22px; font-weight:700; color:#0F172A;">{{ $formattedTotal }}</td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    @endif
                                        @if (!empty($bankDetails) && !empty($bankDetails['bank_account_number']))
                        <tr>
                            <td style="padding:18px 32px 4px 32px;">
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EFF6FF" style="width:100%; border-collapse:collapse; background-color:#EFF6FF; border:1px solid #BFDBFE;">
                                    <tr>
                                        <td style="padding:16px;">
                                            <div style="font-size:13px; line-height:20px; font-weight:700; color:#1E3A8A; padding-bottom:8px;">Informasi Transfer Bank</div>
                                            @if (!empty($bankDetails['bank_name']))
                                                <div style="font-size:12px; line-height:19px; color:#1E293B;">Bank: <strong>{{ $bankDetails['bank_name'] }}</strong></div>
                                            @endif
                                            <div style="font-size:12px; line-height:19px; color:#1E293B;">Nomor rekening: <strong>{{ $bankDetails['bank_account_number'] }}</strong></div>
                                            @if (!empty($bankDetails['bank_account_name']))
                                                <div style="font-size:12px; line-height:19px; color:#1E293B;">Atas nama: <strong>{{ $bankDetails['bank_account_name'] }}</strong></div>
                                            @endif
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    @endif

                    @if ($invoice->payment_status === 'paid' && !empty($receiptUrl))
    <tr>
        <td align="center" style="padding:26px 32px 8px 32px; text-align:center;">
            <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0"
                   style="border-collapse:separate; border-spacing:0; margin-left:auto; margin-right:auto;">
                <tr>
                    <td align="center" bgcolor="#2563EB"
                        style="background-color:#2563EB; border-radius:8px;">
                        <a href="{{ $receiptUrl }}" target="_blank"
                           style="display:inline-block; padding:15px 30px; border:1px solid #2563EB; border-radius:8px; background-color:#2563EB; color:#FFFFFF !important; font-family:Arial, Helvetica, sans-serif; font-size:14px; line-height:20px; font-weight:700; text-align:center; text-decoration:none;">
                            Lihat Bukti Pembayaran
                        </a>
                    </td>
                </tr>
            </table>
            <div style="padding-top:10px; font-size:11px; line-height:17px; color:#64748B; text-align:center;">
                Klik untuk melihat detail transaksi dan bukti pembayaran.
            </div>
        </td>
    </tr>

@elseif ($invoice->payment_status === 'partially_paid' && !empty($receiptUrl))
    <tr>
        <td align="center" style="padding:26px 32px 8px 32px; text-align:center;">
            <a href="{{ $receiptUrl }}" target="_blank"
               style="display:inline-block; padding:15px 30px; border-radius:8px; background-color:#2563EB; color:#FFFFFF !important; font-family:Arial, Helvetica, sans-serif; font-size:14px; font-weight:700; text-decoration:none;">
                Lihat Status Pembayaran
            </a>
        </td>
    </tr>

@elseif (!empty($paymentUrl))
    <tr>
        <td align="center" style="padding:26px 32px 8px 32px; text-align:center;">
            <a href="{{ $paymentUrl }}" target="_blank"
               style="display:inline-block; padding:15px 30px; border-radius:8px; background-color:#2563EB; color:#FFFFFF !important; font-family:Arial, Helvetica, sans-serif; font-size:14px; font-weight:700; text-decoration:none;">
                Bayar Invoice Sekarang
            </a>
            <div style="padding-top:10px; font-size:11px; color:#64748B;">
                Klik tombol di atas untuk melanjutkan pembayaran secara aman.
            </div>
        </td>
    </tr>
@endif

                    @if ($showNotes && (!empty($invoice->notes) || !empty($invoice->terms)))
                        <tr>
                            <td style="padding:18px 32px 24px 32px;">
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse; border-top:1px solid #E2E8F0;">
                                    <tr>
                                        <td style="padding-top:15px; font-size:12px; line-height:19px; color:#475569;">
                                            @if (!empty($invoice->notes))
                                                <div style="padding-bottom:8px;"><strong style="color:#1E293B;">Catatan:</strong> {{ $invoice->notes }}</div>
                                            @endif
                                            @if (!empty($invoice->terms))
                                                <div><strong style="color:#1E293B;">Syarat &amp; Ketentuan:</strong> {{ $invoice->terms }}</div>
                                            @endif
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    @else
                        <tr><td style="padding-bottom:20px;"></td></tr>
                    @endif

                    @if ($showFooter)
                        <tr>
                            <td align="center" bgcolor="#F8FAFC" style="padding:22px 32px; background-color:#F8FAFC; border-top:1px solid #E2E8F0; text-align:center;">
                                <div style="font-size:13px; line-height:20px; font-weight:700; color:#334155;">{{ $companyName }}</div>
                                @if (!empty($templateConfig['footer_title']))
                                    <div style="padding-top:6px; font-size:12px; line-height:18px; font-weight:700; color:#334155;">{{ $templateConfig['footer_title'] }}</div>
                                @else
                                    <div style="padding-top:6px; font-size:12px; line-height:18px; color:#475569;">Terima kasih atas kepercayaan Anda.</div>
                                @endif
                                @if (!empty($templateConfig['footer_text']))
                                    <div style="padding-top:4px; font-size:11px; line-height:17px; color:#64748B;">{{ $templateConfig['footer_text'] }}</div>
                                @endif
                                <div style="padding-top:9px; font-size:11px; line-height:17px; color:#64748B;">
                                    {{ $companyAddress ?: '' }}
                                    @if (!empty($companyPhone)) &bull; Telp: {{ $companyPhone }} @endif
                                    @if (!empty($companyEmail)) &bull; Email: {{ $companyEmail }} @endif
                                </div>
                                <div style="padding-top:10px; font-size:10px; line-height:16px; color:#94A3B8;">Email ini dibuat otomatis oleh {{ config('app.name', 'InvoicePro') }}.</div>
                            </td>
                        </tr>
                    @endif
                </table>
                <!--[if mso]>
                </td></tr></table>
                <![endif]-->
            </td>
        </tr>
    </table>
</body>
</html>