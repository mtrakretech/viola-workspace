import { router } from '@inertiajs/react';
import { ChangeEvent, useMemo, useState } from 'react';
import { Client, WorkType } from '@/types';

type EmployeeOption = { id: number; name: string };
type ScheduleOwner = 'deyar' | 'bejar';
type EditableScheduleRow = {
    id: string;
    sourceMonth: string;
    sourceDay: number;
    targetDate: string;
    deyarClients: string[];
    bejarClients: string[];
};
type ScheduleImportRecord = {
    id: string;
    source_filename: string;
    target_month: string;
    created_count: number;
    skipped_count: number;
    removed_count: number | null;
    removed_at: string | null;
    created_at: string;
};
type PreviewRow = {
    id: string;
    sourceMonth: string;
    day: number;
    targetDate: string | null;
    targetWeekday: string | null;
    deyarTasks: { alias: string; client: Pick<Client, 'id' | 'name'> | null }[];
    bejarTasks: { alias: string; client: Pick<Client, 'id' | 'name'> | null }[];
};

const CLIENT_MATCH_NAMES: Record<string, string> = {
    market: 'heaven super market',
    shexkitchen: 'shex kitchen',
    bolleria: 'bolleria',
    nmlie: 'nmlie restaurant',
    smartcity: 'smart city',
    dav: 'dav laundry',
    icecream: 'heaven ice cream',
    bsmiley: 'bsmiley london',
    cleanify: 'cleanify company',
    lupa1: 'lupa lupa 1',
    lupa2: 'lupa lupa 2',
    lupatoys: 'lupa lupa toys',
    alsalam: 'al salam al dakhli',
    learningpoint: 'learning point',
    zofia: 'zofia cafe',
};

export default function ScheduleImportModal({
    clients,
    employees,
    recentImports,
    workTypes,
    defaultTargetMonth,
    onClose,
}: {
    clients: Pick<Client, 'id' | 'name'>[];
    employees: EmployeeOption[];
    recentImports: ScheduleImportRecord[];
    workTypes: Pick<WorkType, 'id' | 'name' | 'slug'>[];
    defaultTargetMonth: string;
    onClose: () => void;
}) {
    const [fileName, setFileName] = useState('');
    const [schedule, setSchedule] = useState<{ pageCount: number; rows: EditableScheduleRow[] } | null>(null);
    const [targetMonth, setTargetMonth] = useState(defaultTargetMonth);
    const [employeeIds, setEmployeeIds] = useState<Record<ScheduleOwner, string>>(() => ({
        deyar: findEmployee(employees, ['deyar', 'dyr']),
        bejar: findEmployee(employees, ['bejar']),
    }));
    const [clientIds, setClientIds] = useState<Record<string, string>>({});
    const [isParsing, setIsParsing] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [currentImportId, setCurrentImportId] = useState<string | null>(null);
    const [error, setError] = useState('');

    const postWorkType = workTypes.find(workType => workType.slug === 'post');

    const previewRows = useMemo(() => {
        if (!schedule) return [];

        return schedule.rows.map(row => {
            const targetDate = row.targetDate || makeTargetDate(targetMonth, row.sourceDay);

            return {
                ...row,
                day: row.sourceDay,
                targetDate,
                targetWeekday: targetDate ? formatWeekday(targetDate) : null,
                deyarTasks: row.deyarClients.map(alias => ({ alias, client: getClient(alias, clients, clientIds) })),
                bejarTasks: row.bejarClients.map(alias => ({ alias, client: getClient(alias, clients, clientIds) })),
            };
        });
    }, [schedule, targetMonth, clients, clientIds]);

    const firstColumnTasks = previewRows.flatMap(row => row.deyarTasks).filter(task => task.alias.trim());
    const secondColumnTasks = previewRows.flatMap(row => row.bejarTasks).filter(task => task.alias.trim());
    const deyarCount = firstColumnTasks.length;
    const bejarCount = secondColumnTasks.length;
    const totalTasks = deyarCount + bejarCount;
    const unmatchedTaskCount = [...firstColumnTasks, ...secondColumnTasks].filter(task => !task.client).length;
    const hasEmployeeAssignments = (!deyarCount || employeeIds.deyar)
        && (!bejarCount || employeeIds.bejar)
        && (!deyarCount || !bejarCount || employeeIds.deyar !== employeeIds.bejar);
    const deyarName = employees.find(employee => String(employee.id) === employeeIds.deyar)?.name || 'First column';
    const bejarName = employees.find(employee => String(employee.id) === employeeIds.bejar)?.name || 'Second column';
    const hasInvalidDates = previewRows.some(row => !row.targetDate);
    const outOfMonthRows = previewRows.filter(row => row.targetDate && !row.targetDate.startsWith(`${targetMonth}-`));
    const canImport = Boolean(
        schedule
        && previewRows.length > 0
        && totalTasks > 0
        && !unmatchedTaskCount
        && !hasInvalidDates
        && !outOfMonthRows.length
        && hasEmployeeAssignments
        && postWorkType
        && !isParsing
        && !isDeleting
        && !isSubmitting,
    );

    const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        setSchedule(null);
        setFileName(file?.name || '');
        setError('');
        setClientIds({});

        if (!file) return;

        setIsParsing(true);

        try {
            const { parseTeamSchedulePdf } = await import('@/lib/teamSchedulePdf');
            const parsed = await parseTeamSchedulePdf(file);
            setSchedule({
                pageCount: parsed.pageCount,
                rows: parsed.rows.map((row, index) => ({
                    id: `${row.sourceMonth}-${row.day}-${index}`,
                    sourceMonth: row.sourceMonth,
                    sourceDay: row.day,
                    targetDate: makeTargetDate(targetMonth, row.day) || '',
                    deyarClients: [...row.deyarClients],
                    bejarClients: [...row.bejarClients],
                })),
            });
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'The schedule PDF could not be read.');
        } finally {
            setIsParsing(false);
            event.target.value = '';
        }
    };

    const updateRow = (rowId: string, update: Partial<EditableScheduleRow>) => {
        setSchedule(current => current ? {
            ...current,
            rows: current.rows.map(row => row.id === rowId ? { ...row, ...update } : row),
        } : current);
    };

    const updateClientName = (rowId: string, owner: ScheduleOwner, index: number, value: string) => {
        const row = schedule?.rows.find(item => item.id === rowId);
        if (!row) return;
        const list = owner === 'deyar' ? [...row.deyarClients] : [...row.bejarClients];
        list[index] = value;
        updateRow(rowId, owner === 'deyar' ? { deyarClients: list } : { bejarClients: list });
    };

    const addClient = (rowId: string, owner: ScheduleOwner) => {
        const row = schedule?.rows.find(item => item.id === rowId);
        if (!row) return;
        const list = owner === 'deyar' ? [...row.deyarClients, ''] : [...row.bejarClients, ''];
        updateRow(rowId, owner === 'deyar' ? { deyarClients: list } : { bejarClients: list });
    };

    const removeClient = (rowId: string, owner: ScheduleOwner, index: number) => {
        const row = schedule?.rows.find(item => item.id === rowId);
        if (!row) return;
        const list = (owner === 'deyar' ? row.deyarClients : row.bejarClients).filter((_, i) => i !== index);
        updateRow(rowId, owner === 'deyar' ? { deyarClients: list } : { bejarClients: list });
    };

    const addScheduleDay = () => {
        setSchedule(current => current ? {
            ...current,
            rows: [...current.rows, {
                id: `manual-${crypto.randomUUID()}`,
                sourceMonth: 'Manual',
                sourceDay: current.rows.length + 1,
                targetDate: '',
                deyarClients: [],
                bejarClients: [],
            }],
        } : current);
    };

    const applyTargetMonth = (month: string) => {
        setTargetMonth(month);
        setSchedule(current => current ? {
            ...current,
            rows: current.rows.map(row => ({
                ...row,
                targetDate: makeTargetDate(month, row.sourceDay) || '',
            })),
        } : current);
    };

    const submitImport = () => {
        if (!canImport || !postWorkType) return;

        const tasks = previewRows.flatMap(row => [
            ...row.deyarTasks.filter(task => task.alias.trim()).map(task => ({
                user_id: Number(employeeIds.deyar),
                client_id: task.client!.id,
                work_type_id: postWorkType.id,
                scheduled_date: row.targetDate!,
            })),
            ...row.bejarTasks.filter(task => task.alias.trim()).map(task => ({
                user_id: Number(employeeIds.bejar),
                client_id: task.client!.id,
                work_type_id: postWorkType.id,
                scheduled_date: row.targetDate!,
            })),
        ]);

        setIsSubmitting(true);
        setError('');
        const importId = crypto.randomUUID();

        router.post('/clients-calendar/calendar/import-schedule', {
            import_id: importId,
            source_filename: fileName,
            target_month: targetMonth,
            tasks,
        }, {
            preserveScroll: true,
            onSuccess: () => setCurrentImportId(importId),
            onError: errors => setError(Object.values(errors)[0] || 'The schedule was not imported.'),
            onFinish: () => setIsSubmitting(false),
        });
    };

    const removeImport = (importId: string) => {
        if (isDeleting) return;

        setIsDeleting(true);
        setError('');

        router.delete(`/clients-calendar/calendar/import-schedule/${encodeURIComponent(importId)}`, {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmDeleteId(null);
                if (currentImportId === importId) setCurrentImportId(null);
            },
            onError: () => setError('Those tasks could not be removed. Please retry or contact an administrator.'),
            onFinish: () => setIsDeleting(false),
        });
    };

    return (
        <div className="modal-backdrop schedule-import-backdrop" onClick={isSubmitting || isDeleting ? undefined : onClose}>
            <div className="modal schedule-import-modal" role="dialog" aria-modal="true" aria-labelledby="schedule-import-title" onClick={event => event.stopPropagation()}>
                <div className="schedule-import-heading">
                    <div className="schedule-import-title-group">
                        <div>
                            <h2 id="schedule-import-title" className="schedule-import-title">Import schedule</h2>
                            <p className="schedule-import-description">Preview a PDF before adding tasks.</p>
                        </div>
                    </div>
                    <button type="button" className="calendar-day-sheet-close" onClick={onClose} disabled={isSubmitting || isDeleting} aria-label="Close schedule import" data-ui-copy="copy-d2a8236db524" data-ui-aria-label="copy-fe5eac913a49">×</button>
                </div>

                <div className="schedule-import-controls">
                    <label className={`schedule-import-file${fileName ? ' has-file' : ''}`}>
                        <input type="file" accept="application/pdf,.pdf" onChange={handleFile} disabled={isParsing || isSubmitting || isDeleting} />
                        <span className="schedule-import-file-icon" aria-hidden="true" data-ui-copy="copy-59ebd47b5040">↑</span>
                        <span className="schedule-import-file-copy">
                            <strong>{fileName || <span data-ui-copy="copy-a49f3eb152c8">{"Choose PDF"}</span>}</strong>
                            <small>{isParsing ? <span data-ui-copy="copy-1376162de7a2">{"Reading schedule…"}</span> : fileName ? <span data-ui-copy="copy-bf7b59615175">{"Select another PDF to replace this preview"}</span> : <span data-ui-copy="copy-4a94998f2527">{"PDF · up to 10 MB · local preview"}</span>}</small>
                        </span>
                        <span className="schedule-import-file-action" data-ui-copy="copy-351890597af6">Browse</span>
                    </label>
                    <div className="schedule-import-assignments">
                        <label className="form-group">
                            <span className="form-label" data-ui-copy="copy-1183255a4a74">Target month</span>
                            <input type="month" className="form-input" value={targetMonth} onChange={event => applyTargetMonth(event.target.value)} disabled={isSubmitting || isDeleting} />
                        </label>
                        <label className="form-group">
                            <span className="form-label" data-ui-copy="copy-c5be1ea430ef">First PDF column</span>
                            <select aria-label="Assign the first PDF column to an employee" className="form-select" value={employeeIds.deyar} onChange={event => setEmployeeIds(value => ({ ...value, deyar: event.target.value }))} disabled={isSubmitting || isDeleting} data-ui-aria-label="copy-5a04bcecee83">
                                <option value="" data-ui-copy="copy-28e2798d9725">Choose employee</option>
                                {employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
                            </select>
                        </label>
                        <label className="form-group">
                            <span className="form-label" data-ui-copy="copy-6a2cee8bae0b">Second PDF column</span>
                            <select aria-label="Assign the second PDF column to an employee" className="form-select" value={employeeIds.bejar} onChange={event => setEmployeeIds(value => ({ ...value, bejar: event.target.value }))} disabled={isSubmitting || isDeleting} data-ui-aria-label="copy-a0ee87f1f06d">
                                <option value="" data-ui-copy="copy-28e2798d9725">Choose employee</option>
                                {employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
                            </select>
                        </label>
                    </div>
                </div>

                <div className="schedule-import-policy"><span aria-hidden="true" data-ui-copy="copy-ae76222725ce">i</span><p>Review assignments before adding tasks.</p></div>

                {isParsing && <div className="schedule-import-status" role="status" data-ui-copy="copy-ed8e36e899bc">Reading PDF and building preview…</div>}
                {error && <div className="form-error schedule-import-error" role="alert">{error}</div>}

                {schedule && (
                    <>
                        <div className="schedule-import-summary" aria-live="polite">
                            <div><strong>{previewRows.length}</strong><span data-ui-copy="copy-f088ed667848">schedule dates</span></div>
                            <div><strong>{totalTasks}</strong><span data-ui-copy="copy-f04fede6dbea">posting tasks</span></div>
                            <div><strong>{deyarCount}</strong><span><span data-ui-copy="copy-d4411fd1cb16">for </span>{deyarName}</span></div>
                            <div><strong>{bejarCount}</strong><span><span data-ui-copy="copy-d4411fd1cb16">for </span>{bejarName}</span></div>
                            <div className={`schedule-import-match-count${unmatchedTaskCount ? ' has-missing' : ''}`}>
                                <strong>{totalTasks - unmatchedTaskCount}/{totalTasks}</strong><span data-ui-copy="copy-f5b570c3209a">client matches</span>
                            </div>
                        </div>

                        {outOfMonthRows.length > 0 && (
                            <div className="form-error schedule-import-error" role="alert">
                                {outOfMonthRows.length === 1
                                    ? `1 draft date falls outside ${formatMonth(targetMonth)}. Change the date or switch the target month before adding tasks.`
                                    : `${outOfMonthRows.length} draft dates fall outside ${formatMonth(targetMonth)}. Change the dates or switch the target month before adding tasks.`}
                            </div>
                        )}

                        <div className="schedule-import-preview-heading">
                            <div><strong data-ui-copy="copy-44e12237a6d9">Editable schedule draft</strong><span className="schedule-import-edit-hint" data-ui-copy="copy-8443dc447583">Nothing is submitted until you press Add</span></div>
                            <span>{schedule.pageCount}<span data-ui-copy="copy-4d4d359b9a91">page</span>{schedule.pageCount === 1 ? '' : 's'} <i /> {formatMonth(targetMonth)}</span>
                        </div>
                        <div className="schedule-import-preview" role="region" aria-label="Parsed schedule preview" tabIndex={0} data-ui-aria-label="copy-bf255343c959">
                            {previewRows.map(row => (
                                <ScheduleDraftRow
                                    key={row.id}
                                    row={row}
                                    clients={clients}
                                    clientIds={clientIds}
                                    targetMonth={targetMonth}
                                    ownerNames={{ deyar: deyarName, bejar: bejarName }}
                                    onDateChange={(date) => updateRow(row.id, { targetDate: date })}
                                    onClientNameChange={(owner, index, value) => updateClientName(row.id, owner, index, value)}
                                    onClientMatchChange={(alias, clientId) => setClientIds(value => ({ ...value, [normalize(alias)]: clientId }))}
                                    onRemoveClient={(owner, index) => removeClient(row.id, owner, index)}
                                    onAddClient={(owner) => addClient(row.id, owner)}
                                />
                            ))}
                        </div>
                        <button type="button" className="schedule-import-add-date" onClick={addScheduleDay} data-ui-copy="copy-42fc193a1733">+ Add schedule date</button>
                    </>
                )}

                {currentImportId && (
                    <div className="schedule-import-added" role="status">
                        <span className="schedule-import-added-icon" aria-hidden="true" data-ui-copy="copy-9abc3068fbc7">✓</span>
                        <div><strong data-ui-copy="copy-ffd526b79046">Import added to the calendar</strong><span data-ui-copy="copy-25f3cff68ba7">This PDF is tracked as its own batch. You can remove only these imported tasks below.</span></div>
                    </div>
                )}

                {recentImports.length > 0 && (
                    <section className="schedule-import-history" aria-labelledby="schedule-import-history-title">
                        <div className="schedule-import-history-heading">
                            <div><span className="schedule-import-kicker" data-ui-copy="copy-bac60fd09655">Reversible imports</span><h3 id="schedule-import-history-title" data-ui-copy="copy-818472dbf7d1">Recent PDF batches</h3></div>
                            <span>{recentImports.length}<span data-ui-copy="copy-208588035132">of 6</span></span>
                        </div>
                        <div className="schedule-import-history-list">
                            {recentImports.map(batch => {
                                const isRemoved = Boolean(batch.removed_at);
                                const isConfirming = confirmDeleteId === batch.id;

                                return (
                                    <div className={`schedule-import-history-row${isRemoved ? ' is-removed' : ''}${currentImportId === batch.id ? ' is-current' : ''}`} key={batch.id}>
                                        <span className="schedule-import-history-icon" aria-hidden="true" data-ui-copy="copy-9166b49ac156">PDF</span>
                                        <div className="schedule-import-history-main">
                                            <strong title={batch.source_filename}>{batch.source_filename}</strong>
                                            <span>{formatMonth(batch.target_month)} <i /> {batch.created_count}<span data-ui-copy="copy-c42e3f65a809">added </span><i /> {batch.skipped_count}<span data-ui-copy="copy-dcc141f09b90">skipped</span></span>
                                        </div>
                                        {isRemoved ? (
                                            <span className="schedule-import-history-status"><span data-ui-copy="copy-284bf0803167">Removed </span>{batch.removed_count ?? 0}</span>
                                        ) : isConfirming ? (
                                            <div className="schedule-import-history-confirm">
                                                <span><span data-ui-copy="copy-d136218c2425">Remove </span>{batch.created_count}<span data-ui-copy="copy-1de160e5f1db">tasks?</span></span>
                                                <button type="button" className="btn btn-danger btn-sm" onClick={() => removeImport(batch.id)} disabled={isDeleting} data-ui-copy="copy-a6f098e21cce">Confirm</button>
                                                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmDeleteId(null)} disabled={isDeleting} data-ui-copy="copy-0c4290f1bf96">Keep</button>
                                            </div>
                                        ) : (
                                            <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setConfirmDeleteId(batch.id)} disabled={!batch.created_count || isDeleting} data-ui-copy="copy-541a6a0053bf">
                                                Remove batch
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {!schedule && !isParsing && (
                    <div className="schedule-import-empty" data-ui-copy="copy-01d90c837bd7">Choose a PDF to see the parsed dates, employee assignments, and client mappings here. No tasks are created during preview.</div>
                )}

                <div className="modal-actions schedule-import-actions">
                    <div className="schedule-import-footer-note">
                        {schedule ? (
                            <p className="schedule-import-confirm-line">
                                {unmatchedTaskCount
                                    ? `${unmatchedTaskCount} task${unmatchedTaskCount === 1 ? '' : 's'} still need a client match. `
                                    : ''}<span data-ui-copy="copy-862798a97d8d">Nothing is added until you confirm. </span><strong>{totalTasks}</strong><span data-ui-copy="copy-1e911bab7d59">task</span>{totalTasks === 1 ? '' : 's'}<span data-ui-copy="copy-f97ad11fe003">across</span>{' '}
                                <strong>{previewRows.length}</strong><span data-ui-copy="copy-b6608c9df755">date</span>{previewRows.length === 1 ? '' : 's'}<span data-ui-copy="copy-607b5de6fe74">in </span>{formatMonth(targetMonth)}<span data-ui-copy="copy-d4411fd1cb16">for</span>{' '}
                                {deyarCount > 0 && <strong>{deyarName}</strong>}{deyarCount > 0 && bejarCount > 0 && <span data-ui-copy="copy-c292cabd34ae">and </span>}{bejarCount > 0 && <strong>{bejarName}</strong>}.
                            </p>
                        ) : <span data-ui-copy="copy-3c92956e821c">{"Your PDF stays in this browser while you review it."}</span>}
                    </div>
                    <div className="schedule-import-footer-actions">
                        <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSubmitting || isDeleting} data-ui-copy="copy-0b4884a40ba0">Close</button>
                        <button type="button" className="btn btn-primary" onClick={submitImport} disabled={!canImport}>
                            {isSubmitting ? <span data-ui-copy="copy-d1dfc01a0f93">{"Adding tasks…"}</span> : schedule ? `Add ${totalTasks} tasks` : <span data-ui-copy="copy-440944973832">{"Upload PDF to preview"}</span>}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function ScheduleDraftRow({
    row,
    clients,
    clientIds,
    targetMonth,
    ownerNames,
    onDateChange,
    onClientNameChange,
    onClientMatchChange,
    onRemoveClient,
    onAddClient,
}: {
    row: PreviewRow;
    clients: Pick<Client, 'id' | 'name'>[];
    clientIds: Record<string, string>;
    targetMonth: string;
    ownerNames: Record<ScheduleOwner, string>;
    onDateChange: (date: string) => void;
    onClientNameChange: (owner: ScheduleOwner, index: number, value: string) => void;
    onClientMatchChange: (alias: string, clientId: string) => void;
    onRemoveClient: (owner: ScheduleOwner, index: number) => void;
    onAddClient: (owner: ScheduleOwner) => void;
}) {
    const isOutOfMonth = Boolean(row.targetDate && !row.targetDate.startsWith(`${targetMonth}-`));
    const isInvalid = !row.targetDate || isOutOfMonth;
    const taskTotal = row.deyarTasks.length + row.bejarTasks.length;

    return <article className={`schedule-import-day${isOutOfMonth ? ' is-outside' : ''}`}>
        <div className="schedule-import-day-head">
            <div className="schedule-import-day-pdf">
                <strong>{row.sourceMonth} {row.day}</strong>
                <span><span data-ui-copy="copy-8072170dcd0d">PDF date · </span>{taskTotal}<span data-ui-copy="copy-1e911bab7d59">task</span>{taskTotal === 1 ? '' : 's'}</span>
            </div>
            <label className="schedule-import-day-date">
                <span data-ui-copy="copy-787b63549e1f">Calendar date</span>
                <input
                    aria-label={`Calendar date for PDF day ${row.day}`}
                    type="date"
                    className="form-input"
                    value={row.targetDate || ''}
                    onChange={event => onDateChange(event.target.value)}
                />
            </label>
            <span className={`schedule-import-day-weekday${isInvalid ? ' is-invalid' : ''}`}>
                {!row.targetDate
                    ? <span data-ui-copy="copy-0d90d818ace4">{"Choose a valid target date"}</span>
                    : isOutOfMonth
                        ? <span data-ui-copy="copy-b4361a1e7fa4">{"Outside the target month"}</span>
                        : row.targetWeekday}
            </span>
        </div>
        <div className="schedule-import-day-body">
            {(['deyar', 'bejar'] as const).map(owner => {
                const tasks = owner === 'deyar' ? row.deyarTasks : row.bejarTasks;
                const unmatched = tasks.filter(task => task.alias.trim() && !task.client).length;

                return <div className={`schedule-import-column${owner === 'bejar' ? ' is-alt' : ''}`} key={owner}>
                    <div className="schedule-import-column-head">
                        <span className="schedule-import-owner-name">{ownerNames[owner]}</span>
                        <span className="schedule-import-column-count">
                            {tasks.length}<span data-ui-copy="copy-1e911bab7d59">task</span>{tasks.length === 1 ? '' : 's'}
                            {unmatched ? ` · ${unmatched} unmatched` : ''}
                        </span>
                    </div>
                    {tasks.length === 0 && <span className="schedule-import-empty-column" data-ui-copy="copy-d98502b3ebe1">No tasks for this day</span>}
                    {tasks.map((task, index) => {
                        const isUnmatched = task.alias.trim() && !task.client;

                        return <div className="schedule-import-task" key={`${row.id}-${owner}-${index}`}>
                            <input
                                aria-label={`${ownerNames[owner]} client name for PDF day ${row.day}`}
                                className={isUnmatched ? 'form-select is-unmatched' : 'form-select'}
                                value={task.alias}
                                onChange={event => onClientNameChange(owner, index, event.target.value)}
                                placeholder="Client name" data-ui-placeholder="copy-b9bf6487c5d5"
                            />
                            <select
                                aria-label={`Calendar client match for ${task.alias || 'new client'}`}
                                className={isUnmatched ? 'form-select is-unmatched' : 'form-select'}
                                value={clientIds[normalize(task.alias)] || (task.client ? String(task.client.id) : '')}
                                onChange={event => onClientMatchChange(task.alias, event.target.value)}
                            >
                                <option value="" data-ui-copy="copy-be52e20e7ae2">Match client…</option>
                                {clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}
                            </select>
                            <button type="button" aria-label="Remove task row" className="schedule-import-task-remove" onClick={() => onRemoveClient(owner, index)} data-ui-copy="copy-d2a8236db524" data-ui-aria-label="copy-9f7a656f9fb8">×</button>
                        </div>;
                    })}
                    <button type="button" className="schedule-import-task-add" onClick={() => onAddClient(owner)} data-ui-copy="copy-31df24b045f5">+ Add task</button>
                </div>;
            })}
        </div>
    </article>;
}

function normalize(value: string) {
    return value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findEmployee(employees: EmployeeOption[], names: string[]) {
    const exact = employees.filter(employee => names.includes(normalize(employee.name)));
    const matches = exact.length ? exact : employees.filter(employee =>
        names.includes(normalize(employee.name.trim().split(/\s+/)[0])),
    );
    return matches.length === 1 ? String(matches[0].id) : '';
}

function getClient(alias: string, clients: Pick<Client, 'id' | 'name'>[], mappings: Record<string, string>) {
    const key = normalize(alias);
    if (!key) return null;

    const mappedId = Object.hasOwn(mappings, key) ? mappings[key] : undefined;
    if (mappedId !== undefined) {
        return clients.find(client => String(client.id) === mappedId) || null;
    }

    const exact = clients.filter(client => normalize(client.name) === key);
    if (exact.length) return exact.length === 1 ? exact[0] : null;

    const matchName = Object.hasOwn(CLIENT_MATCH_NAMES, key) ? CLIENT_MATCH_NAMES[key] : undefined;
    if (matchName) {
        const known = clients.filter(client => normalize(client.name) === normalize(matchName));
        return known.length === 1 ? known[0] : null;
    }

    // Allow shortened PDF labels when only one active client fits.
    if (key.length < 6) return null;
    const candidates = clients.filter(client => {
        const name = normalize(client.name);
        return name.startsWith(key) && !/\d$/.test(key) && !/^\d/.test(name.slice(key.length));
    });
    return candidates.length === 1 ? candidates[0] : null;
}

function makeTargetDate(monthValue: string, day: number) {
    const match = monthValue.match(/^(\d{4})-(\d{2})$/);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const date = new Date(year, month - 1, day, 12);

    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
        return null;
    }

    return `${match[1]}-${match[2]}-${String(day).padStart(2, '0')}`;
}

function formatWeekday(value: string) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day, 12).toLocaleDateString(undefined, { weekday: 'short' });
}

function formatMonth(value: string) {
    const [year, month] = value.split('-').map(Number);
    if (!year || !month) return 'Select a target month';
    return new Date(year, month - 1, 1, 12).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}
