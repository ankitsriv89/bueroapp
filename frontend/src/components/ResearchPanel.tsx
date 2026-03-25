'use client';

interface ResearchResult {
  status: string;
  person_name: string;
  person_id?: string;
  articles_found: number;
  articles_scraped: number;
  articles_processed: number;
  persons_found: number;
  relationships_found: number;
  allegations_found: number;
  steps: { step: string; detail: string }[];
  profile?: {
    primary_person?: {
      name?: string;
      cadre?: string;
      current_designation?: string;
      current_department?: string;
      state?: string;
      bio?: string;
      batch_year?: number;
    };
    postings?: {
      designation?: string;
      department?: string;
      location?: string;
      state?: string;
      start_year?: number;
      end_year?: number;
    }[];
    related_persons?: {
      name?: string;
      cadre?: string;
      designation?: string;
      relationship_to_primary?: string;
      relationship_description?: string;
    }[];
    allegations?: {
      type?: string;
      status?: string;
      description?: string;
      year?: number;
    }[];
  };
}

const CADRE_BADGES: Record<string, string> = {
  IAS: 'bg-blue-500/20 text-blue-400',
  IPS: 'bg-red-500/20 text-red-400',
  IRS: 'bg-green-500/20 text-green-400',
  Judge: 'bg-orange-500/20 text-orange-400',
  Politician: 'bg-purple-500/20 text-purple-400',
};

const STATUS_ICONS: Record<string, string> = {
  alleged: 'bg-yellow-500/20 text-yellow-400',
  fir_filed: 'bg-orange-500/20 text-orange-400',
  chargesheeted: 'bg-red-500/20 text-red-400',
  convicted: 'bg-red-600/30 text-red-300',
  acquitted: 'bg-green-500/20 text-green-400',
};

export default function ResearchPanel({
  researching,
  result,
  onViewPerson,
  onDismiss,
}: {
  researching: boolean;
  result: ResearchResult | null;
  onViewPerson: (personId: string) => void;
  onDismiss: () => void;
}) {
  if (researching) {
    return (
      <div className="bg-[#1a2035] border border-primary-500/30 rounded-lg p-6 mb-6">
        <div className="flex items-center gap-3">
          <div className="relative">
            <svg className="animate-spin h-8 w-8 text-primary-500" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          </div>
          <div>
            <h3 className="text-white font-semibold">AI Research in Progress</h3>
            <p className="text-gray-400 text-sm mt-1">
              Searching the web, scraping articles, extracting entities...
            </p>
            <p className="text-gray-500 text-xs mt-1">
              This may take 30-60 seconds depending on results.
            </p>
          </div>
        </div>

        {/* Animated steps */}
        <div className="mt-4 space-y-2">
          {['Searching web...', 'Scraping articles...', 'AI extracting entities...', 'Synthesizing profile...'].map((step, i) => (
            <div key={i} className="flex items-center gap-2 text-sm text-gray-500">
              <div className={`w-2 h-2 rounded-full ${i === 0 ? 'bg-primary-500 animate-pulse' : 'bg-gray-700'}`} />
              {step}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!result) return null;

  const isSuccess = result.status === 'completed';
  const profile = result.profile;
  const primary = profile?.primary_person;

  return (
    <div className={`border rounded-lg p-6 mb-6 ${
      isSuccess
        ? 'bg-[#1a2035] border-green-500/30'
        : 'bg-[#1a2035] border-yellow-500/30'
    }`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-white font-semibold text-lg">
            Research: {result.person_name}
          </h3>
          <p className={`text-sm mt-1 ${isSuccess ? 'text-green-400' : 'text-yellow-400'}`}>
            {isSuccess ? 'Research complete' : `Status: ${result.status.replace(/_/g, ' ')}`}
          </p>
        </div>
        <button
          onClick={onDismiss}
          className="text-gray-500 hover:text-gray-300 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Steps log */}
      <div className="flex flex-wrap gap-3 mb-4 text-xs">
        <span className="px-2 py-1 rounded bg-blue-500/10 text-blue-400">
          {result.articles_found} found
        </span>
        <span className="px-2 py-1 rounded bg-purple-500/10 text-purple-400">
          {result.articles_scraped} scraped
        </span>
        <span className="px-2 py-1 rounded bg-green-500/10 text-green-400">
          {result.articles_processed} processed
        </span>
        <span className="px-2 py-1 rounded bg-orange-500/10 text-orange-400">
          {result.persons_found} persons
        </span>
        <span className="px-2 py-1 rounded bg-red-500/10 text-red-400">
          {result.relationships_found} connections
        </span>
        <span className="px-2 py-1 rounded bg-yellow-500/10 text-yellow-400">
          {result.allegations_found} allegations
        </span>
      </div>

      {/* Profile card */}
      {isSuccess && primary && (
        <div className="space-y-4">
          {/* Person info */}
          <div className="bg-[#0d1117] rounded-lg p-4">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="text-white font-bold text-xl">{primary.name}</h4>
                {primary.cadre && (
                  <span className={`text-xs px-2 py-0.5 rounded mt-1 inline-block ${CADRE_BADGES[primary.cadre] || 'bg-gray-500/20 text-gray-400'}`}>
                    {primary.cadre} {primary.batch_year ? `(${primary.batch_year} batch)` : ''}
                  </span>
                )}
                {primary.current_designation && (
                  <p className="text-gray-300 mt-2">{primary.current_designation}</p>
                )}
                {primary.current_department && (
                  <p className="text-gray-400 text-sm">{primary.current_department}</p>
                )}
                {primary.state && (
                  <p className="text-gray-500 text-sm">{primary.state}</p>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <span className="px-3 py-1.5 bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs rounded text-center">
                  Preview only — not saved
                </span>
              </div>
            </div>
            {primary.bio && (
              <p className="text-gray-400 text-sm mt-3 leading-relaxed border-t border-gray-800 pt-3">
                {primary.bio}
              </p>
            )}
          </div>

          {/* Postings timeline */}
          {profile?.postings && profile.postings.length > 0 && (
            <div>
              <h5 className="text-gray-300 font-semibold text-sm mb-2">Career / Postings</h5>
              <div className="space-y-1">
                {profile.postings.map((posting, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm bg-[#0d1117] rounded px-3 py-2">
                    <span className="text-gray-500 text-xs min-w-[80px]">
                      {posting.start_year || '?'} - {posting.end_year || 'present'}
                    </span>
                    <span className="text-gray-300">{posting.designation}</span>
                    {posting.department && (
                      <span className="text-gray-500">@ {posting.department}</span>
                    )}
                    {posting.location && (
                      <span className="text-gray-600">({posting.location})</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Related persons */}
          {profile?.related_persons && profile.related_persons.length > 0 && (
            <div>
              <h5 className="text-gray-300 font-semibold text-sm mb-2">Connected Persons</h5>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {profile.related_persons.map((rp, i) => (
                  <div key={i} className="bg-[#0d1117] rounded p-3 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-white font-medium">{rp.name}</span>
                      {rp.cadre && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded ${CADRE_BADGES[rp.cadre] || 'bg-gray-500/20 text-gray-400'}`}>
                          {rp.cadre}
                        </span>
                      )}
                    </div>
                    {rp.designation && (
                      <p className="text-gray-400 text-xs mt-1">{rp.designation}</p>
                    )}
                    {rp.relationship_to_primary && (
                      <p className="text-primary-400 text-xs mt-1">
                        {rp.relationship_to_primary.replace(/_/g, ' ')}
                      </p>
                    )}
                    {rp.relationship_description && (
                      <p className="text-gray-500 text-xs mt-1">{rp.relationship_description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Allegations */}
          {profile?.allegations && profile.allegations.length > 0 && (
            <div>
              <h5 className="text-gray-300 font-semibold text-sm mb-2">Allegations</h5>
              <div className="space-y-2">
                {profile.allegations.map((alleg, i) => (
                  <div key={i} className="bg-[#0d1117] rounded p-3 text-sm">
                    <div className="flex items-center gap-2">
                      {alleg.type && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-red-500/10 text-red-400">
                          {alleg.type.replace(/_/g, ' ')}
                        </span>
                      )}
                      {alleg.status && (
                        <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_ICONS[alleg.status] || 'bg-gray-500/20 text-gray-400'}`}>
                          {alleg.status.replace(/_/g, ' ')}
                        </span>
                      )}
                      {alleg.year && (
                        <span className="text-xs text-gray-500">{alleg.year}</span>
                      )}
                    </div>
                    {alleg.description && (
                      <p className="text-gray-400 text-xs mt-2 leading-relaxed">{alleg.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Non-success message */}
      {!isSuccess && result.steps.length > 0 && (
        <div className="text-sm text-gray-400">
          {result.steps[result.steps.length - 1]?.detail}
        </div>
      )}
    </div>
  );
}
