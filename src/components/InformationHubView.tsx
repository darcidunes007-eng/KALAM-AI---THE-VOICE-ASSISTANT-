import { useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import type { ApiSetuIntegrationItem, VerifiedPortalDirectoryItem } from '../../server/apiSetu';

interface HubUpdate {
  title: string;
  description: string;
  date: string;
  organisation: string;
  region: 'India' | 'Tamil Nadu';
  category: string;
  url: string;
  domain: string;
}

interface HubResponse {
  configured: boolean;
  retrievedAt: string;
  updates: HubUpdate[];
  portals: VerifiedPortalDirectoryItem[];
  apiSetu: {
    configured: boolean;
    platformUrl: string;
    summary: string;
    integrations: ApiSetuIntegrationItem[];
  };
  notice?: string;
}

export function InformationHubView({ languageCode }: { languageCode: string }) {
  const [region, setRegion] = useState<'all' | 'india' | 'tn'>('all');
  const [data, setData] = useState<HubResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHub = async (targetRegion: 'all' | 'india' | 'tn', forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/hub/updates?region=${encodeURIComponent(targetRegion)}&lang=${encodeURIComponent(languageCode)}${forceRefresh ? '&refresh=1' : ''}`
      );
      if (!res.ok) throw new Error('Unable to load Information Hub.');
      const json = (await res.json()) as HubResponse;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error loading Information Hub.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHub(region);
  }, [region, languageCode]);

  const filteredPortals = (data?.portals ?? []).filter((p) => {
    if (region === 'tn') return p.region === 'Tamil Nadu';
    if (region === 'india') return p.region === 'India';
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-[#E8C975]">
            Public Information Hub
          </p>
          <h1 className="mt-1 text-3xl font-semibold text-[#F5F0E6]">
            Verified Portals & Public Updates
          </h1>
          <p className="mt-1 text-sm text-[#A7A298]">
            Browse official India-wide and Tamil Nadu citizen portals without exposing personal account information.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0D0E12] p-1">
            <button
              type="button"
              onClick={() => setRegion('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                region === 'all' ? 'bg-[#D4AF37]/20 text-[#F2D785]' : 'text-[#A7A298]'
              }`}
            >
              All Regions
            </button>
            <button
              type="button"
              onClick={() => setRegion('india')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                region === 'india' ? 'bg-[#D4AF37]/20 text-[#F2D785]' : 'text-[#A7A298]'
              }`}
            >
              India-Wide
            </button>
            <button
              type="button"
              onClick={() => setRegion('tn')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                region === 'tn' ? 'bg-[#D4AF37]/20 text-[#F2D785]' : 'text-[#A7A298]'
              }`}
            >
              Tamil Nadu
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadHub(region, true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0D0E12] px-3 py-2 text-xs font-medium text-[#E8E2D5] hover:border-[#D4AF37] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {data?.retrievedAt && (
        <p className="font-mono-tabular text-xs text-[#8E897E]">
          Retrieved: {new Date(data.retrievedAt).toLocaleString()}
        </p>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/40 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {data?.notice && (
        <div className="rounded-xl border border-[#D4AF37]/30 bg-[#14110A] p-4 text-xs leading-relaxed text-[#E8C975]">
          {data.notice}
        </div>
      )}

      {/* Grounded Public Announcements */}
      <section aria-label="Verified Public Updates">
        <h2 className="text-xl font-semibold text-[#F5F0E6]">
          Grounded Announcements & Opportunities
        </h2>
        {loading ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-32 animate-pulse rounded-2xl border border-white/10 bg-[#0D0E12]" />
            ))}
          </div>
        ) : data && data.updates.length > 0 ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {data.updates.map((u, idx) => (
              <article key={`${u.url}-${idx}`} className="kalam-glass-subtle rounded-2xl p-5">
                <div className="text-xs text-[#A7A298]">
                  <span>{u.region}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{u.category}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono-tabular">{u.date}</span>
                </div>
                <h3 className="mt-2 text-base font-semibold text-[#F5F0E6]">{u.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#C7C1B5]">{u.description}</p>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/8 pt-3 text-xs">
                  <span className="text-[#A7A298]">{u.organisation}</span>
                  <a
                    href={u.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-sky-400 underline hover:text-sky-300"
                  >
                    <span>{u.domain}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-white/10 bg-[#0D0E12] p-6 text-sm text-[#A7A298]">
            Live search updates are currently unavailable or returned no verified .gov.in announcements for this filter. Use the verified official portal directory below directly.
          </div>
        )}
      </section>

      {/* Official Government Portal Directory */}
      <section aria-label="Official Government Portals">
        <h2 className="text-xl font-semibold text-[#F5F0E6]">Official Government Portal Directory</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPortals.map((portal) => (
            <div key={portal.url} className="kalam-glass-subtle flex flex-col justify-between rounded-2xl p-5">
              <div>
                <div className="text-xs text-[#A7A298]">
                  <span>{portal.region}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{portal.category}</span>
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-[#F5F0E6]">{portal.title}</h3>
                <p className="mt-1 text-xs text-[#E8C975]">{portal.department}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#C7C1B5]">{portal.description}</p>
              </div>
              <div className="mt-4 border-t border-white/8 pt-3">
                <a
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 underline hover:text-sky-300"
                >
                  <span>{portal.domain}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* API Setu Integration Status */}
      {data?.apiSetu && (
        <section aria-label="API Setu Integration Matrix" className="kalam-glass rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
            <div>
              <h2 className="text-xl font-semibold text-[#F5F0E6]">
                Government API Setu Integration Status
              </h2>
              <p className="mt-1 text-xs text-[#C7C1B5]">{data.apiSetu.summary}</p>
            </div>
            <a
              href={data.apiSetu.platformUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 underline hover:text-sky-300"
            >
              <span>apisetu.gov.in</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {data.apiSetu.integrations.map((item) => (
              <div key={item.id} className="rounded-xl border border-white/10 bg-[#08090C] p-4">
                <div className="text-xs text-[#E8C975]">
                  <span>{item.category}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{item.statusLabel}</span>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-[#F5F0E6]">{item.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#A7A298]">{item.description}</p>
                <p className="mt-2 text-[11px] text-[#8E897E]">{item.configurationNote}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
