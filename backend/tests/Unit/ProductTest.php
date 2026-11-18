<?php

namespace Tests\Unit;

use App\Models\Product;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProductTest extends TestCase
{
    public function test_image_full_url_returns_null_when_no_image(): void
    {
        $product = new Product();
        $this->assertNull($product->image_full_url);
    }

    public function test_image_full_url_preserves_external_url(): void
    {
        $product = new Product([
            'image_url' => 'https://example.com/photo.jpg',
        ]);
        $this->assertSame('https://example.com/photo.jpg', $product->image_full_url);
    }

    public function test_image_full_url_uses_public_storage_disk_url(): void
    {
        Storage::fake('public');
        $product = new Product([
            'image_url' => 'product-images/test.jpg',
        ]);

        $expected = Storage::disk('public')->url('product-images/test.jpg');
        $this->assertSame($expected, $product->image_full_url);
        $this->assertStringContainsString('product-images/test.jpg', $product->image_full_url);
    }
}
