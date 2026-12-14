import { useEffect, useRef } from 'react';
import { buildPantry, recipeById, recipeDetail, RECIPES, type AppState } from '@nengbu/core';
import { NeedActions } from './NeedActions';
import { Baby, CirclePlay, CirclePlus, CookingPot, Droplet, ExternalLink, NotebookPen, ShoppingBasket, X } from 'lucide-react';
import { Ic } from './icons';
import type { Dispatch } from './types';

export function RecipeSheet({
  recipeId,
  state,
  dispatch,
  notify,
  onClose,
}: {
  recipeId: string;
  state: AppState;
  dispatch: Dispatch;
  notify: (msg: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const recipe = recipeById(RECIPES, recipeId);
  if (!recipe) return null;
  const detail = recipeDetail(recipe);
  const pantry = buildPantry(state.inventory);
  const line = (k: string) => (
    <li key={k} className={pantry.has(k) ? 'have' : 'need'}>
      {k}
      <span>{pantry.has(k) ? '있음' : '없음'}</span>
    </li>
  );

  return (
    <dialog
      ref={ref}
      className="sheet"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby="recipe-title"
    >
      <div className="sheet-body">
        <header>
          <h2 id="recipe-title">{recipe.name}</h2>
          <button className="ghost icon" onClick={() => ref.current?.close()} aria-label="닫기">
            <Ic as={X} size={20} style={{ margin: 0 }} />
          </button>
        </header>

        {state.favorites.find((f) => f.recipeId === recipe.id)?.memo && (
          <p className="memo">
            <Ic as={NotebookPen} size={15} /> 내 메모: {state.favorites.find((f) => f.recipeId === recipe.id)!.memo}</p>
        )}
        <h3 className="icon-head">
          <Ic as={ShoppingBasket} size={17} />
          재료
        </h3>
        <ul className="ing">{recipe.ingredients.map(line)}</ul>
        {recipe.ingredients.some((k) => !pantry.has(k)) && (
          <ul className="need-list">
            {recipe.ingredients
              .filter((k) => !pantry.has(k))
              .map((k) => (
                <li key={k}>
                  <strong>{k}</strong>
                  <NeedActions name={k} forRecipes={[recipe.name]} {...{ state, dispatch, notify }} />
                </li>
              ))}
          </ul>
        )}
        {recipe.optional && recipe.optional.length > 0 && (
          <>
            <h3 className="icon-head">
              <Ic as={CirclePlus} size={17} />
              있으면 좋은 재료
            </h3>
            <ul className="ing">{recipe.optional.map(line)}</ul>
          </>
        )}
        {recipe.seasonings && <p className="hint"><Ic as={Droplet} size={14} /> 양념: {recipe.seasonings.join(', ')}</p>}
        {recipe.spicy && state.settings.kids && (
          <p className="kid-note">
            <Ic as={Baby} size={15} /> 매운 메뉴예요. 아이 몫은 고춧가루·고추장을 넣기 전에 덜어 두세요.</p>
        )}

        {detail.steps.length > 0 && (
          <>
            <h3 className="icon-head">
              <Ic as={CookingPot} size={17} />
              만드는 법
            </h3>
            <ol className="steps">
              {detail.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </>
        )}

        <div className="links">
          <a className="primary" href={detail.youtubeUrl} target="_blank" rel="noreferrer">
            <Ic as={CirclePlay} size={18} />
            유튜브에서 영상 보기
          </a>
          <a className="secondary" href={detail.source ?? detail.webUrl} target="_blank" rel="noreferrer">
            <Ic as={ExternalLink} />
            {detail.source ? '참고한 레시피 보기' : '만개의레시피에서 보기'}
          </a>
        </div>
      </div>
    </dialog>
  );
}
