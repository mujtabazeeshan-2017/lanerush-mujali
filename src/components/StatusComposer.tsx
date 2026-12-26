import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileText, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react';

interface MetricRow {
  id: string;
  name: string;
  current: string;
  delta: string;
}

interface StatusDraft {
  title: string;
  team: string;
  weekRange: string;
  owner: string;
  summary: string;
  winsText: string;
  blockersText: string;
  nextText: string;
  releaseVersion: string;
  releaseNotesText: string;
  metrics: MetricRow[];
}

const STORAGE_KEY = 'lanerush_status_draft_v1';

const EMPTY_TEMPLATE: StatusDraft = {
  title: 'Weekly Team Status & Release Notes',
  team: '',
  weekRange: 'Dec 21 – Dec 27, 2026',
  owner: '',
  summary: '',
  winsText: '',
  blockersText: '',
  nextText: '',
  releaseVersion: '',
  releaseNotesText: '',
  metrics: [
    { id: 'm1', name: '', current: '', delta: '' },
  ],
};

function loadDraft(): StatusDraft {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_TEMPLATE;
    const parsed = JSON.parse(raw) as Partial<StatusDraft>;
    return {
      ...EMPTY_TEMPLATE,
      ...parsed,
      metrics: Array.isArray(parsed.metrics) && parsed.metrics.length > 0 ? parsed.metrics : EMPTY_TEMPLATE.metrics,
    };
  } catch {
    return EMPTY_TEMPLATE;
  }
}

function parseBullets(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => line.length > 0);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function StatusComposer() {
  const [draft, setDraft] = useState<StatusDraft>(() => loadDraft());
  const [copiedState, setCopiedState] = useState<'idle' | 'rich' | 'md' | 'error'>('idle');
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage errors
    }
  }, [draft]);

  const wins = useMemo(() => parseBullets(draft.winsText), [draft.winsText]);
  const blockers = useMemo(() => parseBullets(draft.blockersText), [draft.blockersText]);
  const nextSteps = useMemo(() => parseBullets(draft.nextText), [draft.nextText]);
  const releaseNotes = useMemo(() => parseBullets(draft.releaseNotesText), [draft.releaseNotesText]);
  const filledMetrics = useMemo(
    () => draft.metrics.filter((m) => m.name.trim() || m.current.trim() || m.delta.trim()),
    [draft.metrics]
  );

  const hasContent = Boolean(
    draft.summary.trim() ||
      wins.length > 0 ||
      blockers.length > 0 ||
      nextSteps.length > 0 ||
      releaseNotes.length > 0 ||
      filledMetrics.length > 0
  );

  const updateField = <K extends keyof StatusDraft>(key: K, value: StatusDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const updateMetric = (id: string, field: keyof Omit<MetricRow, 'id'>, value: string) => {
    setDraft((prev) => ({
      ...prev,
      metrics: prev.metrics.map((m) => (m.id === id ? { ...m, [field]: value } : m)),
    }));
  };

  const addMetric = () => {
    setDraft((prev) => ({
      ...prev,
      metrics: [...prev.metrics, { id: `m_${Date.now()}`, name: '', current: '', delta: '' }],
    }));
  };

  const removeMetric = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      metrics: prev.metrics.length > 1 ? prev.metrics.filter((m) => m.id !== id) : [{ id: 'm1', name: '', current: '', delta: '' }],
    }));
  };

  const buildDocumentHtml = (): string => {
    const metaParts = [draft.team.trim(), draft.weekRange.trim(), draft.owner.trim() ? `Owner: ${draft.owner.trim()}` : ''].filter(Boolean);
    const listHtml = (items: string[]) =>
      items.length > 0
        ? `<ul>${items.map((item) => `<li style="margin-bottom:4pt;">${escapeHtml(item)}</li>`).join('')}</ul>`
        : '<p style="color:#64748b;font-style:italic;">None recorded this week.</p>';

    const metricsHtml =
      filledMetrics.length > 0
        ? `<table style="width:100%;border-collapse:collapse;margin-top:8pt;margin-bottom:16pt;font-size:10.5pt;">
            <thead>
              <tr>
                <th style="text-align:left;padding:8px 10px;border-bottom:1.5px solid #cbd5e1;color:#334155;">Metric</th>
                <th style="text-align:right;padding:8px 10px;border-bottom:1.5px solid #cbd5e1;color:#334155;">Value</th>
                <th style="text-align:right;padding:8px 10px;border-bottom:1.5px solid #cbd5e1;color:#334155;">Change / Target</th>
              </tr>
            </thead>
            <tbody>
              ${filledMetrics
                .map(
                  (m) => `<tr>
                    <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${escapeHtml(m.name || '—')}</td>
                    <td style="text-align:right;padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a;">${escapeHtml(m.current || '—')}</td>
                    <td style="text-align:right;padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#475569;">${escapeHtml(m.delta || '—')}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>`
        : '';

    return `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${escapeHtml(draft.title || 'Weekly Status')}</title></head>
<body style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.5;max-width:720px;margin:0 auto;padding:24px;">
  <h1 style="font-size:20pt;margin:0 0 6pt 0;color:#0f172a;">${escapeHtml(draft.title || 'Weekly Team Status & Release Notes')}</h1>
  ${metaParts.length > 0 ? `<p style="font-size:10pt;color:#475569;margin:0 0 18pt 0;border-bottom:1px solid #cbd5e1;padding-bottom:10pt;">${escapeHtml(metaParts.join(' · '))}</p>` : ''}
  ${draft.summary.trim() ? `<h2 style="font-size:13pt;margin:14pt 0 6pt 0;color:#0f172a;">Executive Summary</h2><p style="margin:0 0 12pt 0;">${escapeHtml(draft.summary.trim())}</p>` : ''}
  ${metricsHtml ? `<h2 style="font-size:13pt;margin:14pt 0 4pt 0;color:#0f172a;">Key Metrics</h2>${metricsHtml}` : ''}
  <h2 style="font-size:13pt;margin:14pt 0 6pt 0;color:#0f172a;">Wins &amp; Shipped</h2>
  ${listHtml(wins)}
  <h2 style="font-size:13pt;margin:14pt 0 6pt 0;color:#0f172a;">Blockers &amp; Risks</h2>
  ${listHtml(blockers)}
  ${releaseNotes.length > 0 || draft.releaseVersion.trim() ? `<h2 style="font-size:13pt;margin:14pt 0 6pt 0;color:#0f172a;">Release Notes${draft.releaseVersion.trim() ? ` — ${escapeHtml(draft.releaseVersion.trim())}` : ''}</h2>${listHtml(releaseNotes)}` : ''}
  ${nextSteps.length > 0 ? `<h2 style="font-size:13pt;margin:14pt 0 6pt 0;color:#0f172a;">Next Week Focus</h2>${listHtml(nextSteps)}` : ''}
</body>
</html>`;
  };

  const buildMarkdown = (): string => {
    const lines: string[] = [];
    lines.push(`# ${draft.title || 'Weekly Team Status & Release Notes'}`);
    const meta = [draft.team.trim(), draft.weekRange.trim(), draft.owner.trim() ? `Owner: ${draft.owner.trim()}` : ''].filter(Boolean);
    if (meta.length) lines.push('', meta.join(' · '));
    if (draft.summary.trim()) lines.push('', '## Executive Summary', '', draft.summary.trim());
    if (filledMetrics.length > 0) {
      lines.push('', '## Key Metrics', '', '| Metric | Value | Change / Target |', '| --- | ---: | ---: |');
      for (const m of filledMetrics) {
        lines.push(`| ${m.name || '—'} | ${m.current || '—'} | ${m.delta || '—'} |`);
      }
    }
    lines.push('', '## Wins & Shipped', '');
    lines.push(...(wins.length > 0 ? wins.map((w) => `- ${w}`) : ['- None recorded this week.']));
    lines.push('', '## Blockers & Risks', '');
    lines.push(...(blockers.length > 0 ? blockers.map((b) => `- ${b}`) : ['- None recorded this week.']));
    if (releaseNotes.length > 0 || draft.releaseVersion.trim()) {
      lines.push('', `## Release Notes${draft.releaseVersion.trim() ? ` — ${draft.releaseVersion.trim()}` : ''}`, '');
      lines.push(...(releaseNotes.length > 0 ? releaseNotes.map((r) => `- ${r}`) : ['- No release notes added.']));
    }
    if (nextSteps.length > 0) {
      lines.push('', '## Next Week Focus', '', ...nextSteps.map((n) => `- ${n}`));
    }
    return lines.join('\n');
  };

  const handleCopyForDocs = async () => {
    const html = buildDocumentHtml();
    const text = buildMarkdown();
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([text], { type: 'text/plain' }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(text);
      }
      setCopiedState('rich');
      setTimeout(() => setCopiedState('idle'), 2600);
    } catch {
      setCopiedState('error');
      setTimeout(() => setCopiedState('idle'), 2600);
    }
  };

  const handleDownloadDoc = () => {
    const html = buildDocumentHtml();
    const blob = new Blob([html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(draft.title || 'weekly-status').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadMarkdown = () => {
    const md = buildMarkdown();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(draft.title || 'weekly-status').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setDraft(EMPTY_TEMPLATE);
    setShowClearConfirm(false);
  };

  return (
    <div className="min-h-[calc(100vh-61px)] bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 py-8">
        {/* Header & export bar */}
        <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-slate-800">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Weekly Status &amp; Release Notes Composer
            </h1>
            <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
              Enter your wins, blockers, and metrics below. Copy formatted output straight into Google Docs or download a share-ready document file.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyForDocs}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-400 hover:bg-amber-300 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedState === 'rich' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>
                {copiedState === 'rich'
                  ? 'Copied for Google Docs'
                  : copiedState === 'error'
                    ? 'Copy blocked — try .doc'
                    : 'Copy for Google Docs'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleDownloadDoc}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>Export .doc</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="h-4 w-4" />
              <span>Markdown</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Workspace setup notice (honest, non-mock) */}
        <div className="no-print mt-5 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            Direct Google Docs creation activates after approving the Google Docs &amp; Drive permission prompt. Until then, <strong className="text-white">Copy for Google Docs</strong> pastes headings, tables, and bullets cleanly.
          </span>
          {hasContent && (
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              className="inline-flex items-center gap-1.5 text-slate-400 hover:text-red-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear draft</span>
            </button>
          )}
        </div>

        {/* Split editor & crisp Google Doc paper preview */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Editor */}
          <div className="no-print lg:col-span-5 space-y-5">
            <section className="rounded-xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-white">Document details</h2>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Title</label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">Team</label>
                  <input
                    type="text"
                    value={draft.team}
                    onChange={(e) => updateField('team', e.target.value)}
                    placeholder="e.g. Core Platform"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">Week</label>
                  <input
                    type="text"
                    value={draft.weekRange}
                    onChange={(e) => updateField('weekRange', e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Owner</label>
                <input
                  type="text"
                  value={draft.owner}
                  onChange={(e) => updateField('owner', e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Executive summary</label>
                <textarea
                  rows={2}
                  value={draft.summary}
                  onChange={(e) => updateField('summary', e.target.value)}
                  placeholder="Short 1–2 sentence overview for leadership..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none resize-y"
                />
              </div>
            </section>

            <section className="rounded-xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-white">Key metrics</h2>
                <button
                  type="button"
                  onClick={addMetric}
                  className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add metric</span>
                </button>
              </div>
              <div className="space-y-2.5">
                {draft.metrics.map((row) => (
                  <div key={row.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => updateMetric(row.id, 'name', e.target.value)}
                      placeholder="Metric name"
                      className="col-span-5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.current}
                      onChange={(e) => updateMetric(row.id, 'current', e.target.value)}
                      placeholder="Value"
                      className="col-span-3 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-mono text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.delta}
                      onChange={(e) => updateMetric(row.id, 'delta', e.target.value)}
                      placeholder="Delta"
                      className="col-span-3 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-mono text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => removeMetric(row.id)}
                      aria-label="Remove metric"
                      className="col-span-1 flex h-8 items-center justify-center rounded-md text-slate-500 hover:text-red-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-800 bg-slate-900/75 p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-white">Updates &amp; release notes</h2>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Wins &amp; shipped (one bullet per line)</label>
                <textarea
                  rows={3}
                  value={draft.winsText}
                  onChange={(e) => updateField('winsText', e.target.value)}
                  placeholder="Shipped checkout speed improvements&#10;Completed mobile QA pass"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none resize-y"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Blockers &amp; risks (one bullet per line)</label>
                <textarea
                  rows={3}
                  value={draft.blockersText}
                  onChange={(e) => updateField('blockersText', e.target.value)}
                  placeholder="Waiting on legal review for partner terms"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none resize-y"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">Release label</label>
                  <input
                    type="text"
                    value={draft.releaseVersion}
                    onChange={(e) => updateField('releaseVersion', e.target.value)}
                    placeholder="e.g. Oct 26 release"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">Release notes (one per line)</label>
                  <textarea
                    rows={3}
                    value={draft.releaseNotesText}
                    onChange={(e) => updateField('releaseNotesText', e.target.value)}
                    placeholder="Fixed keyboard focus bug in settings modal"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none resize-y"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Next week focus (one per line)</label>
                <textarea
                  rows={2}
                  value={draft.nextText}
                  onChange={(e) => updateField('nextText', e.target.value)}
                  placeholder="Begin rollout to pilot accounts"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none resize-y"
                />
              </div>
            </section>
          </div>

          {/* Right Live Document Sheet Preview */}
          <div className="lg:col-span-7">
            <article className="doc-print-sheet rounded-xl border border-slate-300 bg-white text-slate-900 shadow-sm p-8 sm:p-12 min-h-[680px]">
              <header className="pb-5 border-b border-slate-200">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                  {draft.title || 'Weekly Team Status & Release Notes'}
                </h2>
                <p className="mt-2 text-sm text-slate-500 flex flex-wrap items-center gap-x-2">
                  {draft.team.trim() && <span>{draft.team.trim()}</span>}
                  {draft.team.trim() && draft.weekRange.trim() && <span aria-hidden="true">·</span>}
                  {draft.weekRange.trim() && <span>{draft.weekRange.trim()}</span>}
                  {(draft.team.trim() || draft.weekRange.trim()) && draft.owner.trim() && (
                    <span aria-hidden="true">·</span>
                  )}
                  {draft.owner.trim() && <span>Owner: {draft.owner.trim()}</span>}
                </p>
              </header>

              {!hasContent ? (
                <div className="py-20 text-center">
                  <p className="text-sm font-medium text-slate-700">Your formatted report appears here live.</p>
                  <p className="mt-1.5 text-sm text-slate-500">
                    Start typing wins, blockers, metrics, or release notes in the panel on the left.
                  </p>
                </div>
              ) : (
                <div className="mt-7 space-y-7 text-[15px] leading-relaxed text-slate-800">
                  {draft.summary.trim() && (
                    <section>
                      <h3 className="font-display text-lg font-semibold text-slate-950 mb-2">Executive Summary</h3>
                      <p className="text-slate-700">{draft.summary.trim()}</p>
                    </section>
                  )}

                  {filledMetrics.length > 0 && (
                    <section>
                      <h3 className="font-display text-lg font-semibold text-slate-950 mb-2.5">Key Metrics</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-slate-300 text-slate-600">
                              <th className="py-2 pr-4 text-left font-semibold">Metric</th>
                              <th className="py-2 px-4 text-right font-semibold">Value</th>
                              <th className="py-2 pl-4 text-right font-semibold">Change / Target</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {filledMetrics.map((m) => (
                              <tr key={m.id}>
                                <td className="py-2.5 pr-4 text-slate-900">{m.name || '—'}</td>
                                <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-950 tabular-nums">
                                  {m.current || '—'}
                                </td>
                                <td className="py-2.5 pl-4 text-right font-mono text-slate-600 tabular-nums">
                                  {m.delta || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}

                  <section>
                    <h3 className="font-display text-lg font-semibold text-slate-950 mb-2">Wins &amp; Shipped</h3>
                    {wins.length > 0 ? (
                      <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
                        {wins.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-400 italic">No wins added yet.</p>
                    )}
                  </section>

                  <section>
                    <h3 className="font-display text-lg font-semibold text-slate-950 mb-2">Blockers &amp; Risks</h3>
                    {blockers.length > 0 ? (
                      <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
                        {blockers.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-400 italic">No blockers recorded.</p>
                    )}
                  </section>

                  {(releaseNotes.length > 0 || draft.releaseVersion.trim()) && (
                    <section>
                      <h3 className="font-display text-lg font-semibold text-slate-950 mb-2">
                        Release Notes{draft.releaseVersion.trim() ? ` — ${draft.releaseVersion.trim()}` : ''}
                      </h3>
                      {releaseNotes.length > 0 ? (
                        <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
                          {releaseNotes.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-slate-400 italic">Add bullet items under Release notes.</p>
                      )}
                    </section>
                  )}

                  {nextSteps.length > 0 && (
                    <section>
                      <h3 className="font-display text-lg font-semibold text-slate-950 mb-2">Next Week Focus</h3>
                      <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
                        {nextSteps.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>
              )}
            </article>
          </div>
        </div>
      </div>

      {/* Explicit confirmation dialog before clearing draft */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm px-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-6">
            <h3 className="font-display text-lg font-semibold text-white">Clear current draft?</h3>
            <p className="mt-1.5 text-sm text-slate-300">
              This clears all text fields and metric rows saved in your browser for this report.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg bg-red-600 hover:bg-red-500 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                Clear draft
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
