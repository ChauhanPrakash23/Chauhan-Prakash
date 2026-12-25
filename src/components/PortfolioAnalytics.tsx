import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useReducedMotion } from 'motion/react';
import {
  DEFAULT_PROJECT_CATEGORIES,
  type PortfolioData,
} from '../types/portfolio';
import type { ThemeMode } from './CustomizeDrawer';

interface PortfolioAnalyticsProps {
  portfolio: PortfolioData;
  theme: ThemeMode;
  accentColor: string;
}

interface CategoryDatum {
  name: string;
  count: number;
  share: number;
  projects: string[];
  color: string;
}

interface LanguageDatum {
  name: string;
  count: number;
  share: number;
  projects: string[];
}

const LANGUAGE_FALLBACK_RULES: { label: string; pattern: RegExp }[] = [
  { label: 'TypeScript', pattern: /\btypescript\b|\btsx\b/i },
  { label: 'JavaScript', pattern: /\bjavascript\b|\bjsx\b|\bwebmidi\b|\bwebaudio\b/i },
  { label: 'React', pattern: /\breact\b/i },
  { label: 'Next.js', pattern: /\bnext\.?js\b/i },
  { label: 'Node.js', pattern: /\bnode\.?js\b|\bexpress\b/i },
  { label: 'Python', pattern: /\bpython\b|\bdjango\b|\bfastapi\b/i },
  { label: 'SQL', pattern: /\bsql\b|\bpostgres(?:ql)?\b|\bmysql\b|\bsqlite\b/i },
  { label: 'Tailwind CSS', pattern: /\btailwind\b/i },
  { label: 'HTML/CSS', pattern: /\bhtml\b|\bcss\b|\bsvg\b|\btokens?\b|\bresponsive\b/i },
  { label: 'WebMIDI', pattern: /\bwebmidi\b|\bsysex\b/i },
  { label: 'Go', pattern: /\bgolang\b/i },
  { label: 'Java', pattern: /\bjava\b|\bspring\b/i },
  { label: 'Rust', pattern: /\brust\b|\bwasm\b/i },
  { label: 'PHP', pattern: /\bphp\b|\blaravel\b/i },
  { label: 'C++', pattern: /\bc\+\+\b/i },
];

function extractProjectLanguages(project: PortfolioData['projects'][number]): string[] {
  if (Array.isArray(project.languages) && project.languages.length > 0) {
    const seen = new Set<string>();
    const cleaned: string[] = [];
    for (const raw of project.languages) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        cleaned.push(trimmed);
      }
    }
    if (cleaned.length > 0) return cleaned;
  }

  const haystack = [
    project.title,
    project.subtitle,
    project.summary,
    project.challenge,
    project.approach,
    project.outcome,
    ...(project.deliverables ?? []),
  ].join(' ');

  return LANGUAGE_FALLBACK_RULES.filter((rule) => rule.pattern.test(haystack)).map(
    (rule) => rule.label
  );
}

export const PortfolioAnalytics: React.FC<PortfolioAnalyticsProps> = ({
  portfolio,
  theme,
  accentColor,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isDark = theme === 'dark';

  const palette = useMemo(
    () => [
      accentColor,
      isDark ? '#38BDF8' : '#0284C7',
      isDark ? '#818CF8' : '#4F46E5',
      isDark ? '#34D399' : '#059669',
    ],
    [accentColor, isDark]
  );

  const categoryData = useMemo<CategoryDatum[]>(() => {
    const total = portfolio.projects.length || 1;
    const baseCategories =
      portfolio.projectCategories && portfolio.projectCategories.length > 0
        ? portfolio.projectCategories
        : [...DEFAULT_PROJECT_CATEGORIES];
    const orderedCategories: string[] = [];
    const seen = new Set<string>();
    for (const cat of baseCategories) {
      const trimmed = cat.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        orderedCategories.push(trimmed);
      }
    }
    for (const project of portfolio.projects) {
      const cat = project.category.trim();
      if (cat && !seen.has(cat)) {
        seen.add(cat);
        orderedCategories.push(cat);
      }
    }

    const grouped = new Map<string, string[]>();
    for (const cat of orderedCategories) {
      grouped.set(cat, []);
    }
    for (const project of portfolio.projects) {
      const cat = project.category.trim() || orderedCategories[0] || 'General';
      const list = grouped.get(cat) ?? [];
      list.push(project.title);
      grouped.set(cat, list);
    }

    return orderedCategories
      .map((cat, index) => {
        const projects = grouped.get(cat) ?? [];
        return {
          name: cat,
          count: projects.length,
          share: Math.round((projects.length / total) * 100),
          projects,
          color: palette[index % palette.length],
        };
      })
      .filter((item) => item.count > 0);
  }, [portfolio.projects, portfolio.projectCategories, palette]);

  const languageData = useMemo<LanguageDatum[]>(() => {
    const total = portfolio.projects.length || 1;
    const buckets = new Map<string, { label: string; projects: string[] }>();

    for (const project of portfolio.projects) {
      const langs = extractProjectLanguages(project);
      for (const lang of langs) {
        const key = lang.toLowerCase();
        const existing = buckets.get(key);
        if (existing) {
          if (!existing.projects.includes(project.title)) {
            existing.projects.push(project.title);
          }
        } else {
          buckets.set(key, {
            label: lang,
            projects: [project.title],
          });
        }
      }
    }

    return Array.from(buckets.values())
      .map((entry) => ({
        name: entry.label,
        count: entry.projects.length,
        share: Math.round((entry.projects.length / total) * 100),
        projects: entry.projects,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 8);
  }, [portfolio.projects]);

  const axisTextColor = isDark ? '#A1A1AA' : '#52525B';
  const gridStroke = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(17,18,20,0.08)';
  const totalProjects = portfolio.projects.length;
  const chartHeight = Math.max(210, Math.min(280, languageData.length * 36 + 24));

  return (
    <div className="pt-14 mt-16 border-t border-zinc-200 dark:border-zinc-800 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Portfolio Analytics
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111214] dark:text-zinc-100 [text-wrap:balance]">
            Distribution across disciplines &amp; project languages.
          </h3>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
          {totalProjects} {totalProjects === 1 ? 'project' : 'projects'} ·{' '}
          {languageData.length}{' '}
          {languageData.length === 1 ? 'language' : 'languages'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chart 1: Project Distribution by Category */}
        <div className="lg:col-span-5 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-[#FAFAFA]/90 dark:bg-[#0D0E12]/90 p-6 flex flex-col justify-between gap-6">
          <div className="space-y-1">
            <h4 className="font-display text-base font-semibold text-[#111214] dark:text-zinc-100">
              Projects by Category
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Share of shipped work across focus areas
            </p>
          </div>

          {categoryData.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-xs text-zinc-500 dark:text-zinc-400">
              Add a project to view category distribution.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-6 h-[210px] min-w-0">
                <ResponsiveContainer width="100%" height={210}>
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={3}
                      stroke={isDark ? '#0D0E12' : '#FAFAFA'}
                      strokeWidth={2}
                      isAnimationActive={!prefersReducedMotion}
                    >
                      {categoryData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) {
                          return null;
                        }
                        const datum = payload[0].payload as CategoryDatum;
                        return (
                          <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#121317] px-3.5 py-2.5 shadow-lg text-xs space-y-1 max-w-[220px]">
                            <div className="font-semibold text-[#111214] dark:text-zinc-100">
                              {datum.name}
                            </div>
                            <div className="font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                              {datum.count}{' '}
                              {datum.count === 1 ? 'project' : 'projects'} (
                              {datum.share}%)
                            </div>
                            <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                              {datum.projects.join(', ')}
                            </div>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="sm:col-span-6 space-y-3">
                {categoryData.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-zinc-700 dark:text-zinc-300 truncate">
                        {item.name}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100 font-medium shrink-0">
                      {item.count}{' '}
                      <span className="text-zinc-400 dark:text-zinc-500">
                        ({item.share}%)
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Chart 2: Tech Stack & Craft Depth (Project Programming Languages) */}
        <div className="lg:col-span-7 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-[#FAFAFA]/90 dark:bg-[#0D0E12]/90 p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h4 className="font-display text-base font-semibold text-[#111214] dark:text-zinc-100">
                Tech Stack &amp; Craft Depth
              </h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Programming languages &amp; core frameworks used across projects
              </p>
            </div>
          </div>

          {languageData.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-xs text-zinc-500 dark:text-zinc-400">
              Add programming languages to your projects to view language depth.
            </div>
          ) : (
            <div className="space-y-4">
              <div style={{ height: chartHeight }} className="w-full min-w-0">
                <ResponsiveContainer width="100%" height={chartHeight}>
                  <BarChart
                    data={languageData}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid
                      horizontal={false}
                      strokeDasharray="3 3"
                      stroke={gridStroke}
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      domain={[0, Math.max(totalProjects, 1)]}
                      tick={{ fill: axisTextColor, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={118}
                      tick={{ fill: axisTextColor, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{
                        fill: isDark
                          ? 'rgba(255,255,255,0.04)'
                          : 'rgba(17,18,20,0.04)',
                      }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) {
                          return null;
                        }
                        const datum = payload[0].payload as LanguageDatum;
                        return (
                          <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#121317] px-3.5 py-2.5 shadow-lg text-xs space-y-1 max-w-[260px]">
                            <div className="font-semibold text-[#111214] dark:text-zinc-100">
                              {datum.name}
                            </div>
                            <div className="font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                              Used in {datum.count}{' '}
                              {datum.count === 1 ? 'project' : 'projects'} (
                              {datum.share}%)
                            </div>
                            {datum.projects.length > 0 && (
                              <div className="text-xs text-zinc-500 dark:text-zinc-400 leading-snug">
                                {datum.projects.join(', ')}
                              </div>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="count"
                      radius={[0, 6, 6, 0]}
                      barSize={18}
                      isAnimationActive={!prefersReducedMotion}
                    >
                      {languageData.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={idx === 0 ? accentColor : palette[idx % palette.length]}
                          fillOpacity={idx === 0 ? 1 : 0.85}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 pt-3 border-t border-zinc-200/80 dark:border-zinc-800/80">
                {languageData.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 text-xs min-w-0"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{
                          backgroundColor:
                            idx === 0 ? accentColor : palette[idx % palette.length],
                        }}
                      />
                      <span className="text-zinc-700 dark:text-zinc-300 truncate">
                        {item.name}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                      {item.count}/{totalProjects}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
