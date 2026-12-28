/** Keep signed-off work available even when the worker is no longer on the team. */
export function approvedTaskHistory<T extends { status: string; updated_at: string }>(tasks: readonly T[]): T[] {
  return tasks.filter((task) => task.status === "done")
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}