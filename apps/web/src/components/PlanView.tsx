import {
  buildPantry,
  isPriority,
  isSeasonal,
  monthOf,
  recipeById,
  recommendForWeek,
  allRecipes,
  normalizeName,
  shoppingFromPlan,
  weekdayKo,
  type MealSlot,
  type PlannedMeal,
  type Recipe,
  type Recommendation,
} from '@nengbu/core';
import { useMemo, useState } from 'react';
import { NeedActions } from './NeedActions';
import { eulReul, formatDate, type ViewProps } from './types';
import { ArrowLeftRight, BookOpen, Check, CookingPot, ChevronDown, ChevronRight, PackageOpen, CalendarClock, Flame, Heart, Leaf, Lightbulb, Plus, RefreshCw, Repeat, ShoppingBasket, ShoppingCart, Shuffle, Sparkles, X } from 'lucide-react';
import { ActionSheet } from './ActionSheet';
import { Ic, SLOT_ICON } from './icons';

const SLOT_ORDER: MealSlot[] = ['아침', '점심', '저녁'];

export function PlanView({ state, today, dispatch, notify, goTo, showRecipe }: ViewProps) {
  const plan = state.plan;
  const recipes = useMemo(() => allRecipes(state), [state.myRecipes]);
  const { settings } = state;
  const pantry = useMemo(() => buildPantry(state.inventory), [state.inventory]);
  const priorityKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const [k, items] of pantry) if (items.some((i) => isPriority(i, settings.thresholds))) keys.add(k);
    return keys;
  }, [pantry, settings.thresholds]);
  const toBuy = shoppingFromPlan(plan, recipes, today);
  const slots = SLOT_ORDER.filter((s) => settings.slots.includes(s));

  const recs = useMemo(() => {
    if (!plan || !settings.allowShopping) return new Map<string, Recommendation[]>();
    return recommendForWeek(plan, { inventory: state.inventory, recipes, settings }, today, 2);
  }, [plan, state.inventory, settings, today]);

  /** 요일 카드는 모두 펼친 채로 시작하고, 접은 날만 기억해요 */
  const [closedDays, setClosedDays] = useState<Set<string>>(() => new Set());
  const [openRecos, setOpenRecos] = useState<Set<string>>(() => new Set());
  const [mealSheet, setMealSheet] = useState<{ date: string; slot: MealSlot } | null>(null);
  const [againSheet, setAgainSheet] = useState<{ date: string; slot: MealSlot } | null>(null);
  const [recoSheet, setRecoSheet] = useState<{ date: string; recipeId: string; missing: string[] } | null>(null);
  const toggle = (set: Set<string>, key: string) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  };

  if (!plan) return null;

  const first = plan.days[0]!.date;
  const last = plan.days[plan.days.length - 1]!.date;
  const noMeals = plan.days.every((d) => d.meals.length === 0);

  const inCart = (name: string) => state.shopping.some((x) => !x.done && normalizeName(x.name) === normalizeName(name));
  const allInCart = toBuy.every((x) => inCart(x.name));
  const addAll = () => {
    const add = toBuy.filter((s) => !inCart(s.name));
    add.forEach((s) => dispatch({ type: 'addShopping', name: s.name, forRecipes: s.forRecipes }));
    notify(`장바구니에 ${add.length}가지를 담았어요. 제철·장보기 탭에서 볼 수 있어요.`);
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
        <section className="panel notice buy">
          <div className="buy-head">
            <span className="buy-ic" aria-hidden>
              <Ic as={ShoppingBasket} size={22} />
            </span>
            <div>
              <h3>장 볼 재료 {toBuy.length}가지</h3>
              <p className="buy-sub">고른 추천 식단을 만들려면 필요해요</p>
            </div>
          </div>
          <ul className="buy-list">
            {toBuy.map((s) => (
              <li key={s.name}>
                <div className="buy-name">
                  <strong>{s.name}</strong>
                  <span>
                    <Ic as={CookingPot} size={13} />
                    {s.forRecipes.join(', ')}
                  </span>
                </div>
                <NeedActions name={s.name} forRecipes={s.forRecipes} {...{ state, dispatch, notify }} />
              </li>
            ))}
          </ul>
          {allInCart ? (
            <p className="buy-done">
              <Ic as={Check} size={16} /> 모두 장바구니에 담았어요
            </p>
          ) : (
            <button className="primary buy-all" onClick={addAll}>
              <Ic as={ShoppingCart} size={18} />
              {toBuy.length > 1 ? `${toBuy.length}가지 모두 장바구니에 담기` : "장바구니에 담기"}
            </button>
          )}
          <p className="hint">집에 이미 있는 재료는 "이미 있음"을 누르면 냉장고에 들어가요.</p>
        </section>
      )}

      {state.nextWeek.length > 0 && (
        <div className="panel notice next-week">
          <p>
            <strong className="icon-head">
              <Ic as={CalendarClock} size={17} />
              다음 주에 또 먹을 메뉴
            </strong>
          </p>
          <ul className="chips">
            {state.nextWeek.map((id) => (
              <li key={id} className="chip on">
                {recipeById(recipes, id)?.name ?? id}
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
          const isOpen = !closedDays.has(day.date);
          const dayRecs = recs.get(day.date) ?? [];
          const recoOpen = openRecos.has(day.date);
          return (
            <li key={day.date} className={`day ${past ? 'past' : ''} ${day.date === today ? 'today' : ''} ${isOpen ? 'open' : ''}`}>
              <button
                className="day-head"
                aria-expanded={isOpen}
                onClick={() => setClosedDays((v) => toggle(v, day.date))}
              >
                <span className="magnet" aria-hidden>
                  {weekdayKo(day.date)}
                </span>
                <span className="day-title">
                  <strong>
                    {formatDate(day.date)} {weekdayKo(day.date)}요일
                    {day.date === today && <span className="tag">오늘</span>}
                  </strong>
                  {!isOpen && (
                    <span className="day-summary">
                      {day.meals.length > 0
                        ? slots
                            .map((sl) => day.meals.find((m) => m.slot === sl))
                            .filter(Boolean)
                            .map((m) => recipeById(recipes, m!.recipeId)?.name)
                            .join(' · ')
                        : '비어 있어요'}
                    </span>
                  )}
                </span>
                <Ic as={isOpen ? ChevronDown : ChevronRight} size={18} className="ic chev" />
              </button>

              {isOpen && (
                <div className="day-body">
                  <ul className="meals">
                    {slots.map((slot) => {
                      const m = day.meals.find((x) => x.slot === slot);
                      return m ? (
                        <MealRow
                          recipes={recipes}
                          key={slot}
                          meal={m}
                          date={day.date}
                          have={(k) => pantry.has(k)}
                          priority={(k) => priorityKeys.has(k)}
                          liked={settings.liked}
                          inNextWeek={state.nextWeek.includes(m.recipeId)}
                          onOpen={() => setMealSheet({ date: day.date, slot })}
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
                    <div className={`recos ${recoOpen ? 'open' : ''}`}>
                      <button
                        className="recos-toggle"
                        aria-expanded={recoOpen}
                        onClick={() => setOpenRecos((v) => toggle(v, day.date))}
                      >
                        <Ic as={Lightbulb} size={16} />
                        추천 식단 {dayRecs.length}개 {recoOpen ? '접기' : '보기'}
                        <Ic as={recoOpen ? ChevronDown : ChevronRight} size={16} className="ic chev" />
                      </button>
                      {recoOpen && (
                        <ul>
                          {dayRecs.map((r) => {
                            const recipe = recipeById(recipes, r.recipeId)!;
                            return (
                              <li key={r.recipeId}>
                                <button
                                  className="reco-row"
                                  onClick={() => setRecoSheet({ date: day.date, recipeId: r.recipeId, missing: r.missing })}
                                >
                                  <span>
                                    <strong>{recipe.name}</strong>
                                    {r.seasonal && (
                                      <span className="tag season">
                                        <Ic as={Leaf} size={12} />
                                        제철
                                      </span>
                                    )}
                                  </span>
                                  <span className="meta missing">사야 함: {r.missing.join(', ')}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {mealSheet && (() => {
        const day = plan.days.find((d) => d.date === mealSheet.date);
        const m = day?.meals.find((x) => x.slot === mealSheet.slot);
        const recipe = m && recipeById(recipes, m.recipeId);
        if (!m || !recipe) return null;
        const past = mealSheet.date < today;
        const prev = m.replacedFrom ? recipeById(recipes, m.replacedFrom) : undefined;
        return (
          <ActionSheet
            title={recipe.name}
            subtitle={`${formatDate(mealSheet.date)} ${weekdayKo(mealSheet.date)}요일 ${m.slot}${prev ? ` · ${prev.name} 대신 들어왔어요` : ''}`}
            onClose={() => setMealSheet(null)}
            actions={[
              { icon: BookOpen, label: '레시피 보기', hint: '재료와 만드는 법', onSelect: () => showRecipe(m.recipeId) },
              ...(mealSheet.date <= today
                ? [
                    {
                      icon: Repeat,
                      label: '또 먹기',
                      hint: '맛있었다면 이번 주·다음 주에 다시 넣어요',
                      tone: 'accent' as const,
                      onSelect: () => setAgainSheet(mealSheet),
                    },
                  ]
                : []),
              ...(!past
                ? m.chosen
                  ? [{ icon: X, label: '이 끼니에서 빼기', onSelect: () => dispatch({ type: 'clearMeal', date: mealSheet.date, slot: m.slot }) }]
                  : [
                      {
                        icon: Shuffle,
                        label: '다른 메뉴로 바꾸기',
                        hint: '있는 재료로 만들 수 있는 다른 메뉴',
                        onSelect: () => {
                          dispatch({ type: 'swapMeal', date: mealSheet.date, slot: m.slot });
                          notify(`${formatDate(mealSheet.date)} ${m.slot} 메뉴를 바꿨어요.`);
                        },
                      },
                    ]
                : []),
            ]}
          />
        );
      })()}

      {againSheet && (() => {
        const m = plan.days.find((d) => d.date === againSheet.date)?.meals.find((x) => x.slot === againSheet.slot);
        if (!m) return null;
        return (
          <AgainSheet
            name={recipeById(recipes, m.recipeId)?.name ?? ''}
            memo={state.favorites.find((f) => f.recipeId === m.recipeId)?.memo ?? ''}
            onClose={() => setAgainSheet(null)}
            onAgain={(thisWeek, nextWeek, memo) => {
              const recipeName = recipeById(recipes, m.recipeId)?.name ?? '';
              const msgs: string[] = [];
              let current = dispatch({ type: 'saveFavorite', recipeId: m.recipeId, memo });
              if (thisWeek) {
                const before = countAgain(current.plan, m.recipeId);
                current = dispatch({ type: 'againThisWeek', recipeId: m.recipeId });
                const placed = current.plan?.days.find((d) => d.meals.some((x) => x.again && x.recipeId === m.recipeId));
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
        );
      })()}

      {recoSheet && (() => {
        const recipe = recipeById(recipes, recoSheet.recipeId);
        if (!recipe) return null;
        return (
          <ActionSheet
            title={recipe.name}
            subtitle={`${formatDate(recoSheet.date)} 추천 · 사야 함: ${recoSheet.missing.join(', ')}`}
            onClose={() => setRecoSheet(null)}
            actions={[
              { icon: BookOpen, label: '레시피 보기', hint: '재료와 만드는 법', onSelect: () => showRecipe(recipe.id) },
              ...slots.map((slot) => ({
                icon: SLOT_ICON[slot],
                label: `${slot}에 넣기`,
                hint: (() => {
                  const cur = plan.days.find((d) => d.date === recoSheet.date)?.meals.find((x) => x.slot === slot);
                  return cur ? `지금: ${recipeById(recipes, cur.recipeId)?.name ?? ''}` : '비어 있는 끼니';
                })(),
                tone: 'accent' as const,
                onSelect: () => {
                  dispatch({ type: 'chooseMeal', date: recoSheet.date, slot, recipeId: recipe.id });
                  notify(`${formatDate(recoSheet.date)} ${slot}에 ${eulReul(recipe.name)} 넣었어요. 필요한 재료는 위에 모아 뒀어요.`);
                },
              })),
            ]}
          />
        );
      })()}
    </div>
  );
}

/** 끼니 한 줄: 메뉴 이름과 가장 중요한 태그 하나만. 누르면 메뉴 창 */
function MealRow({
  recipes,
  meal,
  date,
  have,
  priority,
  liked,
  inNextWeek,
  onOpen,
}: {
  recipes: Recipe[];
  meal: PlannedMeal;
  date: string;
  have: (key: string) => boolean;
  priority: (key: string) => boolean;
  liked: string[];
  inNextWeek: boolean;
  onOpen: () => void;
}) {
  const recipe = recipeById(recipes, meal.recipeId);
  if (!recipe) return null;
  const prev = meal.replacedFrom ? recipeById(recipes, meal.replacedFrom) : undefined;
  const used = [...recipe.ingredients, ...(recipe.optional ?? []).filter(have)].filter((k) => !meal.missing.includes(k));
  const isKit = recipe.kind === '밀키트';
  // 가장 중요한 태그 하나만 색으로: 우선 소진 > 또 먹기 > 추천 > 밀키트 > 제철
  const main = used.some(priority)
    ? { cls: 'prio-tag', icon: Flame, label: '우선 소진' }
    : meal.again
      ? { cls: 'again', icon: Repeat, label: '또 먹기' }
      : meal.chosen
        ? { cls: 'reco', icon: Sparkles, label: '추천' }
        : isKit
          ? { cls: 'kit-tag', icon: PackageOpen, label: '밀키트' }
          : isSeasonal(recipe, monthOf(date))
            ? { cls: 'season', icon: Leaf, label: '제철' }
            : null;
  const isLikedMeal = recipe.ingredients.some((k) => liked.includes(k));
  return (
    <li className={`meal ${prev ? 'changed' : ''} ${meal.chosen ? 'chosen' : ''} ${isKit ? 'kit-meal' : ''}`}>
      <button className="meal-btn" onClick={onOpen}>
        <span className="slot">
          <Ic as={SLOT_ICON[meal.slot]} size={18} />
          {meal.slot}
        </span>
        <span className="meal-main">
          <span className="meal-name">
            <strong>{recipe.name}</strong>
            {main && (
              <span className={`tag ${main.cls}`}>
                <Ic as={main.icon} size={12} />
                {main.label}
              </span>
            )}
            {isLikedMeal && <Ic as={Heart} size={13} fill="currentColor" className="ic mark like-mark" aria-label="좋아하는 재료" />}
            {inNextWeek && <Ic as={CalendarClock} size={13} className="ic mark again-mark" aria-label="다음 주에도" />}
          </span>
          <span className="meta">
            {prev && (
              <span className="changed-note">
                <Ic as={ArrowLeftRight} size={12} /> {prev.name} 대신 ·{' '}
              </span>
            )}
            {!isKit &&
              used.map((k, i) => (
                <span key={k}>
                  {i > 0 && ', '}
                  {priority(k) ? (
                    <b className={`prio-ing ${k === recipe.ingredients[0] ? 'main-ing' : ''}`}>{k}</b>
                  ) : k === recipe.ingredients[0] ? (
                    <b className="main-ing">{k}</b>
                  ) : (
                    k
                  )}
                </span>
              ))}
            {isKit && (
              <b className="kit-ing">
                <Ic as={PackageOpen} size={12} /> 밀키트 1개
              </b>
            )}
            {meal.missing.length > 0 && <span className="missing"> · 사야 함: {meal.missing.join(', ')}</span>}
          </span>
        </span>
        <Ic as={ChevronRight} size={18} className="ic chev" />
      </button>
    </li>
  );
}

function AgainSheet({
  name,
  memo,
  onAgain,
  onClose,
}: {
  name: string;
  memo: string;
  onAgain: (thisWeek: boolean, nextWeek: boolean, memo: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(memo);
  return (
    <ActionSheet
      title={`${name} 또 먹기`}
      subtitle="맛있었다면 언제 또 먹을까요? 메모는 또 먹기 탭과 레시피 창에 보여요."
      onClose={onClose}
      actions={(
        [
          ['이번 주에 한 번 더', true, false, '남은 날 중 하루에 넣어요'],
          ['다음 주에', false, true, '다음 주 새 식단에 넣어요'],
          ['이번 주와 다음 주 모두', true, true, undefined],
        ] as const
      ).map(([label, thisWeek, nextWeek, hint]) => ({
        icon: thisWeek && nextWeek ? Repeat : thisWeek ? Plus : CalendarClock,
        label,
        hint,
        tone: 'accent' as const,
        onSelect: () => onAgain(thisWeek, nextWeek, draft),
      }))}
    >
      <textarea
        className="memo-input"
        rows={2}
        placeholder="메모 (예: 고추장 조금 덜, 양배추 듬뿍)"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
    </ActionSheet>
  );
}

function countAgain(plan: { days: { meals: PlannedMeal[] }[] } | null, recipeId: string): number {
  return plan ? plan.days.flatMap((d) => d.meals).filter((m) => m.again && m.recipeId === recipeId).length : 0;
}
