import { useMemo, useRef, useState } from 'react';
import {
  allRecipes,
  ingredientKey,
  recipesWithIngredient,
  findCatalogEntry,
  ddayLabel,
  freshnessOf,
  isLiked,
  isPriority,
  isKitItem,
  STORAGE_LABEL,
  STORAGE_PLACE,
  STORAGE_TYPES,
  type Ingredient,
  type StorageType,
} from '@nengbu/core';
import { eulReul, formatDate, type ViewProps } from './types';
import { ChefHat, Flame, FlameKindling, Heart, HeartOff, NotebookPen, Pencil, Plus, Trash2 } from 'lucide-react';
import { DishesSheet, MyRecipeForm } from './MyRecipe';
import { ActionSheet } from './ActionSheet';
import { categoryIcon, Ic, STORAGE_ICON } from './icons';
import { EditIngredientSheet } from './EditIngredientSheet';

type ShelfFilter = StorageType | 'all';

export function FridgeView({ state, today, dispatch, notify, openAdd, showRecipe }: ViewProps) {
  const [dishesFor, setDishesFor] = useState<string | null>(null);
  const [myForm, setMyForm] = useState<string | null>(null);
  const [shelf, setShelf] = useState<ShelfFilter>('all');
  const [selected, setSelected] = useState<Ingredient | null>(null);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const priorityItems = state.inventory.filter((i) => isPriority(i, state.settings.thresholds));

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

  const counts = Object.fromEntries(
    STORAGE_TYPES.map((s) => [s, state.inventory.filter((i) => i.storage === s).length]),
  ) as Record<StorageType, number>;
  const like = (item: Ingredient) => {
    const was = isLiked(item.name, state.settings.liked);
    dispatch({ type: 'toggleLiked', name: item.name });
    notify(was ? `${item.name} 좋아요를 해제했어요.` : `${eulReul(item.name)} 좋아하는 재료로 정했어요. 식단에 더 자주 넣을게요.`);
  };
  const setPrio = (item: Ingredient, on: boolean) => {
    dispatch({ type: 'setPriority', id: item.id, priority: on });
    notify(on ? `${eulReul(item.name)} 우선 소진 재료로 정했어요. 앞쪽 날짜 식단에 먼저 넣어요.` : `${item.name}의 우선 소진을 해제했어요.`);
  };

  return (
    <div className="stack">

      {priorityItems.length > 0 && (
        <div className="panel notice prio-summary">
          <p>
            <strong>
              <Ic as={Flame} /> 우선 소진 {priorityItems.length}가지
            </strong>
            <span className="meta"> {priorityItems.map((i) => i.name).join(', ')}</span>
          </p>
          <p className="hint">고기·해산물처럼 금방 상하는 재료는 자동으로 우선 소진돼요. 재료를 눌러 직접 정할 수도 있어요.</p>
        </div>
      )}

      {state.inventory.length === 0 ? (
        <div className="empty">
          <p>냉장고가 비어 있어요.</p>
          <p className="hint">있는 재료를 넣으면 오늘부터 일주일 식단을 짜 드려요.</p>
          <button className="primary" onClick={openAdd}>
            <Ic as={Plus} size={18} />
            재료 넣기
          </button>
          <p className="hint">오른쪽 아래 + 버튼으로 어느 화면에서든 넣을 수 있어요.</p>
        </div>
      ) : (
        <>
          <div className="filter-chips" role="tablist" aria-label="보관 장소">
            <button role="tab" aria-selected={shelf === 'all'} className={shelf === 'all' ? 'on' : ''} onClick={() => setShelf('all')}>
              전체 <span>{state.inventory.length}</span>
            </button>
            {STORAGE_TYPES.filter((s) => counts[s] > 0).map((s) => (
              <button key={s} role="tab" aria-selected={shelf === s} className={`${s} ${shelf === s ? 'on' : ''}`} onClick={() => setShelf(s)}>
                <Ic as={STORAGE_ICON[s]} size={15} />
                {STORAGE_LABEL[s]} <span>{counts[s]}</span>
              </button>
            ))}
          </div>
          {STORAGE_TYPES.filter((s) => shelf === 'all' || shelf === s).map((s) => (
            <Shelf key={s} storage={s} {...{ state, today }} onOpen={setSelected} onRemove={remove} />
          ))}
          <p className="hint center">재료를 누르면 고치기·메모·좋아요·우선 소진·빼기를 고를 수 있어요. 왼쪽으로 밀어도 뺄 수 있어요.</p>
        </>
      )}

      {selected && (
        <ItemSheet
          item={selected}
          liked={isLiked(selected.name, state.settings.liked)}
          prio={isPriority(selected, state.settings.thresholds)}
          today={today}
          thresholds={state.settings.thresholds}
          onLike={() => like(selected)}
          onPriority={(on) => setPrio(selected, on)}
          onRemove={() => remove(selected)}
          onEdit={() => setEditing(selected)}
          onDishes={isKitItem(selected) ? undefined : () => setDishesFor(selected.name)}
          dishCount={isKitItem(selected) ? 0 : recipesWithIngredient(allRecipes(state), ingredientKey(selected.name)).length}
          onClose={() => setSelected(null)}
        />
      )}
      {editing && (
        <EditIngredientSheet
          item={editing}
          {...{ state, today, dispatch, notify }}
          onClose={() => setEditing(null)}
        />
      )}
      {dishesFor && (
        <DishesSheet
          state={state}
          name={dishesFor}
          onOpenRecipe={showRecipe}
          onAddMine={() => setMyForm(dishesFor)}
          onClose={() => setDishesFor(null)}
        />
      )}
      {myForm !== null && (
        <MyRecipeForm
          state={state}
          preset={myForm}
          onSave={(recipe) => {
            dispatch({ type: 'saveMyRecipe', recipe });
            notify(`${eulReul(recipe.name)} 나의 레시피로 저장했어요. 식단을 새로 짤 때 들어가요.`);
            setMyForm(null);
          }}
          onClose={() => setMyForm(null)}
        />
      )}
    </div>
  );
}

function Shelf({
  storage,
  state,
  today,
  onOpen,
  onRemove,
}: {
  storage: StorageType;
  state: ViewProps['state'];
  today: string;
  onOpen: (i: Ingredient) => void;
  onRemove: (i: Ingredient) => void;
}) {
  const items = useMemo(
    () =>
      state.inventory
        .filter((i) => i.storage === storage)
        .map((item) => ({
          item,
          f: freshnessOf(item, today, state.settings.thresholds),
          prio: isPriority(item, state.settings.thresholds),
        }))
        .sort((a, b) => Number(b.prio) - Number(a.prio) || b.f.ratio - a.f.ratio),
    [state.inventory, state.settings.thresholds, storage, today],
  );
  if (items.length === 0) return null;
  return (
    <section className={`shelf ${storage}`}>
      <h2 className="section-title">
        <Ic as={STORAGE_ICON[storage]} size={18} />
        {STORAGE_LABEL[storage]} <span className="count">{items.length}</span>
      </h2>
      <ul className="card-list">
        {items.map(({ item, f, prio }) => (
          <SwipeRow key={item.id} onOpen={() => onOpen(item)} onRemove={() => onRemove(item)} label={item.name}>
            <div className={`item ${f.status} ${isKitItem(item) ? 'kit-item' : ''}`}>
              <div className="item-main">
                <strong>
                  {item.name}
                  {isLiked(item.name, state.settings.liked) && (
                    <Ic as={Heart} size={14} fill="currentColor" className="ic mark like-mark" aria-label="좋아하는 재료" />
                  )}
                  {prio && <Ic as={Flame} size={14} className="ic mark prio-mark" aria-label="우선 소진" />}
                </strong>
                <span className="meta">
                  <Ic as={categoryIcon(item.category)} size={14} className="ic cat-ic" /> {item.category}
                  {isKitItem(item) ? ' · 한 끼 식단' : !findCatalogEntry(item.name) && ' · 식단에 안 쓰는 재료'}
                </span>
                {item.memo && (
                  <span className="item-memo">
                    <Ic as={NotebookPen} size={12} />
                    {item.memo}
                  </span>
                )}
              </div>
              <div
                className="age"
                title={
                  f.byExpiry
                    ? `${formatDate(item.addedAt)}에 넣음 · 유통기한 ${formatDate(item.expiresAt!)}`
                    : `${formatDate(item.addedAt)}에 넣음 · 기준 ${f.limit}일`
                }
              >
                <div className="bar">
                  <i style={{ width: `${Math.min(100, f.ratio * 100)}%` }} />
                </div>
                {f.byExpiry ? (
                  <span className="dday">
                    {ddayLabel(f.remaining)}
                    {f.status === 'old' && ' · 유통기한 지남'}
                  </span>
                ) : (
                  <span>
                    {f.days === 0 ? '오늘 넣음' : `${f.days}일째`}
                    {f.status === 'old' && ' · 오래됨'}
                    {f.status === 'soon' && ` · ${f.remaining}일 남음`}
                  </span>
                )}
              </div>
            </div>
          </SwipeRow>
        ))}
      </ul>
    </section>
  );
}

/** 누르면 메뉴 창, 왼쪽으로 밀면 빼기 버튼이 나오는 줄 */
function SwipeRow({
  children,
  label,
  onOpen,
  onRemove,
}: {
  children: React.ReactNode;
  label: string;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const [dx, setDx] = useState(0);
  const [open, setOpen] = useState(false);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const swiped = useRef(false);
  const REVEAL = 84;
  return (
    <li className="swipe">
      <button className="swipe-del" tabIndex={open ? 0 : -1} aria-hidden={!open} onClick={onRemove}>
        <Ic as={Trash2} size={18} />
        빼기
      </button>
      <button
        className="swipe-front"
        style={{ transform: `translateX(${open ? -REVEAL + Math.min(0, dx) : Math.min(0, dx)}px)` }}
        aria-label={`${label} 메뉴 열기`}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY, moved: false };
          swiped.current = false;
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!s) return;
          const mx = e.clientX - s.x;
          if (!s.moved && Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(e.clientY - s.y)) {
            s.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          if (s.moved) setDx(open ? Math.min(REVEAL, mx) : mx);
        }}
        onPointerUp={() => {
          const s = start.current;
          start.current = null;
          if (s?.moved) {
            swiped.current = true;
            setOpen(open ? dx > -REVEAL / 2 && dx < REVEAL / 2 : dx < -REVEAL / 2);
            setDx(0);
          }
        }}
        onPointerCancel={() => {
          start.current = null;
          setDx(0);
        }}
        onClick={(e) => {
          if (swiped.current) {
            swiped.current = false;
            return e.preventDefault();
          }
          if (open) setOpen(false);
          else onOpen();
        }}
      >
        {children}
      </button>
    </li>
  );
}

function ItemSheet({
  item,
  liked,
  prio,
  today,
  thresholds,
  onLike,
  onPriority,
  onRemove,
  onEdit,
  onDishes,
  dishCount,
  onClose,
}: {
  item: Ingredient;
  onEdit: () => void;
  liked: boolean;
  prio: boolean;
  today: string;
  thresholds: ViewProps['state']['settings']['thresholds'];
  onLike: () => void;
  onPriority: (on: boolean) => void;
  onRemove: () => void;
  onDishes?: () => void;
  dishCount: number;
  onClose: () => void;
}) {
  const f = freshnessOf(item, today, thresholds);
  return (
    <ActionSheet
      title={item.name}
      subtitle={
        `${item.category} · ${STORAGE_PLACE[item.storage]} · ${formatDate(item.addedAt)}에 넣음` +
        (f.byExpiry
          ? ` · 유통기한 ${formatDate(item.expiresAt!)} (${ddayLabel(f.remaining)})`
          : ` (${f.days === 0 ? '오늘' : `${f.days}일째`}, 기준 ${f.limit}일)`)
      }
      children={
        item.memo ? (
          <p className="memo-box">
            <Ic as={NotebookPen} size={15} />
            {item.memo}
          </p>
        ) : undefined
      }
      onClose={onClose}
      actions={[
        {
          icon: Pencil,
          label: '고치기',
          hint: '이름·종류·보관·넣은 날짜·유통기한·메모',
          onSelect: onEdit,
        },
        ...(onDishes
          ? [
              {
                icon: ChefHat,
                label: '이 재료로 만들 수 있는 요리',
                hint: dishCount ? `${dishCount}가지 · 나의 레시피도 여기서 추가해요` : '나의 레시피를 추가할 수 있어요',
                tone: 'accent' as const,
                onSelect: onDishes,
              },
            ]
          : []),
        {
          icon: liked ? HeartOff : Heart,
          label: liked ? '좋아요 해제' : '좋아하는 재료로',
          hint: liked ? undefined : '이 재료가 들어간 메뉴를 더 자주 넣어요',
          onSelect: onLike,
        },
        {
          icon: prio ? FlameKindling : Flame,
          label: prio ? '우선 소진 해제' : '우선 소진으로',
          hint: prio
            ? item.priority === undefined
              ? '금방 상하는 재료라 자동으로 우선 소진 중이에요'
              : undefined
            : '앞쪽 날짜 식단에 먼저 넣어요',
          onSelect: () => onPriority(!prio),
        },
        { icon: Trash2, label: '냉장고에서 빼기', hint: '오늘부터 식단이 바뀔 수 있어요', tone: 'danger', onSelect: onRemove },
      ]}
    />
  );
}
