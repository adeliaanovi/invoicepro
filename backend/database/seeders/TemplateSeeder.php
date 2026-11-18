<?php

namespace Database\Seeders;

use App\Models\Template;
use Illuminate\Database\Seeder;

class TemplateSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $templates = [];

        for ($i = 1; $i <= 30; $i++) {
            $number = str_pad($i, 2, '0', STR_PAD_LEFT);

            $templates[] = [
                'name' => "Template {$number}",
                'slug' => "template-{$number}",
                'description' => "Invoice template {$number}.",
                'preview_url' => null,

                // Nanti kamu yang membuat component Svelte-nya.
                'component_name' => "Template{$number}",

                // Template 01-02 Free, 03-30 Premium (maksimal 2 template gratis).
                'is_premium' => $i > 2,

                'is_active' => true,
            ];
        }

        foreach ($templates as $template) {
            Template::updateOrCreate(
                ['slug' => $template['slug']],
                $template
            );
        }
    }
}
