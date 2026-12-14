import {
  buildPantry,
  isPriority,
  isSeasonal,
  monthOf,
  recipeById,
  recommendForWeek,
  RECIPES,
  shoppingFromPlan,
  weekdayKo,
  type MealSlot,
  type PlannedMeal,
  type Recommendation,
} from '@nengbu/core';
import { useMemo } from 'react';
import { NeedActions } from './NeedActions';
import { eulReul, formatDate, type ViewProps } from './types';

const SLOT_ORDER: MealSlot[] = ['아침', '점심', '저녁'];

export function PlanView({ state, today, dispatch, notify, goTo, showRecipe }: ViewProps) {
  const plan = state.plan;
  const { settings } = state;
  const pantry = useMemo(() => buildPantry(state.inventory), [state.inventory]);
  const priorityKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const [k, items] of pantry) if (items.some((i) => isPriority(i, settings.thresholds))) keys.add(k);
    return keys;
  }, [pantry, settings.thresholds]);
  const toBuy = shoppingFromPlan(plan, RECIPES, today);
  const slots = SLOT_ORDER.filter((s) => settings.slots.includes(s));

  const recs = useMemo(() => {
    if (!plan || !settings.allowShopping) return new Map<string, Recommendation[]>();
    return recommendForWeek(plan, { inventory: state.inventory, recipes: RECIPES, settings }, today, 2);
  }, [plan, state.inventory, settings, today]);

  if (!plan) return null;

  const first = plan.days[0]!.date;
  const last = plan.days[plan.days.length - 1]!.date;
  const noMeals = plan.days.every((d) => d.meals.length === 0);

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
          <p className="hint">
            있는 재료로만 짠 식단이에요. 장을 봐야 하는 메뉴는 날마다 아래 추천 식단에서 골라 넣을 수 있어요.
          </p>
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

      {noMeals && (
        <div className="panel">
          <p>
            <strong>있는 재료로 만들 수 있는 메뉴가 아직 없어요.</strong>
          </p>
          <p className="hint">
            {state.inventory.length === 0
              ? '냉장고에 재료를 넣으면 식단이 바로 만들어져요.'
              : '재료를 더 넣거나, 날마다 나오는 추천 식단을 골라 보세요.'}
          </p>
          <button className="secondary" onClick={() => goTo('fridge')}>
            재료 넣으러 가기
          </button>
        </div>
      )}

      {toBuy.length > 0 && (
        <section className="panel buy">
          <div className="buy-head">
            <h3>고른 추천 식단에 필요한 재료 {toBuy.length}가지</h3>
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
          const dayRecs = recs.get(day.date) ?? [];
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
                <ul className="meals">
                  {slots.map((slot) => {
                    const m = day.meals.find((x) => x.slot === slot);
                    return m ? (
                      <Meal
                        key={slot}
                        meal={m}
                        date={day.date}
                        past={past}
                        have={(k) => pantry.has(k)}
                        priority={(k) => priorityKeys.has(k)}
                        onSwap={() => dispatch({ type: 'swapMeal', date: day.date, slot })}
                        onClear={() => dispatch({ type: 'clearMeal', date: day.date, slot })}
                        onOpen={() => showRecipe(m.recipeId)}
                      />
                    ) : (
                      <li key={slot} className="meal empty-slot">
                        <span className="slot">{slot}</span>
                        <span className="hint">있는 재료로 만들 메뉴가 없어요</span>
                      </li>
                    );
                  })}
                </ul>

                {!past && dayRecs.length > 0 && (
                  <div className="recos">
                    <h4>추천 식단</h4>
                    <ul>
                      {dayRecs.map((r) => {
                        const recipe = recipeById(RECIPES, r.recipeId)!;
                        return (
                          <li key={r.recipeId}>
                            <div>
                              <button className="link" onClick={() => showRecipe(r.recipeId)}>
                                {recipe.name}
                              </button>
                              {r.seasonal && <span className="tag season">제철</span>}
                              <p className="meta missing">사야 함: {r.missing.join(', ')}</p>
                            </div>
                            <div className="pick" role="group" aria-label={`${recipe.name} 넣을 끼니`}>
                              {slots.map((slot) => (
                                <button
                                  key={slot}
                                  className="mini"
                                  onClick={() => {
                                    dispatch({ type: 'chooseMeal', date: day.date, slot, recipeId: r.recipeId });
                                    notify(`${formatDate(day.date)} ${slot}에 ${eulReul(recipe.name)} 넣었어요.`);
                                  }}
                                >
                                  {slot}
                                </button>
                              ))}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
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
  priority,
  onSwap,
  onClear,
  onOpen,
}: {
  meal: PlannedMeal;
  date: string;
  past: boolean;
  have: (key: string) => boolean;
  priority: (key: string) => boolean;
  onSwap: () => void;
  onClear: () => void;
  onOpen: () => void;
}) {
  const recipe = recipeById(RECIPES, meal.recipeId);
  if (!recipe) return null;
  const prev = meal.replacedFrom ? recipeById(RECIPES, meal.replacedFrom) : undefined;
  const used = [...recipe.ingredients, ...(recipe.optional ?? []).filter(have)].filter(
    (k) => !meal.missing.includes(k),
  );
  return (
    <li className={`meal ${prev ? 'changed' : ''} ${meal.chosen ? 'chosen' : ''}`}>
      <span className="slot">{meal.slot}</span>
      <div className="meal-main">
        <div className="meal-name">
          <button className="link" onClick={onOpen}>
            {recipe.name}
          </button>
          {meal.chosen && <span className="tag reco">추천</span>}
          {isSeasonal(recipe, monthOf(date)) && <span className="tag season">제철</span>}
          {used.some(priority) && <span className="tag prio-tag">우선 소진</span>}
          {prev && <span className="tag changed">{prev.name} 대신</span>}
        </div>
        <p className="meta">
          {used.map((k, i) => (
            <span key={k}>
              {i > 0 && ', '}
              {priority(k) ? <b className="prio-ing">{k}</b> : k}
            </span>
          ))}
          {meal.missing.length > 0 && <span className="missing"> · 사야 함: {meal.missing.join(', ')}</span>}
        </p>
      </div>
      {!past && (
        <button
          className="ghost"
          onClick={meal.chosen ? onClear : onSwap}
          aria-label={`${meal.slot} 메뉴 ${meal.chosen ? '빼기' : '바꾸기'}`}
        >
          {meal.chosen ? '빼기' : '바꾸기'}
        </button>
      )}
    </li>
  );
}
