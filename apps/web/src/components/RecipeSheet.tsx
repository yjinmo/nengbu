import { useEffect, useRef, useState } from 'react';
import { buildPantry, recipeById, recipeDetail, RECIPES, type AppState } from '@nengbu/core';
import { NeedActions } from './NeedActions';
import { Camera, ImagePlus, Trash2, Baby, CirclePlay, CirclePlus, CookingPot, Droplet, ExternalLink, NotebookPen, ShoppingBasket, X } from 'lucide-react';
import { Ic } from './icons';
import type { Dispatch } from './types';
import { useKitPhotos } from '../kitPhotos';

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
  const isKit = recipe?.kind === '밀키트';
  const kit = useKitPhotos(isKit ? recipe!.name : null);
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

        {isKit && <KitRecipe {...kit} notify={notify} />}

        {!isKit && detail.steps.length > 0 && (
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

        {!isKit && (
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
        )}
      </div>
    </dialog>
  );
}

/** 밀키트 조리법: 등록한 사진을 보여 주고, 여기서 더 올리거나 지울 수 있다 */
function KitRecipe({
  photos,
  add,
  remove,
  notify,
}: ReturnType<typeof useKitPhotos> & { notify: (msg: string) => void }) {
  const [zoom, setZoom] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <>
      <h3 className="icon-head">
        <Ic as={CookingPot} size={17} />
        조리법 사진
      </h3>
      {photos.length === 0 ? (
        <p className="hint">아직 조리법 사진이 없어요. 밀키트 포장 뒷면의 조리법을 찍어 올려 두면 여기서 볼 수 있어요.</p>
      ) : (
        <ul className="kit-photos">
          {photos.map((p, i) => (
            <li key={p.id}>
              <button className="kit-photo" onClick={() => setZoom(p.url)} aria-label={`조리법 사진 ${i + 1} 크게 보기`}>
                <img src={p.url} alt={`조리법 사진 ${i + 1}`} />
              </button>
              {confirm === p.id ? (
                <span className="row-end">
                  <button className="mini" onClick={() => setConfirm(null)}>
                    취소
                  </button>
                  <button
                    className="mini danger"
                    onClick={() => {
                      remove(p.id).then(() => notify('조리법 사진을 지웠어요.'));
                      setConfirm(null);
                    }}
                  >
                    <Ic as={Trash2} size={14} />
                    정말 지우기
                  </button>
                </span>
              ) : (
                <span className="row-end">
                  <button className="mini" onClick={() => setConfirm(p.id)}>
                    <Ic as={Trash2} size={14} />
                    사진 지우기
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <label className="photo-pick">
        <Ic as={photos.length ? ImagePlus : Camera} size={18} />
        {photos.length ? '사진 더 올리기' : '조리법 사진 올리기'}
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            if (files.length)
              add(files)
                .then((n) => notify(`조리법 사진 ${n}장을 올렸어요.`))
                .catch(() => notify('사진을 저장하지 못했어요. 다시 시도해 주세요.'));
          }}
        />
      </label>
      {zoom && (
        <div className="photo-zoom" role="dialog" aria-label="조리법 사진" onClick={() => setZoom(null)}>
          <img src={zoom} alt="조리법 사진 크게 보기" />
          <button className="ghost icon" aria-label="닫기">
            <Ic as={X} size={22} style={{ margin: 0 }} />
          </button>
        </div>
      )}
    </>
  );
}
