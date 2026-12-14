import { RECIPES, seasonalRecommendations, STORAGE_PLACE, guessIngredient } from '@nengbu/core';
import { useState } from 'react';
import { ShareCart } from './ShareCart';
import { Check, Ellipsis, Leaf, ListX, Refrigerator, Share2, ShoppingCart, Trash2 } from 'lucide-react';
import { ActionSheet } from './ActionSheet';
import { Ic, STORAGE_ICON } from './icons';
import { eulReul, type ViewProps } from './types';

export function SeasonView({ state, dispatch, notify, month, showRecipe, today }: ViewProps & { month: number }) {
  const recs = seasonalRecommendations(state.inventory, RECIPES, month);
  const [sharing, setSharing] = useState(false);
  const [itemSheet, setItemSheet] = useState<string | null>(null);
  const pending = state.shopping.filter((s) => !s.done);
  const done = state.shopping.filter((s) => s.done);

  return (
    <div className="stack">
      <section className="panel">
        <div className="cart-head">
          <h2 className="icon-head">
            <Ic as={ShoppingCart} size={20} />
            장바구니 <span className="count">{pending.length}</span>
          </h2>
          {state.shopping.length > 0 && !sharing && (
            <button className="secondary" onClick={() => setSharing(true)}>
              <Ic as={Share2} />
              공유하기
            </button>
          )}
        </div>
        {sharing ? (
          <ShareCart
            items={[...pending, ...done]}
            today={today}
            notify={notify}
            onClose={() => setSharing(false)}
          />
        ) : state.shopping.length === 0 ? (
          <p className="hint">비어 있어요. 식단이나 제철 메뉴에서 사야 할 재료를 담아 보세요.</p>
        ) : (
          <ul className="shopping">
            {[...pending, ...done].map((s) => {
              const storage = guessIngredient(s.name, state.customNames)?.storage ?? 'fridge';
              return (
                <li key={s.id} className={s.done ? 'done' : ''}>
                  <label>
                    <input
                      type="checkbox"
                      checked={s.done}
                      onChange={() => dispatch({ type: 'toggleShopping', id: s.id })}
                    />
                    <span>
                      <strong>{s.name}</strong>
                      {s.forRecipes.length > 0 && <span className="meta"> {s.forRecipes.join(', ')}</span>}
                    </span>
                  </label>
                  <button className="ghost more-btn" aria-label={`${s.name} 더보기`} onClick={() => setItemSheet(s.id)}>
                    <Ic as={Ellipsis} size={20} style={{ margin: 0 }} />
                  </button>
                  {itemSheet === s.id && (
                    <ActionSheet
                      title={s.name}
                      subtitle={s.forRecipes.length ? `${s.forRecipes.join(', ')}에 필요해요` : undefined}
                      onClose={() => setItemSheet(null)}
                      actions={[
                        {
                          icon: STORAGE_ICON[storage],
                          label: `샀어요, ${STORAGE_PLACE[storage]}에 넣기`,
                          hint: '냉장고에 넣고 식단을 다시 짜요',
                          tone: 'accent',
                          onSelect: () => {
                            dispatch({ type: 'shoppingToFridge', id: s.id });
                            notify(`${eulReul(s.name)} ${STORAGE_PLACE[storage]}에 넣고 식단을 다시 짰어요.`);
                          },
                        },
                        {
                          icon: Trash2,
                          label: '장바구니에서 지우기',
                          tone: 'danger',
                          onSelect: () => dispatch({ type: 'removeShopping', id: s.id }),
                        },
                      ]}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {!sharing && done.length > 0 && (
          <div className="cart-actions">
            <button
              className="primary"
              onClick={() => {
                const names = done.map((s) => s.name);
                dispatch({ type: 'doneShoppingToFridge' });
                const what = names.length > 2 ? `${names.slice(0, 2).join(', ')} 외 ${names.length - 2}가지` : names.join(', ');
                notify(`${eulReul(what)} 냉장고에 넣고 식단을 다시 짰어요.`);
              }}
            >
              <Ic as={Refrigerator} />
              체크한 {done.length}개 냉장고에 넣기
            </button>
            <button className="secondary" onClick={() => dispatch({ type: 'clearDoneShopping' })}>
              <Ic as={ListX} />
              체크한 항목 지우기
            </button>
          </div>
        )}
      </section>

      <section>
        <h2 className="section-title">
          <Ic as={Leaf} size={20} />
          {month}월 제철 메뉴
        </h2>
        <p className="hint">지금 맛있는 메뉴예요. 메뉴를 누르면 만드는 법과 유튜브 영상을 볼 수 있어요.</p>
        <ul className="recs">
          {recs.map(({ recipe, have, missing }) => (
            <li key={recipe.id} className="rec">
              <div>
                <button className="link" onClick={() => showRecipe(recipe.id)}>
                  {recipe.name}
                </button>
                <p className="meta">
                  {have.length > 0 && <>있음: {have.join(', ')}</>}
                  {missing.length > 0 && <span className="missing">{have.length > 0 ? ' · ' : ''}사야 함: {missing.join(', ')}</span>}
                </p>
              </div>
              {missing.length === 0 ? (
                <span className="tag ok">
                  <Ic as={Check} size={12} />
                  바로 만들 수 있어요
                </span>
              ) : (
                <button className="mini" onClick={() => showRecipe(recipe.id)}>
                  <Ic as={ShoppingCart} size={14} />
                  {missing.length}가지 사기
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
