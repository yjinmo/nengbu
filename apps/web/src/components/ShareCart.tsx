import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { Ic } from './icons';
import { shoppingShareText, type ShoppingItem } from '@nengbu/core';

/** 장바구니에서 고른 항목만 공유 (휴대폰은 공유 창, PC는 복사) */
export function ShareCart({
  items,
  today,
  notify,
  onClose,
}: {
  items: ShoppingItem[];
  today: string;
  notify: (msg: string) => void;
  onClose: () => void;
}) {
  // 기본: 아직 안 산 항목은 모두 선택
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(items.filter((i) => !i.done).map((i) => i.id)),
  );
  const allChecked = items.length > 0 && selected.size === items.length;
  const picked = items.filter((i) => selected.has(i.id));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const share = async () => {
    if (picked.length === 0) return;
    const text = shoppingShareText(picked, today);
    try {
      if (navigator.share) {
        await navigator.share({ title: '장보기 목록', text });
        onClose();
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // 사용자가 공유 창을 닫음
    }
    try {
      await navigator.clipboard.writeText(text);
      notify(`${picked.length}가지를 복사했어요. 메신저에 붙여 넣으세요.`);
      onClose();
    } catch {
      notify('공유하지 못했어요. 브라우저에서 공유·복사를 허용해 주세요.');
    }
  };

  return (
    <div className="share-cart">
      <label className="share-all">
        <input
          type="checkbox"
          checked={allChecked}
          ref={(el) => {
            if (el) el.indeterminate = selected.size > 0 && !allChecked;
          }}
          onChange={() => setSelected(allChecked ? new Set() : new Set(items.map((i) => i.id)))}
        />
        <strong>전체 선택</strong>
        <span className="meta">
          {selected.size}/{items.length}
        </span>
      </label>
      <ul className="share-list">
        {items.map((i) => (
          <li key={i.id}>
            <label>
              <input type="checkbox" checked={selected.has(i.id)} onChange={() => toggle(i.id)} />
              <span className={i.done ? 'bought' : ''}>
                {i.name}
                {i.forRecipes.length > 0 && <span className="meta"> {i.forRecipes.join(', ')}</span>}
                {i.done && <span className="meta"> (산 것)</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="row-end">
        <button className="mini" onClick={onClose}>
          취소
        </button>
        <button className="primary" disabled={picked.length === 0} onClick={share}>
          <Ic as={Share2} size={18} />
          {picked.length}가지 공유하기
        </button>
      </div>
    </div>
  );
}
