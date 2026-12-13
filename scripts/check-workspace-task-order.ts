import assert from 'node:assert/strict';
import { orderTasksForViewer, orderWorkTypesForViewer } from '../clients__calendar/cc_mtr_1/resources/js/lib/taskOrder';

const workType = (id: number, slug: string, name: string) => ({
    id, slug, name, color: '', prepare_bg_color: '', post_bg_color: '', is_active: true,
});
const design = workType(1, 'post', 'Post');
const reel = workType(2, 'reel', 'Reel');
const extraReel = workType(3, 'over-reel', 'Extra Reel');
const designer = { id: 1, roles: [{ id: 1, slug: 'designer', name: 'Designer' }] };
const reelAssignee = { id: 2 };
const post = { id: 1, user_id: designer.id, work_type: design };
const video = { id: 2, user_id: 9, assignees: [{ id: reelAssignee.id, name: 'Reel reviewer' }], work_type: reel };
const staffVideo = { id: 3, user_id: 9, work_type: reel };
const staffPost = { id: 4, user_id: 9, work_type: design };
const tasks = [staffVideo, video, staffPost, post];

assert.deepEqual(orderTasksForViewer(tasks, designer).map(task => task.id), [1, 4, 3, 2]);
assert.deepEqual(orderTasksForViewer(tasks, reelAssignee).map(task => task.id), [2, 3, 4, 1]);
assert.deepEqual(orderTasksForViewer(tasks, { id: 10 }).map(task => task.id), [3, 2, 4, 1]);
assert.deepEqual(tasks.map(task => task.id), [3, 2, 4, 1]);

assert.deepEqual(orderWorkTypesForViewer([reel, design], tasks, designer), [design, reel]);
assert.deepEqual(orderWorkTypesForViewer([design, reel], tasks, reelAssignee), [reel, design]);
assert.deepEqual(orderWorkTypesForViewer([reel, design], [], designer), [design, reel]);
const mixed = [
    { ...video, id: 5, user_id: designer.id, work_type: extraReel },
    { ...video, id: 6, user_id: designer.id },
];
assert.deepEqual(orderWorkTypesForViewer([design, reel], [post, post, post, ...mixed], designer), [reel, design]);
assert.deepEqual(orderWorkTypesForViewer([design, reel], [post, mixed[0], mixed[0]], designer), [design, reel]);
console.log('Workspace task ordering checks passed.');
