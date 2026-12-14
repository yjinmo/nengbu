import { useMemo, useState } from 'react';
import {
  allRecipes,
  buildPantry,
  CATALOG,
  ingredientKey,
  MY_PREFIX,
  recipesWithIngredient,
  type AppState,
  type DishKind,
  type Recipe,
} from '@nengbu/core';
import { Check, ChefHat, ChevronRight, NotebookPen, Plus, X } from 'lucide-react';
import { ActionSheet } from './ActionSheet';
import { Ic } from './icons';

/** 받침에 따라 로/으로 (ㄹ 받침은 로) */
function euroRo(word: string): string {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return `${word}(으)로`;
  const jong = (c - 0xac00) % 28;
  return jong === 0 || jong === 8 ? `${word}로` : `${word}으로`;
}

const KINDS: DishKind[] = ['밥', '국·찌개', '반찬', '면', '일품', '간편식'];
const ALL_NAMES = [...new Set(CATALOG.flatMap((c) => [c.key, ...(c.aliases ?? [])]))];

/** 재료 하나로 만들 수 있는 메뉴 전부. 바로 만들 수 있는 것부터 보여 준다. */
export function DishesSheet({
  state,
  name,
  onOpenRecipe,
  onAddMine,
  onClose,
}: {
  state: AppState;
  /** 냉장고 재료 이름 */
  name: string;
  onOpenRecipe: (id: string) => void;
  onAddMine: () => void;
  onClose: () => void;
}) {
  const key = ingredientKey(name);
  const pantry = useMemo(() => buildPantry(state.inventory), [state.inventory]);
  const list = recipesWithIngredient(allRecipes(state), key)
    .map((r) => ({ recipe: r, missing: r.ingredients.filter((k) => !pantry.has(k)) }))
    .sort((a, b) => Number(!a.recipe.mine) - Number(!b.recipe.mine) || a.missing.length - b.missing.length || a.recipe.name.localeCompare(b.recipe.name, 'ko'));
  const ready = list.filter((x) => x.missing.length === 0).length;

  return (
    <ActionSheet
      title={`${euroRo(key)} 만들 수 있는 요리`}
      subtitle={list.length ? `${list.length}가지 · 지금 바로 ${ready}가지` : '아직 이 재료가 들어간 레시피가 없어요.'}
      onClose={onClose}
    >
      <button className="primary add-mine" onClick={onAddMine}>
        <Ic as={Plus} size={18} />
        나의 레시피 추가
      </button>
      {list.length > 0 && (
        <ul className="dish-list">
          {list.map(({ recipe, missing }) => (
            <li key={recipe.id}>
              <button className="dish-row" onClick={() => onOpenRecipe(recipe.id)}>
                <span className="dish-main">
                  <strong>
                    {recipe.name}
                    {recipe.mine && (
                      <span className="tag mine-tag">
                        <Ic as={ChefHat} size={12} />
                        나의 레시피
                      </span>
                    )}
                  </strong>
                  <span className="meta">
                    {recipe.kind} ·{' '}
                    {missing.length === 0 ? (
                      <span className="ok-text">바로 만들 수 있어요</span>
                    ) : (
                      <span className="missing">사야 함: {missing.join(', ')}</span>
                    )}
                  </span>
                </span>
                <Ic as={ChevronRight} size={18} className="ic chev" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </ActionSheet>
  );
}

/** 나의 레시피 추가·고치기 */
export function MyRecipeForm({
  state,
  initial,
  preset,
  onSave,
  onClose,
}: {
  state: AppState;
  initial?: Recipe;
  /** 처음부터 넣어 둘 재료 (재료 메뉴에서 열었을 때) */
  preset?: string;
  onSave: (recipe: Recipe) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [kind, setKind] = useState<DishKind>(initial?.kind ?? '반찬');
  const [ings, setIngs] = useState<string[]>(initial?.ingredients ?? (preset ? [ingredientKey(preset)] : []));
  const [ing, setIng] = useState('');
  const [steps, setSteps] = useState((initial?.steps ?? []).join('\n'));
  const [spicy, setSpicy] = useState(!!initial?.spicy);
  const names = useMemo(
    () => [...new Set([...state.inventory.map((i) => i.name), ...state.customNames.map((c) => c.name), ...ALL_NAMES])],
    [state.inventory, state.customNames],
  );

  const addIng = () => {
    const k = ing.trim() && ingredientKey(ing);
    if (k && !ings.includes(k)) setIngs([...ings, k]);
    setIng('');
  };
  const canSave = name.trim() !== '' && ings.length > 0;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    onSave({
      id: initial?.id ?? `${MY_PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      kind,
      ingredients: ings,
      steps: steps
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      ...(spicy ? { spicy: true } : {}),
      mine: true,
    });
  };

  return (
    <ActionSheet
      title={initial ? '나의 레시피 고치기' : '나의 레시피 추가'}
      subtitle="저장하면 식단을 짤 때 이 메뉴도 넣어요."
      onClose={onClose}
    >
      <form className="my-recipe" onSubmit={save}>
        <label className="field">
          <span>메뉴 이름</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 우리 집 두부조림" autoFocus={!initial} />
        </label>
        <label className="field">
          <span>종류</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as DishKind)}>
            {KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <div className="field">
          <span>꼭 필요한 재료</span>
          {ings.length > 0 && (
            <ul className="ing-chips">
              {ings.map((k) => (
                <li key={k}>
                  {k}
                  <button type="button" aria-label={`${k} 빼기`} onClick={() => setIngs(ings.filter((x) => x !== k))}>
                    <Ic as={X} size={14} style={{ margin: 0 }} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="ing-add">
            <input
              list="my-recipe-names"
              value={ing}
              onChange={(e) => setIng(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addIng();
                }
              }}
              placeholder="재료 이름"
            />
            <button type="button" className="secondary" onClick={addIng} disabled={!ing.trim()}>
              <Ic as={Plus} size={16} />
              추가
            </button>
          </div>
          <datalist id="my-recipe-names">
            {names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>
        <label className="field">
          <span>
            <Ic as={NotebookPen} size={14} /> 만드는 법 (한 줄에 한 단계)
          </span>
          <textarea
            className="memo-input"
            rows={5}
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            placeholder={'두부를 도톰하게 썬다\n간장·설탕·물을 섞어 붓고 졸인다'}
          />
        </label>
        <label className="check-line">
          <input type="checkbox" checked={spicy} onChange={(e) => setSpicy(e.target.checked)} />
          매운 메뉴예요 (어린이 설정이면 식단에서 빼요)
        </label>
        <button className="primary" disabled={!canSave}>
          <Ic as={Check} size={18} />
          {initial ? '고친 내용 저장' : '레시피 저장'}
        </button>
      </form>
    </ActionSheet>
  );
}
