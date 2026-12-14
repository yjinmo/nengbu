import { useMemo, useRef, useState } from 'react';
import {
  CATALOG,
  CATEGORIES,
  findCatalogEntry,
  freshnessOf,
  isLiked,
  isPriority,
  isKitItem,
  kitLabel,
  guessIngredient,
  sameDayDuplicates,
  STORAGE_LABEL,
  STORAGE_PLACE,
  STORAGE_TYPES,
  type Category,
  type Ingredient,
  type StorageType,
} from '@nengbu/core';
import { eulReul, eunNeun, formatDate, type ViewProps } from './types';
import { CalendarPlus, Camera, ChevronUp, CircleAlert, Flame, FlameKindling, ScanText, Heart, HeartOff, Plus, Trash2, X } from 'lucide-react';
import { ActionSheet } from './ActionSheet';
import { addKitPhotos, readKitText } from '../kitPhotos';
import { CATEGORY_ICON, Ic, STORAGE_ICON } from './icons';

const ALL_NAMES = [...new Set(CATALOG.flatMap((c) => [c.key, ...(c.aliases ?? [])]))];

type CategoryFilter = Category | '전체';

type ShelfFilter = StorageType | 'all';

export function FridgeView({ state, today, dispatch, notify }: ViewProps) {
  /** 재료 넣기 칸은 평소엔 접어 두고, 냉장고가 비었을 때만 펼친다 */
  const [adding, setAdding] = useState(state.inventory.length === 0);
  const [shelf, setShelf] = useState<ShelfFilter>('all');
  const [selected, setSelected] = useState<Ingredient | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('전체');
  const [storage, setStorage] = useState<StorageType>('fridge');
  const [storageTouched, setStorageTouched] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  /** 사진 속 조리법 글자를 텍스트로 바꿔 저장할지 (선택) */
  const [readText, setReadText] = useState(false);

  const guess = guessIngredient(name, state.customNames);
  /** 전체를 고르면 이름으로 종류를 자동으로 정한다 */
  const finalCategory: Category = category !== '전체' ? category : (guess?.category ?? '기타');

  const names = useMemo(() => {
    const mine = state.customNames.filter((c) => category === '전체' || c.category === category).map((c) => c.name);
    const base =
      category === '전체'
        ? ALL_NAMES
        : CATALOG.filter((c) => c.category === category).flatMap((c) => [c.key, ...(c.aliases ?? [])]);
    return [...new Set([...mine, ...base])];
  }, [category, state.customNames]);

  const dups = sameDayDuplicates(state.inventory, name, today);
  /** 오늘 이미 넣은 재료를 또 넣으려 할 때 한 번 더 묻는다 */
  const [confirmDup, setConfirmDup] = useState(false);

  const onName = (v: string) => {
    setName(v);
    setConfirmDup(false);
    const g = guessIngredient(v, state.customNames);
    if (g && !storageTouched) setStorage(g.storage);
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (dups.length > 0 && !confirmDup) {
      setConfirmDup(true);
      return;
    }
    setConfirmDup(false);
    dispatch({ type: 'addIngredient', name, category: finalCategory, storage });
    const kitPhotos = finalCategory === '밀키트' ? photos : [];
    if (kitPhotos.length > 0) {
      const label = kitLabel(name);
      const withText = readText;
      addKitPhotos(label, kitPhotos)
        .then((blobs) => {
          notify(
            `${eulReul(label)} 조리법 사진 ${blobs.length}장과 함께 ${STORAGE_PLACE[storage]}에 넣었어요.` +
              (withText ? ' 사진 글자를 읽고 있어요.' : ''),
          );
          if (!withText) return;
          return readKitText(label, blobs, { append: true }).then((t) =>
            notify(t ? `${label} 조리법 글자를 저장했어요. 상세 창에서 볼 수 있어요.` : `${label} 사진에서 글자를 찾지 못했어요.`),
          );
        })
        .catch(() => notify('사진을 저장하지 못했어요. 밀키트 상세 창에서 다시 올려 주세요.'));
    } else {
      notify(`${eulReul(name.trim())} ${STORAGE_PLACE[storage]}에 넣었어요.`);
    }
    setPhotos([]);
    setName('');
    setStorageTouched(false);
  };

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
      {!adding ? (
        <button className="primary add-open" onClick={() => setAdding(true)}>
          <Ic as={Plus} size={20} />
          재료 넣기
        </button>
      ) : (
      <form className="panel input add" onSubmit={add}>
        <div className="panel-head">
          <h2 className="icon-head">
            <Ic as={Plus} size={20} />
            재료 넣기
          </h2>
          {state.inventory.length > 0 && (
            <button type="button" className="ghost" onClick={() => setAdding(false)} aria-label="재료 넣기 접기">
              <Ic as={ChevronUp} size={18} />
              접기
            </button>
          )}
        </div>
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
            placeholder={
              category === '전체' ? '예: 돼지고기 목살, 대파' : category === '밀키트' ? '예: 부대찌개, 밀푀유나베' : `${category} 이름`
            }
            autoComplete="off"
          />
          <datalist id="ingredient-names">
            {names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          {dups.length > 0 && (
            <span className="dup-warn" role="status">
              <Ic as={CircleAlert} size={15} />
              오늘 {dups.map((d) => STORAGE_PLACE[d.storage]).filter((v, i, a) => a.indexOf(v) === i).join('·')}에 이미
              넣은 재료예요{dups.length > 1 ? ` (${dups.length}개)` : ''}. 또 넣으면 같은 재료가 하나 더 생겨요.
            </span>
          )}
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
                <Ic as={STORAGE_ICON[s]} />
                {STORAGE_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
        {finalCategory === '밀키트' && (
          <div className="field">
            <span>조리법 사진 (선택)</span>
            <label className="photo-pick">
              <Ic as={Camera} size={18} />
              {photos.length > 0 ? `사진 ${photos.length}장 골랐어요` : '포장 뒷면 조리법 찍어 올리기'}
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  setPhotos([...photos, ...Array.from(e.target.files ?? [])]);
                  e.target.value = '';
                }}
              />
            </label>
            {photos.length > 0 && (
              <>
                <label className="check-line">
                  <input type="checkbox" checked={readText} onChange={(e) => setReadText(e.target.checked)} />
                  <Ic as={ScanText} size={16} />
                  사진 속 글자를 텍스트로 바꿔 저장하기
                </label>
                <button type="button" className="mini photo-clear" onClick={() => setPhotos([])}>
                  <Ic as={X} size={14} />
                  사진 지우기
                </button>
              </>
            )}
            <span className="hint kit-hint">밀키트 하나가 식단의 한 끼로 들어가요. 사진은 상세 창에서 조리법으로 보여요.</span>
          </div>
        )}
        {confirmDup ? (
          <div className="dup-confirm" role="alertdialog" aria-label="같은 재료 확인">
            <p>
              {eunNeun(name.trim())} 오늘 이미 넣었어요. 하나 더 넣을까요?
            </p>
            <p className="hint">밀키트처럼 여러 개를 샀다면 더 넣고, 실수로 다시 넣은 거라면 취소하세요.</p>
            <div className="row-end">
              <button
                type="button"
                className="mini"
                onClick={() => {
                  setConfirmDup(false);
                  setName('');
                  notify('넣지 않았어요.');
                }}
              >
                취소
              </button>
              <button className="mini have">
                <Ic as={Plus} size={14} />
                하나 더 넣기
              </button>
            </div>
          </div>
        ) : (
          <button className="primary" disabled={!name.trim()}>
            <Ic as={Plus} size={18} />
            넣기
          </button>
        )}
        <p className="hint">
          <Ic as={CalendarPlus} size={14} /> 넣은 날짜({formatDate(today)})가 자동으로 기록돼요.</p>
      </form>
      )}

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
          <p className="hint center">재료를 누르면 좋아요·우선 소진·빼기를 고를 수 있어요. 왼쪽으로 밀어도 뺄 수 있어요.</p>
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
          onClose={() => setSelected(null)}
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
                  <Ic as={CATEGORY_ICON[item.category]} size={14} className="ic cat-ic" /> {item.category}
                  {isKitItem(item) ? ' · 한 끼 식단' : !findCatalogEntry(item.name) && ' · 식단에 안 쓰는 재료'}
                </span>
              </div>
              <div className="age" title={`${formatDate(item.addedAt)}에 넣음 · 기준 ${f.limit}일`}>
                <div className="bar">
                  <i style={{ width: `${Math.min(100, f.ratio * 100)}%` }} />
                </div>
                <span>
                  {f.days === 0 ? '오늘 넣음' : `${f.days}일째`}
                  {f.status === 'old' && ' · 오래됨'}
                  {f.status === 'soon' && ` · ${f.remaining}일 남음`}
                </span>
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
  onClose,
}: {
  item: Ingredient;
  liked: boolean;
  prio: boolean;
  today: string;
  thresholds: ViewProps['state']['settings']['thresholds'];
  onLike: () => void;
  onPriority: (on: boolean) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const f = freshnessOf(item, today, thresholds);
  return (
    <ActionSheet
      title={item.name}
      subtitle={`${item.category} · ${STORAGE_PLACE[item.storage]} · ${formatDate(item.addedAt)}에 넣음 (${f.days === 0 ? '오늘' : `${f.days}일째`}, 기준 ${f.limit}일)`}
      onClose={onClose}
      actions={[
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
