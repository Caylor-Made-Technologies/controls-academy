import { useEffect, useRef, useState } from 'react';
import { Button, Callout } from '../../components/ui';
import { href } from '../../lib/router';
import { daysSince, LAST_BACKUP_KEY } from '../../state/stored';
import { load, save } from '../../state/persist';

/** "Not now" hides the reminder this many days. */
const SNOOZE_DAYS = 14;
/** Remind once the last backup is this old. */
const STALE_DAYS = 30;
const SNOOZE_KEY = 'backup-nudge';

/** Should the reminder show? Only once there is real progress to lose, and not while snoozed. */
export function shouldNudge(lessonsDone: number, lastBackup: string | null, snoozedAt: string | null, now = new Date()): boolean {
  if (lessonsDone < 3) return false;
  const snooze = daysSince(snoozedAt, now);
  if (snooze !== null && snooze < SNOOZE_DAYS) return false;
  const since = daysSince(lastBackup, now);
  return since === null || since >= STALE_DAYS;
}

/** A quiet reminder on Learn: progress lives only on this device, so save a backup file now and then. */
export function BackupNudge({ lessonsDone }: { lessonsDone: number }) {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  /** After a tap the reminder gives way to one short line, which takes focus so keyboard users aren't dropped. */
  const [done, setDone] = useState('');
  const doneRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (done) doneRef.current?.focus(); }, [done]);
  useEffect(() => {
    let live = true;
    void Promise.all([load<string>(LAST_BACKUP_KEY), load<string>(SNOOZE_KEY)]).then(([last, snoozed]) => {
      if (live) setShow(shouldNudge(lessonsDone, typeof last === 'string' ? last : null, typeof snoozed === 'string' ? snoozed : null));
    });
    return () => { live = false; };
  }, [lessonsDone]);
  if (done) return <p ref={doneRef} tabIndex={-1} role="status" className="text-sm text-muted mb-6">{done}</p>;
  if (!show) return null;
  return (
    <Callout tone="tip" title="Keep your progress safe" className="mb-6">
      <p className="m-0">Your progress is saved only on this device. A backup file lets you get it back on a new phone or after the browser clears its data.</p>
      <div className="flex flex-wrap gap-2 mt-2">
        <Button size="sm" variant="primary" icon="download" disabled={busy} onClick={async () => {
          setBusy(true);
          try {
            const { downloadBackup } = await import('../profile/backupFile');
            await downloadBackup();
            setDone('Backup file created. Check your Downloads (the Files app on iPhone).');
          } catch {
            setDone('Couldn\'t make the backup just now. Try again from Profile, under Your data.');
          } finally {
            setBusy(false);
          }
        }}>Save a backup</Button>
        <Button size="sm" variant="ghost" onClick={() => { void save(SNOOZE_KEY, new Date().toISOString()); setDone('Okay. You can save a backup any time from Profile.'); }}>Not now</Button>
        <Button size="sm" variant="ghost" href={href('profile')}>Backup options</Button>
      </div>
    </Callout>
  );
}
