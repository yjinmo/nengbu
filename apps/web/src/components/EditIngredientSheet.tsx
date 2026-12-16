import { useState } from 'react';
import {
  allCategories,
  STORAGE_LABEL,
  STORAGE_PLACE,
  STORAGE_TYPES,
  type Ingredient,
  type StorageType,
} from '@nengbu/core';
import { Check } from 'lucide-react';
import { ActionSheet } from './ActionSheet';
import { Ic, STORAGE_ICON } from './icons';
import { type ViewProps } from './types';

/** 넣은 재료의 이름·종류·보관·넣은 날짜·메모 고치기 */
export function EditIngredientSheet({
  item,
  state,
  today,
  dispatch,
  notify,
  onClose,
}: Pick<ViewProps, 'state' | 'today' | 'dispatch' | 'notify'> & { item: Ingredient; onClose: () => void }) {
  const [name, setName] = useState(item.name);
  const [category, setCategory] = useState(item.category);
  const [storage, setStorage] = useState<StorageType>(item.storage);
  const [addedAt, setAddedAt] = useState(item.addedAt);
  const [memo, setMemo] = useState(item.memo ?? '');
  const categories = allCategories(state.settings);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const before = state;
    const next = dispatch({
      type: 'updateIngredient',
      id: item.id,
      patch: { name, category, storage, addedAt: addedAt || item.addedAt, memo },
    });
    if (next === before) {
      notify('바뀐 내용이 없어요.');
    } else if (next.plan !== before.plan) {
      notify(`${name.trim()} 정보를 고쳤어요. 오늘부터 식단도 맞춰 바꿨어요.`);
    } else {
      notify(`${name.trim()} 정보를 고쳤어요.`);
    }
    onClose();
  };

  return (
    <ActionSheet title="재료 고치기" subtitle={`${item.name} · ${STORAGE_PLACE[item.storage]}`} onClose={onClose}>
      <form className="add add-sheet" onSubmit={save}>
        <label className="field">
          <span>재료 이름</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" required />
        </label>
        <label className="field">
          <span>종류</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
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
                onClick={() => setStorage(s)}
              >
                <Ic as={STORAGE_ICON[s]} />
                {STORAGE_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>넣은 날짜</span>
          <input type="date" value={addedAt} max={today} onChange={(e) => setAddedAt(e.target.value)} required />
        </label>
        <label className="field">
          <span>메모</span>
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            rows={3}
            maxLength={200}
            placeholder="예: 반 개 남음, 유통기한 12/20, 찌개용으로 썰어 둠"
          />
        </label>
        <button className="primary" disabled={!name.trim()}>
          <Ic as={Check} size={18} />
          저장
        </button>
      </form>
    </ActionSheet>
  );
}
