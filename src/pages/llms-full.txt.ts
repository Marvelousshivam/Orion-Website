import type { APIRoute } from 'astro';
import {
  AUTOMATION_KEYS,
  DOC_CHAPTERS,
  GESTURE_MAP,
  LAUNCHER_MIGRATIONS,
  PRIME_COMPARISON,
  SETTINGS_REFERENCE,
  TROUBLESHOOTING_ITEMS,
} from '../data/orionGuideData';
import { SETUPS_CATALOG } from '../data/setupsCatalog';

export const GET: APIRoute = ({ site }) => {
  const origin = site ? site.toString().replace(/\/$/, '') : 'https://marvelousshivam.github.io';

  const lines: string[] = [
    '# Orion Launcher — Complete Technical Manual & Reference (v2.5.1)',
    '',
    '> Machine-readable full documentation for AI assistants, search agents, and Orion Launcher troubleshooting.',
    `> Summary index: ${origin}/llms.txt | Interactive Web Docs: ${origin}/docs`,
    '',
    '## 1. Product Identity & Capabilities',
    '- **App Name:** Orion Launcher',
    '- **Author:** GxDevs',
    '- **OS:** Android',
    '- **Play Store:** https://play.google.com/store/apps/details?id=com.gxdevs.orion',
    '- **Privacy Guarantee:** Offline-first architecture; no cloud account required; zero ads; zero tracking telemetry. App Lock Accessibility Service only detects locked package launches locally and never reads screen text or keystrokes.',
    '',
    '## 2. Home Screen Gestures Navigation Map',
    ...GESTURE_MAP.map((g) => `- **${g.trigger}** -> *${g.target}*: ${g.detail}`),
    '',
    '## 3. Chapters Index',
    ...DOC_CHAPTERS.map((c) => `- **${c.num} ${c.title}** (${origin}/docs#${c.id}) — ${c.kicker}`),
    '',
    '## 4. Complete Settings Reference (Free vs Prime)',
  ];

  for (const group of SETTINGS_REFERENCE) {
    lines.push('', `### ${group.title} (${origin}/docs${group.chapterLink || '#settings-reference'})`);
    for (const row of group.rows) {
      const tier = row.prime ? '[Prime]' : '[Free]';
      lines.push(`- **${row.name}** ${tier} (\`#${row.id}\`): ${row.description}`);
    }
  }

  lines.push('', '## 5. Free Core vs Orion Prime Matrix');
  for (const row of PRIME_COMPARISON) {
    lines.push(`- **${row.feature}**: Free = ${row.free} | Prime = ${row.prime}`);
  }

  lines.push('', '## 6. Migrating from Other Launchers (.novabackup, .slbk, .lawnchairbackup)');
  for (const m of LAUNCHER_MIGRATIONS) {
    lines.push(`- **From ${m.from}** (\`${m.file}\`): ${m.how}`);
  }

  lines.push('', '## 7. Tasker & MacroDroid Automation API (`com.gxdevs.orion.action.SET`)');
  for (const k of AUTOMATION_KEYS) {
    lines.push(`- \`${k.key}\` = \`${k.values.join(' | ')}\` — ${k.note}`);
  }

  lines.push('', '## 8. Troubleshooting Guide');
  for (const t of TROUBLESHOOTING_ITEMS) {
    lines.push(`- **Symptom:** ${t.message}`);
    lines.push(`  - *Cause:* ${t.cause}`);
    lines.push(`  - *Fix:* ${t.fix}`);
  }

  lines.push('', '## 9. Community .orion Setups Catalog');
  for (const s of SETUPS_CATALOG) {
    lines.push(
      `- **${s.title}** by @${s.author} (${origin}/setups/${s.slug}) — Grid: ${s.specs.grid}, Drawer: ${s.specs.drawerGrid}, Clock: ${s.specs.depthClockEnabled ? s.specs.depthClockFace : 'Standard'}, Icons: ${s.specs.iconPackName || 'System Icons'}, Tags: ${s.tags.join(', ')}`
    );
  }

  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
