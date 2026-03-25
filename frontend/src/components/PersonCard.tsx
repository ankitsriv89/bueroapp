'use client';

interface Person {
  id: string;
  name: string;
  cadre?: string;
  current_designation?: string;
  current_department?: string;
  state?: string;
}

const CADRE_BADGES: Record<string, string> = {
  IAS: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  IPS: 'bg-red-500/20 text-red-400 border-red-500/30',
  IRS: 'bg-green-500/20 text-green-400 border-green-500/30',
  Judge: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  Politician: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
};

export default function PersonCard({
  person,
  onClick,
}: {
  person: Person;
  onClick?: () => void;
}) {
  const badgeClass = CADRE_BADGES[person.cadre || ''] || 'bg-gray-500/20 text-gray-400 border-gray-500/30';

  return (
    <div
      onClick={onClick}
      className="bg-[#1a2035] rounded-lg border border-gray-800 p-4 cursor-pointer hover:border-primary-500/50 transition-colors"
    >
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-semibold text-white">{person.name}</h3>
          {person.current_designation && (
            <p className="text-sm text-gray-400 mt-1">{person.current_designation}</p>
          )}
          {person.current_department && (
            <p className="text-xs text-gray-500">{person.current_department}</p>
          )}
        </div>
        {person.cadre && (
          <span className={`text-xs px-2 py-0.5 rounded border ${badgeClass}`}>
            {person.cadre}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between mt-2">
        {person.state && (
          <span className="text-xs text-gray-500">{person.state}</span>
        )}
        <a
          href={`/person/${person.id}`}
          onClick={(e) => e.stopPropagation()}
          className="text-xs text-primary-400 hover:underline"
        >
          View Profile
        </a>
      </div>
    </div>
  );
}
