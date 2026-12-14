import { useEffect, useState } from 'react';
import { freshnessAlerts, monthOf, weekdayKo } from '@nengbu/core';
import { useAppState, useToday } from './store';
import { FavoritesView } from './components/FavoritesView';
import { FridgeView } from './components/FridgeView';
import { PlanView } from './components/PlanView';
import { SeasonView } from './components/SeasonView';
import { SettingsView } from './components/SettingsView';
import { RecipeSheet } from './components/RecipeSheet';
import type { Dispatch } from './components/types';

type Tab = 'fridge' | 'plan' | 'again' | 'season' | 'settings';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'fridge', label: '냉장고' },
  { id: 'plan', label: '식단' },
  { id: 'again', label: '또 먹기' },
  { id: 'season', label: '제철·장보기' },
  { id: 'settings', label: '설정' },
];

export function App() {
  const today = useToday();
  const { state, ready, dispatch } = useAppState(today);
  const [tab, setTab] = useState<Tab>(() => (localStorage.getItem('nengbu/tab') as Tab) || 'fridge');
  const [toast, setToast] = useState<string | null>(null);
  const [recipeId, setRecipeId] = useState<string | null>(null);

  useEffect(() => localStorage.setItem('nengbu/tab', tab), [tab]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const alerts = freshnessAlerts(state.inventory, today, state.settings.thresholds);
  const oldCount = alerts.filter((a) => a.freshness.status === 'old').length;
  const shoppingCount = state.shopping.filter((s) => !s.done).length;

  const props = { state, today, dispatch: dispatch as Dispatch, notify: setToast, goTo: setTab, showRecipe: setRecipeId };

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>냉장고를 부탁해</h1>
          <p className="today">
            {Number(today.slice(5, 7))}월 {Number(today.slice(8))}일 {weekdayKo(today)}요일
          </p>
        </div>
        {alerts.length > 0 && (
          <button className="alert-pill" onClick={() => setTab('fridge')}>
            {oldCount > 0 ? `오래된 재료 ${oldCount}` : `곧 오래될 재료 ${alerts.length}`}
          </button>
        )}
      </header>

      <main>
        {!ready ? null : tab === 'fridge' ? (
          <FridgeView {...props} />
        ) : tab === 'plan' ? (
          <PlanView {...props} />
        ) : tab === 'again' ? (
          <FavoritesView {...props} />
        ) : tab === 'season' ? (
          <SeasonView {...props} month={monthOf(today)} />
        ) : (
          <SettingsView {...props} />
        )}
      </main>

      {recipeId && (
        <RecipeSheet
          recipeId={recipeId}
          state={state}
          dispatch={dispatch as Dispatch}
          notify={setToast}
          onClose={() => setRecipeId(null)}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}

      <nav className="tabs" aria-label="화면">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'on' : ''}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            {t.label}
            {t.id === 'fridge' && oldCount > 0 && <span className="dot warn">{oldCount}</span>}
            {t.id === 'season' && shoppingCount > 0 && <span className="dot">{shoppingCount}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}
