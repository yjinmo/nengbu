import { useMemo, useRef, useState } from 'react';
import {
  CATALOG,
  allCategories,
  kitLabel,
  guessIngredient,
  sameDayDuplicates,
  STORAGE_LABEL,
  STORAGE_PLACE,
  STORAGE_TYPES,
  type Category,
  type StorageType,
} from '@nengbu/core';
import { eulReul, eunNeun, formatDate, type ViewProps } from './types';
import { CalendarPlus, Camera, Check, CircleAlert, ScanText, Plus, X } from 'lucide-react';
import { ActionSheet } from './ActionSheet';
import { ExpiryField } from './EditIngredientSheet';
import { addKitPhotos, readKitText } from '../kitPhotos';
import { Ic, STORAGE_ICON } from './icons';

const ALL_NAMES = [...new Set(CATALOG.flatMap((c) => [c.key, ...(c.aliases ?? [])]))];

type CategoryFilter = Category | '전체';

/** 어느 화면에서든 떠 있는 + 버튼으로 여는 재료 넣기 창. 여러 개를 연달아 넣을 수 있게 열어 둔다. */
export function AddIngredientSheet({
  state,
  today,
  dispatch,
  notify,
  onClose,
}: Pick<ViewProps, 'state' | 'today' | 'dispatch' | 'notify'> & { onClose: () => void }) {
  const nameRef = useRef<HTMLInputElement>(null);
  const [added, setAdded] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('전체');
  const [storage, setStorage] = useState<StorageType>('fridge');
  const [storageTouched, setStorageTouched] = useState(false);
  const [memo, setMemo] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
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
    dispatch({ type: 'addIngredient', name, category: finalCategory, storage, memo, expiresAt: expiresAt || undefined });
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
    setAdded((v) => [name.trim(), ...v.filter((x) => x !== name.trim())].slice(0, 8));
    setPhotos([]);
    setName('');
    setMemo('');
    setExpiresAt('');
    setStorageTouched(false);
    nameRef.current?.focus();
  };


  return (
    <ActionSheet title="재료 넣기" subtitle="넣고 나서도 창이 열려 있어 연달아 넣을 수 있어요." onClose={onClose}>
      <form className="add add-sheet" onSubmit={add}>
        <label className="field">
          <span>종류</span>
          <select value={category} onChange={(e) => setCategory(e.target.value as CategoryFilter)}>
            <option value="전체">전체</option>
            {allCategories(state.settings).map((c) => (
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
        <ExpiryField value={expiresAt} onChange={setExpiresAt} />
        <label className="field">
          <span>메모 (선택)</span>
          <input
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="예: 반 개 남음, 찌개용"
            maxLength={200}
            autoComplete="off"
          />
        </label>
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
      {added.length > 0 && (
        <p className="added-now">
          <Ic as={Check} size={14} /> 방금 넣음: {added.join(', ')}
        </p>
      )}
    </ActionSheet>
  );
}
