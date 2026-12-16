import { today, useProgress } from '../../state/progress';
import { usePrefs, validatePrefs } from '../../state/prefs';
import { LAST_BACKUP_KEY, loadExtras, makeBackup } from '../../state/backup';
import { save } from '../../state/persist';

/** Build the backup from what's on the device and download it as a file. Records the date for the reminder. */
export async function downloadBackup(): Promise<void> {
  const extras = await loadExtras();
  const data = makeBackup({ progress: useProgress.getState().data(), prefs: validatePrefs(usePrefs.getState()), ...extras });
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `controls-academy-backup-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  await save(LAST_BACKUP_KEY, new Date().toISOString());
}
