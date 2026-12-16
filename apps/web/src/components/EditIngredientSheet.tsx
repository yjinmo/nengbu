import { useState } from 'react';
import {
  allCategories,
  STORAGE_LABEL,
  STORAGE_PLACE,
  STORAGE_TYPES,
  type Ingredient,
  type StorageType,
} from '@nengbu/core';
import { Check, X } from 'lucide-react';
import { ActionSheet } from './ActionSheet';
import { Ic, STORAGE_ICON } from './icons';
import { type ViewProps } from './types';

/** 유통기한 (선택). 비워 두면 넣은 날짜와 종류별 기준으로 알림 */
export function ExpiryField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="field">
      <span>유통기한 (선택)</span>
      <div className="expiry-row">
        <input type="date" value={value} onChange={(e) => onChange(e.target.value)} aria-label="유통기한" />
        {value && (
          <button type="button" className="mini" onClick={() => onChange('')}>
            <Ic as={X} size={14} />
            지우기
          </button>
        )}
      </div>
      <span className="hint">넣으면 넣은 날짜 기준 대신 유통기한으로 D-day와 알림을 정해요.</span>
    </div>
  );
}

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
  const [expiresAt, setExpiresAt] = useState(item.expiresAt ?? '');
  const [memo, setMemo] = useState(item.memo ?? '');
  const categories = allCategories(state.settings);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const before = state;
    const next = dispatch({
      type: 'updateIngredient',
      id: item.id,
      patch: { name, category, storage, addedAt: addedAt || item.addedAt, expiresAt, memo },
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
        <ExpiryField value={expiresAt} onChange={setExpiresAt} />
        <label className="field">
          <span>메모</span>
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            rows={3}
            maxLength={200}
            placeholder="예: 반 개 남음, 찌개용으로 썰어 둠"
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
