import { RECIPES, seasonalRecommendations, STORAGE_LABEL, guessIngredient } from '@nengbu/core';
import { eulReul, type ViewProps } from './types';

export function SeasonView({ state, dispatch, notify, month, showRecipe }: ViewProps & { month: number }) {
  const recs = seasonalRecommendations(state.inventory, RECIPES, month);
  const pending = state.shopping.filter((s) => !s.done);
  const done = state.shopping.filter((s) => s.done);

  const addMissing = (names: string[], recipe: string) => {
    names.forEach((name) => dispatch({ type: 'addShopping', name, forRecipes: [recipe] }));
    notify(`${recipe} 재료 ${names.length}가지를 장보기에 담았어요.`);
  };

  return (
    <div className="stack">
      <section>
        <h2>{month}월 제철 메뉴</h2>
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
                  {have.length > 0 && missing.length > 0 && ' · '}
                  {missing.length > 0 && <span className="missing">없음: {missing.join(', ')}</span>}
                </p>
              </div>
              {missing.length === 0 ? (
                <span className="tag ok">바로 만들 수 있어요</span>
              ) : (
                <button className="secondary" onClick={() => addMissing(missing, recipe.name)}>
                  {missing.length}가지 담기
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>
          장보기 목록 <span className="count">{pending.length}</span>
        </h2>
        {state.shopping.length === 0 ? (
          <p className="hint">비어 있어요. 제철 메뉴나 식단에서 부족한 재료를 담아 보세요.</p>
        ) : (
          <ul className="shopping">
            {[...pending, ...done].map((s) => {
              const storage = guessIngredient(s.name)?.storage ?? 'fridge';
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
                  <button
                    className="ghost"
                    onClick={() => {
                      dispatch({ type: 'shoppingToFridge', id: s.id });
                      notify(`${eulReul(s.name)} ${STORAGE_LABEL[storage]}실에 넣고 식단을 다시 짰어요.`);
                    }}
                  >
                    {STORAGE_LABEL[storage]}실에 넣기
                  </button>
                  <button
                    className="ghost icon"
                    aria-label={`${s.name} 지우기`}
                    onClick={() => dispatch({ type: 'removeShopping', id: s.id })}
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {done.length > 0 && (
          <button className="secondary" onClick={() => dispatch({ type: 'clearDoneShopping' })}>
            체크한 항목 지우기
          </button>
        )}
      </section>
    </div>
  );
}
