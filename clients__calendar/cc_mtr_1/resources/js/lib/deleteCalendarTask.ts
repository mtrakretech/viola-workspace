import { router } from '@inertiajs/react';

export function deleteCalendarTask(id: number): Promise<void> {
    return new Promise((resolve, reject) => {
        let cancel: (() => void) | undefined;
        const timeout = window.setTimeout(() => {
            reject(new Error('The server did not confirm deletion. Refresh to check the task before retrying.'));
            cancel?.();
        }, 15000);
        router.delete(`/clients-calendar/tasks/${id}`, {
            preserveScroll: true,
            onCancelToken: token => { cancel = () => token.cancel(); },
            onSuccess: () => resolve(),
            onError: errors => reject(new Error(Object.values(errors)[0] || 'Could not delete the task.')),
            onCancel: () => reject(),
            onFinish: () => {
                window.clearTimeout(timeout);
                reject();
            },
        });
    });
}
