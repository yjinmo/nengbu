import { useState } from 'react';
import { allCategories, CATEGORIES, cleanCategoryName, MEAL_SLOTS, STORAGE_LABEL, STORAGE_TYPES, type MealSlot, type StorageType } from '@nengbu/core';
import { Baby, BellRing, Heart, Layers, Lightbulb, Plus, RotateCcw, Tags, Utensils, X } from 'lucide-react';
import { categoryIcon, Ic, SLOT_ICON, STORAGE_ICON } from './icons';
import type { ViewProps } from './types';

export function SettingsView({ state, dispatch, notify }: ViewProps) {
  const { settings } = state;
  const [newCat, setNewCat] = useState('');

  const addCat = (e: React.FormEvent) => {
    e.preventDefault();
    const name = cleanCategoryName(newCat);
    if (!name) return;
    const next = dispatch({ type: 'addCategory', name });
    if (next.settings.customCategories.length === settings.customCategories.length) {
      notify(`'${name}' 종류는 이미 있어요.`);
      return;
    }
    notify(`'${name}' 종류를 추가했어요. 재료를 넣거나 고칠 때 고를 수 있어요.`);
    setNewCat('');
  };

  const removeCat = (name: string) => {
    const used = state.inventory.filter((i) => i.category === name).length;
    dispatch({ type: 'removeCategory', name });
    notify(used ? `'${name}' 종류를 지웠어요. 이 종류였던 재료 ${used}개는 기타로 옮겼어요.` : `'${name}' 종류를 지웠어요.`);
  };

  const toggleSlot = (slot: MealSlot) => {
    const has = settings.slots.includes(slot);
    if (has && settings.slots.length === 1) return;
    const slots = has ? settings.slots.filter((s) => s !== slot) : [...settings.slots, slot];
    dispatch({ type: 'updateSettings', patch: { slots } });
  };

  const setLimit = (storage: StorageType, category: string, v: string) => {
    const n = Math.max(1, Math.min(999, Math.round(Number(v) || 1)));
    dispatch({
      type: 'updateSettings',
      patch: {
        thresholds: { ...settings.thresholds, [storage]: { ...settings.thresholds[storage], [category]: n } },
      },
    });
  };

  return (
    <div className="stack">
      <section className="panel">
        <h2 className="icon-head">
          <Ic as={Utensils} size={20} />
          식단에 넣을 끼니
        </h2>
        <div className="chips">
          {MEAL_SLOTS.map((s) => (
            <button
              key={s}
              className={`chip ${settings.slots.includes(s) ? 'on' : ''}`}
              aria-pressed={settings.slots.includes(s)}
              onClick={() => toggleSlot(s)}
            >
              <Ic as={SLOT_ICON[s]} size={15} />
              {s}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <label className="switch">
          <input
            type="checkbox"
            checked={settings.kids}
            onChange={(e) => dispatch({ type: 'updateSettings', patch: { kids: e.target.checked } })}
          />
          <span>
            <strong>
              <Ic as={Baby} /> 어린이가 있어요
            </strong>
            <span className="hint">매운 메뉴는 빼고, 달걀말이·카레·장조림처럼 아이들이 잘 먹는 메뉴를 먼저 넣어요.</span>
          </span>
        </label>
        <label className="switch">
          <input
            type="checkbox"
            checked={settings.allowShopping}
            onChange={(e) => dispatch({ type: 'updateSettings', patch: { allowShopping: e.target.checked } })}
          />
          <span>
            <strong>
              <Ic as={Lightbulb} /> 추천 식단 보여주기
            </strong>
            <span className="hint">재료를 1~2가지만 사면 만들 수 있는 메뉴를 날마다 추천해요. 제철 메뉴를 먼저 보여 드려요.</span>
          </span>
        </label>
      </section>

      <section className="panel">
        <h2 className="icon-head">
          <Ic as={Layers} size={20} />
          재료 종류
        </h2>
        <p className="hint">재료를 넣거나 고칠 때 고르는 종류예요. 필요한 종류를 직접 추가할 수 있어요.</p>
        <ul className="chips wrap">
          {CATEGORIES.map((c) => (
            <li key={c} className="chip base">
              <Ic as={categoryIcon(c)} size={13} />
              {c}
            </li>
          ))}
          {settings.customCategories.map((c) => (
            <li key={c} className="chip custom">
              <Ic as={categoryIcon(c)} size={13} />
              {c}
              <button className="chip-x" aria-label={`${c} 종류 지우기`} onClick={() => removeCat(c)}>
                <Ic as={X} size={14} style={{ margin: 0 }} />
              </button>
            </li>
          ))}
        </ul>
        <form className="cat-add" onSubmit={addCat}>
          <input
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            placeholder="새 종류 이름 (예: 소스·양념, 음료)"
            maxLength={20}
            aria-label="새 재료 종류 이름"
          />
          <button className="secondary" disabled={!newCat.trim()}>
            <Ic as={Plus} />
            추가
          </button>
        </form>
        {settings.customCategories.length > 0 && (
          <p className="hint">직접 추가한 종류를 지우면 그 종류였던 재료는 기타로 옮겨요. 알림 기준은 아래 표에서 정해요.</p>
        )}
      </section>

      {settings.liked.length > 0 && (
        <section className="panel">
          <h2 className="icon-head">
            <Ic as={Heart} size={20} />
            좋아하는 재료
          </h2>
          <p className="hint">이 재료가 들어간 메뉴를 식단에 더 자주 넣어요. 냉장고 화면의 좋아요 버튼으로 정해요.</p>
          <ul className="chips wrap">
            {settings.liked.map((k) => (
              <li key={k} className="chip custom liked">
                <Ic as={Heart} size={13} fill="currentColor" />
                {k}
                <button
                  className="chip-x"
                  aria-label={`${k} 좋아요 해제`}
                  onClick={() => dispatch({ type: 'toggleLiked', name: k })}
                >
                  <Ic as={X} size={14} style={{ margin: 0 }} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {state.customNames.length > 0 && (
        <section className="panel">
          <h2 className="icon-head">
            <Ic as={Tags} size={20} />
            내가 추가한 재료 이름
          </h2>
          <p className="hint">재료 사전에 없던 이름이에요. 재료를 넣을 때 자동완성에 나와요.</p>
          <ul className="chips wrap">
            {state.customNames.map((c) => (
              <li key={c.name} className="chip custom">
                {c.name}
                <span className="meta"> {c.category}</span>
                <button
                  className="chip-x"
                  aria-label={`${c.name} 자동완성에서 지우기`}
                  onClick={() => dispatch({ type: 'removeCustomName', name: c.name })}
                >
                  <Ic as={X} size={14} style={{ margin: 0 }} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel">
        <h2 className="icon-head">
          <Ic as={BellRing} size={20} />
          오래된 재료 알림 기준
        </h2>
        <p className="hint">넣은 날부터 이 일수가 지나면 오래됐다고 알려 드려요. 기준 며칠 전부터는 곧 오래된다고 표시해요.</p>
        <div className="limits-wrap">
        <table className="limits">
          <thead>
            <tr>
              <th scope="col">종류 <span className="unit">(일)</span></th>
              {STORAGE_TYPES.map((s) => (
                <th scope="col" key={s} className={s}>
                  <Ic as={STORAGE_ICON[s]} size={14} />
                  {STORAGE_LABEL[s]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {allCategories(settings).map((c) => (
              <tr key={c}>
                <th scope="row">{c}</th>
                {STORAGE_TYPES.map((s) => (
                  <td key={s}>
                    <input
                      type="number"
                      min={1}
                      inputMode="numeric"
                      aria-label={`${c} ${STORAGE_LABEL[s]} 기준 일수`}
                      value={settings.thresholds[s][c] ?? settings.thresholds[s]['기타'] ?? 7}
                      onChange={(e) => setLimit(s, c, e.target.value)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <button
          className="secondary"
          onClick={() => {
            dispatch({ type: 'resetThresholds' });
            notify('알림 기준을 기본값으로 되돌렸어요.');
          }}
        >
          <Ic as={RotateCcw} />
          기본값으로 되돌리기
        </button>
      </section>
    </div>
  );
}
