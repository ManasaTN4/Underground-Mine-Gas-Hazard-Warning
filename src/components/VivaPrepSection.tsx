import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { VIVA_QUESTIONS, VivaQuestion } from '../data/academicContent';

type VivaFilter = 'All' | VivaQuestion['category'];

export const VivaPrepSection: React.FC = () => {
  const [filter, setFilter] = useState<VivaFilter>('All');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    'vq-1': true,
    'vq-2': true,
  });
  const [selfTestMode, setSelfTestMode] = useState(false);

  const categories: VivaFilter[] = [
    'All',
    'Edge Architecture',
    'Signal & Noise',
    'Decision Logic',
    'Metrics & Safety',
  ];

  const filtered =
    filter === 'All'
      ? VIVA_QUESTIONS
      : VIVA_QUESTIONS.filter((q) => q.category === filter);

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAll = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    VIVA_QUESTIONS.forEach((q) => {
      next[q.id] = expand;
    });
    setOpenIds(next);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Viva Preparation — Underground Mine Gas Hazard Warning
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Targeted defense questions covering edge architecture, signal modeling, IF/THEN safety rules, and evaluation metrics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !selfTestMode;
              setSelfTestMode(next);
              if (next) toggleAll(false);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              selfTestMode
                ? 'border-blue-300 bg-blue-50 text-blue-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Self-Test Mode: {selfTestMode ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => toggleAll(true)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={() => toggleAll(false)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Collapse All
          </button>
        </div>
      </div>

      {/* Category Segmented Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === cat
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Viva Questions Accordion */}
      <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
        {filtered.map((item, idx) => {
          const isOpen = !!openIds[item.id];
          return (
            <div key={item.id} className="p-4 bg-white">
              <button
                type="button"
                onClick={() => toggleItem(item.id)}
                className="w-full flex items-start justify-between gap-4 text-left"
              >
                <div className="space-y-1">
                  <div className="text-xs text-slate-500">
                    Question {idx + 1} · {item.category}
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    {item.question}
                  </div>
                </div>
                <span className="mt-1 text-slate-400 shrink-0">
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>

              {isOpen && (
                <div className="mt-3 pt-3 border-t border-slate-100 space-y-2 text-sm text-slate-700 leading-relaxed">
                  <p>{item.answer}</p>
                  <div className="text-xs font-mono text-blue-800 bg-blue-50/70 border border-blue-200 rounded px-3 py-2">
                    Key Defense Point: {item.keyTakeaway}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
