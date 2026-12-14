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
import { useMemo, useState } from 'react';
import { NeedActions } from './NeedActions';
import { eulReul, formatDate, type ViewProps } from './types';
import { ArrowLeftRight, PackageOpen, CalendarClock, Flame, Heart, Leaf, Lightbulb, Plus, RefreshCw, Repeat, ShoppingBasket, ShoppingCart, Shuffle, Sparkles, X } from 'lucide-react';
import { Ic, SLOT_ICON } from './icons';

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
          <Ic as={RefreshCw} />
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
            <Ic as={Plus} />
            재료 넣으러 가기
          </button>
        </div>
      )}

      {toBuy.length > 0 && (
        <section className="panel buy">
          <div className="buy-head">
            <h3 className="icon-head">
              <Ic as={ShoppingBasket} size={18} />
              고른 추천 식단에 필요한 재료 {toBuy.length}가지</h3>
            <button className="secondary" onClick={addAll}>
              <Ic as={ShoppingCart} />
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

      {state.nextWeek.length > 0 && (
        <div className="panel next-week">
          <p>
            <strong className="icon-head">
              <Ic as={CalendarClock} size={17} />
              다음 주에 또 먹을 메뉴
            </strong>
          </p>
          <ul className="chips">
            {state.nextWeek.map((id) => (
              <li key={id} className="chip on">
                {recipeById(RECIPES, id)?.name ?? id}
                <button
                  className="chip-x"
                  aria-label="다음 주 목록에서 빼기"
                  onClick={() => dispatch({ type: 'removeNextWeek', recipeId: id })}
                >
                  <Ic as={X} size={14} style={{ margin: 0 }} />
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">{formatDate(last)} 다음 날부터 짜는 새 식단에 들어가요.</p>
        </div>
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
                        liked={settings.liked}
                        onSwap={() => dispatch({ type: 'swapMeal', date: day.date, slot })}
                        onClear={() => dispatch({ type: 'clearMeal', date: day.date, slot })}
                        onOpen={() => showRecipe(m.recipeId)}
                        canAgain={day.date <= today}
                        inNextWeek={state.nextWeek.includes(m.recipeId)}
                        memo={state.favorites.find((f) => f.recipeId === m.recipeId)?.memo ?? ''}
                        onAgain={(thisWeek, nextWeek, memo) => {
                          const recipeName = recipeById(RECIPES, m.recipeId)?.name ?? '';
                          const msgs: string[] = [];
                          let current = dispatch({ type: 'saveFavorite', recipeId: m.recipeId, memo });
                          if (thisWeek) {
                            const before = countAgain(current.plan, m.recipeId);
                            current = dispatch({ type: 'againThisWeek', recipeId: m.recipeId });
                            const placed = current.plan?.days.find((d) =>
                              d.meals.some((x) => x.again && x.recipeId === m.recipeId),
                            );
                            if (countAgain(current.plan, m.recipeId) > before && placed) {
                              const slot = placed.meals.find((x) => x.again && x.recipeId === m.recipeId)!.slot;
                              msgs.push(`이번 주 ${formatDate(placed.date)} ${slot}에 넣었어요`);
                            } else {
                              msgs.push('이번 주에는 넣을 자리가 없어요');
                            }
                          }
                          if (nextWeek) {
                            if (!current.nextWeek.includes(m.recipeId)) dispatch({ type: 'againNextWeek', recipeId: m.recipeId });
                            msgs.push('다음 주 식단에도 넣을게요');
                          }
                          notify(`${recipeName}: ${msgs.join(', ')}. 또 먹기 탭에 모아 뒀어요.`);
                        }}
                      />
                    ) : (
                      <li key={slot} className="meal empty-slot">
                        <span className="slot">
                          <Ic as={SLOT_ICON[slot]} size={18} />
                          {slot}
                        </span>
                        <span className="hint">있는 재료로 만들 메뉴가 없어요</span>
                      </li>
                    );
                  })}
                </ul>

                {!past && dayRecs.length > 0 && (
                  <div className="recos">
                    <h4 className="icon-head">
                      <Ic as={Lightbulb} size={16} />
                      추천 식단
                    </h4>
                    <ul>
                      {dayRecs.map((r) => {
                        const recipe = recipeById(RECIPES, r.recipeId)!;
                        return (
                          <li key={r.recipeId}>
                            <div>
                              <button className="link" onClick={() => showRecipe(r.recipeId)}>
                                {recipe.name}
                              </button>
                              {r.seasonal && (
                                <span className="tag season">
                                  <Ic as={Leaf} size={12} />
                                  제철
                                </span>
                              )}
                              <p className="meta missing">
                                <Ic as={ShoppingCart} size={13} /> 사야 함: {r.missing.join(', ')}</p>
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
  liked,
  onSwap,
  onClear,
  onOpen,
  canAgain,
  inNextWeek,
  memo,
  onAgain,
}: {
  meal: PlannedMeal;
  date: string;
  past: boolean;
  have: (key: string) => boolean;
  priority: (key: string) => boolean;
  liked: string[];
  onSwap: () => void;
  onClear: () => void;
  onOpen: () => void;
  canAgain: boolean;
  inNextWeek: boolean;
  memo: string;
  onAgain: (thisWeek: boolean, nextWeek: boolean, memo: string) => void;
}) {
  const [againOpen, setAgainOpen] = useState(false);
  const [memoDraft, setMemoDraft] = useState(memo);
  const recipe = recipeById(RECIPES, meal.recipeId);
  if (!recipe) return null;
  const prev = meal.replacedFrom ? recipeById(RECIPES, meal.replacedFrom) : undefined;
  const used = [...recipe.ingredients, ...(recipe.optional ?? []).filter(have)].filter(
    (k) => !meal.missing.includes(k),
  );
  return (
    <li className={`meal ${prev ? 'changed' : ''} ${meal.chosen ? 'chosen' : ''}`}>
      <span className="slot">
        <Ic as={SLOT_ICON[meal.slot]} size={18} />
        {meal.slot}
      </span>
      <div className="meal-main">
        <div className="meal-name">
          <button className="link" onClick={onOpen}>
            {recipe.name}
          </button>
          {meal.again ? (
            <span className="tag again">
              <Ic as={Repeat} size={12} />
              또 먹기
            </span>
          ) : (
            meal.chosen && (
              <span className="tag reco">
                <Ic as={Sparkles} size={12} />
                추천
              </span>
            )
          )}
          {recipe.kind === '밀키트' && (
            <span className="tag kit-tag">
              <Ic as={PackageOpen} size={12} />
              밀키트
            </span>
          )}
          {inNextWeek && (
            <span className="tag again">
              <Ic as={CalendarClock} size={12} />
              다음 주에도
            </span>
          )}
          {isSeasonal(recipe, monthOf(date)) && (
            <span className="tag season">
              <Ic as={Leaf} size={12} />
              제철
            </span>
          )}
          {used.some(priority) && (
            <span className="tag prio-tag">
              <Ic as={Flame} size={12} />
              우선 소진
            </span>
          )}
          {recipe.ingredients.some((k) => liked.includes(k)) && (
            <span className="tag like-tag" title="좋아하는 재료">
              <Ic as={Heart} size={12} fill="currentColor" style={{ marginRight: 0 }} />
            </span>
          )}
          {prev && (
            <span className="tag changed">
              <Ic as={ArrowLeftRight} size={12} />
              {prev.name} 대신
            </span>
          )}
        </div>
        {recipe.kind !== '밀키트' && (
        <p className="meta">
          {used.map((k, i) => (
            <span key={k}>
              {i > 0 && ', '}
              {priority(k) ? <b className="prio-ing">{k}</b> : k}
            </span>
          ))}
          {meal.missing.length > 0 && <span className="missing"> · <Ic as={ShoppingCart} size={13} /> 사야 함: {meal.missing.join(', ')}</span>}
        </p>
        )}
      </div>
      <div className="meal-actions">
      {canAgain ? (
        <button
          className="ghost again-btn"
          aria-expanded={againOpen}
          onClick={() => {
            setMemoDraft(memo);
            setAgainOpen((v) => !v);
          }}
        >
          <Ic as={Repeat} size={15} />
          또 먹기
        </button>
      ) : null}
      {!past && (
        <button
          className="ghost"
          onClick={meal.chosen ? onClear : onSwap}
          aria-label={`${meal.slot} 메뉴 ${meal.chosen ? '빼기' : '바꾸기'}`}
        >
          <Ic as={meal.chosen ? X : Shuffle} size={15} />
          {meal.chosen ? '빼기' : '바꾸기'}
        </button>
      )}
      </div>
      {againOpen && (
        <div className="again-menu" role="group" aria-label="또 먹기">
          <span className="hint">맛있었다면 언제 또 먹을까요?</span>
          <textarea
            className="memo-input"
            rows={2}
            placeholder="메모 (예: 고추장 조금 덜, 양배추 듬뿍)"
            value={memoDraft}
            onChange={(e) => setMemoDraft(e.target.value)}
          />
          {(
            [
              ['이번 주만', true, false],
              ['다음 주만', false, true],
              ['둘 다', true, true],
            ] as const
          ).map(([label, thisWeek, nextWeek]) => (
            <button
              key={label}
              className="mini have"
              onClick={() => {
                onAgain(thisWeek, nextWeek, memoDraft);
                setAgainOpen(false);
              }}
            >
              {label}
            </button>
          ))}
          <button className="mini" onClick={() => setAgainOpen(false)}>
            괜찮아요
          </button>
        </div>
      )}
    </li>
  );
}

function countAgain(plan: { days: { meals: PlannedMeal[] }[] } | null, recipeId: string): number {
  return plan ? plan.days.flatMap((d) => d.meals).filter((m) => m.again && m.recipeId === recipeId).length : 0;
}
