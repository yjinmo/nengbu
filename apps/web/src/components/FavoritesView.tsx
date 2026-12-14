import { useState } from 'react';
import { allRecipes, recipeById, weekdayKo, type Favorite, type Recipe } from '@nengbu/core';
import { Ellipsis, CalendarCheck, CalendarClock, CalendarDays, CalendarPlus, CalendarX, Check, NotebookPen, Pencil, Repeat, Trash2 } from 'lucide-react';
import { Ic } from './icons';
import { ActionSheet } from './ActionSheet';
import { eulReul, formatDate, type ViewProps } from './types';

export function FavoritesView({ state, today, dispatch, notify, goTo, showRecipe }: ViewProps) {
  if (state.favorites.length === 0) {
    return (
      <div className="empty">
        <p>또 먹기한 메뉴가 아직 없어요.</p>
        <p className="hint">식단에서 맛있었던 끼니의 "또 먹기"를 누르면 메모와 함께 여기에 모여요.</p>
        <button className="primary" onClick={() => goTo('plan')}>
          <Ic as={CalendarDays} size={18} />
          식단 보러 가기
        </button>
      </div>
    );
  }

  const recipes = allRecipes(state);
  const inThisWeek = (id: string) =>
    !!state.plan?.days.some((d) => d.date > today && d.meals.some((m) => m.recipeId === id));

  return (
    <div className="stack">
      <div>
        <h2 className="icon-head">
          <Ic as={Repeat} size={20} />
          또 먹기 {state.favorites.length}가지
        </h2>
        <p className="hint">맛있었던 메뉴를 모아 뒀어요. 이번 주 식단에 다시 넣거나 메모를 고칠 수 있어요.</p>
      </div>
      <ul className="favs">
        {state.favorites.map((f) => (
          <FavoriteCard
            recipes={recipes}
            key={f.recipeId}
            fav={f}
            planned={inThisWeek(f.recipeId)}
            inNextWeek={state.nextWeek.includes(f.recipeId)}
            onOpen={() => showRecipe(f.recipeId)}
            onThisWeek={() => {
              const name = recipeById(recipes, f.recipeId)?.name ?? '';
              const before = countAgain(state, f.recipeId);
              const next = dispatch({ type: 'againThisWeek', recipeId: f.recipeId });
              if (countAgain(next, f.recipeId) > before) {
                const day = next.plan!.days.find((d) => d.meals.some((m) => m.again && m.recipeId === f.recipeId && d.date > today))!;
                const slot = day.meals.find((m) => m.again && m.recipeId === f.recipeId)!.slot;
                notify(`${formatDate(day.date)} ${weekdayKo(day.date)}요일 ${slot}에 ${eulReul(name)} 넣었어요.`);
              } else {
                notify('이번 주 식단에 더 넣을 자리가 없어요.');
              }
            }}
            onNextWeek={() => {
              const name = recipeById(recipes, f.recipeId)?.name ?? '';
              if (state.nextWeek.includes(f.recipeId)) {
                dispatch({ type: 'removeNextWeek', recipeId: f.recipeId });
                notify(`${eulReul(name)} 다음 주 목록에서 뺐어요.`);
              } else {
                dispatch({ type: 'againNextWeek', recipeId: f.recipeId });
                notify(`${eulReul(name)} 다음 주 식단에 넣을게요.`);
              }
            }}
            onSaveMemo={(memo) => {
              dispatch({ type: 'updateFavoriteMemo', recipeId: f.recipeId, memo });
              notify('메모를 저장했어요.');
            }}
            onRemove={() => {
              const name = recipeById(recipes, f.recipeId)?.name ?? '';
              dispatch({ type: 'removeFavorite', recipeId: f.recipeId });
              notify(`${eulReul(name)} 또 먹기 목록에서 지웠어요.`);
            }}
          />
        ))}
      </ul>
    </div>
  );
}

function countAgain(state: ViewProps['state'], id: string) {
  return state.plan ? state.plan.days.flatMap((d) => d.meals).filter((m) => m.again && m.recipeId === id).length : 0;
}

function FavoriteCard({
  recipes,
  fav,
  planned,
  inNextWeek,
  onOpen,
  onThisWeek,
  onNextWeek,
  onSaveMemo,
  onRemove,
}: {
  recipes: Recipe[];
  fav: Favorite;
  planned: boolean;
  inNextWeek: boolean;
  onOpen: () => void;
  onThisWeek: () => void;
  onNextWeek: () => void;
  onSaveMemo: (memo: string) => void;
  onRemove: () => void;
}) {
  const recipe = recipeById(recipes, fav.recipeId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(fav.memo);
  const [more, setMore] = useState(false);
  if (!recipe) return null;

  return (
    <li className="fav panel">
      <div className="fav-head">
        <button className="link" onClick={onOpen}>
          {recipe.name}
        </button>
        <span className="meta">
          {fav.count}번 · 마지막 {formatDate(fav.lastAt)}
        </span>
      </div>
      <div className="fav-tags">
        {planned && (
          <span className="tag">
            <Ic as={CalendarCheck} size={12} />
            이번 주 식단에 있어요
          </span>
        )}
        {inNextWeek && (
          <span className="tag again">
            <Ic as={CalendarClock} size={12} />
            다음 주에 넣을 예정
          </span>
        )}
      </div>

      {editing ? (
        <div className="memo-edit">
          <textarea
            className="memo-input"
            rows={3}
            value={draft}
            autoFocus
            placeholder="메모 (예: 고추장 조금 덜, 양배추 듬뿍)"
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="row-end">
            <button
              className="mini"
              onClick={() => {
                setDraft(fav.memo);
                setEditing(false);
              }}
            >
              취소
            </button>
            <button
              className="mini have"
              onClick={() => {
                onSaveMemo(draft);
                setEditing(false);
              }}
            >
              <Ic as={Check} size={14} />
              메모 저장
            </button>
          </div>
        </div>
      ) : (
        <p className={`memo ${fav.memo ? '' : 'none'}`}>
          <Ic as={NotebookPen} size={15} /> {fav.memo || '메모 없음'}
        </p>
      )}

      <div className="fav-actions">
        <button className="secondary" onClick={onThisWeek}>
          <Ic as={CalendarPlus} />
          이번 주에 넣기
        </button>
        <button className="ghost more-btn" onClick={() => setMore(true)} aria-label={`${recipe.name} 더보기`}>
          <Ic as={Ellipsis} size={20} style={{ margin: 0 }} />
        </button>
      </div>
      {more && (
        <ActionSheet
          title={recipe.name}
          onClose={() => setMore(false)}
          actions={[
            {
              icon: inNextWeek ? CalendarX : CalendarClock,
              label: inNextWeek ? '다음 주 넣기 취소' : '다음 주에 넣기',
              onSelect: onNextWeek,
            },
            {
              icon: Pencil,
              label: fav.memo ? '메모 고치기' : '메모 남기기',
              onSelect: () => {
                setDraft(fav.memo);
                setEditing(true);
              },
            },
            { icon: Trash2, label: '또 먹기에서 지우기', tone: 'danger', onSelect: onRemove },
          ]}
        />
      )}
    </li>
  );
}
