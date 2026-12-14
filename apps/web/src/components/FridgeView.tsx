import { useMemo, useState } from 'react';
import {
  CATALOG,
  CATEGORIES,
  findCatalogEntry,
  freshnessOf,
  guessIngredient,
  STORAGE_LABEL,
  STORAGE_PLACE,
  STORAGE_TYPES,
  type Category,
  type Ingredient,
  type StorageType,
} from '@nengbu/core';
import { eulReul, formatDate, type ViewProps } from './types';

const ALL_NAMES = [...new Set(CATALOG.flatMap((c) => [c.key, ...(c.aliases ?? [])]))];

type CategoryFilter = Category | '전체';

export function FridgeView({ state, today, dispatch, notify }: ViewProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('전체');
  const [storage, setStorage] = useState<StorageType>('fridge');
  const [storageTouched, setStorageTouched] = useState(false);

  const guess = guessIngredient(name);
  /** 전체를 고르면 이름으로 종류를 자동으로 정한다 */
  const finalCategory: Category = category !== '전체' ? category : (guess?.category ?? '기타');

  const names = useMemo(
    () =>
      category === '전체'
        ? ALL_NAMES
        : [...new Set(CATALOG.filter((c) => c.category === category).flatMap((c) => [c.key, ...(c.aliases ?? [])]))],
    [category],
  );

  const onName = (v: string) => {
    setName(v);
    const g = guessIngredient(v);
    if (g && !storageTouched) setStorage(g.storage);
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    dispatch({ type: 'addIngredient', name, category: finalCategory, storage });
    notify(`${eulReul(name.trim())} ${STORAGE_PLACE[storage]}에 넣었어요.`);
    setName('');
    setStorageTouched(false);
  };

  const remove = (item: Ingredient) => {
    const next = dispatch({ type: 'removeIngredient', id: item.id });
    const changed = (next.plan?.days ?? [])
      .filter((d) => d.date >= today)
      .flatMap((d) => d.meals)
      .filter((m) => m.replacedFrom).length;
    notify(
      changed > 0
        ? `${eulReul(item.name)} 뺐어요. 오늘부터 식단 ${changed}끼를 바꿨어요.`
        : `${eulReul(item.name)} 뺐어요. 바뀐 식단은 없어요.`,
    );
  };

  return (
    <div className="stack">
      <form className="panel add" onSubmit={add}>
        <h2>재료 넣기</h2>
        <label className="field">
          <span>종류</span>
          <select value={category} onChange={(e) => setCategory(e.target.value as CategoryFilter)}>
            <option value="전체">전체</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>재료 이름</span>
          <input
            value={name}
            onChange={(e) => onName(e.target.value)}
            list="ingredient-names"
            placeholder={category === '전체' ? '예: 돼지고기 목살, 대파' : `${category} 이름`}
            autoComplete="off"
          />
          <datalist id="ingredient-names">
            {names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          {category === '전체' && name.trim() && (
            <span className="hint">종류: {finalCategory}{guess ? '' : ' (자동으로 못 찾아서 기타로 넣어요)'}</span>
          )}
        </label>
        <div className="field">
          <span>보관</span>
          <div className="seg" role="radiogroup" aria-label="보관 방식">
            {STORAGE_TYPES.map((s) => (
              <button
                type="button"
                key={s}
                role="radio"
                aria-checked={storage === s}
                className={`${s} ${storage === s ? 'on' : ''}`}
                onClick={() => {
                  setStorage(s);
                  setStorageTouched(true);
                }}
              >
                {STORAGE_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
        <button className="primary" disabled={!name.trim()}>
          넣기
        </button>
        <p className="hint">넣은 날짜({formatDate(today)})가 자동으로 기록돼요.</p>
      </form>

      {state.inventory.length === 0 ? (
        <div className="empty">
          <p>냉장고가 비어 있어요.</p>
          <p className="hint">있는 재료를 넣으면 오늘부터 일주일 식단을 짜 드려요.</p>
        </div>
      ) : (
        STORAGE_TYPES.map((s) => (
          <Shelf key={s} storage={s} {...{ state, today }} onRemove={remove} />
        ))
      )}
    </div>
  );
}

function Shelf({
  storage,
  state,
  today,
  onRemove,
}: {
  storage: StorageType;
  state: ViewProps['state'];
  today: string;
  onRemove: (i: Ingredient) => void;
}) {
  const items = useMemo(
    () =>
      state.inventory
        .filter((i) => i.storage === storage)
        .map((item) => ({ item, f: freshnessOf(item, today, state.settings.thresholds) }))
        .sort((a, b) => b.f.ratio - a.f.ratio),
    [state.inventory, state.settings.thresholds, storage, today],
  );
  if (items.length === 0) return null;
  return (
    <section className={`shelf ${storage}`}>
      <h2>
        {STORAGE_LABEL[storage]} <span className="count">{items.length}</span>
      </h2>
      <ul>
        {items.map(({ item, f }) => (
          <li key={item.id} className={`item ${f.status}`}>
            <div className="item-main">
              <strong>{item.name}</strong>
              <span className="meta">
                {item.category}
                {!findCatalogEntry(item.name) && ' · 식단에 아직 안 쓰는 재료'}
              </span>
            </div>
            <div className="age" title={`${formatDate(item.addedAt)}에 넣음 · 기준 ${f.limit}일`}>
              <div className="bar">
                <i style={{ width: `${Math.min(100, f.ratio * 100)}%` }} />
              </div>
              <span>
                {f.days === 0 ? '오늘 넣음' : `${f.days}일째`}
                {f.status === 'old' && ' · 오래됐어요'}
                {f.status === 'soon' && ` · ${f.remaining}일 남음`}
              </span>
            </div>
            <button className="ghost" onClick={() => onRemove(item)} aria-label={`${item.name} 빼기`}>
              빼기
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
