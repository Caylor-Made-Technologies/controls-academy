// Every-feature check. Usage: SITE_URL=https://…/controls-academy/ node tests/e2e/features.mjs
// (defaults to a local `vite preview --port 4180`). Each check reports ✓/✗ and the run continues.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const axeSrc = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const URL0 = process.env.SITE_URL ?? 'http://localhost:4180/controls-academy/';
mkdirSync('test-results', { recursive: true });

let pass = 0;
let fail = 0;
const errors = [];
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null;
let lastPage = null;
const contexts = [];
async function check(name, fn) {
  if (ONLY && !ONLY.test(name)) return;
  const opened = contexts.length;
  try {
    await fn();
    pass++;
    console.log('✓', name);
  } catch (e) {
    fail++;
    try { await lastPage?.screenshot({ path: `test-results/fail-${fail}.png` }); } catch { /* page gone */ }
    // Close any browser contexts this check opened, so one failure can't slow down the rest of the run.
    for (const c of contexts.splice(opened)) await c.close().catch(() => {});
    console.log('✗', name, `[test-results/fail-${fail}.png]`, '—', process.env.VERBOSE ? String(e.message ?? e).slice(0, 1500) : String(e.message ?? e).split('\n')[0].slice(0, 220));
  }
}
const expect = (c, msg) => { if (!c) throw new Error(msg); };

const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function newPage({ prefs = { onboarded: true }, progress, w = 1280, h = 900, motion = 'reduce' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: motion, bypassCSP: true, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(([pr, pg]) => {
    sessionStorage.setItem('ca:powered', '1');
    if (pr) localStorage.setItem('ca:prefs', JSON.stringify(pr));
    if (pg) localStorage.setItem('ca:progress', JSON.stringify(pg));
  }, [prefs, progress]);
  contexts.push(ctx);
  const page = await ctx.newPage();
  lastPage = page;
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${page.url().split('#')[1] ?? ''}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${page.url().split('#')[1] ?? ''}: pageerror ${e.message}`));
  return { ctx, page };
}
const go = async (page, route) => {
  await page.goto(`${URL0}#/${route}`);
  await page.waitForTimeout(350); // let the previous page's exit transition finish
  await page.waitForSelector('main#main h1', { timeout: 15000 });
};
const clean = async (page) => {
  for (let i = 0; i < 3 && (await page.locator('[role=dialog]').count()); i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
  }
};
async function axe(page, label) {
  await page.waitForTimeout(700); // let entrance animations finish
  await page.addScriptTag({ content: axeSrc });
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`));
  expect(v.length === 0, `${label} axe: ${v.join('; ')}`);
}
const press = async (page, name, ms = 250) => {
  const b = page.getByRole('button', { name: new RegExp(`^${name} pushbutton`) }).first();
  await b.scrollIntoViewIfNeeded();
  await b.click({ delay: ms });
};

// ---------- A. Onboarding ----------
await check('Onboarding: 4 screens, choices, axe on each, lands on first lesson', async () => {
  const { ctx, page } = await newPage({ prefs: null });
  await page.goto(URL0);
  await page.getByRole('dialog', { name: 'Welcome to Controls Academy' }).waitFor();
  await axe(page, 'onboarding 1');
  await page.getByRole('button', { name: 'Get started' }).click();
  expect(await page.getByRole('button', { name: 'Next' }).isDisabled(), 'Next should wait for a goal');
  await page.getByRole('radio', { name: /Building automation/ }).click();
  await axe(page, 'onboarding 2');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: /FX \/ iQ-F/ }).click();
  await axe(page, 'onboarding 3');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel(/What should we call you/).fill('Test Tech');
  await axe(page, 'onboarding 4');
  await page.getByRole('button', { name: 'Start my first lesson' }).click();
  await page.waitForSelector('h1:has-text("What electricity is")');
  await go(page, 'learn');
  expect(await page.getByText('Welcome back, Test Tech').isVisible(), 'name greeting');
  await ctx.close();
});

// ---------- B. Every lesson + quiz + glossary popover ----------
const LESSON_IDS = ['z-electricity', 'z-ohms-power', 'z-ac-dc', 'z-series-parallel', 'z-circuits-faults', 'z-grounding', 'z-safety', 'z-tools-ppe', 'z-symbols', 'z-control-panel', 'z-jobs', 'volts-amps-ohms', 'meter', 'relays-contactors', 'protection-devices', 'lototo', 'boundaries-ppe', 'reading-ladder-prints', 'panel-layouts', 'print-drills', 'three-wire', 'hardwired-safety', 'jog-fwd-rev', 'reduced-voltage', 'what-is-a-plc', 'sinking-sourcing', 'analog-420', 'numbers', 'data-types', 'contacts-coils', 'timers', 'counters', 'latch-unlatch', 'duplicate-coils', 'compare-math', 'alarm-ack', 'sequencers', 'program-organization', 'upload-download', 'forcing', 'compare-online', 'troubleshooting-method', 'fault-codes', 'ip-basics', 'profinet-names', 'modbus', 'legacy-networks', 'vfd-basics', 'hmi-basics', 'bacnet-bms', 'capstone-build', 'capstone-mixer', 'pid-tuning', 'analog-alarming', 'structured-text', 'reusable-logic', 'network-troubleshooting', 'commissioning', 'safety-systems', 'change-management'];
{
  const { ctx, page } = await newPage({ w: 390, h: 844 });
  for (const id of LESSON_IDS) {
    await check(`Lesson ${id}: loads, term popover, quiz completes`, async () => {
      await go(page, `lesson/${id}`);
      const term = page.locator('main .term').first();
      if (await term.count()) {
        await term.scrollIntoViewIfNeeded();
        await term.click();
        await page.getByRole('dialog').waitFor();
        await page.keyboard.press('Escape');
        await page.getByRole('dialog').waitFor({ state: 'detached' });
      }
      for (const g of await page.locator('[role=radiogroup]').all()) await g.locator('[role=radio]').nth(1).click();
      await page.getByRole('button', { name: 'Finish lesson' }).click();
      await page.getByText(/Lesson complete/).waitFor();
    });
  }
  await check(`Learn: all ${LESSON_IDS.length} lessons show completed, XP awarded`, async () => {
    await go(page, 'learn');
    await page.getByText(`${LESSON_IDS.length}/${LESSON_IDS.length} lessons`).waitFor();
  });
  await check('Exams: a full sitting, results by topic with explanations, practice-record label, best score saved', async () => {
    await go(page, 'exam/intermediate');
    await page.getByRole('button', { name: 'Start' }).click();
    for (let i = 0; i < 12; i++) {
      await page.locator('[role=radiogroup] [role=radio]').first().click();
      const next = page.getByRole('button', { name: /^Next/ });
      if (await next.count()) await next.click(); else await page.getByRole('button', { name: /^Finish/ }).click();
    }
    await page.getByRole('heading', { name: /% · \d+ of 12/ }).waitFor();
    await page.getByText('By topic').waitFor();
    await page.getByText('Every question, explained').waitFor();
    if (!(await page.getByText(/Practice record — not a qualification or license/).count())) throw new Error('missing practice-record label');
    await go(page, 'exam');
    await page.getByText(/Best \d+ %/).first().waitFor();
  });
  await check('Exams: leaving mid-sitting and coming back offers Resume, with answers kept', async () => {
    await go(page, 'exam/expert');
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await page.locator('[role=radiogroup] [role=radio]').nth(1).click();
    await page.getByRole('button', { name: /^Next/ }).click();
    await go(page, 'learn');
    await go(page, 'exam/expert');
    const card = page.getByRole('region', { name: 'Unfinished sitting' });
    await card.getByText('1 of 10 answered').waitFor();
    await card.getByRole('button', { name: 'Resume' }).click();
    // It resumes on question 2; question 1 still has the answer picked before leaving.
    await page.locator('main#main').getByRole('button', { name: 'Back', exact: true }).click();
    expect((await page.locator('[role=radiogroup] [role=radio]').nth(1).getAttribute('aria-checked')) === 'true', 'answer kept after leaving');
    // Finishing clears it.
    for (let i = 0; i < 12; i++) {
      const fin = page.getByRole('button', { name: /^Finish/ });
      if (await fin.count()) { await fin.click(); break; }
      await page.locator('[role=radiogroup] [role=radio]').first().click();
      await page.getByRole('button', { name: /^Next/ }).click();
    }
    await page.getByText('By topic').waitFor();
    await go(page, 'learn');
    await go(page, 'exam/expert');
    expect(!(await page.getByRole('region', { name: 'Unfinished sitting' }).count()), 'no resume offer after finishing');
  });
  await check('Study summary: terms, formulas, safety, mistakes; Markdown download', async () => {
    await go(page, 'summary/t4');
    for (const h of ['Why each lesson matters', 'Formulas', 'Safety points', 'Common mistakes']) await page.getByRole('heading', { name: h }).waitFor();
    await page.getByRole('heading', { name: /Key terms \(\d+\)/ }).waitFor();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download (.md)' }).click()]);
    if (!/track-4-summary\.md$/.test(dl.suggestedFilename())) throw new Error(dl.suggestedFilename());
  });
  await check('Machines: VFD station runs from the panel; a VFD fault hunt loads the VFD machine', async () => {
    await go(page, 'sim?m=vfd');
    await page.getByRole('heading', { name: 'Fan on a VFD' }).waitFor();
    await press(page, 'Start');
    await page.getByText(/\d+\.\d Hz · \d+\.\d A/).waitFor({ timeout: 8000 });
    await page.getByText('Drive parameters (generic names)').click();
    await page.getByRole('slider', { name: /Decel time/ }).waitFor();
    await go(page, 'troubleshoot/vfd-sto');
    await page.getByText(/STO/).first().waitFor();
    await page.getByRole('button', { name: 'A drive parameter is wrong' }).waitFor();
  });
  await check('Fault Hunt: meter modes (ohms on a live point is unsafe), evidence, difficulty filter', async () => {
    await go(page, 'troubleshoot');
    const diff = page.getByRole('group', { name: 'Difficulty' });
    await diff.getByRole('button', { name: 'Hard' }).click();
    if (await page.getByText('"Nothing works. No lights, motor won\'t start."').count()) throw new Error('easy fault shown under Hard');
    await diff.getByRole('button', { name: 'All' }).click();
    await go(page, 'troubleshoot/coilopen');
    await page.getByText('Work order').waitFor();
    const meter = page.getByRole('region', { name: 'Multimeter' }).or(page.locator('section[aria-label=Multimeter]'));
    await meter.getByRole('button', { name: 'V⎓' }).click();
    await meter.locator('select').selectOption('psu');
    await meter.getByRole('button', { name: 'Measure' }).click();
    await meter.getByText('24 VDC').first().waitFor();
    await meter.getByRole('button', { name: 'Ω / ))))' }).click();
    await meter.locator('select').selectOption('o0');
    await meter.getByRole('button', { name: 'Measure' }).click();
    await page.getByRole('alert').getByText(/Ohms\/continuity on a live circuit/).waitFor();
    await page.getByRole('alert').getByRole('button', { name: 'OK' }).click();
    await meter.getByRole('button', { name: 'V~' }).click();
    await meter.locator('select').selectOption('coil');
    await meter.getByRole('button', { name: 'Measure' }).click();
  });
  await check('Skill map: map and list views, every lesson listed, finished lessons marked', async () => {
    await go(page, 'skills');
    await page.locator('.skill-map svg').waitFor();
    await page.getByRole('button', { name: 'List' }).click();
    const items = page.locator('main section li a');
    if ((await items.count()) !== LESSON_IDS.length) throw new Error(`list shows ${await items.count()} lessons`);
    if (!(await page.locator('main .skill-chip.skill-done, main .skill-chip.skill-mastered').count())) throw new Error('no finished lessons marked');
    await page.getByRole('button', { name: 'Map' }).click();
  });
  await check('Drills: order drill explains a wrong tap, then completes; sort drill scores', async () => {
    await go(page, 'lesson/z-safety');
    const order = page.locator('[data-drill=order]');
    await order.scrollIntoViewIfNeeded();
    await order.getByRole('button', { name: 'Do the work' }).click();
    await order.getByText(/Not yet/).waitFor();
    for (const step of ['Tell the operators', 'Stop the machine', 'Open the disconnect', 'Release or block', 'Try to start it', 'prove absence', 'Do the work']) await order.getByRole('button', { name: new RegExp(step) }).click();
    await order.getByText('All in order.').waitFor();
    await go(page, 'lesson/z-control-panel');
    const sort = page.locator('[data-drill=sort]');
    await sort.scrollIntoViewIfNeeded();
    for (const g of await sort.locator('[role=group]').all()) await g.getByRole('button').first().click();
    await sort.getByText(/of 5 right\./).waitFor();
  });
  await check('Review: missed questions are scheduled (not due until tomorrow)', async () => {
    await go(page, 'review');
    await page.getByText('Nothing due').waitFor();
  });
  await ctx.close();
}

// ---------- C. Interactive figures ----------
await check('Figures: Ohm\'s law slider, sinking/sourcing, scaling, number bases, scan, print, meter', async () => {
  const { ctx, page } = await newPage();
  await go(page, 'lesson/volts-amps-ohms');
  await page.getByRole('slider').first().fill('48');
  await page.getByText(/I = 200\.0 mA/).waitFor();
  await go(page, 'lesson/sinking-sourcing');
  await page.getByRole('button', { name: 'NPN sensor' }).click();
  await page.getByText(/No loop: both sides offer 0 V/).waitFor();
  await page.getByRole('button', { name: 'sourcing card' }).click();
  await page.getByText(/Works: card sources/).waitFor();
  await go(page, 'lesson/analog-420');
  await page.getByRole('slider').first().fill('2');
  await page.locator('figure').getByText('FAULT', { exact: true }).waitFor();
  await go(page, 'lesson/numbers');
  await page.locator('input[inputmode=numeric]').fill('8');
  await page.locator('figure').getByText('X10', { exact: true }).waitFor();
  await go(page, 'lesson/what-is-a-plc');
  await page.getByRole('button', { name: /Write outputs/ }).click();
  await page.getByText(/output image is copied/).waitFor();
  await go(page, 'lesson/three-wire');
  await page.getByRole('button', { name: 'Press Start' }).click();
  await page.getByText(/stays on through its own seal-in contact/).waitFor();
  await go(page, 'lesson/meter');
  await page.getByRole('group', { name: /live terminal/ }).getByRole('button', { name: 'V' }).click();
  await page.getByText(/^Right\./).waitFor();
  await ctx.close();
});

// ---------- D. Hands-on tasks ----------
const taskDone = async (page) => page.getByText('Done! +25 XP').waitFor({ timeout: 12000 });
await check('Task three-wire: seal-in', async () => {
  const { ctx, page } = await newPage();
  await go(page, 'lesson/three-wire');
  await press(page, 'Start');
  await taskDone(page);
  await ctx.close();
});
await check('Task what-is-a-plc: single-step a full scan', async () => {
  const { ctx, page } = await newPage();
  await go(page, 'lesson/what-is-a-plc');
  await page.getByRole('button', { name: 'Step', exact: true }).first().click();
  for (let i = 0; i < 12; i++) await page.locator('button.btn-primary:has-text("Step")').click();
  await taskDone(page);
  await ctx.close();
});
await check('Task contacts-coils: change XIO → XIC on Stop_PB in the editor', async () => {
  const { ctx, page } = await newPage();
  await go(page, 'lesson/contacts-coils');
  await press(page, 'Start');
  await page.waitForTimeout(400);
  expect(!(await page.getByText('Done! +25 XP').isVisible()), 'should not start before the fix');
  await page.getByRole('button', { name: /^Normally-closed contact \(?.*Stop_PB/ }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('dialog', { name: 'Edit instruction' }).getByRole('combobox').first().selectOption('XIC');
  await page.getByRole('button', { name: 'Save' }).click();
  await press(page, 'Start');
  await taskDone(page);
  await ctx.close();
});
await check('Task timers: hold Start 3 s', async () => {
  const { ctx, page } = await newPage();
  await go(page, 'lesson/timers');
  await press(page, 'Start', 3600);
  await taskDone(page);
  await ctx.close();
});
await check('Task counters: five presses', async () => {
  const { ctx, page } = await newPage();
  await go(page, 'lesson/counters');
  for (let i = 0; i < 5; i++) { await press(page, 'Start', 250); await page.waitForTimeout(350); }
  await taskDone(page);
  await ctx.close();
});
await check('Task duplicate-coils: Verify finds it, delete rung 1 fixes it', async () => {
  const { ctx, page } = await newPage();
  await go(page, 'lesson/duplicate-coils');
  await page.getByRole('button', { name: 'Verify' }).click();
  await page.getByText(/has 2 output coils/).waitFor();
  await page.getByRole('button', { name: 'Select rung 1' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await press(page, 'Start');
  await taskDone(page);
  await ctx.close();
});
await check('Task latch-unlatch: alarm latches after 2 s, Reset clears it', async () => {
  const { ctx, page } = await newPage();
  await go(page, 'lesson/latch-unlatch');
  await press(page, 'Start');
  await page.getByRole('img', { name: 'Fault light on' }).waitFor({ timeout: 6000 });
  await press(page, 'Reset');
  await taskDone(page);
  await ctx.close();
});

await check('Task capstone-build: write start/stop from a blank rung in the editor', async () => {
  const { ctx, page } = await newPage();
  await go(page, 'lesson/capstone-build');
  const add = async (tag) => {
    await page.getByRole('button', { name: 'Select rung 0' }).click();
    await page.getByRole('button', { name: 'Add Normally-open contact' }).click();
    const dlg = page.getByRole('dialog', { name: 'Edit instruction' });
    await dlg.getByRole('button', { name: tag, exact: true }).first().click();
    await dlg.getByRole('button', { name: 'Save' }).click();
    await dlg.waitFor({ state: 'detached' });
  };
  await add('Start_PB');
  await page.getByRole('button', { name: /Normally-open contact .*Start_PB/ }).click();
  await page.getByRole('button', { name: 'Branch' }).click();
  let dlg = page.getByRole('dialog', { name: 'Edit instruction' });
  await dlg.getByRole('button', { name: 'Motor_Run', exact: true }).first().click();
  await dlg.getByRole('button', { name: 'Save' }).click();
  await dlg.waitFor({ state: 'detached' });
  for (const t of ['Stop_PB', 'EStop_OK', 'OL_OK']) await add(t);
  await press(page, 'Start');
  await page.getByRole('img', { name: 'Running light on' }).waitFor({ timeout: 6000 });
  await page.waitForTimeout(600); // let the motor come up to speed (real inertia now)
  await press(page, 'Stop');
  await taskDone(page);
  await ctx.close();
});

// ---------- E. Simulator workbench ----------
{
  const { ctx, page } = await newPage();
  await go(page, 'sim');
  const _check = check;
  const check2 = async (name, fn) => _check(name, async () => { await clean(page); await fn(); });
  await check2('Sim: motor starts, seals in, stops; lights follow', async () => {
    await press(page, 'Start');
    await page.getByRole('img', { name: 'Running light on' }).waitFor({ timeout: 6000 });
    await press(page, 'Stop');
    await page.getByRole('img', { name: 'Running light off' }).waitFor({ timeout: 6000 });
  });
  await check2('Sim: E-stop drops the motor and it does not restart on release', async () => {
    await press(page, 'Start');
    await page.getByRole('img', { name: 'Running light on' }).waitFor({ timeout: 6000 });
    await page.getByRole('button', { name: /^Emergency stop/ }).click();
    await page.getByRole('img', { name: 'Running light off' }).waitFor({ timeout: 6000 });
    await page.getByRole('button', { name: /^Emergency stop/ }).click();
    await page.waitForTimeout(800);
    expect(await page.getByRole('img', { name: 'Running light off' }).isVisible(), 'restarted on E-stop release!');
  });
  await check2('Sim: jam the load → overload trips → reset overload', async () => {
    await press(page, 'Start');
    await page.getByRole('button', { name: 'Jam the load' }).click();
    await page.getByText('OL tripped').waitFor({ timeout: 20000 });
    await page.getByRole('img', { name: 'Fault light on' }).waitFor();
    await page.getByRole('button', { name: 'Clear the jam' }).click();
    // A thermal overload has to cool before it will reset.
    await page.getByRole('button', { name: /Cooling — reset in/ }).waitFor();
    expect(await page.getByRole('button', { name: /Cooling — reset in/ }).isDisabled(), 'reset blocked while hot');
    // About 35 s of simulated cooling; slow CI machines run the sim slower than real time (frames are capped at 100 ms).
    await page.getByRole('button', { name: 'Reset overload', exact: true }).click({ timeout: 180000 });
    await page.getByText('OL tripped').waitFor({ state: 'detached' });
  });
  await check2('Sim: Slow-mo and Step modes, scan pointer', async () => {
    await page.getByRole('button', { name: 'Slow-mo' }).click();
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Step', exact: true }).first().click();
    await page.locator('button.btn-primary:has-text("Step")').click();
    await page.getByText('about to READ INPUTS', { exact: false }).waitFor();
    await page.locator('button.btn-primary:has-text("Step")').click();
    await page.getByText(/about to SOLVE rung 0/).waitFor();
    await page.getByRole('button', { name: 'Run', exact: true }).click();
  });
  await check2('Sim: PROG/RUN mode toggle', async () => {
    await page.getByRole('button', { name: /Controller mode RUN/ }).click();
    await page.getByRole('button', { name: /Controller mode PROG/ }).waitFor();
    await page.getByRole('button', { name: /Controller mode PROG/ }).click();
    await page.getByRole('button', { name: /Controller mode RUN/ }).waitFor();
  });
  await check2('Sim: platform bar names the PLC; grouped picker switches maker, family and addresses', async () => {
    const bar = page.locator('.platform-bar');
    expect((await bar.textContent()).includes('Allen-Bradley'), 'bar shows maker');
    await bar.click();
    const dlg = page.getByRole('dialog', { name: 'Which PLC are you working on?' });
    for (const h of ['Allen-Bradley (Rockwell Automation)', 'Siemens', 'Mitsubishi Electric', 'Schneider Electric', 'AutomationDirect', 'Omron']) await dlg.getByRole('heading', { name: h }).waitFor();
    await dlg.getByRole('radio', { name: /S7-1200 \/ S7-1500/ }).click();
    await page.locator('.platform-bar', { hasText: 'Siemens' }).waitFor();
    await page.locator('.platform-bar', { hasText: '%I0.0' }).waitFor();
    expect((await page.locator('.instr .tagname').first().textContent()) === '"Start_PB"', 'ladder relabeled');
    await page.locator('#skin-select').selectOption('ab-logix');
    await page.locator('.platform-bar', { hasText: 'ControlLogix' }).waitFor();
  });
  await check2('Sim: all 10 brand skins render the ladder', async () => {
    const sel = page.locator('#skin-select');
    const values = await sel.locator('option').evaluateAll((o) => o.map((x) => x.value));
    expect(values.length === 10, `found ${values.length} skins`);
    const seen = [];
    for (const v of values) {
      await sel.selectOption(v);
      await page.waitForTimeout(120);
      seen.push(await page.locator('.instr .tagname').first().textContent());
    }
    expect(seen.includes('X0') && seen.includes('I:1/0') && seen.includes('"Start_PB"'), `labels ${seen.join(',')}`);
    await sel.selectOption('ab-logix');
  });
  await check2('Sim editor: add rung, add contact with operand, branch, comment, dup, move, undo/redo, delete', async () => {
    const rungs = async () => page.locator('.rung').count();
    const n0 = await rungs();
    await page.getByRole('button', { name: 'Rung', exact: true }).click();
    expect((await rungs()) === n0 + 1, 'rung added');
    await page.getByRole('button', { name: 'Add Normally-open contact' }).click();
    const dlg = page.getByRole('dialog', { name: 'Edit instruction' });
    await dlg.getByRole('button', { name: 'Start_PB', exact: true }).first().click();
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('button', { name: 'Branch' }).click();
    await page.getByRole('dialog', { name: 'Edit instruction' }).getByRole('button', { name: 'Reset_PB', exact: true }).first().click();
    await page.getByRole('dialog', { name: 'Edit instruction' }).getByRole('button', { name: 'Save' }).click();
    expect(await page.locator('.branch').count() >= 3, 'branch added');
    await page.getByRole('button', { name: 'Comment' }).click();
    await page.getByRole('textbox', { name: 'Rung comment' }).fill('Test comment');
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await page.getByRole('button', { name: /Move left/ }).click();
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByRole('button', { name: 'Redo' }).click();
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByRole('button', { name: `Select rung ${n0}` }).click();
    await page.getByRole('button', { name: 'Dup' }).click();
    expect((await rungs()) === n0 + 2, 'rung duplicated');
    await page.getByRole('button', { name: 'Delete' }).click();
    expect((await rungs()) === n0 + 1, 'rung deleted');
  });
  await check2('Sim editor: keyboard — arrows, Enter edits, Delete, Ctrl+Z', async () => {
    const first = page.locator('.instr').first();
    await first.click();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name: 'Edit instruction' }).waitFor();
    await page.keyboard.press('Escape');
    const before = await page.locator('.instr').count();
    await page.locator('.instr').first().click();
    await page.keyboard.press('Delete');
    expect((await page.locator('.instr').count()) === before - 1, 'deleted by key');
    await page.keyboard.press('Control+z');
    expect((await page.locator('.instr').count()) === before, 'undo by key');
  });
  await check2('Sim: Verify panel + cross-reference', async () => {
    await page.getByRole('button', { name: 'Verify' }).click();
    await page.getByText(/^Verify:/).waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).first().click();
    await page.locator('.instr').first().click();
    await page.getByRole('button', { name: /^Cross-reference/ }).click();
    await page.getByRole('dialog', { name: /Cross-reference/ }).getByText(/reads|writes/).first().waitFor();
    await page.keyboard.press('Escape');
  });
  await check2('Sim: "More…" sheet adds any instruction (TON)', async () => {
    await page.getByRole('button', { name: 'More…' }).click();
    await page.getByRole('dialog', { name: 'All instructions' }).getByRole('button', { name: /^TON/ }).click();
    const dlg = page.getByRole('dialog', { name: 'Edit instruction' });
    await dlg.locator('details summary').click();
    await dlg.getByPlaceholder('Pump1_Run').fill('Test_Tmr');
    await dlg.locator('details select').selectOption('TIMER');
    await dlg.getByRole('button', { name: 'Add tag' }).click();
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.locator('.box-title', { hasText: 'TON' }).last().waitFor();
  });
  await check2('Sim: tag monitor opens and toggles an internal bit', async () => {
    await page.getByText(/Tag monitor/).click();
    const row = page.locator('tr', { hasText: 'Fail_Alarm' });
    await row.getByRole('button').click();
    await row.getByRole('button', { name: /1 · ON/ }).waitFor();
    await row.getByRole('button').click();
    await page.getByText(/Tag monitor/).click();
  });
  await check2('Sim: force an input with confirmation, FORCE shown, remove force', async () => {
    await page.getByRole('button', { name: /^Input 4, Reset/ }).click();
    await page.getByRole('button', { name: 'Force ON' }).click();
    await page.getByRole('button', { name: 'Yes, force ON' }).click();
    await page.keyboard.press('Escape');
    await page.getByText('FORCE', { exact: true }).waitFor();
    await page.getByRole('button', { name: /^Input 4, Reset: .*forced/ }).click();
    await page.getByRole('button', { name: 'Remove force' }).click();
    await page.keyboard.press('Escape');
    await page.getByText('FORCE', { exact: true }).waitFor({ state: 'detached' });
  });
  let exported = '';
  await check2('Sim: export program JSON', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export' }).click()]);
    exported = 'test-results/exported-program.json';
    await dl.saveAs(exported);
    const j = JSON.parse(readFileSync(exported, 'utf8'));
    expect(j.routines?.[0]?.rungs?.length > 0, 'program has rungs');
  });
  await check2('Sim: restore Original, then import the exported program', async () => {
    await page.getByRole('button', { name: 'Original' }).click();
    await page.getByText('Restored the original program for this machine.').waitFor();
    await page.locator('input[type=file]').setInputFiles(exported);
    await page.getByText(/^Imported "/).waitFor();
    const bad = 'test-results/bad.json';
    writeFileSync(bad, JSON.stringify({ hello: 'world' }));
    await page.locator('input[type=file]').setInputFiles(bad);
    await page.getByText("That file isn't a Controls Academy program.").waitFor();
  });
  let shareUrl = '';
  await check2('Sim: share link copies, and opening it loads the program', async () => {
    await page.getByRole('button', { name: 'Share' }).click();
    await page.getByText(/Link copied/).waitFor();
    shareUrl = await page.evaluate(() => navigator.clipboard.readText());
    expect(shareUrl.includes('#/sim?p='), 'link format');
    const p2 = await ctx.newPage();
    await p2.goto(shareUrl);
    await p2.getByText('Loaded a shared program from the link.').waitFor();
    // A cut-off link says so instead of silently showing another program (QA 2026-11-20).
    await p2.goto('about:blank');
    await p2.goto(shareUrl.slice(0, -40));
    await p2.getByText(/link's program couldn't be read/).waitFor();
    await p2.close();
  });
  await check2('Sim: program autosaves across reload', async () => {
    await page.getByRole('button', { name: 'Rung', exact: true }).click();
    const n = await page.locator('.rung').count();
    await page.waitForTimeout(700);
    await page.reload();
    await page.waitForSelector('.rung');
    expect((await page.locator('.rung').count()) === n, 'rung count persisted');
    await page.getByRole('button', { name: 'Original' }).click();
  });
  await check2('Sim: "Same logic, ten dialects" table', async () => {
    await page.getByRole('heading', { name: 'Same logic, ten dialects' }).scrollIntoViewIfNeeded();
    await page.getByRole('region', { name: 'Addresses in every brand dialect' }).getByText('%I0.0').first().waitFor();
  });
  await check2('Sim page axe (2D)', async () => axe(page, 'sim'));
  await ctx.close();
}

// ---------- F. Fault Hunt: every fault ----------
const HUNTS = [
  ['Nothing works', async (p) => p.getByRole('button', { name: 'Control power / fuse' }).click()],
  ['Start button does nothing', async (p) => { await p.getByRole('button', { name: /^Input 1, Stop/ }).click(); await p.getByRole('button', { name: 'This is the problem' }).click(); }],
  ['stop and reset seem fine', async (p) => { await p.getByRole('button', { name: /^Input 0, Start/ }).click(); await p.getByRole('button', { name: 'This is the problem' }).click(); }],
  ['amber fault light comes on after a couple', async (p) => { await p.getByRole('button', { name: /^Contactor M1/ }).click(); await p.getByRole('button', { name: 'This is the problem' }).click(); }],
  ['ran a few seconds then stopped', async (p) => { await p.getByRole('button', { name: /^Overload relay/ }).click(); await p.getByRole('button', { name: 'This is the problem' }).click(); }],
  ["last night's maintenance", async (p) => p.getByRole('button', { name: 'A force is installed' }).click()],
  ['hums for two seconds', async (p) => { await p.getByRole('button', { name: /^Input 3, M1 aux/ }).click(); await p.getByRole('button', { name: 'This is the problem' }).click(); }],
  ['line is dead', async (p) => { await p.getByRole('button', { name: /^Input 5, E-stop/ }).click(); await p.getByRole('button', { name: 'This is the problem' }).click(); }],
];
{
  const { ctx, page } = await newPage();
  for (const [complaint, solve] of HUNTS) {
    await check(`Fault Hunt "${complaint}…": solvable, meter reads, scored`, async () => {
      await go(page, 'troubleshoot');
      await page.getByRole('button', { name: new RegExp(complaint.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first().click();
      const sel = page.locator('select').filter({ hasText: 'Choose a test point' });
      for (const v of ['psu', 'i0', 'i1', 'coil', 'o0']) {
        await sel.selectOption(v);
        await page.getByRole('button', { name: 'Measure' }).click();
        expect(/\d/.test(await page.getByText(/^Meter reads /).textContent()), 'meter shows a number');
      }
      await solve(page);
      await page.locator('main#main').getByText('Found it').waitFor();
    });
  }
  await check('Fault Hunt: wrong pick costs points with a teaching moment; force costs points', async () => {
    await go(page, 'troubleshoot');
    await page.getByRole('button', { name: /Nothing works/ }).click();
    // A double-tap on a wrong answer is charged once (B-019): the total below stays at 2.
    await page.getByRole('button', { name: 'The program is wrong' }).dblclick();
    await page.getByRole('alert').getByText('Teaching moment').waitFor();
    await page.getByRole('alert').getByRole('button', { name: 'OK', exact: true }).click();
    await page.getByRole('button', { name: /^Input 4, Reset/ }).click();
    await page.getByRole('button', { name: 'Force ON' }).click();
    await page.getByRole('button', { name: 'Yes, force ON' }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('alert').getByText(/Forcing can start equipment/).waitFor();
    await page.getByRole('button', { name: 'Control power / fuse' }).click();
    await page.getByText(/2 unsafe \/ wasted moves/).waitFor();
    await axe(page, 'hunt result');
  });
  await check('Fault Hunt list shows all 8 solved; Surprise me starts a hunt', async () => {
    await go(page, 'troubleshoot');
    await page.getByText('8/8 solved', { exact: false }).first().waitFor();
    await page.getByRole('button', { name: 'Start a hunt' }).click();
    await page.getByText('Work order').waitFor();
  });
  await ctx.close();
}

// ---------- G. Reference ----------
await check('Reference: 8 brand guides, skin button, instructions filter, glossary filter, safety, practice', async () => {
  const { ctx, page } = await newPage();
  for (const id of ['rockwell', 'siemens', 'schneider', 'mitsubishi', 'automationdirect', 'omron', 'emerson', 'beckhoff']) {
    await go(page, `reference/brand/${id}`);
    await page.getByRole('heading', { name: 'Gotchas' }).waitFor();
  }
  await go(page, 'reference/brand/siemens');
  await page.getByRole('button', { name: /Use Siemens S7-1200\/1500 skin/ }).click();
  await page.getByRole('button', { name: /Simulator uses Siemens/ }).waitFor();
  await go(page, 'reference/instructions');
  await page.getByRole('button', { name: 'Timers', exact: true }).click();
  expect((await page.locator('section[id^=op-]').count()) === 3, 'timer filter');
  await go(page, 'reference/glossary');
  await page.getByLabel('Filter glossary').fill('octal');
  expect((await page.locator('dl > div').count()) >= 1, 'glossary filter');
  await go(page, 'reference/glossary?t=seal-in');
  await go(page, 'reference/safety');
  await page.getByText('Never bypass a safety circuit.').waitFor();
  await go(page, 'reference/practice');
  await page.getByText('OpenPLC').waitFor();
  await ctx.close();
});

await check('Reference: 25 brand guides with US notes; hardware library lists every model with a front view', async () => {
  const { ctx, page } = await newPage();
  await go(page, 'reference/brands');
  expect((await page.locator('a[href*="reference/brand/"]').count()) === 25, 'brand count');
  for (const id of ['idec', 'unitronics', 'wago', 'phoenix', 'eaton', 'keyence', 'opto22', 'delta', 'bnr', 'yaskawa', 'abb', 'danfoss', 'redlion', 'pilz', 'tridium', 'jci', 'honeywell']) {
    await go(page, `reference/brand/${id}`);
    await page.getByRole('heading', { name: 'Common models in 3D' }).waitFor();
  }
  await go(page, 'reference/brand/rockwell');
  await page.getByRole('heading', { name: 'Networks' }).waitFor();
  expect((await page.locator('a[href*="reference/hw/"]').count()) >= 8, 'rockwell models');
  await go(page, 'reference/hardware');
  const n = await page.locator('a[href*="reference/hw/"]').count();
  expect(n >= 45, `hardware count ${n}`);
  expect((await page.locator('a[href*="reference/hw/"] svg').count()) === n, 'every card has a front view');
  await page.getByRole('button', { name: 'Siemens', exact: true }).click();
  expect((await page.locator('a[href*="reference/hw/"]').count()) === 12, 'siemens filter');
  await page.getByRole('button', { name: 'All brands' }).click();
  await page.getByRole('button', { name: 'Legacy', exact: true }).click();
  expect((await page.locator('a[href*="reference/hw/"]').count()) === 13, 'legacy filter');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByRole('button', { name: /^Drives \(VFDs\)/ }).click();
  expect((await page.locator('a[href*="reference/hw/"]').count()) === 19, 'drive filter');
  await page.getByRole('button', { name: /^All types/ }).click();
  await page.getByLabel('Search hardware').fill('1756');
  expect((await page.locator('a[href*="reference/hw/"]').count()) === 2, 'search 1756');
  await ctx.close();
});

await check('Hardware: 3D model renders, tap-free module list explains parts, "Use in the simulator" swaps the 3D panel PLC', async () => {
  const { ctx, page } = await newPage({ prefs: { onboarded: true, quality: 'low' }, motion: 'no-preference' });
  await go(page, 'reference/hw/s7-1500');
  await page.locator('canvas').first().waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Spread modules' }).click();
  expect((await page.getByRole('button', { name: 'Spread modules' }).getAttribute('aria-pressed')) === 'true', 'spread on');
  await page.getByRole('button', { name: 'Front', exact: true }).click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByLabel('At a glance').getByText('DIN rail').waitFor();
  await page.getByRole('button', { name: 'CPU', exact: true }).click();
  await page.getByRole('heading', { name: /Controller \(CPU\)/ }).waitFor();
  await page.getByRole('button', { name: 'Show flat front view' }).click();
  await page.getByRole('img', { name: /Front view of SIMATIC S7-1500/ }).waitFor();
  await page.getByRole('button', { name: 'Use in the simulator' }).click();
  await page.getByRole('button', { name: 'Shown in the simulator' }).waitFor();
  await go(page, 'sim');
  const sel = page.getByLabel('PLC hardware shown in 3D');
  await sel.waitFor({ timeout: 30000 });
  expect((await sel.inputValue()) === 's7-1500', 'sim shows chosen model');
  await sel.selectOption('generic');
  await page.waitForTimeout(500);
  expect((await sel.inputValue()) === 'generic', 'generic rack');
  await ctx.close();
});

// ---------- H. Search ----------
await check('Search: Ctrl+K and phone search button find lessons, terms, instructions, brands', async () => {
  const { ctx, page } = await newPage();
  await go(page, 'learn');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Search' }).fill('sinking');
  await page.keyboard.press('Enter');
  await page.waitForSelector('h1:has-text("Sinking vs sourcing")');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Search' }).fill('TON');
  await page.getByRole('option', { name: /TON — On-delay timer/ }).click();
  await page.waitForSelector('#op-TON');
  await ctx.close();
  const m = await newPage({ w: 390, h: 844 });
  await go(m.page, 'learn');
  await m.page.getByRole('button', { name: /Search lessons/ }).click();
  await m.page.getByRole('combobox', { name: 'Search' }).fill('siemens');
  await m.page.getByRole('option', { name: /^Siemens/ }).first().click();
  await m.page.waitForSelector('h1:has-text("Siemens")');
  // A symptom typed on a phone, without the apostrophe, finds the troubleshooting flowchart.
  await m.page.getByRole('button', { name: /Search lessons/ }).click();
  await m.page.getByRole('combobox', { name: 'Search' }).fill('motor wont start');
  await m.page.getByRole('option', { name: /Motor won't start/ }).first().click();
  await m.page.waitForSelector('main#main h1:has-text("Motor won\'t start")');
  await m.ctx.close();
});

// ---------- I. Review with due items ----------
await check('Review: due questions appear, answer, finish', async () => {
  const due = { version: 1, xp: 100, lessons: {}, review: { 'meter.q1': { box: 0, due: '2020-01-01' }, 'lototo.q2': { box: 0, due: '2020-01-01' } }, hunts: {}, days: [], skinsSeen: [], stepped: false, perfectQuizzes: 0, lastRoute: '' };
  const { ctx, page } = await newPage({ progress: due });
  await go(page, 'learn');
  await page.getByText('2 questions to review').click();
  await page.getByText('Question 1 of 2').waitFor();
  // Missed questions are asked once more at the end, so the session is 2–4 questions long.
  for (let n = 0; n < 4; n++) {
    await page.locator('[role=radio]').first().click();
    const missed = (await page.getByText('Not quite.').count()) > 0;
    const finish = page.getByRole('button', { name: 'Finish' });
    if (await finish.count()) { if (!missed) { await finish.click(); break; } }
    await page.getByRole('button', { name: /^(Next question|Finish)$/ }).click();
    if (await page.getByText('Review done for today').count()) break;
  }
  await page.getByText('Review done for today').waitFor();
  await ctx.close();
});

// ---------- J. Profile ----------
{
  const t1done = { version: 1, xp: 250, lessons: Object.fromEntries(['volts-amps-ohms', 'meter', 'relays-contactors', 'protection-devices', 'lototo', 'boundaries-ppe'].map((k) => [k, { score: 3, total: 3, taskDone: false, at: '2026-11-04' }])), review: {}, hunts: {}, days: [], skinsSeen: [], stepped: false, perfectQuizzes: 4, lastRoute: 'lesson/meter' };
  const { ctx, page } = await newPage({ progress: t1done });
  await check('Profile: level, badges, Track 1 certificate saves a PNG', async () => {
    await go(page, 'profile');
    await page.locator('main#main').getByText('Panel Rookie').waitFor();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save certificate for track 1', exact: true }).click()]);
    expect(dl.suggestedFilename().endsWith('.png'), 'png');
    expect(await page.getByRole('button', { name: 'Save certificate for track 2', exact: true }).isDisabled(), 'track 2 locked');
  });
  await check('Profile: theme Light/Dark/System, text size, sound, goal, name, intro again', async () => {
    await page.getByRole('button', { name: 'Light', exact: true }).click();
    expect((await page.evaluate(() => document.documentElement.dataset.theme)) === 'light', 'light');
    await axe(page, 'profile light');
    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    expect((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'dark');
    await page.getByRole('button', { name: 'System', exact: true }).click();
    await page.getByRole('button', { name: 'A+', exact: true }).click();
    expect((await page.evaluate(() => document.documentElement.style.fontSize)) === '115%', 'text size');
    await page.getByRole('button', { name: 'A', exact: true }).click();
    await page.getByRole('button', { name: /^Off$|Off/ }).first().click();
    await page.getByLabel('Goal').selectOption('bas');
    await page.getByLabel('Your name').fill('Jon');
    await page.getByLabel('3D quality').selectOption('2d');
    await page.getByLabel('3D quality').selectOption('auto');
  });
  await check('Learn: "Jump back in" resumes last route', async () => {
    await go(page, 'learn');
    await page.getByText('Jump back in').waitFor();
  });
  let backup = '';
  await check('Profile: export a backup, erase, import shows a preview, restores, and the restore can be undone', async () => {
    await go(page, 'profile');
    await page.getByTestId('last-backup').filter({ hasText: 'No backup yet.' }).waitFor();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup' }).click()]);
    expect(/controls-academy-backup-\d{4}-\d{2}-\d{2}\.json/.test(dl.suggestedFilename()), 'dated backup file name');
    backup = 'test-results/progress-backup.json';
    await dl.saveAs(backup);
    const file = JSON.parse(readFileSync(backup, 'utf8'));
    expect(file.format === 2 && file.version === 1 && typeof file.xp === 'number' && file.programs && file.dayOne && file.prefs, 'backup holds progress at the top level plus programs, checklist and settings');
    await page.getByTestId('last-backup').filter({ hasText: 'Last backup: today.' }).waitFor();
    await page.getByRole('button', { name: 'Erase everything' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Erase' }).click();
    await page.getByText('Erased.').waitFor();
    await page.getByText('Apprentice').waitFor();
    await page.locator('input[type=file]').setInputFiles(backup);
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('columnheader', { name: 'In the file' }).waitFor();
    await axe(page, 'restore preview');
    await sheet.getByRole('button', { name: 'Restore' }).click();
    await page.getByText('Progress restored.').waitFor();
    await page.locator('main#main').getByText('Panel Rookie').waitFor();
    await page.getByRole('button', { name: 'Undo restore' }).click();
    await page.getByText('Restore undone.', { exact: false }).waitFor();
    await page.locator('main#main').getByText('Apprentice').first().waitFor();
    // Put the progress back for the checks that follow.
    await page.locator('input[type=file]').setInputFiles(backup);
    await page.getByRole('dialog').getByRole('button', { name: 'Restore' }).click();
    await page.locator('main#main').getByText('Panel Rookie').waitFor();
  });
  await check('About: privacy, trademarks, font licenses reachable, sister-app link', async () => {
    await go(page, 'about');
    await page.getByText('Not affiliated with or endorsed by', { exact: false }).first().waitFor();
    await page.locator('main#main').getByText('Practice record — not a qualification or license.', { exact: false }).first().waitFor();
    for (const f of ['fonts/Inter-OFL.txt', 'fonts/Montserrat-OFL.txt']) {
      const r = await page.request.get(URL0 + f);
      expect(r.ok(), `${f} ${r.status()}`);
    }
    expect(await page.getByRole('link', { name: /Sister app/ }).getAttribute('href') === 'https://caylor-made-technologies.github.io/critical-facilities-sim/', 'sibling link');
  });
  await check('Profile: "Show intro again" re-opens onboarding', async () => {
    await go(page, 'profile');
    await page.getByRole('button', { name: 'Show again' }).click();
    await page.getByRole('dialog', { name: 'Welcome to Controls Academy' }).waitFor();
    await page.getByRole('button', { name: 'Skip' }).click();
  });
  await ctx.close();
}

// ---------- K. 3D ----------
await check('3D: opens by default on Simulator, tap a part opens its info sheet, tours, X-ray, explode', async () => {
  const { ctx, page } = await newPage({ prefs: { onboarded: true, quality: 'low' }, motion: 'no-preference', w: 1100, h: 860 });
  await go(page, 'sim');
  const canvas = page.locator('section[aria-label="3D control panel"] canvas');
  await canvas.waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'PLC rack' }).click();
  await page.waitForTimeout(2500);
  const box = await canvas.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.getByRole('dialog').getByText('How to test it').waitFor({ timeout: 8000 });
  const title = await page.getByRole('dialog').locator('h2').textContent();
  console.log('   tapped part:', title);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'X-ray current' }).click();
  await page.getByRole('note', { name: 'Current flow legend' }).waitFor();
  await page.getByRole('button', { name: 'Explode contactor' }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/features-3d.png' });
  await ctx.close();
});
await check('3D: reduced motion and "2D only" open in 2D', async () => {
  const a = await newPage({ prefs: { onboarded: true, quality: 'auto' }, motion: 'reduce' });
  await go(a.page, 'sim');
  await a.page.waitForTimeout(800);
  expect((await a.page.locator('canvas').count()) === 0, 'reduced motion should not load 3D');
  await a.ctx.close();
  const b = await newPage({ prefs: { onboarded: true, quality: '2d' }, motion: 'no-preference' });
  await go(b.page, 'sim');
  await b.page.waitForTimeout(800);
  expect((await b.page.locator('canvas').count()) === 0 && (await b.page.getByRole('button', { name: '3D panel' }).count()) === 0, '2D only hides 3D');
  await b.ctx.close();
});

await check('3D: every machine has a live 3D view; Fault Hunt probes drag onto terminals and read live', async () => {
  const { ctx, page } = await newPage({ prefs: { onboarded: true, quality: 'medium' }, w: 375, h: 812, motion: 'no-preference' });
  for (const id of ['vfd', 'tank', 'datacenter']) {
    await go(page, `sim?m=${id}`);
    await page.waitForSelector('section[aria-label="3D machine view"] canvas', { timeout: 30000 });
  }
  await go(page, 'troubleshoot/tk-wire');
  const c = page.locator('section[aria-label="Multimeter"] canvas');
  await c.waitFor({ timeout: 30000 });
  // Wait until the bench has really drawn (not a fixed pause): the probe can only be picked up once it exists.
  await page.waitForSelector('section[aria-label="Multimeter"] .stage-canvas[data-drawn="true"]', { timeout: 30000 });
  await c.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  const bb = await c.boundingBox();
  const drag = async (fx, fy, tx, ty) => {
    await page.mouse.move(bb.x + fx * bb.width, bb.y + fy * bb.height); await page.mouse.down();
    for (let i = 1; i <= 8; i++) { await page.mouse.move(bb.x + (fx + (tx - fx) * i / 8) * bb.width, bb.y + (fy + (ty - fy) * i / 8) * bb.height); await page.waitForTimeout(30); }
    await page.mouse.up(); await page.waitForTimeout(700);
  };
  const meter = () => page.locator('section[aria-label="Multimeter"] [role=status]').first().textContent();
  await drag(78 / 309, 318 / 503, 85 / 309, 133 / 503); // probe (resting on its post) → 24 VDC supply terminal
  expect((await meter()).includes('24'), `probe on the supply reads 24 V (got ${await meter()})`);
  await drag(85 / 309, 133 / 503, 222 / 309, 133 / 503); // → AI0 loop current, still in volts mode
  expect((await page.locator('[role=alert]').textContent()).includes('4–20 mA loop current'), 'wrong meter mode on a loop point is caught and explained');
  await ctx.close();
});

await check('Wiring trainer: the live diagram draws one line per wire, in its color', async () => {
  const { ctx, page } = await newPage({ prefs: { onboarded: true, quality: '2d' }, w: 375, h: 812 });
  await go(page, 'wiring/three-wire');
  const d = page.getByRole('img', { name: /^Wiring diagram/ });
  expect((await d.getAttribute('aria-label')).includes('no wires yet'), 'empty at first');
  await page.getByRole('button', { name: 'Show me one answer' }).click();
  await page.waitForTimeout(300);
  const n = await page.locator('section[aria-label="Wires"] li').count();
  expect(n > 3 && (await page.locator('svg.wiring-diagram path').count()) === n, `one drawn line per wire (${n})`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 375), 'no sideways scroll');
  await axe(page, 'wiring diagram');
  await ctx.close();
});

await check('Wiring trainer: wire a 3-wire start/stop with the terminal buttons; a missing seal-in is explained; the right answer passes', async () => {
  const { ctx, page } = await newPage({ prefs: { onboarded: true, quality: '2d' }, w: 375, h: 812 });
  await go(page, 'wiring');
  await page.getByRole('link', { name: /3-wire start\/stop/ }).click();
  // A terminal's name gains "(n wires)" once wired, so match the label at the start.
  const term = (l) => page.getByRole('button', { name: new RegExp('^' + l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s*\\(\\d+ wires?\\))?$') });
  const wire = async (a, b) => { await term(a).click(); await term(b).click(); };
  await wire('X1 (hot)', 'Stop 1');
  await wire('Stop 2', 'Start 3');
  await wire('Start 4', 'M coil A1');
  await wire('M coil A2', 'OL 95');
  await wire('OL 96', 'X2 (common)');
  // B-018: double-tapping a wire's remove button removes that one wire, not the next one too.
  const removes = page.getByRole('button', { name: /^Remove wire/ });
  expect((await removes.count()) === 5, 'five wires placed');
  await removes.first().dblclick();
  expect((await removes.count()) === 4, `double-tap removed ${5 - (await removes.count())} wires`);
  await wire('X1 (hot)', 'Stop 1');
  await page.getByRole('button', { name: /Check wiring/ }).click();
  const res = page.getByRole('status', { name: 'Check result' });
  expect((await res.textContent()).includes('No seal-in'), 'missing seal-in explained');
  await wire('Start 3', 'M aux 13');
  await wire('Start 4', 'M aux 14');
  await page.getByRole('button', { name: /Check wiring/ }).click();
  expect((await res.textContent()).includes('It works'), 'correct wiring passes');
  await page.getByRole('button', { name: /Remove wire X1/ }).click();
  expect((await page.getByRole('heading', { name: /Wires \(6\)/ }).count()) === 1, 'remove a wire');
  await ctx.close();
});

await check("What's inside: four exploded views; picking a part explains it (works without 3D)", async () => {
  const { ctx, page } = await newPage({ prefs: { onboarded: true, quality: '2d' }, w: 375, h: 812 });
  await go(page, 'reference/inside');
  expect((await page.locator('a[href*="#/reference/inside/"]').count()) === 4, 'four devices listed');
  await go(page, 'reference/inside/vfd');
  await page.getByRole('button', { name: 'DC bus capacitors' }).click();
  expect((await page.locator('[aria-live="polite"]').filter({ hasText: 'stay charged' }).count()) === 1, 'part explanation shown');
  await ctx.close();
});

// ---------- L. PWA / offline ----------
await check('PWA: manifest + icons served; service worker controls the page; works offline', async () => {
  const { ctx, page } = await newPage();
  for (const f of ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon.svg', 'sw.js']) {
    const r = await page.request.get(URL0 + f);
    expect(r.ok(), `${f} ${r.status()}`);
  }
  const m = await (await page.request.get(URL0 + 'manifest.webmanifest')).json();
  expect(m.display === 'standalone' && m.start_url === '/controls-academy/', 'manifest fields');
  await go(page, 'learn');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  await page.goto(`${URL0}#/lesson/timers`);
  await page.reload();
  await page.waitForSelector('h1:has-text("Timers")', { timeout: 15000 });
  await go(page, 'sim');
  await page.waitForSelector('.rung');
  await ctx.setOffline(false);
  await ctx.close();
});

// ---------- First paint: static shell, route preload, poster stills (B-010) ----------
const HEAD_ROUTES = ['learn', 'skills', 'exam', 'review', 'sim', 'wiring', 'troubleshoot', 'reference', 'profile', 'about'];
await check('Static shell: every top-level heading is in the HTML before any app code runs, and matches the app', async () => {
  // 1) With the app bundle held back, the heading must already be on screen.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  contexts.push(ctx);
  await ctx.addInitScript(() => { localStorage.setItem('ca:prefs', JSON.stringify({ onboarded: true })); sessionStorage.setItem('ca:powered', '1'); });
  await ctx.route(/assets\/.*\.js$/, () => {});
  const page = await ctx.newPage();
  lastPage = page;
  const shell = {};
  for (const r of HEAD_ROUTES) {
    await page.goto('about:blank');
    await page.goto(`${URL0}#/${r}`, { waitUntil: 'commit' });
    await page.waitForSelector('#shell-head h1', { timeout: 10000 });
    shell[r] = await page.evaluate(() => { const h = document.querySelector('#shell-head .page-head'); return { html: h.outerHTML, top: Math.round(h.getBoundingClientRect().top), h1: h.querySelector('h1').textContent }; });
    const preloads = await page.evaluate(() => [...document.querySelectorAll('link[rel=modulepreload]')].map((l) => l.getAttribute('href')));
    expect(preloads.length > 0, `${r}: no route chunks preloaded`);
  }
  await ctx.close();
  // 2) The running app draws the same heading in the same place (ignoring the decorative traces).
  const { ctx: c2, page: p2 } = await newPage({ w: 390, h: 844 });
  for (const r of HEAD_ROUTES) {
    await go(p2, r);
    const app = await p2.evaluate(() => { const h = document.querySelector('main#main .page-head').cloneNode(true); h.querySelector('svg')?.remove(); const live = document.querySelector('main#main .page-head'); return { html: h.outerHTML, top: Math.round(live.getBoundingClientRect().top + window.scrollY) }; });
    expect(app.html === shell[r].html, `${r}: shell heading differs from the app's\n shell: ${shell[r].html}\n app:   ${app.html}`);
    expect(Math.abs(app.top - shell[r].top) <= 1, `${r}: heading moves when the app loads (${shell[r].top} → ${app.top})`);
  }
  await c2.close();
});

await check('Static shell: deeper pages get the header bar only, and a saved light theme applies before paint', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  contexts.push(ctx);
  await ctx.addInitScript(() => { localStorage.setItem('ca:prefs', JSON.stringify({ onboarded: true, theme: 'light' })); });
  await ctx.route(/assets\/.*\.js$/, () => {});
  const page = await ctx.newPage();
  lastPage = page;
  await page.goto(`${URL0}#/lesson/timers`, { waitUntil: 'commit' });
  await page.waitForSelector('#root .app-header');
  expect((await page.locator('#shell-head h1').count()) === 0, 'a lesson has no static heading');
  expect((await page.evaluate(() => document.documentElement.dataset.theme)) === 'light', 'light theme set by the boot script');
  // The theme must be set before <body> starts: on a real network the static header can paint as soon as it arrives.
  const html = await (await page.request.get(URL0)).text();
  expect(html.indexOf('ca:prefs') > 0 && html.indexOf('ca:prefs') < html.indexOf('<body'), 'theme script runs in <head>, before anything paints');
  await ctx.close();
});

await check('Poster stills: a drawing shows while the 3D code is still downloading, then fades out', async () => {
  for (const [route, label] of [['sim', 'Loading 3D panel'], ['sim?m=tank', 'Loading 3D machine'], ['wiring/three-wire', 'Loading 3D board'], ['reference/inside/vfd', 'Loading 3D view'], ['troubleshoot/tk-wire', 'Loading 3D meter']]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce', bypassCSP: true });
    contexts.push(ctx);
    await ctx.addInitScript(() => { localStorage.setItem('ca:prefs', JSON.stringify({ onboarded: true, quality: 'low' })); sessionStorage.setItem('ca:powered', '1'); });
    let release;
    const held = new Promise((r) => { release = r; });
    await ctx.route(/assets\/(Lights|Machine3D|Panel3D|WiringBoard3D|Inside3D|MeterProbes3D)-.*\.js$/, async (r) => { await held; await r.continue(); });
    const page = await ctx.newPage();
    lastPage = page;
    await page.goto(`${URL0}#/${route}`);
    const frame = page.getByRole('status', { name: label });
    await frame.waitFor({ timeout: 20000 });
    expect((await frame.locator('svg.poster polygon').count()) > 3, `${route}: poster has no drawing`);
    expect((await page.locator('canvas').count()) === 0, `${route}: canvas before the 3D code arrived`);
    release();
    await page.waitForSelector('canvas', { timeout: 30000 });
    await page.waitForSelector('.stage-canvas[data-drawn="true"]', { timeout: 30000 });
    await page.waitForSelector('svg.poster[data-fade="out"]', { state: 'attached', timeout: 10000 });
    await ctx.close();
  }
});

// ---------- States: a screen that fails to download, and recovery ----------
await check('Offline notice: when a screen\'s code can\'t download, a friendly message offers a way back (no blank page)', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  contexts.push(ctx);
  await ctx.addInitScript(() => { localStorage.setItem('ca:prefs', JSON.stringify({ onboarded: true })); sessionStorage.setItem('ca:powered', '1'); });
  await ctx.route(/assets\/ReferencePage-.*\.js$/, (r) => r.abort());
  const page = await ctx.newPage(); // no console listener: the browser logs the failed request, which is the point
  lastPage = page;
  await page.goto(`${URL0}#/learn`);
  await page.waitForSelector('main#main h1');
  await ctx.setOffline(true);
  await page.goto(`${URL0}#/reference`);
  const alert = page.getByRole('alert');
  await alert.waitFor({ timeout: 15000 });
  expect((await alert.textContent()).includes("didn't download"), 'explains that the screen did not download');
  expect(await page.getByRole('button', { name: 'Try again' }).isVisible(), 'offers Try again');
  expect(await page.locator('.tabbar a').first().isVisible(), 'navigation still works');
  // Going somewhere else clears the error.
  await page.getByRole('link', { name: 'Go to Learn' }).click();
  await page.waitForSelector('main#main h1:has-text("From zero to panel-ready")');
  expect((await page.getByRole('alert').count()) === 0, 'error cleared after navigating away');
  await ctx.close();
});

await check('Update notice: online, a screen whose file was replaced by a new version asks for a reload instead of blaming the signal', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  contexts.push(ctx);
  await ctx.addInitScript(() => { localStorage.setItem('ca:prefs', JSON.stringify({ onboarded: true })); sessionStorage.setItem('ca:powered', '1'); });
  await ctx.route(/assets\/ReferencePage-.*\.js$/, (r) => r.fulfill({ status: 404, body: '' }));
  const page = await ctx.newPage();
  lastPage = page;
  await page.goto(`${URL0}#/learn`);
  await page.waitForSelector('main#main h1');
  await page.goto(`${URL0}#/reference`);
  const alert = page.getByRole('alert');
  await alert.waitFor({ timeout: 15000 });
  expect((await alert.textContent()).includes('needs a reload'), 'says the screen needs a reload');
  expect(await page.getByRole('button', { name: 'Reload' }).isVisible(), 'offers Reload');
  await ctx.close();
});

await check('States: old or mistyped links and empty filters show a designed message with a way back', async () => {
  const { ctx, page } = await newPage({ w: 390, h: 844 });
  for (const [route, title, back] of [['lesson/no-such-lesson', 'Lesson not found', 'Back to Learn'], ['exam/no-such-exam', 'Exam not found', 'All practice exams'], ['reference/hw/no-such-model', 'Model not found', 'Hardware library'], ['reference/inside/no-such-device', 'Device not found', "What's inside"], ['reference/brand/no-such-brand', 'Guide not found', 'Brand guides'], ['wiring/no-such-exercise', 'Wiring exercise not found', 'All exercises'], ['troubleshoot/no-such-hunt', 'Fault hunt not found', 'All hunts'], ['summary/no-such-track', 'Summary not found', 'All summaries'], ['lesson/%E0%A4%A', 'Lesson not found', 'Back to Learn'], ['reference/hw/constructor', 'Model not found', 'Hardware library']]) {
    await go(page, route);
    expect((await page.locator('main#main h1').textContent()) === title, `${route}: heading "${title}"`);
    expect(await page.getByRole('link', { name: back }).isVisible(), `${route}: link "${back}"`);
  }
  await axe(page, 'not-found state');
  await go(page, 'reference/glossary');
  await page.getByLabel('Filter glossary').fill('zzzzqqq');
  await page.getByText('No terms match').waitFor();
  await axe(page, 'glossary empty state');
  await ctx.close();
});

await check('States: search with no match offers words that work; an empty ladder explains the first step', async () => {
  const { ctx, page } = await newPage({ w: 390, h: 844 });
  await go(page, 'learn');
  await page.getByRole('button', { name: 'Search lessons, glossary and instructions' }).click();
  await page.getByRole('combobox', { name: 'Search' }).fill('zzqxv');
  await page.getByText('No matches for').waitFor();
  expect((await page.locator('#palette-results [role=option]').count()) === 0, 'no options listed');
  await axe(page, 'search no-match');
  await page.getByRole('button', { name: 'timer' }).click();
  await page.locator('#palette-results [role=option]').first().waitFor();
  expect((await page.getByRole('combobox', { name: 'Search' }).inputValue()) === 'timer', 'suggestion fills the search');
  await clean(page);
  const empty = { tags: [], routines: [{ name: 'MainRoutine', rungs: [] }], main: 'MainRoutine' };
  const code = Buffer.from(JSON.stringify(empty)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await go(page, `sim?p=${code}`);
  await page.getByText('No rungs yet').waitFor({ timeout: 15000 });
  await axe(page, 'empty ladder');
  await ctx.close();
});

await check('Saved data: wrong-typed settings and damaged progress fall back to defaults; no screen crashes (B-014)', async () => {
  const { ctx, page } = await newPage({ w: 390, h: 844, prefs: { onboarded: true, theme: 5, skin: 'nope', quality: 7, textScale: 'huge', name: 42, goal: 'x', sound: 'yes' }, progress: { xp: 'lots', lessons: [1, 2], streak: null } });
  for (const r of ['learn', 'lesson/three-wire', 'sim', 'profile', 'review']) {
    await go(page, r);
    expect(!(await page.getByText(/went wrong|Something broke/i).count()), `${r}: error screen with damaged saved data`);
  }
  await ctx.close();
});

await check('Narrow phones: no sideways scroll on any route at 320 px, with the longest allowed name', async () => {
  const routes = Object.values(JSON.parse(readFileSync(new URL('../../src/routes.json', import.meta.url), 'utf8'))).flatMap((r) => r.samples);
  const { ctx, page } = await newPage({ w: 320, h: 640, prefs: { onboarded: true, quality: '2d', name: 'W'.repeat(30) } });
  const wide = [];
  for (const r of routes) {
    await go(page, r);
    if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) wide.push(r);
  }
  expect(!wide.length, `sideways scroll at 320 px: ${wide.join(', ')}`);
  await ctx.close();
});

await check('Motion: with reduced motion, nothing animates (no running CSS animations, transitions or view transitions)', async () => {
  const { ctx, page } = await newPage({ w: 390, h: 844, motion: 'reduce' });
  for (const route of ['learn', 'profile', 'sim', 'troubleshoot', 'reference']) {
    await go(page, route);
    await page.waitForTimeout(400);
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && !(a.timeline && a.timeline.constructor.name === 'ScrollTimeline')).map((a) => `${a.animationName ?? a.transitionProperty ?? 'anim'} on ${(a.effect?.target?.className?.baseVal ?? a.effect?.target?.className ?? '').toString().slice(0, 40)}`));
    expect(running.length === 0, `${route}: running animations ${running.slice(0, 4).join(', ')}`);
  }
  // A machine switch with reduced motion is instant: no view transition runs.
  await go(page, 'sim');
  await page.evaluate(() => { window.__vt = 0; const o = document.startViewTransition?.bind(document); if (o) document.startViewTransition = (cb) => { window.__vt++; return o(cb); }; });
  await page.getByRole('link', { name: /Bag conveyor/ }).click();
  await page.waitForFunction(() => location.hash.includes('m=conveyor'));
  expect((await page.evaluate(() => window.__vt)) === 0, 'no view transition with reduced motion');
  await ctx.close();
});

await check('Simulator: the machine picker is a row of links; the chosen machine is marked and switching loads it', async () => {
  const { ctx, page } = await newPage({ w: 390, h: 844, motion: 'no-preference' });
  await go(page, 'sim?m=tank');
  const nav = page.getByRole('navigation', { name: 'Machine' });
  expect((await nav.getByRole('link').count()) === 8, 'eight machines');
  expect((await nav.locator('[aria-current=page]').textContent()).includes('Tank level'), 'tank marked current');
  const box = await nav.locator('[aria-current=page]').boundingBox();
  expect(box && box.x >= 0 && box.x + box.width <= 390, 'chosen card scrolled into view');
  for (const a of await nav.getByRole('link').all()) { const b = await a.boundingBox(); expect(b.height >= 44, 'card is a 44 px target'); }
  await nav.getByRole('link', { name: /Fan on a VFD/ }).click();
  await page.waitForFunction(() => location.hash.includes('m=vfd'));
  await page.waitForTimeout(600);
  expect((await nav.locator('[aria-current=page]').textContent()).includes('Fan on a VFD'), 'VFD marked current');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'no sideways page scroll');
  await axe(page, 'machine picker');
  await ctx.close();
});

await check('Reference: brands side by side — pick platforms and topics, every cell shows, axe clean, no sideways scroll', async () => {
  const { ctx, page } = await newPage({ w: 375, h: 812 });
  await go(page, 'reference/compare');
  const picker = page.getByRole('region', { name: 'Choose platforms' });
  expect((await page.locator('.compare-cell').count()) === 27, 'three platforms × nine topics by default');
  await picker.getByRole('button', { name: /^MELSEC/ }).click();
  expect((await picker.locator('[aria-pressed=true]').count()) === 3, 'at most three: picking a fourth drops the oldest');
  await page.getByRole('group', { name: 'Topic' }).getByRole('button', { name: 'Timers' }).click();
  expect((await page.locator('.compare-cell').count()) === 3, 'one topic: three cells');
  expect((await page.locator('.compare-cell').filter({ hasText: 'MELSEC' }).count()) === 1, 'MELSEC shown');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 375), 'no sideways scroll');
  await axe(page, 'brands side by side');
  await ctx.close();
});

await check('Reference: a troubleshooting flowchart walks to an answer, steps back and starts over', async () => {
  const { ctx, page } = await newPage({ w: 375, h: 812 });
  await go(page, 'reference/flow');
  await page.getByRole('link', { name: /Motor won't start/ }).click();
  await page.waitForSelector('#flow-ask');
  await page.getByRole('button', { name: 'Got the story, move on' }).click();
  await page.getByRole('button', { name: 'No, it has a starter' }).click();
  await page.getByRole('button', { name: 'All correct' }).click();
  await page.getByRole('button', { name: 'All released and closed' }).click();
  await page.getByRole('button', { name: 'Tripped', exact: true }).click();
  expect((await page.locator('#flow-found').textContent()).includes('overload'), 'reaches the overload answer');
  expect((await page.getByRole('list', { name: 'Your answers so far' }).locator('li').count()) === 5, 'trail shows five answers');
  await axe(page, 'flowchart end');
  await page.getByRole('button', { name: 'Back one step' }).first().click();
  expect((await page.locator('#flow-ask').textContent()).includes('overload relay tripped'), 'back returns to the question');
  await page.getByRole('button', { name: 'Not tripped', exact: true }).click();
  expect((await page.locator('#flow-ask').textContent()).includes('PLC in Run'), 'the other branch continues');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 375), 'no sideways scroll');
  await go(page, 'reference/flow/no-such-flow');
  expect((await page.locator('main#main h1').textContent()) === 'Flowchart not found', 'unknown flowchart shows a not-found page');
  await ctx.close();
});

await check('Reference: cheat sheets filter to one sheet and a day-one checklist remembers ticks and exports', async () => {
  const { ctx, page } = await newPage({ w: 375, h: 812 });
  await go(page, 'reference/cheats');
  const all = await page.locator('.cheat-sheet').count();
  expect(all >= 6, `all sheets shown (${all})`);
  await page.getByRole('group', { name: 'Which sheet' }).getByRole('button', { name: '4–20 mA math' }).click();
  // The chip changes the address; the list follows on the hashchange.
  await page.waitForFunction(() => document.querySelectorAll('.cheat-sheet').length === 1, null, { timeout: 5000 }).catch(() => {});
  expect((await page.locator('.cheat-sheet').count()) === 1, 'one sheet after filtering');
  expect(page.url().includes('cheats?s=analog'), 'the chosen sheet is kept in the address, so a reload keeps it');
  // 4–20 mA calculator: the sheet's own example, 0–150 psi at 50 psi → 9.333 mA.
  await page.getByLabel('Range high').fill('150');
  await page.getByRole('button', { name: 'I have the value' }).click();
  await page.getByLabel('Process value').fill('50');
  await page.getByText('Expected current: 9.333 mA').waitFor();
  await page.getByRole('button', { name: 'I have the mA' }).click();
  await page.getByLabel('Loop current').fill('2');
  await page.getByText('signal a fault', { exact: false }).waitFor();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 375), 'no sideways scroll');
  await axe(page, 'cheat sheets');
  // A search result opens one sheet directly; the Ohm's law calculator works from any two values.
  await go(page, 'reference/cheats?s=ohms');
  expect((await page.locator('.cheat-sheet').count()) === 1, 'deep link shows one sheet');
  await page.getByText('Amps: 0.02 A (20 mA)').waitFor();
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.getByLabel('Volts').fill('480');
  await page.getByLabel('Ohms').fill('0');
  await page.getByText('short circuit', { exact: false }).waitFor();
  await axe(page, 'ohms calculator');
  await page.getByRole('group', { name: 'Which sheet' }).getByRole('button', { name: 'All sheets' }).click();
  await page.waitForFunction((n) => document.querySelectorAll('.cheat-sheet').length === n, all);
  await go(page, 'reference/day-one');
  const first = page.locator('.toggle-box').first();
  await first.check();
  await page.getByRole('status').filter({ hasText: 'of' }).first().waitFor();
  expect((await page.getByText(/^1 of \d+ done$/).count()) === 1, 'count updates');
  await page.reload();
  await page.waitForSelector('main#main h1');
  const kept = await page.locator('.toggle-box').first().evaluate((el) => new Promise((ok) => { const t0 = Date.now(); const f = () => (el.checked || Date.now() - t0 > 5000 ? ok(el.checked) : setTimeout(f, 100)); f(); }));
  expect(kept, 'tick survives a reload');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export as text' }).click()]);
  expect(/day-one-checklist-\d{4}-\d{2}-\d{2}\.txt/.test(dl.suggestedFilename()), 'export downloads a dated text file');
  await axe(page, 'day one');
  await ctx.close();
});

await check('Reference: field devices — grouped list, a device page with its 3D model, axe clean; reduced motion keeps it 2D', async () => {
  const { ctx, page } = await newPage({ prefs: { onboarded: true, quality: 'medium' }, w: 375, h: 812, motion: 'no-preference' });
  await go(page, 'reference/devices');
  expect((await page.locator('a[href*="reference/device/"]').count()) >= 19, 'all devices listed');
  await page.getByRole('link', { name: /Emergency stop/ }).click();
  await page.waitForSelector('section[aria-label$="model"] canvas', { timeout: 30000 });
  expect((await page.getByRole('heading', { name: 'How to test it' }).count()) === 1, 'test section shown');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 375), 'no sideways scroll');
  await axe(page, 'device page');
  await page.getByRole('link', { name: /Next/ }).click();
  await page.waitForSelector('main#main h1:has-text("Contactor")');
  await ctx.close();
  const r = await newPage({ prefs: { onboarded: true, quality: 'auto' }, w: 375, h: 812, motion: 'reduce' });
  await go(r.page, 'reference/device/contactor');
  await r.page.waitForTimeout(800);
  expect((await r.page.locator('canvas').count()) === 0, 'reduced motion does not load 3D');
  expect(await r.page.getByRole('button', { name: 'Show in 3D' }).isVisible(), 'offers 3D on request');
  await r.ctx.close();
});

await browser.close();
const relevant = errors.filter((e) => !/net::ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e));
console.log(`\n${pass} passed, ${fail} failed`);
if (relevant.length) console.log(`Console errors/warnings (${relevant.length}):\n  ${[...new Set(relevant)].slice(0, 20).join('\n  ')}`);
process.exit(fail || relevant.length ? 1 : 0);
