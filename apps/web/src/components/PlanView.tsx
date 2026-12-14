import {
  buildPantry,
  isSeasonal,
  monthOf,
  recipeById,
  RECIPES,
  shoppingFromPlan,
  weekdayKo,
  type PlannedMeal,
} from '@nengbu/core';
import { useMemo } from 'react';
import { NeedActions } from './NeedActions';
import { formatDate, type ViewProps } from './types';

export function PlanView({ state, today, dispatch, notify, goTo, showRecipe }: ViewProps) {
  const plan = state.plan;
  const pantry = useMemo(() => buildPantry(state.inventory), [state.inventory]);
  const toBuy = shoppingFromPlan(plan, RECIPES, today);

  if (!plan || plan.days.every((d) => d.meals.length === 0)) {
    const names = state.inventory.map((i) => i.name);
    return (
      <div className="empty">
        <p>아직 짤 수 있는 식단이 없어요.</p>
        <p className="hint">
          {names.length === 0
            ? '냉장고에 재료를 넣으면 일주일 식단이 바로 만들어져요.'
            : `넣은 재료(${names.join(', ')})로 만들 수 있는 메뉴를 찾지 못했어요. 양파, 달걀, 김치, 돼지고기처럼 요리에 쓰는 재료를 더 넣어 보세요.`}
        </p>
        <button className="primary" onClick={() => goTo('fridge')}>
          재료 넣으러 가기
        </button>
      </div>
    );
  }

  const first = plan.days[0]!.date;
  const last = plan.days[plan.days.length - 1]!.date;

  const addAll = () => {
    toBuy.forEach((s) => dispatch({ type: 'addShopping', name: s.name, forRecipes: s.forRecipes }));
    notify(`장바구니에 ${toBuy.length}가지를 담았어요.`);
  };

  return (
    <div className="stack">
      <div className="plan-head">
        <div>
          <h2>
            {formatDate(first)} ~ {formatDate(last)}
          </h2>
          <p className="hint">오래된 재료부터 쓰도록 짰어요. 재료를 빼면 오늘 이후 식단이 자동으로 바뀌어요.</p>
        </div>
        <button
          className="secondary"
          onClick={() => {
            dispatch({ type: 'regeneratePlan' });
            notify('오늘부터 식단을 새로 짰어요.');
          }}
        >
          새로 짜기
        </button>
      </div>

      {toBuy.length > 0 && (
        <section className="panel buy">
          <div className="buy-head">
            <h3>사야 할 재료 {toBuy.length}가지</h3>
            <button className="secondary" onClick={addAll}>
              모두 장바구니
            </button>
          </div>
          <p className="hint">집에 이미 있는 재료는 "이미 있음"을 누르면 냉장고에 들어가요.</p>
          <ul className="need-list">
            {toBuy.map((s) => (
              <li key={s.name}>
                <div>
                  <strong>{s.name}</strong>
                  <span className="meta"> {s.forRecipes.join(', ')}</span>
                </div>
                <NeedActions name={s.name} forRecipes={s.forRecipes} {...{ state, dispatch, notify }} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <ol className="week">
        {plan.days.map((day) => {
          const past = day.date < today;
          return (
            <li key={day.date} className={`day ${past ? 'past' : ''} ${day.date === today ? 'today' : ''}`}>
              <div className="magnet" aria-hidden>
                {weekdayKo(day.date)}
              </div>
              <div className="day-body">
                <h3>
                  {formatDate(day.date)} {weekdayKo(day.date)}요일
                  {day.date === today && <span className="tag">오늘</span>}
                </h3>
                {day.meals.length === 0 ? (
                  <p className="hint">만들 수 있는 메뉴가 없어요.</p>
                ) : (
                  <ul className="meals">
                    {day.meals.map((m) => (
                      <Meal
                        key={m.slot}
                        meal={m}
                        date={day.date}
                        past={past}
                        have={(k) => pantry.has(k)}
                        onSwap={() => dispatch({ type: 'swapMeal', date: day.date, slot: m.slot })}
                        onOpen={() => showRecipe(m.recipeId)}
                      />
                    ))}
                  </ul>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Meal({
  meal,
  date,
  past,
  have,
  onSwap,
  onOpen,
}: {
  meal: PlannedMeal;
  date: string;
  past: boolean;
  have: (key: string) => boolean;
  onSwap: () => void;
  onOpen: () => void;
}) {
  const recipe = recipeById(RECIPES, meal.recipeId);
  if (!recipe) return null;
  const prev = meal.replacedFrom ? recipeById(RECIPES, meal.replacedFrom) : undefined;
  const used = [...recipe.ingredients, ...(recipe.optional ?? []).filter(have)].filter(
    (k) => !meal.missing.includes(k),
  );
  return (
    <li className={`meal ${prev ? 'changed' : ''}`}>
      <span className="slot">{meal.slot}</span>
      <div className="meal-main">
        <div className="meal-name">
          <button className="link" onClick={onOpen}>
            {recipe.name}
          </button>
          {isSeasonal(recipe, monthOf(date)) && <span className="tag season">제철</span>}
          {prev && <span className="tag changed">{prev.name} 대신</span>}
        </div>
        <p className="meta">
          {used.join(', ')}
          {meal.missing.length > 0 && <span className="missing"> · 사야 함: {meal.missing.join(', ')}</span>}
        </p>
      </div>
      {!past && (
        <button className="ghost" onClick={onSwap} aria-label={`${meal.slot} 메뉴 바꾸기`}>
          바꾸기
        </button>
      )}
    </li>
  );
}
