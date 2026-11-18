<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Template;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TemplateController extends Controller
{
    /**
     * Menampilkan semua template aktif.
     */
    public function index(): JsonResponse
    {
        $templates = Template::where('is_active', true)
            ->latest()
            ->get();

        return response()->json([
            'templates' => $templates,
        ]);
    }

    /**
     * Membuat template baru (Khusus Admin).
     */
    public function store(Request $request): JsonResponse
    {
        abort_unless(
            $request->user()?->isAdmin(),
            403,
            'Akses ditolak. Khusus Admin.'
        );

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['required', 'string', 'max:255', 'unique:templates,slug'],
            'description' => ['nullable', 'string'],
            'preview_url' => ['nullable', 'string'],
            'component_name' => ['required', 'string', 'max:255'],
            'is_premium' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $template = Template::create([
            'name' => $validated['name'],
            'slug' => $validated['slug'],
            'description' => $validated['description'] ?? null,
            'preview_url' => $validated['preview_url'] ?? null,
            'component_name' => $validated['component_name'],
            'is_premium' => $validated['is_premium'] ?? false,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return response()->json([
            'message' => 'Template created successfully.',
            'template' => $template,
        ], 201);
    }

    /**
     * Menampilkan detail template.
     */
    public function show(Template $template): JsonResponse
    {
        return response()->json([
            'template' => $template,
        ]);
    }

    /**
     * Mengubah template (Khusus Admin).
     */
    public function update(
        Request $request,
        Template $template
    ): JsonResponse {
        abort_unless(
            $request->user()?->isAdmin(),
            403,
            'Akses ditolak. Khusus Admin.'
        );

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('templates', 'slug')
                    ->ignore($template->id),
            ],
            'description' => ['nullable', 'string'],
            'preview_url' => ['nullable', 'string'],
            'component_name' => ['sometimes', 'required', 'string', 'max:255'],
            'is_premium' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $template->update($validated);

        return response()->json([
            'message' => 'Template updated successfully.',
            'template' => $template->fresh(),
        ]);
    }

    /**
     * Menghapus template (Khusus Admin).
     */
    public function destroy(
        Request $request,
        Template $template
    ): JsonResponse {
        abort_unless(
            $request->user()?->isAdmin(),
            403,
            'Akses ditolak. Khusus Admin.'
        );

        $template->delete();

        return response()->json([
            'message' => 'Template deleted successfully.',
        ]);
    }
}