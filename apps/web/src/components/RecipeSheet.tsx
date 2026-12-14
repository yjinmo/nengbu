import { useEffect, useRef, useState } from 'react';
import { allRecipes, buildPantry, recipeById, recipeDetail, type AppState } from '@nengbu/core';
import { NeedActions } from './NeedActions';
import { Camera, ChefHat, Check, ImagePlus, Pencil, ScanText, Trash2, Baby, CirclePlay, CirclePlus, CookingPot, Droplet, ExternalLink, NotebookPen, ShoppingBasket, X } from 'lucide-react';
import { Ic } from './icons';
import { ActionSheet } from './ActionSheet';
import { MyRecipeForm } from './MyRecipe';
import { eulReul, type Dispatch } from './types';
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
  const recipes = allRecipes(state);
  const recipe = recipeById(recipes, recipeId);
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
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
          <h2 id="recipe-title">
            {recipe.name}
            {recipe.mine && (
              <span className="tag mine-tag">
                <Ic as={ChefHat} size={12} />
                나의 레시피
              </span>
            )}
          </h2>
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

        {recipe.mine && (
          <div className="row-end mine-actions">
            <button className="secondary" onClick={() => setEditing(true)}>
              <Ic as={Pencil} size={16} />
              고치기
            </button>
            <button className="ghost danger-text" onClick={() => setConfirmDel(true)}>
              <Ic as={Trash2} size={16} />
              지우기
            </button>
          </div>
        )}

        {!isKit && !recipe.mine && (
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
      {editing && (
        <MyRecipeForm
          state={state}
          initial={recipe}
          onSave={(r) => {
            dispatch({ type: 'saveMyRecipe', recipe: r });
            notify('나의 레시피를 고쳤어요.');
            setEditing(false);
          }}
          onClose={() => setEditing(false)}
        />
      )}
      {confirmDel && (
        <ActionSheet
          title={`${recipe.name} 지우기`}
          subtitle="식단과 또 먹기에서도 빠져요. 되돌릴 수 없어요."
          onClose={() => setConfirmDel(false)}
          actions={[
            {
              icon: Trash2,
              label: '나의 레시피 지우기',
              tone: 'danger',
              keepOpen: true,
              onSelect: () => {
                ref.current?.close();
                dispatch({ type: 'removeMyRecipe', id: recipe.id });
                notify(`나의 레시피 ${eulReul(recipe.name)} 지웠어요.`);
              },
            },
          ]}
        />
      )}
    </dialog>
  );
}

/** 밀키트 조리법: 등록한 사진을 보여 주고, 여기서 더 올리거나 지울 수 있다 */
function KitRecipe({
  photos,
  text,
  ocr,
  add,
  remove,
  saveText,
  readText,
  notify,
}: ReturnType<typeof useKitPhotos> & { notify: (msg: string) => void }) {
  const [zoom, setZoom] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const read = () =>
    readText()
      .then((t) => notify(t ? '조리법 글자를 저장했어요.' : '사진에서 글자를 찾지 못했어요. 글자가 잘 보이게 다시 찍어 보세요.'))
      .catch(() => notify('글자를 읽지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'));
  return (
    <>
      {(text || editing || ocr !== null) && (
        <>
          <h3 className="icon-head">
            <Ic as={ScanText} size={17} />
            조리법 글자
          </h3>
          {ocr !== null ? (
            <div className="ocr-progress" role="status">
              <span>사진 글자를 읽고 있어요… {Math.round(ocr * 100)}%</span>
              <div className="bar">
                <i style={{ width: `${Math.max(4, ocr * 100)}%` }} />
              </div>
            </div>
          ) : editing ? (
            <div className="memo-edit">
              <textarea className="memo-input kit-text-input" rows={10} value={draft} onChange={(e) => setDraft(e.target.value)} />
              <div className="row-end">
                <button className="mini" onClick={() => setEditing(false)}>
                  취소
                </button>
                <button
                  className="mini have"
                  onClick={() => {
                    saveText(draft).then(() => notify(draft.trim() ? '조리법 글자를 고쳤어요.' : '조리법 글자를 지웠어요.'));
                    setEditing(false);
                  }}
                >
                  <Ic as={Check} size={14} />
                  저장
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="kit-text">{text}</p>
              <div className="row-end">
                <button
                  className="mini"
                  onClick={() => {
                    setDraft(text);
                    setEditing(true);
                  }}
                >
                  <Ic as={Pencil} size={14} />
                  고치기
                </button>
              </div>
            </>
          )}
        </>
      )}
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
      {photos.length > 0 && ocr === null && !editing && (
        <button className="secondary ocr-btn" onClick={read}>
          <Ic as={ScanText} />
          {text ? '사진 글자 다시 읽기 (지금 글자를 바꿔요)' : '사진 글자를 텍스트로 바꾸기'}
        </button>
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
                .then((saved) => notify(`조리법 사진 ${saved.length}장을 올렸어요.`))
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
