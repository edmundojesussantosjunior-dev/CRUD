// Quadro de acompanhamento (micro-tarefas K5, K7 e K8). Contrato em PLAN.md §8.
import { useCallback, useEffect, useRef, useState } from 'react';
import { InlineReadError, errorMessage, type PushToast } from './ui';
import { formatDateLocal } from './lib/validation';
import { FollowupForm } from './FollowupForm';
import {
  FOLLOWUP_STATUSES,
  STATUS_LABEL,
  fetchBoard,
  moveFollowup,
  type BoardColumn,
  type FollowupItem,
  type FollowupStatus,
} from './lib/followupsApi';

export interface FollowupsProps {
  active: boolean;
  pushToast: PushToast;
  onOpenPerson: (personId: number) => void;
}

const SEARCH_DEBOUNCE_MS = 250;

export function Followups({ active, pushToast, onOpenPerson }: FollowupsProps) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [reload, setReload] = useState(0);
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [focusTarget, setFocusTarget] = useState<{ id: number; status: FollowupStatus } | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<FollowupStatus | null>(null);
  const seqRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const queryRef = useRef(query);
  queryRef.current = query;
  const gravandoRef = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  const [editing, setEditing] = useState<FollowupItem | 'novo' | null>(null);
  const onNew = () => setEditing('novo');

  const loadBoard = useCallback(async (searchValue: string) => {
    const token = ++seqRef.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchBoard(searchValue);
      if (seqRef.current !== token) return;
      setColumns(result);
      setLoading(false);
    } catch (err) {
      if (seqRef.current !== token) return;
      setError(errorMessage(err, 'Não foi possível carregar os acompanhamentos.'));
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    seqRef.current += 1;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (search === query) return;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setQuery(search);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [search, query]);

  useEffect(() => {
    if (!active) return;
    void loadBoard(query);
  }, [active, query, reload, loadBoard]);

  const focusMoveButton = useCallback((itemId: number) => {
    const btn = rootRef.current?.querySelector<HTMLButtonElement>(`[data-move-id="${itemId}"]`);
    btn?.focus();
  }, []);

  useEffect(() => {
    if (openMenuId === null) return;
    const onMouseDown = (e: MouseEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
        focusMoveButton(openMenuId);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpenMenuId(null);
        focusMoveButton(openMenuId);
        return;
      }
      const items = Array.from(menuWrapRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
      if (items.length === 0 || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
        : e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
      items[next].focus();
    };
    // Ao abrir, o foco vai para a primeira opção (padrão de menu).
    menuWrapRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenuId, focusMoveButton]);

  useEffect(() => {
    if (!focusTarget) return;
    const section = document.getElementById(`followups-column-${focusTarget.status}`);
    const btn = section?.querySelector<HTMLButtonElement>(`[data-move-id="${focusTarget.id}"]`);
    if (btn) btn.focus();
    else headingRef.current?.focus();
    setFocusTarget(null);
  }, [focusTarget, columns]);

  const mover = useCallback(async (item: FollowupItem, status: FollowupStatus) => {
    if (gravandoRef.current) return;
    gravandoRef.current = true;
    try {
      const { previous } = await moveFollowup(item.id, status);
      await loadBoard(queryRef.current);
      setFocusTarget({ id: item.id, status });
      pushToast('success', 'Movido para ' + STATUS_LABEL[status] + '.', {
        label: 'Desfazer',
        onClick: () => {
          if (gravandoRef.current) return;
          gravandoRef.current = true;
          void (async () => {
            try {
              await moveFollowup(item.id, previous);
              await loadBoard(queryRef.current);
            } catch (err) {
              pushToast('error', errorMessage(err, 'Não foi possível mover.'));
            } finally {
              gravandoRef.current = false;
            }
          })();
        },
      });
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível mover.'));
    } finally {
      gravandoRef.current = false;
    }
  }, [loadBoard, pushToast]);

  if (!active) return null;

  return (
    <div className="followups-view" ref={rootRef}>
      <div>
        <h2 tabIndex={-1} ref={headingRef}>Acompanhamento</h2>
        <button type="button" className="btn btn--primary" onClick={onNew}>
          Novo acompanhamento
        </button>
      </div>

      {editing ? (
        <FollowupForm
          initial={editing === 'novo' ? undefined : editing}
          pushToast={pushToast}
          onSaved={(item) => { setEditing(null); setReload((k) => k + 1); setFocusTarget({ id: item.id, status: item.status }); }}
          onCancel={() => { setEditing(null); setReload((k) => k + 1); headingRef.current?.focus(); }}
          onRestored={() => setReload((k) => k + 1)}
        />
      ) : null}

      <div className="field">
        <label htmlFor="followup-search">Buscar acompanhamento</label>
        <input
          id="followup-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error ? (
        <InlineReadError message={error} onRetry={() => setReload((k) => k + 1)} />
      ) : loading && columns.length === 0 ? (
        <p className="empty-note">Carregando acompanhamentos…</p>
      ) : (
        <div className="kanban">
          {FOLLOWUP_STATUSES.map((status) => {
            const column = columns.find((c) => c.status === status);
            const items = column?.items ?? [];
            const total = column?.total ?? 0;
            const headingId = `followups-column-${status}`;
            return (
              <section
                key={status}
                className={
                  dragOverStatus === status ? 'kanban-col kanban-col--alvo' : 'kanban-col'
                }
                aria-labelledby={headingId}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStatus(status);
                }}
                onDragLeave={() => setDragOverStatus((cur) => (cur === status ? null : cur))}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverStatus((cur) => (cur === status ? null : cur));
                  const id = Number(e.dataTransfer.getData('text/plain'));
                  const item = columns.flatMap((c) => c.items).find((i) => i.id === id);
                  if (item && item.status !== status) void mover(item, status);
                }}
              >
                <h3 id={headingId}>
                  {STATUS_LABEL[status]} <span>({total})</span>
                </h3>
                {items.length === 0 ? (
                  <p className="empty-note">Nada aqui.</p>
                ) : (
                  <ul>
                    {items.map((item) => (
                      <li
                        key={item.id}
                        className="followup-card"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', String(item.id));
                        }}
                      >
                        <strong>{item.personName}</strong>
                        <span>{item.title}</span>
                        {item.dueDate ? (
                          <span>Retorno: {formatDateLocal(item.dueDate)}</span>
                        ) : null}
                        {item.overdue ? (
                          <span className="row-chip row-chip--pending">Atrasado</span>
                        ) : null}
                        <button
                          type="button"
                          className="btn btn--secondary btn--small"
                          aria-label={`Abrir ficha de ${item.personName}`}
                          onClick={() => onOpenPerson(item.personId)}
                        >
                          Abrir ficha
                        </button>
                        <button
                          type="button"
                          className="btn btn--secondary btn--small"
                          aria-label={`Editar ${item.title} de ${item.personName}`}
                          onClick={() => setEditing(item)}
                        >
                          Editar
                        </button>
                        <div
                          className="followup-move"
                          ref={openMenuId === item.id ? menuWrapRef : undefined}
                        >
                          <button
                            type="button"
                            className="btn btn--secondary btn--small"
                            aria-label={`Mover ${item.title} de ${item.personName}`}
                            aria-haspopup="menu"
                            aria-expanded={openMenuId === item.id}
                            data-move-id={item.id}
                            onClick={() => setOpenMenuId((cur) => (cur === item.id ? null : item.id))}
                          >
                            Mover para…
                          </button>
                          {openMenuId === item.id ? (
                            <ul role="menu" aria-label={`Mover ${item.title}`}>
                              {FOLLOWUP_STATUSES.filter((s) => s !== item.status).map((s) => (
                                <li key={s}>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      void mover(item, s);
                                    }}
                                  >
                                    {STATUS_LABEL[s]}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
