/**
 * Flash-sale countdowns.
 *
 * The source hard-coded `new Date('2026-06-30T23:59:59')` into the homepage
 * and, once that moment passed, rendered `00 : 00 : 00 : 00` and left the sale
 * banner up — advertising a countdown that had already run out. The shop page
 * was worse: its digits ("27 : 14 : 38 : 42") were typed into the markup and
 * never moved at all.
 *
 * Two rules here:
 *   1. The deadline comes from an attribute, so it is set in one data file
 *      rather than buried in a script.
 *   2. **An elapsed deadline hides the thing, rather than showing zeros.** A
 *      shop owner who forgets to update the date gets no sale banner, not a
 *      broken promise. This is the whole point of the module.
 */

const pad = (n: number) => String(n).padStart(2, '0');

interface CountdownTarget {
  /** Element carrying the deadline, and the thing hidden when it passes. */
  timer: HTMLElement;
  deadline: number;
  /** Hidden alongside the timer — the section that only exists for the sale. */
  root: HTMLElement | null;
  units: {
    days: HTMLElement | null;
    hours: HTMLElement | null;
    minutes: HTMLElement | null;
    seconds: HTMLElement | null;
  };
}

function collect(): CountdownTarget[] {
  const targets: CountdownTarget[] = [];

  for (const timer of document.querySelectorAll<HTMLElement>('[data-countdown-until], [data-ends-at]')) {
    const raw = timer.dataset.countdownUntil ?? timer.dataset.endsAt ?? '';
    const deadline = new Date(raw).getTime();
    if (!Number.isFinite(deadline)) continue;

    // Two markup conventions are supported: the homepage's element ids, and
    // `data-countdown="days"` scoped to the timer. Both resolve to the same
    // four slots.
    const scoped = (name: string) => timer.querySelector<HTMLElement>(`[data-countdown="${name}"]`);

    targets.push({
      timer,
      deadline,
      root: timer.closest<HTMLElement>('[data-countdown-root]'),
      units: {
        days: scoped('days') ?? document.getElementById('cd-days'),
        hours: scoped('hours') ?? document.getElementById('cd-hours'),
        minutes: scoped('minutes') ?? document.getElementById('cd-mins'),
        seconds: scoped('seconds') ?? document.getElementById('cd-secs'),
      },
    });
  }

  return targets;
}

export function initCountdown(): void {
  const targets = collect().filter((t) => t.units.days);
  if (targets.length === 0) return;

  let interval = 0;

  const expire = (target: CountdownTarget) => {
    // Hide the element that carries the deadline. When that element IS the
    // banner (the shop's sale strip), the whole strip goes; when it is a timer
    // inside a section (the homepage), the section goes too.
    target.timer.hidden = true;
    if (target.root) target.root.hidden = true;
    target.root?.setAttribute('data-countdown-expired', 'true');
  };

  const tick = () => {
    let live = 0;

    for (const target of targets) {
      const remaining = target.deadline - Date.now();
      if (remaining <= 0) {
        expire(target);
        continue;
      }
      live += 1;
      target.units.days!.textContent = pad(Math.floor(remaining / 86400000));
      if (target.units.hours) target.units.hours.textContent = pad(Math.floor((remaining % 86400000) / 3600000));
      if (target.units.minutes) target.units.minutes.textContent = pad(Math.floor((remaining % 3600000) / 60000));
      if (target.units.seconds) target.units.seconds.textContent = pad(Math.floor((remaining % 60000) / 1000));
    }

    // Nothing left to count: stop the interval rather than run it forever.
    if (live === 0) window.clearInterval(interval);
  };

  tick();
  interval = window.setInterval(tick, 1000);
}
