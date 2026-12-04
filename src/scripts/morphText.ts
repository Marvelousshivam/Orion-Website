/** Respect reduced motion by default. */
const prefersReduced =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** MorphText: only the characters that changed animate (old one leaves up + blurs, new one rises in). */
export function setMorph(el: HTMLElement, text: string, reduced = prefersReduced) {
  const prev = el.dataset.v;
  if (prev === text) return;
  el.dataset.v = text;
  const chars = Array.from(text);
  if (prev === undefined || reduced) {
    el.innerHTML = '';
    chars.forEach((ch) => {
      const slot = document.createElement('span');
      slot.className = 'morph-ch';
      const i = document.createElement('i');
      i.textContent = ch;
      slot.appendChild(i);
      el.appendChild(slot);
    });
    return;
  }
  const slots = Array.from(el.children) as HTMLElement[];
  while (slots.length < chars.length) {
    const slot = document.createElement('span');
    slot.className = 'morph-ch';
    el.appendChild(slot);
    slots.push(slot);
  }
  while (slots.length > chars.length) slots.pop()!.remove();
  chars.forEach((ch, idx) => {
    const slot = slots[idx];
    const cur = slot.querySelector<HTMLElement>('i:not(.out)');
    if (cur && cur.textContent === ch) return;
    if (cur) {
      cur.classList.remove('in');
      cur.classList.add('out');
      window.setTimeout(() => cur.remove(), 540);
    }
    const n = document.createElement('i');
    n.className = 'in';
    n.style.animationDelay = `${idx * 40}ms`;
    n.textContent = ch;
    slot.appendChild(n);
  });
}

