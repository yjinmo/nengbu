import { guessIngredient, normalizeName, STORAGE_PLACE, type AppState } from '@nengbu/core';
import { Check, ShoppingCart } from 'lucide-react';
import { Ic, STORAGE_ICON } from './icons';
import { eulReul, type Dispatch } from './types';

/** 사야 함 재료 하나에 대한 선택: 장바구니에 담기 / 이미 있음(냉장고에 넣기) */
export function NeedActions({
  name,
  forRecipes,
  state,
  dispatch,
  notify,
}: {
  name: string;
  forRecipes: string[];
  state: AppState;
  dispatch: Dispatch;
  notify: (msg: string) => void;
}) {
  const inCart = state.shopping.some((s) => !s.done && normalizeName(s.name) === normalizeName(name));
  const storage = guessIngredient(name, state.customNames)?.storage ?? 'fridge';
  return (
    <div className="need-actions">
      <button
        className={`mini ${inCart ? 'done' : ''}`}
        disabled={inCart}
        onClick={() => {
          dispatch({ type: 'addShopping', name, forRecipes });
          notify(`${eulReul(name)} 장바구니에 담았어요.`);
        }}
      >
        <Ic as={inCart ? Check : ShoppingCart} size={14} />
        {inCart ? '담았어요' : '장바구니'}
      </button>
      <button
        className="mini have"
        onClick={() => {
          dispatch({ type: 'haveIngredient', name });
          notify(`${eulReul(name)} ${STORAGE_PLACE[storage]}에 넣고 식단을 다시 짰어요.`);
        }}
      >
        <Ic as={STORAGE_ICON[storage]} size={14} />
        이미 있음
      </button>
    </div>
  );
}
