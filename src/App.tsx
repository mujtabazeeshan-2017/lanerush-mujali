/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import HighwayGame from './components/HighwayGame';
import StatusComposer from './components/StatusComposer';

type ActiveView = 'game' | 'composer';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('game');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="h-[61px] flex items-center justify-between gap-8 px-4 sm:px-6 border-b border-slate-800/90 bg-slate-950 shrink-0">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('game')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          LaneRush
        </button>

        {/* Zone 2: Clean single-line text navigation */}
        <nav className="flex items-center gap-6 text-sm font-medium">
          <button
            type="button"
            onClick={() => setActiveView('game')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'game'
                ? 'border-amber-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-100'
            }`}
          >
            Highway Game
          </button>
          <button
            type="button"
            onClick={() => setActiveView('composer')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'composer'
                ? 'border-amber-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-100'
            }`}
          >
            Status Composer
          </button>
        </nav>

        {/* Zone 3: Single contextual primary action */}
        <button
          type="button"
          onClick={() => setActiveView(activeView === 'game' ? 'composer' : 'game')}
          className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {activeView === 'game' ? 'Open Composer' : 'Back to Game'}
        </button>
      </header>

      <main className="flex-1">
        {activeView === 'game' ? <HighwayGame /> : <StatusComposer />}
      </main>
    </div>
  );
}
