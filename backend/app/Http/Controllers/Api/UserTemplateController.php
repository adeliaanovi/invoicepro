<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Template;
use App\Models\UserTemplate;
use App\Services\PlanLimitService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserTemplateController extends Controller
{
    /**
     * Menampilkan semua template milik user yang sedang login.
     */
    public function index(Request $request): JsonResponse
    {
        $userTemplates = $request->user()
            ->userTemplates()
            ->with('template')
            ->latest()
            ->get();

        return response()->json([
            'user_templates' => $userTemplates,
        ]);
    }


    /**
     * Menyimpan template pilihan user.
     */
    public function store(
        Request $request,
        PlanLimitService $planLimitService
    ): JsonResponse {

        /*
        |--------------------------------------------------------------------------
        | Validasi request
        |--------------------------------------------------------------------------
        */

        $validated = $request->validate([
            'template_id' => [
                'required',
                'integer',
                'exists:templates,id',
            ],

            'name' => [
                'required',
                'string',
                'max:255',
            ],

            'config' => [
                'nullable',
                'array',
            ],
        ]);


        $user = $request->user();


        /*
        |--------------------------------------------------------------------------
        | Pastikan subscription aktif
        |--------------------------------------------------------------------------
        */

        $planLimitService->ensureActiveSubscription($user);


        /*
        |--------------------------------------------------------------------------
        | Cek limit jumlah template
        |--------------------------------------------------------------------------
        */

        $planLimitService->ensureWithinLimit(
            $user,
            'template_limit',
            $user->userTemplates()->count()
        );


        /*
        |--------------------------------------------------------------------------
        | Pastikan template aktif
        |--------------------------------------------------------------------------
        */

        $template = Template::where(
            'id',
            $validated['template_id']
        )
            ->where('is_active', true)
            ->first();


        if (!$template) {
            return response()->json([
                'message' => 'Selected template is not active.',
            ], 422);
        }


        /*
        |--------------------------------------------------------------------------
        | Cek akses template premium
        |--------------------------------------------------------------------------
        */

        if ($template->is_premium) {

            $planLimitService->ensurePremiumTemplateAccess(
                $user
            );
        }


        /*
        |--------------------------------------------------------------------------
        | Buat UserTemplate
        |--------------------------------------------------------------------------
        */

        $userTemplate = $user
            ->userTemplates()
            ->create([
                'template_id' =>
                    $template->id,

                'name' =>
                    $validated['name'],

                'config' =>
                    $validated['config'] ?? null,
            ]);


        $userTemplate->load('template');


        return response()->json([
            'message' =>
                'User template created successfully.',

            'user_template' =>
                $userTemplate,
        ], 201);
    }


    /**
     * Menampilkan detail UserTemplate milik user.
     */
    public function show(
        Request $request,
        UserTemplate $userTemplate
    ): JsonResponse {

        $this->authorizeUserTemplate(
            $request,
            $userTemplate
        );


        $userTemplate->load('template');


        return response()->json([
            'user_template' =>
                $userTemplate,
        ]);
    }


    /**
     * Mengubah UserTemplate.
     */
    public function update(
        Request $request,
        UserTemplate $userTemplate,
        PlanLimitService $planLimitService
    ): JsonResponse {

        $this->authorizeUserTemplate(
            $request,
            $userTemplate
        );


        /*
        |--------------------------------------------------------------------------
        | Validasi
        |--------------------------------------------------------------------------
        */

        $validated = $request->validate([
            'template_id' => [
                'sometimes',
                'required',
                'integer',
                'exists:templates,id',
            ],

            'name' => [
                'sometimes',
                'required',
                'string',
                'max:255',
            ],

            'config' => [
                'nullable',
                'array',
            ],
        ]);


        /*
        |--------------------------------------------------------------------------
        | Jika template diganti
        |--------------------------------------------------------------------------
        */

        if (isset($validated['template_id'])) {

            $template = Template::where(
                'id',
                $validated['template_id']
            )
                ->where('is_active', true)
                ->first();


            if (!$template) {
                return response()->json([
                    'message' =>
                        'Selected template is not active.',
                ], 422);
            }


            /*
            |--------------------------------------------------------------------------
            | Cek akses template premium
            |--------------------------------------------------------------------------
            */

            if ($template->is_premium) {

                $planLimitService
                    ->ensurePremiumTemplateAccess(
                        $request->user()
                    );
            }
        }


        /*
        |--------------------------------------------------------------------------
        | Update UserTemplate
        |--------------------------------------------------------------------------
        */

        $userTemplate->update($validated);


        return response()->json([
            'message' =>
                'User template updated successfully.',

            'user_template' =>
                $userTemplate->fresh('template'),
        ]);
    }


    /**
     * Menghapus UserTemplate.
     */
    public function destroy(
        Request $request,
        UserTemplate $userTemplate
    ): JsonResponse {

        $this->authorizeUserTemplate(
            $request,
            $userTemplate
        );


        $userTemplate->delete();


        return response()->json([
            'message' =>
                'User template deleted successfully.',
        ]);
    }


    /**
     * Memastikan UserTemplate milik user
     * yang sedang login.
     */
    private function authorizeUserTemplate(
        Request $request,
        UserTemplate $userTemplate
    ): void {

        abort_unless(
            $userTemplate->user_id === $request->user()->id,
            404
        );
    }
}