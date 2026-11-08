<?php

namespace App\Http\Controllers;

use App\Models\BriefAttachment;
use App\Models\BriefSubmission;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Illuminate\View\View;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class AdminSubmissionController extends Controller
{
    public function index(Request $request): View
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:all,submitted,draft'],
            'industry' => ['nullable', 'string', 'max:255'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'per_page' => ['nullable', 'in:10,20,50,100'],
            'sort' => ['nullable', 'in:date,status,business,industry,email,files'],
            'direction' => ['nullable', 'in:asc,desc'],
        ]);

        $statusFilter = $filters['status'] ?? 'all';
        $perPage = (int) ($filters['per_page'] ?? 20);
        $sortField = $filters['sort'] ?? 'date';
        $sortDirection = $filters['direction'] ?? 'desc';

        $submissions = $this->filteredSubmissionsQuery($filters)
            ->with('links')
            ->paginate($perPage)
            ->appends($request->query());

        $industries = BriefSubmission::query()
            ->whereNotNull('industry')
            ->distinct()
            ->pluck('industry')
            ->sort()
            ->values();

        $totalCount = BriefSubmission::count();
        $submittedCount = BriefSubmission::where('status', BriefSubmission::STATUS_SUBMITTED)->count();
        $draftCount = BriefSubmission::where('status', BriefSubmission::STATUS_DRAFT)->count();

        return view('admin.submissions.index', compact(
            'submissions', 'industries', 'totalCount', 'submittedCount', 'draftCount',
            'statusFilter', 'perPage', 'sortField', 'sortDirection'
        ));
    }

    private function filteredSubmissionsQuery(array $filters): Builder
    {
        $query = BriefSubmission::query();

        if (($filters['status'] ?? 'all') === 'submitted') {
            $query->where('status', BriefSubmission::STATUS_SUBMITTED);
        } elseif (($filters['status'] ?? 'all') === 'draft') {
            $query->where('status', BriefSubmission::STATUS_DRAFT);
        }

        if ($search = trim($filters['search'] ?? '')) {
            $query->where(function (Builder $q) use ($search) {
                $q->where('business_name', 'like', "%{$search}%")
                    ->orWhere('industry', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('website', 'like', "%{$search}%");

                if (ctype_digit($search)) {
                    $q->orWhere('id', (int) $search);
                }
            });
        }

        if ($industry = $filters['industry'] ?? null) {
            $query->where('industry', $industry);
        }

        if ($from = $filters['from'] ?? null) {
            $fromUtc = CarbonImmutable::parse($from, 'Asia/Baghdad')->startOfDay()->utc();
            $query->whereRaw('COALESCE(submitted_at, created_at) >= ?', [$fromUtc->toDateTimeString()]);
        }

        if ($to = $filters['to'] ?? null) {
            $toUtc = CarbonImmutable::parse($to, 'Asia/Baghdad')->endOfDay()->utc();
            $query->whereRaw('COALESCE(submitted_at, created_at) <= ?', [$toUtc->toDateTimeString()]);
        }

        $query->withCount('attachments');
        $direction = ($filters['direction'] ?? 'desc') === 'asc' ? 'asc' : 'desc';

        match ($filters['sort'] ?? 'date') {
            'status' => $query->orderBy('status', $direction),
            'business' => $query->orderBy('business_name', $direction),
            'industry' => $query->orderBy('industry', $direction),
            'email' => $query->orderBy('email', $direction),
            'files' => $query->orderBy('attachments_count', $direction),
            default => $query->orderByRaw('COALESCE(submitted_at, created_at) '.$direction),
        };

        return $query->orderByDesc('id');
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['required', 'integer', 'distinct', 'exists:brief_submissions,id'],
        ]);

        $submissions = BriefSubmission::query()
            ->with('attachments')
            ->whereIn('id', $validated['ids'])
            ->get();

        foreach ($submissions as $submission) {
            foreach ($submission->attachments as $attachment) {
                Storage::disk($attachment->disk)->delete($attachment->path);
            }

            $submission->delete();
        }

        return response()->json(['message' => 'Selected briefs deleted.', 'deleted' => $submissions->count()]);
    }

    public function show(BriefSubmission $submission): View
    {
        $submission->load(['attachments', 'links']);

        return view('admin.submissions.show', [
            'submission' => $submission,
            'sections' => config('brief.sections'),
        ]);
    }

    public function destroy(BriefSubmission $submission): JsonResponse
    {
        // Delete all attachments from storage
        foreach ($submission->attachments as $attachment) {
            Storage::disk($attachment->disk)->delete($attachment->path);
        }

        $submission->delete();

        return response()->json(['message' => 'Submission deleted.']);
    }

    public function update(Request $request, BriefSubmission $submission): JsonResponse
    {
        $request->merge(BriefSubmission::normalizeAsciiDigits($request->all()));
        $validated = $request->validate([
            'business_name' => ['required', 'string', 'max:255'],
            'industry' => ['required', 'string', 'max:255'],
            'website' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'data' => ['nullable', 'array'],
        ]);

        $updateData = [
            'business_name' => $validated['business_name'],
            'industry' => $validated['industry'],
            'website' => $validated['website'] ?? null,
            'phone' => $validated['phone'] ?? null,
            'email' => $validated['email'] ?? null,
        ];

        if (isset($validated['data']) && is_array($validated['data'])) {
            $updateData['data'] = array_merge($submission->data ?? [], $validated['data']);
        }

        $updateData = BriefSubmission::normalizeAsciiDigits($updateData);
        $submission->update($updateData);

        return response()->json([
            'message' => 'Brief updated.',
            'submission' => $submission->fresh(),
        ]);
    }

    public function export(Request $request): BinaryFileResponse|Response
    {
        return $this->exportSubmissions($request, 'xlsx');
    }

    public function exportCsv(Request $request): BinaryFileResponse|Response
    {
        return $this->exportSubmissions($request, 'csv');
    }

    private function exportSubmissions(Request $request, string $format): BinaryFileResponse|Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:all,submitted,draft'],
            'industry' => ['nullable', 'string', 'max:255'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'sort' => ['nullable', 'in:date,status,business,industry,email,files'],
            'direction' => ['nullable', 'in:asc,desc'],
            'ids' => ['sometimes', 'array', 'min:1', 'max:100'],
            'ids.*' => ['required', 'integer', 'distinct', 'exists:brief_submissions,id'],
        ]);

        $sections = config('brief.sections');

        // Build flat field label list from the brief config
        $fieldLabels = [];
        foreach ($sections as $section) {
            foreach ($section['fields'] as $field) {
                if ($field['type'] === 'upload') {
                    $fieldLabels[] = $field['label'] . ' (Files)';
                } else {
                    $fieldLabels[] = $field['label'];
                }
            }
        }

        $submissionsQuery = $this->filteredSubmissionsQuery($filters)->with('attachments');

        if (array_key_exists('ids', $filters)) {
            $submissionsQuery->whereIn('id', $filters['ids']);
        }

        $submissions = $submissionsQuery->get();

        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();

        // Helper: convert column index (0-based) to letter (A, B, ... Z, AA, AB, ...)
        $colName = function (int $index): string {
            $name = '';
            while ($index >= 0) {
                $name = chr(($index % 26) + 65) . $name;
                $index = intdiv($index, 26) - 1;
            }
            return $name;
        };

        // Header row
        $colIdx = 0;
        $sheet->setCellValue($colName($colIdx++) . '1', 'ID');
        $sheet->setCellValue($colName($colIdx++) . '1', 'Status');
        $sheet->setCellValue($colName($colIdx++) . '1', 'Submitted At (Iraq Time)');
        $sheet->setCellValue($colName($colIdx++) . '1', 'Business Name');
        $sheet->setCellValue($colName($colIdx++) . '1', 'Industry');
        $sheet->setCellValue($colName($colIdx++) . '1', 'Email');
        $sheet->setCellValue($colName($colIdx++) . '1', 'Phone');
        $sheet->setCellValue($colName($colIdx++) . '1', 'Website');

        foreach ($fieldLabels as $label) {
            $sheet->setCellValue($colName($colIdx++) . '1', $label);
        }

        // Header styling
        $headerStyle = [
            'font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF']],
            'fill' => ['fillType' => 'solid', 'startColor' => ['rgb' => 'A88820']],
        ];
        $sheet->getStyle('A1:' . $colName($colIdx - 1) . '1')->applyFromArray($headerStyle);

        // Data rows
        $row = 2;
        foreach ($submissions as $submission) {
            $data = $submission->data ?? [];
            $ci = 0;

            $sheet->setCellValueExplicit($colName($ci++) . $row, (string) $submission->id, DataType::TYPE_STRING);
            $sheet->setCellValueExplicit($colName($ci++) . $row, $submission->status, DataType::TYPE_STRING);
            $sheet->setCellValueExplicit($colName($ci++) . $row, optional($submission->submitted_at?->setTimezone('Asia/Baghdad'))->format('Y-m-d H:i:s') ?? ($submission->status === 'draft' ? 'Draft' : ''), DataType::TYPE_STRING);
            $sheet->setCellValueExplicit($colName($ci++) . $row, $submission->business_name ?? '', DataType::TYPE_STRING);
            $sheet->setCellValueExplicit($colName($ci++) . $row, $submission->industry ?? '', DataType::TYPE_STRING);

            // Email — clickable mailto link
            $emailCell = $colName($ci++) . $row;
            $email = $submission->email ?? '';
            $sheet->setCellValueExplicit($emailCell, $email, DataType::TYPE_STRING);
            if (filled($email)) {
                $sheet->getCell($emailCell)->getHyperlink()->setUrl('mailto:' . $email);
            }

            // Phone — explicit string to preserve + and leading zeros
            $phone = $submission->phone ?? '';
            $sheet->setCellValueExplicit($colName($ci++) . $row, $phone, DataType::TYPE_STRING);

            // Website — clickable link
            $websiteCell = $colName($ci++) . $row;
            $website = $submission->website ?? '';
            $sheet->setCellValueExplicit($websiteCell, $website, DataType::TYPE_STRING);
            if (filled($website)) {
                $sheet->getCell($websiteCell)->getHyperlink()->setUrl(
                    str_starts_with($website, 'http') ? $website : ('https://' . $website)
                );
            }

            foreach ($sections as $section) {
                foreach ($section['fields'] as $field) {
                    $key = $field['key'];
                    $cell = $colName($ci++) . $row;

                    if ($field['type'] === 'upload') {
                        $fieldAttachments = $submission->attachments->where('field_key', $key);
                        if ($fieldAttachments->isNotEmpty()) {
                            $parts = [];
                            $firstUrl = null;
                            foreach ($fieldAttachments as $attachment) {
                                $url = $attachment->url();
                                if ($firstUrl === null) {
                                    $firstUrl = $url;
                                }
                                $parts[] = $attachment->original_name . ' (' . $url . ')';
                            }
                            $sheet->setCellValueExplicit($cell, implode("\n", $parts), DataType::TYPE_STRING);
                            $sheet->getStyle($cell)->getAlignment()->setWrapText(true);

                            // Hyperlink to first attachment
                            if ($firstUrl) {
                                $sheet->getCell($cell)->getHyperlink()->setUrl($firstUrl);
                            }
                        } else {
                            $sheet->setCellValueExplicit($cell, '', DataType::TYPE_STRING);
                        }
                    } else {
                        $value = $data[$key] ?? null;
                        $formatted = BriefSubmission::formatAnswer($value);
                        $sheet->setCellValueExplicit($cell, $formatted, DataType::TYPE_STRING);
                    }
                }
            }

            $row++;
        }

        // Freeze header row
        $sheet->freezePane('A2');

        // Auto-size columns with sensible max width
        for ($i = 0; $i < $colIdx; $i++) {
            $colLetter = $colName($i);
            $sheet->getColumnDimension($colLetter)->setAutoSize(true);
            $currentWidth = $sheet->getColumnDimension($colLetter)->getWidth();
            if ($currentWidth > 50) {
                $sheet->getColumnDimension($colLetter)->setWidth(50);
            }
        }

        $writer = $format === 'csv' ? new \PhpOffice\PhpSpreadsheet\Writer\Csv($spreadsheet) : new Xlsx($spreadsheet);

        $extension = $format === 'csv' ? 'csv' : 'xlsx';
        $filename = 'viola-client-briefs-' . now('Asia/Baghdad')->format('Y-m-d') . '.' . $extension;

        $tempFile = tempnam(sys_get_temp_dir(), 'xlsx');
        $writer->save($tempFile);

        $contentType = $format === 'csv'
            ? 'text/csv; charset=UTF-8'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

        return response()->download($tempFile, $filename, [
            'Content-Type' => $contentType,
        ])->deleteFileAfterSend();
    }

    public function print(BriefSubmission $submission): View
    {
        $submission->load(['attachments', 'links']);

        return view('admin.submissions.print', [
            'submission' => $submission,
            'sections' => config('brief.sections'),
        ]);
    }

    public function download(BriefSubmission $submission, BriefAttachment $attachment)
    {
        abort_unless($attachment->brief_submission_id === $submission->id, 404);
        abort_unless(Storage::disk($attachment->disk)->exists($attachment->path), 404);

        return Storage::disk($attachment->disk)->download(
            $attachment->path,
            $attachment->original_name
        );
    }

    public function viewAttachment(BriefSubmission $submission, BriefAttachment $attachment)
    {
        abort_unless($attachment->brief_submission_id === $submission->id, 404);
        abort_unless(Storage::disk($attachment->disk)->exists($attachment->path), 404);

        $mimeType = $attachment->mime_type ?? 'application/octet-stream';
        $stream = Storage::disk($attachment->disk)->readStream($attachment->path);
        $safeName = str_replace(['"', "\r", "\n"], '', $attachment->original_name ?? 'attachment');

        return response()->stream(function () use ($stream) {
            fpassthru($stream);
            if (is_resource($stream)) {
                fclose($stream);
            }
        }, 200, [
            'Content-Type' => $mimeType,
            'Content-Disposition' => 'inline; filename="' . $safeName . '"',
            'Content-Length' => Storage::disk($attachment->disk)->size($attachment->path),
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }
}
