import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchPendingItems,
  fetchPendingSummary,
  setPendingIgnored,
  type PendingCount,
  type PendingItem,
  type PendingKey,
  type PendingKind,
} from './lib/pendingApi';
import { InlineReadError, errorMessage, type PushToast } from './ui';
import './pending.css';

export interface PendingProps {
  /** A aba está visível: recarregue os dados quando passar a true. */
  active: boolean;
  pushToast: PushToast;
  /** Abre a ficha da pessoa; ao fechar, o sistema volta para esta aba. */
  onOpenPerson: (id: number) => void;
  /** Funde a pessoa com outra pessoa duplicada. */
  onMergePerson: (personId: number, otherId: number) => void;
  /** Cria um acompanhamento para a pessoa. */
  onCreateFollowup: (personId: number, personName: string) => void;
}

const KIND_ORDER: PendingKind[] = [
  'duplicate-phone',
  'duplicate-email',
  'duplicate-name',
  'import-pending',
  'no-contact',
  'no-address',
  'no-email',
  'suspicious',
];
const KIND_LABELS: Record<PendingKind, string> = {
  'duplicate-phone': 'Telefone repetido',
  'duplicate-email': 'E-mail repetido',
  'duplicate-name': 'Mesmo nome e nascimento',
  'import-pending': 'Importado não conferido',
  'no-contact': 'Sem contato',
  'no-address': 'Sem endereço',
  'no-email': 'Sem e-mail',
  'suspicious': 'Dado suspeito',
};

export function Pending(props: PendingProps) {
  const { active, pushToast, onOpenPerson, onMergePerson, onCreateFollowup } = props;
  const [kind, setKind] = useState<PendingKind>('duplicate-phone');
  const [ignored, setIgnored] = useState(false);
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState<PendingCount[]>([]);
  const [items, setItems] = useState<PendingItem[]>([]);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ index: number; nonce: number } | null>(null);

  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const loadSeqRef = useRef(0);
  const savingRef = useRef(false);
  const focusNonceRef = useRef(0);
  const firstKindRef = useRef(true);

  const loadAll = useCallback(async () => {
    const token = ++loadSeqRef.current;
    setLoading(true);
    try {
      const [nextSummary, data] = await Promise.all([
        fetchPendingSummary(),
        fetchPendingItems(kind, ignored, page),
      ]);
      if (loadSeqRef.current !== token) return;
      setSummary(nextSummary);
      setItems(data.items);
      setTotal(data.total);
      setPageSize(data.pageSize);
      setLoadError(null);
      if (data.page !== page) setPage(data.page);
      if (firstKindRef.current) {
        firstKindRef.current = false;
        if ((nextSummary.find((c) => c.kind === kind)?.open ?? 0) === 0) {
          const firstOpen = nextSummary.find((c) => c.open > 0);
          if (firstOpen) setKind(firstOpen.kind);
        }
      }
    } catch (err) {
      if (loadSeqRef.current !== token) return;
      setLoadError(errorMessage(err, 'Não foi possível carregar as pendências.'));
    } finally {
      if (loadSeqRef.current === token) setLoading(false);
    }
  }, [kind, ignored, page]);

  const loadAllRef = useRef(loadAll);
  loadAllRef.current = loadAll;

  useEffect(() => {
    if (!active) {
      loadSeqRef.current += 1;
      return;
    }
    void loadAll();
  }, [active, loadAll]);

  useEffect(() => {
    if (!focusRequest) return;
    const list = listRef.current;
    if (list && list.children.length > 0) {
      const index = Math.min(focusRequest.index, list.children.length - 1);
      const button = list.children[index]?.querySelector<HTMLButtonElement>('[data-pending-toggle="true"]');
      if (button && !button.disabled) {
        button.focus();
        setFocusRequest(null);
        return;
      }
    }
    titleRef.current?.focus();
    setFocusRequest(null);
  }, [focusRequest]);

  function requestFocus(index: number) {
    focusNonceRef.current += 1;
    setFocusRequest({ index, nonce: focusNonceRef.current });
  }

  async function toggleIgnored(item: PendingItem, index: number, targetIgnored: boolean) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    const key: PendingKey = { kind: item.kind, personId: item.personId, fingerprint: item.fingerprint };
    try {
      await setPendingIgnored([key], targetIgnored);
      await loadAllRef.current();
      pushToast(
        'success',
        targetIgnored ? 'Pendência ignorada.' : 'Pendência voltou para a lista.',
        { label: 'Desfazer', onClick: () => void toggleIgnored(item, index, !targetIgnored) },
      );
      requestFocus(index);
    } catch (err) {
      pushToast(
        'error',
        errorMessage(
          err,
          targetIgnored
            ? 'Não foi possível ignorar a pendência.'
            : 'Não foi possível voltar a mostrar a pendência.',
        ),
      );
      requestFocus(index);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function toggleIgnoredMany(keys: PendingKey[], targetIgnored: boolean) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await setPendingIgnored(keys, targetIgnored);
      await loadAllRef.current();
      titleRef.current?.focus();
      const n = keys.length;
      pushToast(
        'success',
        targetIgnored
          ? (n === 1 ? '1 pendência ignorada.' : `${n} pendências ignoradas.`)
          : (n === 1 ? '1 pendência voltou para a lista.' : `${n} pendências voltaram para a lista.`),
        { label: 'Desfazer', onClick: () => void toggleIgnoredMany(keys, !targetIgnored) },
      );
    } catch (err) {
      titleRef.current?.focus();
      pushToast(
        'error',
        errorMessage(
          err,
          targetIgnored
            ? 'Não foi possível ignorar as pendências.'
            : 'Não foi possível voltar a mostrar as pendências.',
        ),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function changeKind(next: PendingKind) {
    if (next === kind) return;
    setKind(next);
    setPage(1);
    setItems([]);
    setTotal(0);
    setLoadError(null);
    setLoading(true);
  }

  function changeStatus(nextIgnored: boolean) {
    if (nextIgnored === ignored) return;
    setIgnored(nextIgnored);
    setPage(1);
    setItems([]);
    setTotal(0);
    setLoadError(null);
    setLoading(true);
  }

  function goToPage(next: number) {
    if (next === page) return;
    setPage(next);
    setItems([]);
    setLoadError(null);
    setLoading(true);
  }

  const countFor = (k: PendingKind): PendingCount | undefined => summary.find((c) => c.kind === k);
  const activeCounts = countFor(kind);
  const openCount = activeCounts?.open ?? 0;
  const ignoredCount = activeCounts?.ignored ?? 0;
  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1;

  return (
    <section className="pending" aria-labelledby="pending-title">
      <h2 id="pending-title" ref={titleRef} tabIndex={-1}>
        Pendências
      </h2>
      <p className="audit-help">
        O que falta conferir ou corrigir no cadastro. Abra a ficha para resolver ou ignore o que está certo assim.
      </p>

      <div className="field pending-kind-select">
        <label htmlFor="pending-kind-select">Tipo de pendência</label>
        <select
          id="pending-kind-select"
          value={kind}
          onChange={(e) => changeKind(e.target.value as PendingKind)}
        >
          {KIND_ORDER.map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]} ({countFor(k)?.open ?? 0})
            </option>
          ))}
        </select>
      </div>

      <div className="pending-kind-group" role="group" aria-label="Tipo de pendência">
        {KIND_ORDER.map((k) => (
          <button
            key={k}
            type="button"
            className="btn pending-choice"
            aria-pressed={kind === k}
            data-empty={(countFor(k)?.open ?? 0) === 0 ? 'true' : undefined}
            onClick={() => changeKind(k)}
          >
            {KIND_LABELS[k]} ({countFor(k)?.open ?? 0})
          </button>
        ))}
      </div>

      <div className="pending-status-group" role="group" aria-label="Situação">
        <button
          type="button"
          className="btn pending-choice"
          aria-pressed={!ignored}
          onClick={() => changeStatus(false)}
        >
          Abertas ({openCount})
        </button>
        <button
          type="button"
          className="btn pending-choice"
          aria-pressed={ignored}
          onClick={() => changeStatus(true)}
        >
          Ignoradas ({ignoredCount})
        </button>
      </div>

      {loadError ? <InlineReadError message={loadError} onRetry={() => void loadAllRef.current()} /> : null}

      <ul className="restore-list" ref={listRef} aria-busy={loading}>
        {items.map((item, index) => (
          <li key={`${item.kind}-${item.personId}-${item.fingerprint}`} className="restore-row pending-row">
            <span className="station-node pending-row__station" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <span className="pending-row__text">
              <strong>{item.personName}</strong> — <span className="nowrap">CPF {item.cpf}</span>
              <span className="pending-row__detail">{item.detail}</span>
            </span>
            <div className="row-actions">
              <button
                type="button"
                className="btn btn--secondary btn--small"
                aria-label={`Abrir ficha de ${item.personName}`}
                onClick={() => onOpenPerson(item.personId)}
              >
                Abrir ficha
              </button>
              {(['duplicate-phone', 'duplicate-email', 'duplicate-name'].includes(item.kind) &&
                item.otherPersonIds.length > 0) && (
                <button
                  type="button"
                  className="btn btn--secondary btn--small"
                  aria-label={`Fundir ${item.personName} com outra pessoa`}
                  onClick={() => void onMergePerson(item.personId, item.otherPersonIds[0])}
                >
                  Fundir
                </button>
              )}
              <button
                type="button"
                className="btn btn--secondary btn--small"
                aria-label={`Criar acompanhamento para ${item.personName}`}
                onClick={() => void onCreateFollowup(item.personId, item.personName)}
              >
                Criar acompanhamento
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--small"
                data-pending-toggle="true"
                aria-label={
                  ignored
                    ? `Voltar a mostrar pendência de ${item.personName}`
                    : `Ignorar pendência de ${item.personName}`
                }
                disabled={saving}
                onClick={() => void toggleIgnored(item, index, !ignored)}
              >
                {ignored ? 'Voltar a mostrar' : 'Ignorar'}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {!ignored && items.length > 0 ? (
        <button
          type="button"
          className="btn btn--secondary btn--small"
          disabled={saving}
          onClick={() =>
            void toggleIgnoredMany(
              items.map((item) => ({ kind: item.kind, personId: item.personId, fingerprint: item.fingerprint })),
              true,
            )
          }
        >
          {items.length === 1 ? 'Ignorar esta pendência' : `Ignorar as ${items.length} desta página`}
        </button>
      ) : null}

      {loading && items.length === 0 ? (
        <p className="empty-note">Carregando pendências…</p>
      ) : null}

      {!loading && !loadError && items.length === 0 ? (
        <p className="empty-note">
          {ignored ? 'Nenhuma pendência ignorada.' : 'Nenhuma pendência deste tipo.'}
        </p>
      ) : null}

      {totalPages > 1 ? (
        <nav className="pagination" aria-label="Paginação de pendências">
          <button
            type="button"
            className="btn btn--secondary"
            disabled={page <= 1 || loading}
            onClick={() => goToPage(page - 1)}
          >
            Anterior
          </button>
          <span aria-live="polite">
            Página {page} de {totalPages}
          </span>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={page >= totalPages || loading}
            onClick={() => goToPage(page + 1)}
          >
            Próxima
          </button>
        </nav>
      ) : null}
    </section>
  );
}
