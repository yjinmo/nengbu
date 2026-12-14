import { useEffect, useRef, type ReactNode } from 'react';
import { X, type LucideIcon } from 'lucide-react';
import { Ic } from './icons';

export interface SheetAction {
  icon: LucideIcon;
  label: string;
  /** 버튼 아래 작은 설명 */
  hint?: string;
  tone?: 'danger' | 'accent';
  onSelect: () => void;
  /** 누른 뒤 창을 닫지 않는다 (다른 창으로 넘어갈 때) */
  keepOpen?: boolean;
}

/**
 * 아래에서 올라오는 메뉴 창. 목록 줄마다 버튼을 늘어놓지 않고,
 * 줄을 누르면 여기서 할 일을 고른다.
 */
export function ActionSheet({
  title,
  subtitle,
  actions,
  children,
  onClose,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: SheetAction[];
  children?: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const close = () => ref.current?.close();

  return (
    <dialog
      ref={ref}
      className="sheet action-sheet"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && close()}
      aria-label={title}
    >
      <div className="sheet-body">
        <button type="button" className="grabber" onClick={close} aria-label="닫기" tabIndex={-1} />
        <div className="as-head">
          <div className="as-title">
            <h2>{title}</h2>
            <button type="button" className="as-x" onClick={close} aria-label="닫기">
              <Ic as={X} size={22} style={{ margin: 0 }} />
            </button>
          </div>
          {subtitle && <p className="hint">{subtitle}</p>}
        </div>
        {children}
        {actions && actions.length > 0 && (
          <ul className="as-list">
            {actions.map((a) => (
              <li key={a.label}>
                <button
                  className={`as-item ${a.tone ?? ''}`}
                  onClick={() => {
                    a.onSelect();
                    if (!a.keepOpen) close();
                  }}
                >
                  <span className="as-ic">
                    <Ic as={a.icon} size={20} />
                  </span>
                  <span className="as-text">
                    <strong>{a.label}</strong>
                    {a.hint && <span>{a.hint}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="as-foot">
          <button type="button" className="as-cancel" onClick={close}>
            닫기
          </button>
        </div>
      </div>
    </dialog>
  );
}
