'use client';

interface StatsCardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  color?: string;
}

export default function StatsCard({ title, value, subtitle, color = '#4c6ef5' }: StatsCardProps) {
  return (
    <div className="bg-[#1a2035] rounded-lg border border-gray-800 p-4">
      <div className="text-sm text-gray-400">{title}</div>
      <div className="text-2xl font-bold mt-1" style={{ color }}>{value}</div>
      {subtitle && <div className="text-xs text-gray-500 mt-1">{subtitle}</div>}
    </div>
  );
}
