import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RouteHead } from '../../components/Brand';
import { Icon } from '../../components/Icon';
import { ProgressRing } from '../../components/ProgressRing';
import { Sheet } from '../../components/Sheet';
import { TRACKS } from '../../content/catalog';
import { PRACTICE_RECORD } from '../../lib/practice';
import { href } from '../../lib/router';
import { sfx } from '../../lib/sound';
import { skinsByMaker, type SkinId } from '../../skins';
import { usePrefs, type Goal, type Quality, type ThemePref } from '../../state/prefs';
import { badges, level, streak, today, trackProgress, useProgress } from '../../state/progress';
import { saveCertificate } from './certificate';
import { Stat, Segmented } from '../../components/ui';
import { Button } from '../../components/ui';
import { daysSince, LAST_BACKUP_KEY, loadExtras, portable, readBackup, summarize, writeExtras, type Backup } from '../../state/backup';
import { load } from '../../state/persist';
import { validatePrefs } from '../../state/prefs';
import { requestPersist, storageStatus, type StorageStatus } from '../../lib/storage';
import { downloadBackup } from './backupFile';

export default function ProfilePage() {
  const p = useProgress();
  const prefs = usePrefs();
  const readiness = p.exams.readiness;
  const readinessOk = Boolean(readiness && readiness.best / readiness.total >= 0.8);
  const lv = level(p.xp);
  const bs = badges(p);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsgText] = useState('');
  const [msgErr, setMsgErr] = useState(false);
  const statusRef = useRef<HTMLParagraphElement>(null);
  /** Show a result line under the data buttons; errors read in the alarm color, not green. */
  const setMsg = (text: string, err = false) => { setMsgText(text); setMsgErr(err); };
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const [pending, setPending] = useState<Backup | null>(null);
  const [undo, setUndo] = useState<Backup | null>(null);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [store, setStore] = useState<StorageStatus>('unknown');
  useEffect(() => {
    void load<string>(LAST_BACKUP_KEY).then((v) => setLastBackup(typeof v === 'string' ? v : null));
    void storageStatus().then(setStore);
  }, []);
  const since = daysSince(lastBackup);

  const exportData = async () => {
    try { await downloadBackup(); } catch { setMsg('Couldn\'t make the backup file just now. Try again.', true); return; }
    setLastBackup(new Date().toISOString());
    setUndo(null);
    setMsg('Backup file created. Check your Downloads (the Files app on iPhone), and keep a copy somewhere else too, like your email or cloud storage.');
  };

  /** Make the device match a backup: progress, programs, day-one ticks and (if the file has them) settings. */
  const apply = async (b: Backup, exact: boolean) => {
    p.importData(b.progress);
    await p.flush();
    await writeExtras(b, exact);
    if (b.prefs) {
      prefs.setPrefs(b.prefs);
      await usePrefs.getState().flush();
    }
  };

  /** One restore or undo at a time: a second tap mid-way would snapshot half-restored data as the undo. */
  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try { await work(); } catch { setMsg('Couldn\'t finish that. Your data may be partly restored; try the backup file again.', true); } finally { setBusy(false); }
  };

  const restore = () => run(async () => {
    const file = pending;
    if (!file) return;
    setPending(null);
    const before: Backup = { progress: p.data(), ...(await loadExtras()), prefs: portable(validatePrefs(usePrefs.getState())), exportedAt: '', format: 2, skipped: [] };
    await apply(file, file.format === 2);
    setUndo(before);
    setMsg('Progress restored.');
  });

  const undoRestore = () => run(async () => {
    if (!undo) return;
    await apply(undo, true);
    setUndo(null);
    setMsg('Restore undone. Everything is back as it was.');
    statusRef.current?.focus();
  });

  return (
    <div>
      <RouteHead seg="profile" title={prefs.name || undefined} />

      <section className="card card-pad flex flex-wrap items-center gap-4 mb-4">
        <ProgressRing pct={lv.pct} size={84} stroke={8} label="Level progress">
          <span className="text-center leading-none"><span className="block text-2xs text-muted">LEVEL</span><span className="text-lg">{lv.index + 1}</span></span>
        </ProgressRing>
        <div className="flex-1 min-w-[10rem]">
          <p className="m-0 font-head font-extrabold text-heading text-lg">{lv.name}</p>
          <p className="m-0 text-sm text-muted tabular-nums">{p.xp} XP{lv.next ? ` · ${lv.next - p.xp} to next` : ' · max level'}</p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center w-full sm:w-auto">
          <Stat label="Day streak" value={streak(p.days)} />
          <Stat label="Lessons" value={Object.keys(p.lessons).length} />
          <Stat label="Faults found" value={Object.keys(p.hunts).length} />
        </div>
      </section>

      <h2 className="text-lg font-bold mb-2">Badges</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 mb-6">
        {bs.map((b, i) => (
          <div key={b.id} data-enter="pop" className="card p-3" style={{ ...({ '--i': Math.min(i, 12) } as CSSProperties), ...(b.earned ? { borderColor: 'var(--live)' } : { opacity: 0.6 }) }}>
            <span className="w-9 h-9 rounded-full flex items-center justify-center mb-1.5" style={{ background: b.earned ? 'var(--grad-live)' : 'var(--surface-raised)' }}>
              <Icon name={b.earned ? 'trophy' : 'shield'} size={18} className={b.earned ? 'text-on-live' : 'text-muted'} />
            </span>
            <p className="m-0 font-bold text-heading text-sm">{b.title}</p>
            <p className="m-0 text-xs text-muted">{b.desc}</p>
            <span className="sr-only">{b.earned ? 'Earned' : 'Not earned yet'}</span>
          </div>
        ))}
      </div>

      <h2 className="text-lg font-bold mb-2">Certificates</h2>
      <div className="grid gap-2 sm:grid-cols-2 mb-6">
        {TRACKS.filter((t) => t.lessons.length).map((t) => {
          const tp = trackProgress(p, t.id);
          return (
            <div key={t.id} className="card p-3 flex items-center gap-3 min-w-0">
              <ProgressRing pct={tp.pct} size={44} stroke={5} live={tp.complete} label={`Track ${t.n}`}>{t.n}</ProgressRing>
              <div className="flex-1 min-w-0"><p className="m-0 font-semibold text-heading text-sm leading-snug">{t.title}</p><p className="m-0 text-xs text-muted">{tp.done}/{tp.total} lessons</p></div>
              <Button size="sm" disabled={!tp.complete} onClick={() => saveCertificate({ name: prefs.name, track: t.title, trackN: t.n, date: today(), lessons: tp.total })} aria-label={`Save certificate for track ${t.n}`}>
                <Icon name={tp.complete ? 'download' : 'shield'} size={16} /> <span className="narrow-hide">{tp.complete ? 'Save' : 'Locked'}</span>
              </Button>
            </div>
          );
        })}
      </div>
      <div className="card p-3 flex items-center gap-3 min-w-0 mb-2">
        <ProgressRing pct={readiness ? readiness.best / readiness.total : 0} size={44} stroke={5} live={readinessOk} label="Readiness">R</ProgressRing>
        <div className="flex-1 min-w-0"><p className="m-0 font-semibold text-heading text-sm">Controls Technician Readiness</p><p className="m-0 text-xs text-muted">{readiness ? `Best ${Math.round((readiness.best / readiness.total) * 100)} %` : 'Not taken yet'} · 80 % unlocks it</p></div>
        {readinessOk
          ? <Button size="sm" onClick={() => saveCertificate({ kind: 'readiness', name: prefs.name, date: today(), pct: Math.round((readiness!.best / readiness!.total) * 100) })} aria-label="Save readiness practice record"><Icon name="download" size={16} /> Save</Button>
          : <Button size="sm" href={href('exam/readiness')}>Take it</Button>}
      </div>
      <p className="text-sm font-semibold mb-6 flex items-start gap-1.5"><Icon name="shield" size={16} className="flex-none mt-0.5 text-warn" /> <span>{PRACTICE_RECORD} Certificates and readiness results record self-paced training.</span></p>

      <h2 className="text-lg font-bold mb-2">Settings</h2>
      <section className="card card-pad space-y-5 mb-6">
        <Row label="Theme" hint="Dark is easier on the eyes in a dim control room.">
          <Segmented label="Theme" value={prefs.theme} onChange={(t) => prefs.setPrefs({ theme: t })} options={(['dark', 'light', 'system'] as ThemePref[]).map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }))} />
        </Row>
        <Row label="PLC platform" hint="Addresses, instruction names, timer units and 3D hardware labels follow this.">
          <select className="input !w-auto max-w-full" value={prefs.skin} onChange={(e) => prefs.setPrefs({ skin: e.target.value as SkinId, hwModel: '' })} aria-label="Brand skin">
            {skinsByMaker().map((g) => (
              <optgroup key={g.maker} label={g.maker}>
                {g.skins.map((s) => <option key={s.id} value={s.id}>{s.family} — {s.style}</option>)}
              </optgroup>
            ))}
          </select>
        </Row>
        <Row label="Goal" hint="Orders your recommended path.">
          <select className="input !w-auto" value={prefs.goal ?? 'maintenance'} onChange={(e) => prefs.setPrefs({ goal: e.target.value as Goal })} aria-label="Goal">
            <option value="maintenance">Maintenance tech</option><option value="new-tech">New controls tech</option><option value="bas">Building automation</option><option value="curious">Just curious</option>
          </select>
        </Row>
        <Row label="Sound" hint="Contactor clunk, motor hum and alarm horn. Generated on device.">
          <Button size="sm" aria-pressed={prefs.sound} onClick={() => { prefs.setPrefs({ sound: !prefs.sound }); sfx.setEnabled(!prefs.sound); if (!prefs.sound) setTimeout(() => sfx.clunk(), 30); }}>
            <Icon name={prefs.sound ? 'volume' : 'mute'} size={16} /> {prefs.sound ? 'On' : 'Off'}
          </Button>
        </Row>
        <Row label="Text size">
          <Segmented label="Text size" value={String(prefs.textScale)} onChange={(v) => prefs.setPrefs({ textScale: Number(v) })} options={([[0.9, 'A−'], [1, 'A'], [1.15, 'A+'], [1.3, 'A++']] as const).map(([v, l]) => ({ value: String(v), label: l }))} />
        </Row>
        <Row label="3D graphics" hint="The 3D panel, machines and hardware. Choose 2D only to never load them (saves data and battery).">
          <select className="input !w-auto" value={prefs.quality} onChange={(e) => prefs.setPrefs({ quality: e.target.value as Quality })} aria-label="3D quality">
            <option value="auto">Auto</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="2d">2D only</option>
          </select>
        </Row>
        <Row label="Your name" hint="Shown on certificates. Stays on this device.">
          <input className="input !w-56 max-w-full" value={prefs.name} maxLength={30} onChange={(e) => prefs.setPrefs({ name: e.target.value })} aria-label="Your name" />
        </Row>
        <Row label="Intro screens">
          <Button size="sm" onClick={() => prefs.setPrefs({ onboarded: false })}>Show again</Button>
        </Row>
      </section>

      <h2 className="text-lg font-bold mb-2" id="your-data">Your data</h2>
      <section className="card card-pad space-y-3 mb-6" aria-labelledby="your-data">
        <p className="m-0 text-sm">Everything is saved on this device only. A backup file holds your progress, every saved program, your day-one checklist and these settings. Use it to move to another phone or computer; nothing goes through a server.</p>
        <p className="m-0 text-sm font-semibold text-heading" data-testid="last-backup">
          {since === null ? 'No backup yet.' : `Last backup: ${since === 0 ? 'today' : since === 1 ? 'yesterday' : `${since} days ago`}.`}
        </p>
        {store !== 'unknown' && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Icon name={store === 'protected' ? 'check' : 'warn'} size={16} className={`flex-none ${store === 'protected' ? 'text-live' : 'text-warn'}`} />
            <span className="flex-1 min-w-[12rem]">
              {store === 'protected'
                ? 'This browser keeps your saved data: it won\'t clear it to free up space.'
                : 'The browser may clear saved data if the device runs low on space or the app goes unused for a while. Installing the app to your home screen helps.'}
            </span>
            {store === 'at-risk' && (
              <Button size="sm" onClick={async () => { const r = await requestPersist(); setStore(r); setMsg(r === 'protected' ? 'Done: this browser will keep your data.' : 'The browser didn\'t agree this time. A backup file is the sure way to keep your progress.', r !== 'protected'); }}>Ask to keep it</Button>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void exportData()}><Icon name="download" size={18} /> Export backup</Button>
          <Button disabled={busy} onClick={() => fileRef.current?.click()}><Icon name="upload" size={18} /> Import backup</Button>
          <Button variant="danger" disabled={busy} onClick={() => setConfirmReset(true)}><Icon name="trash" size={18} /> Erase everything</Button>
        </div>
        <div className={msg ? 'flex flex-wrap items-center gap-2' : 'sr-only'}>
          {/* Always mounted, so screen readers announce each new message. */}
          <p ref={statusRef} tabIndex={-1} className={`m-0 text-sm flex-1 min-w-[12rem] ${msgErr ? 'text-alarm' : 'text-live'}`} role="status">{msg}</p>
          {msg && undo && <Button size="sm" icon="undo" disabled={busy} onClick={() => void undoRestore()}>Undo restore</Button>}
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="Backup file to import" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          if (f.size > 4 * 1024 * 1024) { setMsg('That file is too big to be a Controls Academy backup.', true); return; }
          try {
            const b = readBackup(JSON.parse(await f.text()));
            if (b === 'newer') setMsg('A newer version of Controls Academy made that backup. Reload the app while online to update it, then try again.', true);
            else if (b) { setMsg(''); setPending(b); } else setMsg('That file isn\'t a Controls Academy backup.', true);
          } catch { setMsg('Couldn\'t read that file.', true); }
        }} />
      </section>

      <a href={href('about')} className="card card-link card-pad flex items-center gap-3">
        <Icon name="info" className="text-glow" />
        <span className="flex-1"><span className="block font-bold text-heading">About, privacy & credits</span><span className="block text-sm text-muted">Caylor Made Technologies · sister app · licenses</span></span>
        <Icon name="chevron" />
      </a>

      <Sheet open={!!pending} onClose={() => setPending(null)} title="Restore this backup?">
        {pending && <RestorePreview file={pending} now={{ progress: p.data() }} />}
        <div className="flex gap-2 justify-end mt-4">
          <Button variant="ghost" onClick={() => setPending(null)}>Cancel</Button>
          <Button variant="primary" disabled={busy} onClick={() => void restore()}>Restore</Button>
        </div>
      </Sheet>

      <Sheet open={confirmReset} onClose={() => setConfirmReset(false)} title="Erase all progress?">
        <p className="mt-0">This deletes your XP, lessons, badges, exam and fault-hunt records, every saved program and your day-one checklist on this device. Your settings (name, theme, text size) stay. It can't be undone. Export a backup first if you might want it.</p>
        <div className="flex gap-2 justify-end">
          <Button variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Button>
          <Button variant="danger" disabled={busy} onClick={async () => { await p.reset(); const [{ remove }, { erasableKeys }] = await Promise.all([import('../../state/persist'), import('../../state/stored')]); await Promise.all(erasableKeys().map(remove)); setConfirmReset(false); setUndo(null); setMsg('Erased.'); }}>Erase</Button>
        </div>
      </Sheet>
    </div>
  );
}

/** The file's numbers next to this device's, so the person can see which is newer before replacing anything. */
function RestorePreview({ file, now }: { file: Backup; now: { progress: Backup['progress'] } }) {
  const a = summarize(file.progress);
  const b = summarize(now.progress);
  const programs = Object.keys(file.programs).length;
  const ticks = Object.values(file.dayOne).filter(Boolean).length;
  const when = file.exportedAt ? new Date(file.exportedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'an unknown date';
  const rows: [string, number, number][] = [['XP', a.xp, b.xp], ['Lessons done', a.lessons, b.lessons], ['Faults found', a.hunts, b.hunts], ['Exams taken', a.exams, b.exams]];
  return (
    <>
      <p className="mt-0">This backup was saved on {when}. Restoring replaces what's on this device{file.format === 2 ? ' with everything in the file' : ' (this older file holds progress only; your programs and checklist stay)'}. You can undo it until you leave this screen.</p>
      <table className="cheat-table w-full">
          <caption className="sr-only">Backup file compared with this device</caption>
          <thead><tr><th scope="col">What</th><th scope="col">In the file</th><th scope="col">On this device</th></tr></thead>
          <tbody>{rows.map(([k, x, y]) => <tr key={k}><th scope="row">{k}</th><td className="tabular-nums">{x.toLocaleString()}</td><td className="tabular-nums">{y.toLocaleString()}</td></tr>)}</tbody>
        </table>
      {file.skipped.length > 0 && <p className="text-sm font-semibold text-heading mb-0 flex items-start gap-1.5"><Icon name="warn" size={16} className="flex-none mt-0.5 text-warn" /><span>{file.skipped.length} saved program{file.skipped.length === 1 ? '' : 's'} in the file couldn't be read and will be left as {file.skipped.length === 1 ? 'it is' : 'they are'} on this device.</span></p>}
      {file.format === 2 && <p className="text-sm text-muted mb-0">Also in the file: {programs} saved program{programs === 1 ? '' : 's'}, {ticks} day-one item{ticks === 1 ? '' : 's'} ticked{file.prefs ? ' and your settings' : ''}.</p>}
      {a.xp < b.xp && <p className="text-sm font-semibold text-heading mb-0 flex items-start gap-1.5"><Icon name="warn" size={16} className="flex-none mt-0.5 text-warn" /><span>The file has less XP than this device. Export a backup of this device first if you might want it.</span></p>}
    </>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0"><p className="m-0 font-semibold text-heading">{label}</p>{hint && <p className="m-0 text-xs text-muted">{hint}</p>}</div>
      {children}
    </div>
  );
}
