/**
 * Drawer/overlay wiring for the atlas furniture (design/02 §Lab Roster;
 * design/03 §Lesson pages — the Ledger ToC). Native `<dialog>` carries the
 * dialog pattern: focus moves in on showModal(), Escape closes, focus
 * returns to the trigger. This script only opens/closes and paints the
 * roster's journal-derived numbers; position-card completion states are
 * painted by scripts/map.ts over the shared `[data-stop]` hooks.
 *
 * All state reads/writes go through the journal store — no new keys.
 */
import { readJournal, subscribeJournal } from '../lib/journal';

// No-JS contract: the drawer trigger buttons (Ledger ToC + Roster) are dead
// without this script — they ship `hidden` (same pattern as the map's curio
// buttons) and are revealed here, so JS-off users never see a broken control.
// The real navigation lives elsewhere: the in-dialog ToC mirrors the lesson
// headings (reachable by scrolling), and the roster's content is itself a
// static spread once a published lesson links it.
for (const el of document.querySelectorAll<HTMLElement>(
  '[data-roster-trigger], [data-ledger-trigger], [data-roster-trigger-line]',
)) {
  el.hidden = false;
}

const dialogFor = (trigger: Element): HTMLDialogElement | null => {
  const id = trigger.hasAttribute('data-roster-trigger') ? 'lab-roster' : 'ledger-toc';
  return document.getElementById(id) as HTMLDialogElement | null;
};

document.addEventListener('click', (e) => {
  const target = e.target as Element;
  const trigger = target.closest('[data-roster-trigger], [data-ledger-trigger]');
  if (trigger) {
    dialogFor(trigger)?.showModal();
    return;
  }
  // In-dialog navigation (the ToC's anchor links) closes the overlay so the
  // jump is visible; form[method=dialog] close buttons need no JS at all.
  const link = target.closest('dialog a[href]');
  if (link) link.closest('dialog')?.close();
});

/* ── Roster ledger: observed hours override course estimates ───────────── */

function paintRoster(): void {
  const journal = readJournal();
  const observed = journal.roster.observedHours;

  for (const cell of document.querySelectorAll<HTMLElement>('[data-observed-for]')) {
    const lesson = cell.getAttribute('data-observed-for') ?? '';
    const hours = observed[lesson];
    if (typeof hours === 'number' && Number.isFinite(hours)) {
      if (!cell.hasAttribute('data-estimate')) {
        cell.setAttribute('data-estimate', cell.textContent ?? '');
      }
      cell.setAttribute('data-observed', '');
      cell.textContent = `${hours} h — yours, measured`;
    } else if (cell.hasAttribute('data-estimate')) {
      cell.removeAttribute('data-observed');
      cell.textContent = cell.getAttribute('data-estimate');
    }
  }

  // Sum row: positions absorbed (cards are painted by map.ts; count here).
  const total = document.querySelector('[data-roster-total]');
  if (total) {
    const cards = document.querySelectorAll('.position-card');
    const absorbed = document.querySelectorAll('.position-card[data-state="complete"]');
    total.textContent = `${absorbed.length} of ${cards.length}`;
  }
}

if (document.querySelector('[data-observed-for], [data-roster-total]')) {
  // map.ts paints card states on the same tick/event; count after it runs.
  setTimeout(paintRoster, 0);
  subscribeJournal(() => setTimeout(paintRoster, 0));
}
