<?php

use App\Http\Controllers\AdminSubmissionController;
use App\Http\Controllers\AdminBriefLinkController;
use App\Http\Controllers\BriefAttachmentController;
use App\Http\Controllers\BriefDraftController;
use Illuminate\Support\Facades\Route;
use Livewire\Volt\Volt;

Route::get('/', function () {
    return response()->view('brief.invitation-only')
        ->header('Cache-Control', 'private, no-store, max-age=0')
        ->header('X-Robots-Tag', 'noindex, nofollow, noarchive');
})->name('home');

Route::patch('drafts/{token}', [BriefDraftController::class, 'update'])
    ->middleware('throttle:brief-drafts')
    ->name('brief.drafts.update');
Route::post('drafts/{token}/attachments', [BriefAttachmentController::class, 'store'])
    ->middleware('throttle:brief-uploads')
    ->name('brief.attachments.store');
Route::delete('drafts/{token}/attachments/{attachment}', [BriefAttachmentController::class, 'destroy'])
    ->middleware('throttle:brief-drafts')
    ->name('brief.attachments.destroy');
Route::post('drafts/{token}/submit', [BriefDraftController::class, 'submit'])
    ->middleware('throttle:brief-drafts')
    ->name('brief.drafts.submit');
Route::get('drafts/{token}/attachments/{attachment}/file', [BriefAttachmentController::class, 'view'])
    ->name('brief.attachments.view');
Route::post('resume/{token}/unlock', [BriefDraftController::class, 'unlockToken'])
    ->middleware('throttle:6,1')
    ->name('brief.resume.unlock');
Route::get('resume/{token}', [BriefDraftController::class, 'resume'])
    ->name('brief.resume');
Route::post('b/{slug}/unlock', [BriefDraftController::class, 'unlockSlug'])
    ->middleware('throttle:6,1')
    ->name('brief.slug.unlock');
Route::get('b/{slug}', [BriefDraftController::class, 'resumeSlug'])
    ->name('brief.slug');

Route::redirect('dashboard', '/admin/submissions')
    ->middleware(['auth'])
    ->name('dashboard');

Route::redirect('admin', '/admin/submissions')
    ->middleware(['auth'])
    ->name('admin');

Route::middleware(['auth'])->group(function () {
    Route::get('admin/brief-links/create', [AdminBriefLinkController::class, 'createInvitation'])->name('admin.brief-links.create');
    Route::post('admin/brief-links', [AdminBriefLinkController::class, 'storeInvitation'])->name('admin.brief-links.store');
    Route::get('admin/submissions', [AdminSubmissionController::class, 'index'])->name('admin.submissions.index');
    Route::get('admin/submissions/export.xlsx', [AdminSubmissionController::class, 'export'])->name('admin.submissions.export');
    Route::get('admin/submissions/export.csv', [AdminSubmissionController::class, 'exportCsv'])->name('admin.submissions.export.csv');
    Route::post('admin/submissions/bulk-delete', [AdminSubmissionController::class, 'bulkDestroy'])->name('admin.submissions.bulk-destroy');
    Route::get('admin/submissions/{submission}/links', [AdminBriefLinkController::class, 'index'])->name('admin.submissions.links');
    Route::post('admin/submissions/{submission}/links', [AdminBriefLinkController::class, 'store'])->name('admin.submissions.links.store');
    Route::patch('admin/submissions/{submission}/links/{link}', [AdminBriefLinkController::class, 'update'])->name('admin.submissions.links.update');
    Route::post('admin/submissions/{submission}/links/{link}/rotate', [AdminBriefLinkController::class, 'rotate'])->name('admin.submissions.links.rotate');
    Route::get('admin/submissions/{submission}', [AdminSubmissionController::class, 'show'])->name('admin.submissions.show');
    Route::patch('admin/submissions/{submission}', [AdminSubmissionController::class, 'update'])->name('admin.submissions.update');
    Route::get('admin/submissions/{submission}/print', [AdminSubmissionController::class, 'print'])->name('admin.submissions.print');
    Route::get('admin/submissions/{submission}/attachments/{attachment}', [AdminSubmissionController::class, 'download'])
        ->name('admin.submissions.attachments.download');
    Route::get('admin/submissions/{submission}/attachments/{attachment}/view', [AdminSubmissionController::class, 'viewAttachment'])
        ->name('admin.submissions.attachments.view');
    Route::delete('admin/submissions/{submission}', [AdminSubmissionController::class, 'destroy'])
        ->name('admin.submissions.destroy');

    Route::redirect('settings', 'settings/profile');

    Volt::route('settings/profile', 'settings.profile')->name('settings.profile');
    Volt::route('settings/password', 'settings.password')->name('settings.password');
    Volt::route('settings/appearance', 'settings.appearance')->name('settings.appearance');
});

require __DIR__.'/auth.php';
