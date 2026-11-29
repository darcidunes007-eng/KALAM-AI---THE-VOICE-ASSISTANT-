import { useState } from 'react';
import { Check, Copy, ExternalLink, Pencil, Save } from 'lucide-react';
import type {
  ComplaintDraftCard,
  OfficialWebsiteCard,
  ProblemDescriptionCard,
} from '../core/problemAnalyzer';
import { isSafeHttpUrl, validateComplaintDraft } from '../core/problemAnalyzer';

export function OfficialWebsiteCards({ cards }: { cards: OfficialWebsiteCard[] }) {
  if (!cards || cards.length === 0) return null;

  return (
    <div className="mt-4 space-y-3">
      <h4 className="text-xs font-semibold tracking-wider text-[#E8C975]">
        Verified Official Websites & Sources
      </h4>
      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map((card, idx) => (
          <div
            key={`${card.url}-${idx}`}
            className="rounded-xl border border-white/10 bg-[#0B0C10] p-4 transition-colors hover:border-[#D4AF37]/40"
          >
            <div className="text-xs text-[#A7A298]">
              <span>{card.department}</span>
              <span aria-hidden="true"> · </span>
              <span>{card.verificationStatus}</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-[#F5F0E6]">{card.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#A7A298]">{card.description}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2.5 text-xs">
              <a
                href={card.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-sky-400 underline decoration-sky-400/50 underline-offset-2 hover:text-sky-300"
              >
                <span className="truncate max-w-[210px]">{card.domain || card.url}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
              <span className="font-mono-tabular text-[11px] text-[#8E897E]">
                {card.sourceDate}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface ProblemCardProps {
  initialCard: ProblemDescriptionCard;
  onSaveDraft?: (card: ProblemDescriptionCard) => Promise<void>;
  canSave?: boolean;
}

export function ProblemDescriptionEditorCard({
  initialCard,
  onSaveDraft,
  canSave = false,
}: ProblemCardProps) {
  const [card, setCard] = useState<ProblemDescriptionCard>(initialCard);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const fields: Array<{ key: keyof ProblemDescriptionCard; label: string }> = [
    { key: 'problem', label: 'PROBLEM' },
    { key: 'what', label: 'WHAT' },
    { key: 'where', label: 'WHERE' },
    { key: 'when', label: 'WHEN' },
    { key: 'department', label: 'DEPARTMENT' },
    { key: 'currentStatus', label: 'CURRENT STATUS' },
    { key: 'missingInformation', label: 'MISSING INFORMATION' },
    { key: 'nextStep', label: 'NEXT STEP' },
  ];

  const handleSave = async () => {
    if (!onSaveDraft) return;
    setSaving(true);
    try {
      await onSaveDraft(card);
      setSaved(true);
      setEditing(false);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-[#D4AF37]/30 bg-[#0D0E12] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <h4 className="text-sm font-semibold text-[#F2D785]">
            Structured Problem Understanding
          </h4>
          <p className="text-xs text-[#A7A298]">
            Review or edit any field before saving or using this summary.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-[#F5F0E6] hover:border-[#D4AF37]"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{editing ? 'Done Editing' : 'Edit'}</span>
          </button>
          {canSave && onSaveDraft && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#060608] hover:bg-[#E8C975] disabled:opacity-60"
            >
              {saved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
              <span>{saved ? 'Saved' : saving ? 'Saving...' : 'Save Draft'}</span>
            </button>
          )}
        </div>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {fields.map(({ key, label }) => (
          <div key={key} className="rounded-lg bg-[#08090C] p-3">
            <dt className="text-[11px] font-semibold tracking-wider text-[#D4AF37]">
              {label}
            </dt>
            <dd className="mt-1 text-xs text-[#E8E2D5]">
              {editing ? (
                <input
                  type="text"
                  value={card[key]}
                  aria-label={label}
                  onChange={(e) => setCard((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="w-full rounded border border-white/15 bg-[#0D0E12] px-2 py-1 text-xs text-[#F5F0E6] focus:border-[#D4AF37]"
                />
              ) : (
                card[key]
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

interface ComplaintCardProps {
  initialCard: ComplaintDraftCard;
  onSaveDraft?: (card: ComplaintDraftCard) => Promise<void>;
  canSave?: boolean;
}

export function ComplaintPreviewEditorCard({
  initialCard,
  onSaveDraft,
  canSave = false,
}: ComplaintCardProps) {
  const [draft, setDraft] = useState<ComplaintDraftCard>(initialCard);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const handleCopy = async () => {
    const errs = validateComplaintDraft(draft);
    if (errs.length > 0) {
      setValidationErrors(errs);
      return;
    }
    setValidationErrors([]);
    const formatted = [
      `COMPLAINT TITLE: ${draft.title}`,
      `PROBLEM DESCRIPTION: ${draft.description}`,
      `LOCATION: ${draft.location}`,
      `DATE OR TIME PERIOD: ${draft.datePeriod}`,
      `RESPONSIBLE AUTHORITY: ${draft.responsibleAuthority}`,
      `SUGGESTED ACTION: ${draft.suggestedAction}`,
      `OFFICIAL SUBMISSION WEBSITE: ${draft.officialWebsite}`,
    ].join('\n');
    await navigator.clipboard.writeText(formatted);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSave = async () => {
    if (!onSaveDraft) return;
    const errs = validateComplaintDraft(draft);
    if (errs.length > 0) {
      setValidationErrors(errs);
      return;
    }
    setValidationErrors([]);
    setSaving(true);
    try {
      await onSaveDraft(draft);
      setSaved(true);
      setEditing(false);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-[#E8C975]/35 bg-[#11100C] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <h4 className="text-sm font-semibold text-[#F2D785]">
            Citizen Complaint Draft Preview
          </h4>
          <p className="text-xs text-[#A7A298]">
            KALAM AI never submits complaints automatically. Review, edit, and submit only on the official portal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-[#F5F0E6] hover:border-[#D4AF37]"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{editing ? 'Preview Draft' : 'Edit Complaint'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 px-3 py-1.5 text-xs font-medium text-[#F2D785] hover:bg-[#1C180E]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Text'}</span>
          </button>
          {canSave && onSaveDraft && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#060608] hover:bg-[#E8C975] disabled:opacity-60"
            >
              {saved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
              <span>{saved ? 'Saved' : saving ? 'Saving...' : 'Save Draft'}</span>
            </button>
          )}
        </div>
      </div>

      {validationErrors.length > 0 && (
        <div role="alert" className="mt-3 rounded-lg border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
          {validationErrors.map((err, i) => (
            <p key={i}>{err}</p>
          ))}
        </div>
      )}

      <div className="mt-4 space-y-3 text-xs">
        <div>
          <p className="font-semibold tracking-wider text-[#D4AF37]">COMPLAINT TITLE</p>
          {editing ? (
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
              className="mt-1 w-full rounded border border-white/15 bg-[#08090C] px-2.5 py-1.5 text-xs text-[#F5F0E6]"
            />
          ) : (
            <p className="mt-1 text-sm font-medium text-[#F5F0E6]">{draft.title}</p>
          )}
        </div>

        <div>
          <p className="font-semibold tracking-wider text-[#D4AF37]">PROBLEM DESCRIPTION</p>
          {editing ? (
            <textarea
              rows={3}
              value={draft.description}
              onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
              className="mt-1 w-full rounded border border-white/15 bg-[#08090C] px-2.5 py-1.5 text-xs text-[#F5F0E6]"
            />
          ) : (
            <p className="mt-1 leading-relaxed text-[#D8D3C8]">{draft.description}</p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="font-semibold tracking-wider text-[#D4AF37]">LOCATION</p>
            {editing ? (
              <input
                type="text"
                value={draft.location}
                onChange={(e) => setDraft((p) => ({ ...p, location: e.target.value }))}
                className="mt-1 w-full rounded border border-white/15 bg-[#08090C] px-2.5 py-1.5 text-xs text-[#F5F0E6]"
              />
            ) : (
              <p className="mt-1 text-[#D8D3C8]">{draft.location}</p>
            )}
          </div>

          <div>
            <p className="font-semibold tracking-wider text-[#D4AF37]">DATE OR TIME PERIOD</p>
            {editing ? (
              <input
                type="text"
                value={draft.datePeriod}
                onChange={(e) => setDraft((p) => ({ ...p, datePeriod: e.target.value }))}
                className="mt-1 w-full rounded border border-white/15 bg-[#08090C] px-2.5 py-1.5 text-xs text-[#F5F0E6]"
              />
            ) : (
              <p className="mt-1 text-[#D8D3C8]">{draft.datePeriod}</p>
            )}
          </div>

          <div>
            <p className="font-semibold tracking-wider text-[#D4AF37]">RESPONSIBLE AUTHORITY</p>
            {editing ? (
              <input
                type="text"
                value={draft.responsibleAuthority}
                onChange={(e) => setDraft((p) => ({ ...p, responsibleAuthority: e.target.value }))}
                className="mt-1 w-full rounded border border-white/15 bg-[#08090C] px-2.5 py-1.5 text-xs text-[#F5F0E6]"
              />
            ) : (
              <p className="mt-1 text-[#D8D3C8]">{draft.responsibleAuthority}</p>
            )}
          </div>

          <div>
            <p className="font-semibold tracking-wider text-[#D4AF37]">SUGGESTED ACTION</p>
            {editing ? (
              <input
                type="text"
                value={draft.suggestedAction}
                onChange={(e) => setDraft((p) => ({ ...p, suggestedAction: e.target.value }))}
                className="mt-1 w-full rounded border border-white/15 bg-[#08090C] px-2.5 py-1.5 text-xs text-[#F5F0E6]"
              />
            ) : (
              <p className="mt-1 text-[#D8D3C8]">{draft.suggestedAction}</p>
            )}
          </div>
        </div>

        <div className="border-t border-white/10 pt-3">
          <p className="font-semibold tracking-wider text-[#D4AF37]">OFFICIAL SUBMISSION WEBSITE</p>
          {isSafeHttpUrl(draft.officialWebsite) ? (
            <a
              href={draft.officialWebsite}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1.5 font-medium text-sky-400 underline hover:text-sky-300"
            >
              <span>{draft.officialWebsite}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : (
            <p className="mt-1 text-[#A7A298]">Please verify the official local portal URL before submitting.</p>
          )}
        </div>
      </div>
    </div>
  );
}
