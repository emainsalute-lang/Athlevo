import type { Match } from './domain';
import type { SportStatistic } from './sport-statistics';

export function statisticSummary(matches: Match[], metric: SportStatistic): number | null {
  const values = matches.flatMap(match => (match.playerStats || []).filter(row => row.played).flatMap(row => row.stats[metric.id] === undefined ? [] : [row.stats[metric.id]]));
  if (!values.length) return null;
  if (metric.aggregation === 'average') return values.reduce((a,b) => a+b,0)/values.length;
  if (metric.aggregation === 'best') return metric.unit === 'kg' || metric.id === 'mark' ? Math.max(...values) : Math.min(...values);
  return values.reduce((a,b) => a+b,0);
}
