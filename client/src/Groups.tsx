import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Accordion, InlineReadError, errorMessage, type PushToast } from './ui';
import { formatDateLocal } from './lib/validation';
import {
  addMembers,
  createGroup,
  deleteGroup,
  fetchCandidates,
  fetchGroups,
  fetchMembers,
  removeMembers,
  restoreGroup,
  updateGroup,
  type GroupItem,
  type GroupPerson,
} from './lib/groupsApi';
import './groups.css';

export interface GroupsProps {
  /** A aba está visível: recarregue os dados quando passar a true. */
  active: boolean;
  pushToast: PushToast;
  /** Abre a ficha da pessoa; ao fechar, o sistema volta para esta aba. */
  onOpenPerson: (id: number) => void;
}

const MAX_BATCH = 500;
const SEARCH_DEBOUNCE_MS = 250;

type FocusRequest = { kind: 'listHeading' } | { kind: 'openButton'; groupId: number };

function peopleLabel(count: number): string {
  return count === 1 ? '1 pessoa' : `${count} pessoas`;
}

function GroupForm({
  group,
  pushToast,
  onCancel,
  onSaved,
}: {
  group: GroupItem | null;
  pushToast: PushToast;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const nameRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;
    if (name.trim() === '') {
      setNameError('Informe o nome do grupo.');
      nameRef.current?.focus();
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setNameError(null);
    try {
      if (group) {
        await updateGroup(group.id, name.trim(), description.trim());
      } else {
        await createGroup(name.trim(), description.trim());
      }
      await onSaved();
      pushToast('success', group ? 'Grupo atualizado.' : 'Grupo criado.');
    } catch (err) {
      const message = errorMessage(err, 'Não foi possível salvar o grupo.');
      if (
        message === 'Já existe um grupo com esse nome.' ||
        message.startsWith('O nome do grupo') ||
        message === 'Informe o nome do grupo.'
      ) {
        setNameError(message);
      } else {
        pushToast('error', message);
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <form className="person-form group-form" noValidate onSubmit={(e) => void handleSubmit(e)}>
      <div className="field">
        <label htmlFor="group-name">Nome do grupo *</label>
        <input
          id="group-name"
          ref={nameRef}
          type="text"
          required
          aria-required="true"
          value={name}
          aria-invalid={nameError ? true : false}
          aria-describedby={nameError ? 'group-name-error' : undefined}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError) setNameError(null);
          }}
        />
        {nameError ? (
          <p id="group-name-error" className="field__error" role="alert">
            {nameError}
          </p>
        ) : null}
      </div>
      <div className="field">
        <label htmlFor="group-description">Descrição</label>
        <textarea
          id="group-description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="form-footer">
        <button type="button" className="btn btn--secondary" disabled={saving} onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn--primary" disabled={saving}>
          Salvar grupo
        </button>
      </div>
    </form>
  );
}

function GroupView({
  group,
  active,
  pushToast,
  onOpenPerson,
  onBack,
  onGroupChanged,
}: {
  group: GroupItem;
  active: boolean;
  pushToast: PushToast;
  onOpenPerson: (id: number) => void;
  onBack: () => void;
  onGroupChanged: () => Promise<void> | void;
}) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  /* ----- Participantes ----- */
  const [memberSearch, setMemberSearch] = useState('');
  const [memberQuery, setMemberQuery] = useState('');
  const [memberPage, setMemberPage] = useState(1);
  const [memberReload, setMemberReload] = useState(0);
  const [members, setMembers] = useState<GroupPerson[]>([]);
  const [memberTotal, setMemberTotal] = useState(group.memberCount);
  const [memberPageSize, setMemberPageSize] = useState(0);
  const [memberLoading, setMemberLoading] = useState(false);
  const [memberError, setMemberError] = useState<string | null>(null);
  const [memberSelected, setMemberSelected] = useState<Set<number>>(new Set());
  const [busyRemove, setBusyRemove] = useState(false);
  const memberSeqRef = useRef(0);
  const memberTimerRef = useRef<number | null>(null);
  const busyRemoveRef = useRef(false);
  const memberAllRef = useRef<HTMLInputElement | null>(null);
  const memberQueryRef = useRef(memberQuery);
  const memberPageRef = useRef(memberPage);
  memberQueryRef.current = memberQuery;
  memberPageRef.current = memberPage;

  /* ----- Candidatas ----- */
  const [addOpen, setAddOpen] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidateQuery, setCandidateQuery] = useState('');
  const [candidatePage, setCandidatePage] = useState(1);
  const [candidateReload, setCandidateReload] = useState(0);
  const [candidates, setCandidates] = useState<GroupPerson[]>([]);
  const [candidateTotal, setCandidateTotal] = useState(0);
  const [candidatePageSize, setCandidatePageSize] = useState(0);
  const [candidateLoading, setCandidateLoading] = useState(false);
  const [candidateError, setCandidateError] = useState<string | null>(null);
  const [candidateSelected, setCandidateSelected] = useState<Set<number>>(new Set());
  const [busyAdd, setBusyAdd] = useState(false);
  const candidateSeqRef = useRef(0);
  const candidateTimerRef = useRef<number | null>(null);
  const busyAddRef = useRef(false);
  const candidateAllRef = useRef<HTMLInputElement | null>(null);
  const candidateQueryRef = useRef(candidateQuery);
  const candidatePageRef = useRef(candidatePage);
  const addOpenRef = useRef(addOpen);
  candidateQueryRef.current = candidateQuery;
  candidatePageRef.current = candidatePage;
  addOpenRef.current = addOpen;

  const runMemberFetch = useCallback(
    async (search: string, page: number) => {
      const token = ++memberSeqRef.current;
      setMemberLoading(true);
      setMemberError(null);
      try {
        let res = await fetchMembers(group.id, search, page);
        if (memberSeqRef.current !== token) return;
        const maxPage = Math.max(1, Math.ceil(res.total / (res.pageSize || 1)));
        if (page > maxPage) {
          setMemberPage(maxPage);
          res = await fetchMembers(group.id, search, maxPage);
          if (memberSeqRef.current !== token) return;
        }
        setMembers(res.items);
        setMemberTotal(res.total);
        setMemberPageSize(res.pageSize);
        setMemberLoading(false);
      } catch (err) {
        if (memberSeqRef.current !== token) return;
        setMemberError(errorMessage(err, 'Não foi possível carregar as pessoas do grupo.'));
        setMemberLoading(false);
      }
    },
    [group.id],
  );

  const runCandidateFetch = useCallback(
    async (search: string, page: number) => {
      const token = ++candidateSeqRef.current;
      setCandidateLoading(true);
      setCandidateError(null);
      try {
        let res = await fetchCandidates(group.id, search, page);
        if (candidateSeqRef.current !== token) return;
        const maxPage = Math.max(1, Math.ceil(res.total / (res.pageSize || 1)));
        if (page > maxPage) {
          setCandidatePage(maxPage);
          res = await fetchCandidates(group.id, search, maxPage);
          if (candidateSeqRef.current !== token) return;
        }
        setCandidates(res.items);
        setCandidateTotal(res.total);
        setCandidatePageSize(res.pageSize);
        setCandidateLoading(false);
      } catch (err) {
        if (candidateSeqRef.current !== token) return;
        setCandidateError(errorMessage(err, 'Não foi possível carregar as pessoas para adicionar.'));
        setCandidateLoading(false);
      }
    },
    [group.id],
  );

  useEffect(() => {
    memberSeqRef.current += 1;
    if (memberTimerRef.current !== null) {
      window.clearTimeout(memberTimerRef.current);
      memberTimerRef.current = null;
    }
    if (memberSearch === memberQuery) return;
    memberTimerRef.current = window.setTimeout(() => {
      memberTimerRef.current = null;
      setMemberQuery(memberSearch);
      setMemberPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      if (memberTimerRef.current !== null) {
        window.clearTimeout(memberTimerRef.current);
        memberTimerRef.current = null;
      }
    };
  }, [memberSearch, memberQuery]);

  useEffect(() => {
    candidateSeqRef.current += 1;
    if (candidateTimerRef.current !== null) {
      window.clearTimeout(candidateTimerRef.current);
      candidateTimerRef.current = null;
    }
    if (candidateSearch === candidateQuery) return;
    candidateTimerRef.current = window.setTimeout(() => {
      candidateTimerRef.current = null;
      setCandidateQuery(candidateSearch);
      setCandidatePage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      if (candidateTimerRef.current !== null) {
        window.clearTimeout(candidateTimerRef.current);
        candidateTimerRef.current = null;
      }
    };
  }, [candidateSearch, candidateQuery]);

  useEffect(() => {
    const input = memberAllRef.current;
    if (!input) return;
    const ids = members.map((p) => p.id);
    if (ids.length === 0) {
      input.indeterminate = false;
      return;
    }
    const selected = ids.filter((id) => memberSelected.has(id)).length;
    input.indeterminate = selected > 0 && selected < ids.length;
  }, [members, memberSelected]);

  useEffect(() => {
    const input = candidateAllRef.current;
    if (!input) return;
    const ids = candidates.map((p) => p.id);
    if (ids.length === 0) {
      input.indeterminate = false;
      return;
    }
    const selected = ids.filter((id) => candidateSelected.has(id)).length;
    input.indeterminate = selected > 0 && selected < ids.length;
  }, [candidates, candidateSelected]);

  useEffect(() => {
    if (!active) return;
    void runMemberFetch(memberQuery, memberPage);
  }, [active, memberQuery, memberPage, memberReload, runMemberFetch]);

  useEffect(() => {
    if (!active || !addOpen) return;
    void runCandidateFetch(candidateQuery, candidatePage);
  }, [active, addOpen, candidateQuery, candidatePage, candidateReload, runCandidateFetch]);

  const handleMemberSearchChange = (value: string) => {
    setMemberSearch(value);
    if (value === memberQuery) setMemberReload((k) => k + 1);
  };

  const handleCandidateSearchChange = (value: string) => {
    setCandidateSearch(value);
    if (value === candidateQuery) setCandidateReload((k) => k + 1);
  };

  const toggleMember = (id: number) => {
    setMemberSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllMembers = () => {
    const ids = members.map((p) => p.id);
    const allSelected = ids.length > 0 && ids.every((id) => memberSelected.has(id));
    setMemberSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        ids.forEach((id) => next.delete(id));
      } else {
        ids.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const toggleCandidate = (id: number) => {
    setCandidateSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllCandidates = () => {
    const ids = candidates.map((p) => p.id);
    const allSelected = ids.length > 0 && ids.every((id) => candidateSelected.has(id));
    setCandidateSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        ids.forEach((id) => next.delete(id));
      } else {
        ids.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const reloadAfterChange = async () => {
    const tasks: Array<Promise<void>> = [
      runMemberFetch(memberQueryRef.current, memberPageRef.current),
      Promise.resolve(onGroupChanged()),
    ];
    if (addOpenRef.current) {
      tasks.push(runCandidateFetch(candidateQueryRef.current, candidatePageRef.current));
    }
    await Promise.all(tasks);
  };

  const handleRemove = async () => {
    if (busyRemoveRef.current) return;
    const ids = Array.from(memberSelected);
    if (ids.length === 0 || ids.length > MAX_BATCH) return;
    busyRemoveRef.current = true;
    setBusyRemove(true);
    try {
      await removeMembers(group.id, ids);
      setMemberSelected(new Set());
      await reloadAfterChange();
      headingRef.current?.focus();
      const n = ids.length;
      pushToast('success', n === 1 ? '1 pessoa saiu do grupo.' : `${n} pessoas saíram do grupo.`, {
        label: 'Desfazer',
        onClick: () => {
          void (async () => {
            try {
              await addMembers(group.id, ids);
              await reloadAfterChange();
              headingRef.current?.focus();
            } catch (err) {
              pushToast('error', errorMessage(err, 'Não foi possível desfazer a remoção.'));
            }
          })();
        },
      });
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível remover as pessoas do grupo.'));
    } finally {
      busyRemoveRef.current = false;
      setBusyRemove(false);
    }
  };

  const handleAdd = async () => {
    if (busyAddRef.current) return;
    const ids = Array.from(candidateSelected);
    if (ids.length === 0 || ids.length > MAX_BATCH) return;
    busyAddRef.current = true;
    setBusyAdd(true);
    try {
      await addMembers(group.id, ids);
      setCandidateSelected(new Set());
      await reloadAfterChange();
      headingRef.current?.focus();
      const n = ids.length;
      pushToast('success', n === 1 ? '1 pessoa entrou no grupo.' : `${n} pessoas entraram no grupo.`);
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível adicionar as pessoas ao grupo.'));
    } finally {
      busyAddRef.current = false;
      setBusyAdd(false);
    }
  };

  const memberTotalPages = memberPageSize > 0 ? Math.max(1, Math.ceil(memberTotal / memberPageSize)) : 1;
  const candidateTotalPages =
    candidatePageSize > 0 ? Math.max(1, Math.ceil(candidateTotal / candidatePageSize)) : 1;
  const memberOverLimit = memberSelected.size > MAX_BATCH;
  const candidateOverLimit = candidateSelected.size > MAX_BATCH;

  return (
    <div className="group-view">
      <div>
        <button type="button" className="btn btn--secondary" onClick={onBack}>
          Voltar para grupos
        </button>
      </div>
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="group-title">
          {group.name}
        </h2>
        <p className="group-subnote">{peopleLabel(memberTotal)}</p>
        {group.description ? <p className="audit-help">{group.description}</p> : null}
      </div>

      <div className="field">
        <label htmlFor="group-member-search">Buscar no grupo</label>
        <input
          id="group-member-search"
          type="search"
          value={memberSearch}
          onChange={(e) => handleMemberSearchChange(e.target.value)}
        />
      </div>

      {memberError ? (
        <InlineReadError message={memberError} onRetry={() => setMemberReload((k) => k + 1)} />
      ) : memberLoading && members.length === 0 ? (
        <p className="empty-note">Carregando pessoas…</p>
      ) : members.length === 0 ? (
        <p className="empty-note">
          {memberQuery.trim() ? 'Nenhuma pessoa encontrada.' : 'Nenhuma pessoa neste grupo.'}
        </p>
      ) : (
        <>
          <label className="member-check member-check--all">
            <input
              type="checkbox"
              ref={memberAllRef}
              checked={members.length > 0 && members.every((p) => memberSelected.has(p.id))}
              disabled={busyRemove}
              onChange={toggleAllMembers}
            />
            Selecionar todas desta página
          </label>
          <ul className="restore-list">
            {members.map((p) => (
            <li key={p.id} className="restore-row member-row">
              <span className="member-main">
                <label className="member-check">
                  <input
                    type="checkbox"
                    aria-label={`Selecionar ${p.name}`}
                    checked={memberSelected.has(p.id)}
                    disabled={busyRemove}
                    onChange={() => toggleMember(p.id)}
                  />
                </label>
                <span className="member-info">
                  <strong>{p.name}</strong> — <span className="nowrap">CPF {p.cpf}</span> · Nascimento {formatDateLocal(p.birthDate)}
                </span>
              </span>
              <button
                type="button"
                className="btn btn--secondary btn--small"
                aria-label={`Abrir ficha de ${p.name}`}
                onClick={() => onOpenPerson(p.id)}
              >
                Abrir ficha
              </button>
            </li>
          ))}
        </ul>
        </>
      )}

      {memberTotalPages > 1 ? (
        <nav className="pagination" aria-label="Paginação de participantes">
          <button
            type="button"
            className="btn btn--secondary"
            disabled={memberPage <= 1 || memberLoading}
            onClick={() => setMemberPage((p) => Math.max(1, p - 1))}
          >
            Anterior
          </button>
          <span aria-live="polite">
            Página {memberPage} de {memberTotalPages}
          </span>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={memberPage >= memberTotalPages || memberLoading}
            onClick={() => setMemberPage((p) => Math.min(memberTotalPages, p + 1))}
          >
            Próxima
          </button>
        </nav>
      ) : null}

      <div className="group-actions">
        <button
          type="button"
          className="btn btn--danger-outline"
          disabled={memberSelected.size === 0 || memberOverLimit || busyRemove}
          onClick={() => void handleRemove()}
        >
          {`Remover selecionadas (${memberSelected.size})`}
        </button>
        {memberOverLimit ? (
          <p className="field__error" role="alert">
            Escolha até 500 pessoas por vez.
          </p>
        ) : null}
      </div>

      <div>
        <button
          type="button"
          className="btn btn--secondary"
          aria-expanded={addOpen}
          aria-controls="group-add-panel"
          onClick={() => setAddOpen((v) => !v)}
        >
          Adicionar pessoas
        </button>
      </div>

      {addOpen ? (
        <section id="group-add-panel" className="group-add" aria-label="Adicionar pessoas">
          <div className="field">
            <label htmlFor="group-candidate-search">Buscar pessoas para adicionar</label>
            <input
              id="group-candidate-search"
              type="search"
              value={candidateSearch}
              onChange={(e) => handleCandidateSearchChange(e.target.value)}
            />
          </div>

          {candidateError ? (
            <InlineReadError message={candidateError} onRetry={() => setCandidateReload((k) => k + 1)} />
          ) : candidateLoading && candidates.length === 0 ? (
            <p className="empty-note">Carregando pessoas…</p>
          ) : candidates.length === 0 ? (
            <p className="empty-note">
              {candidateQuery.trim()
                ? 'Nenhuma pessoa encontrada.'
                : 'Nenhuma pessoa disponível para adicionar.'}
            </p>
          ) : (
            <>
              <label className="member-check member-check--all">
                <input
                  type="checkbox"
                  ref={candidateAllRef}
                  checked={candidates.length > 0 && candidates.every((p) => candidateSelected.has(p.id))}
                  disabled={busyAdd}
                  onChange={toggleAllCandidates}
                />
                Selecionar todas desta página
              </label>
              <ul className="restore-list">
                {candidates.map((p) => (
                <li key={p.id} className="restore-row member-row">
                  <span className="member-main">
                    <label className="member-check">
                      <input
                        type="checkbox"
                        aria-label={`Selecionar ${p.name}`}
                        checked={candidateSelected.has(p.id)}
                        disabled={busyAdd}
                        onChange={() => toggleCandidate(p.id)}
                      />
                    </label>
                    <span className="member-info">
                      <strong>{p.name}</strong> — <span className="nowrap">CPF {p.cpf}</span> · Nascimento {formatDateLocal(p.birthDate)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            </>
          )}

          {candidateTotalPages > 1 ? (
            <nav className="pagination" aria-label="Paginação de pessoas para adicionar">
              <button
                type="button"
                className="btn btn--secondary"
                disabled={candidatePage <= 1 || candidateLoading}
                onClick={() => setCandidatePage((p) => Math.max(1, p - 1))}
              >
                Anterior
              </button>
              <span aria-live="polite">
                Página {candidatePage} de {candidateTotalPages}
              </span>
              <button
                type="button"
                className="btn btn--secondary"
                disabled={candidatePage >= candidateTotalPages || candidateLoading}
                onClick={() => setCandidatePage((p) => Math.min(candidateTotalPages, p + 1))}
              >
                Próxima
              </button>
            </nav>
          ) : null}

          <div className="group-actions">
            <button
              type="button"
              className="btn btn--primary"
              disabled={candidateSelected.size === 0 || candidateOverLimit || busyAdd}
              onClick={() => void handleAdd()}
            >
              {`Adicionar selecionadas (${candidateSelected.size})`}
            </button>
            {candidateOverLimit ? (
              <p className="field__error" role="alert">
                Escolha até 500 pessoas por vez.
              </p>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function Groups({ active, pushToast, onOpenPerson }: GroupsProps) {
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [deletedGroups, setDeletedGroups] = useState<GroupItem[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [form, setForm] = useState<{ mode: 'create' } | { mode: 'edit'; group: GroupItem } | null>(null);
  const [openGroupId, setOpenGroupId] = useState<number | null>(null);
  const [busyDeleteIds, setBusyDeleteIds] = useState<Set<number>>(new Set());
  const [busyRestoreIds, setBusyRestoreIds] = useState<Set<number>>(new Set());
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const groupsSeqRef = useRef(0);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const openBtnRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const busyDeleteRef = useRef<Set<number>>(new Set());
  const busyRestoreRef = useRef<Set<number>>(new Set());

  const loadGroups = useCallback(async () => {
    const token = ++groupsSeqRef.current;
    setListLoading(true);
    try {
      const [activeItems, deletedItems] = await Promise.all([fetchGroups(), fetchGroups(true)]);
      if (groupsSeqRef.current !== token) return;
      setGroups(activeItems);
      setDeletedGroups(deletedItems);
      setListError(null);
    } catch (err) {
      if (groupsSeqRef.current !== token) return;
      setListError(errorMessage(err, 'Não foi possível carregar os grupos.'));
    } finally {
      if (groupsSeqRef.current === token) setListLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    void loadGroups();
  }, [active, loadGroups]);

  useEffect(() => {
    if (!focusRequest) return;
    if (focusRequest.kind === 'openButton') {
      const button = openBtnRefs.current.get(focusRequest.groupId);
      if (button) button.focus();
      else headingRef.current?.focus();
    } else {
      headingRef.current?.focus();
    }
    setFocusRequest(null);
  }, [focusRequest]);

  useEffect(() => {
    if (openGroupId == null || listLoading || listError) return;
    if (!groups.some((g) => g.id === openGroupId)) {
      setOpenGroupId(null);
      setFocusRequest({ kind: 'listHeading' });
    }
  }, [groups, openGroupId, listLoading, listError]);

  const handleDeleteGroup = async (g: GroupItem) => {
    if (busyDeleteRef.current.has(g.id)) return;
    busyDeleteRef.current.add(g.id);
    setBusyDeleteIds((prev) => new Set(prev).add(g.id));
    try {
      await deleteGroup(g.id);
      await loadGroups();
      setFocusRequest({ kind: 'listHeading' });
      pushToast('success', 'Grupo excluído.', {
        label: 'Desfazer',
        onClick: () => {
          void (async () => {
            try {
              await restoreGroup(g.id);
              await loadGroups();
              setFocusRequest({ kind: 'listHeading' });
            } catch (err) {
              pushToast('error', errorMessage(err, 'Não foi possível desfazer a exclusão do grupo.'));
            }
          })();
        },
      });
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível excluir o grupo.'));
    } finally {
      busyDeleteRef.current.delete(g.id);
      setBusyDeleteIds((prev) => {
        const next = new Set(prev);
        next.delete(g.id);
        return next;
      });
    }
  };

  const handleRestoreGroup = async (g: GroupItem) => {
    if (busyRestoreRef.current.has(g.id)) return;
    busyRestoreRef.current.add(g.id);
    setBusyRestoreIds((prev) => new Set(prev).add(g.id));
    try {
      await restoreGroup(g.id);
      await loadGroups();
      setFocusRequest({ kind: 'listHeading' });
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível restaurar o grupo.'));
    } finally {
      busyRestoreRef.current.delete(g.id);
      setBusyRestoreIds((prev) => {
        const next = new Set(prev);
        next.delete(g.id);
        return next;
      });
    }
  };

  const openGroup = openGroupId != null ? groups.find((g) => g.id === openGroupId) ?? null : null;

  if (openGroup) {
    return (
      <GroupView
        key={openGroup.id}
        group={openGroup}
        active={active}
        pushToast={pushToast}
        onOpenPerson={onOpenPerson}
        onBack={() => {
          setOpenGroupId(null);
          setFocusRequest({ kind: 'openButton', groupId: openGroup.id });
        }}
        onGroupChanged={loadGroups}
      />
    );
  }

  return (
    <div className="groups-view">
      <div className="group-header">
        <h2 ref={headingRef} tabIndex={-1} className="group-title">
          Grupos
        </h2>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => setForm({ mode: 'create' })}
        >
          Novo grupo
        </button>
      </div>

      {form ? (
        <GroupForm
          key={form.mode === 'edit' ? `edit-${form.group.id}` : 'create'}
          group={form.mode === 'edit' ? form.group : null}
          pushToast={pushToast}
          onCancel={() => {
            setForm(null);
            setFocusRequest({ kind: 'listHeading' });
          }}
          onSaved={async () => {
            await loadGroups();
            setForm(null);
            setFocusRequest({ kind: 'listHeading' });
          }}
        />
      ) : listError ? (
        <InlineReadError message={listError} onRetry={() => void loadGroups()} />
      ) : listLoading && groups.length === 0 && deletedGroups.length === 0 ? (
        <p className="empty-note">Carregando grupos…</p>
      ) : (
        <>
          {groups.length === 0 ? (
            <p className="empty-note">Nenhum grupo criado ainda.</p>
          ) : (
            <ul className="restore-list">
              {groups.map((g) => (
                <li key={g.id} className="restore-row group-row">
                  <span>
                    <strong>{g.name}</strong> · {peopleLabel(g.memberCount)}
                    {g.description && g.description.trim() !== '' ? (
                      <>
                        <br />
                        {g.description}
                      </>
                    ) : null}
                  </span>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn--primary btn--small"
                      ref={(el) => {
                        if (el) openBtnRefs.current.set(g.id, el);
                        else openBtnRefs.current.delete(g.id);
                      }}
                      aria-label={`Abrir grupo ${g.name}`}
                      onClick={() => setOpenGroupId(g.id)}
                    >
                      Abrir
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary btn--small"
                      aria-label={`Editar grupo ${g.name}`}
                      onClick={() => setForm({ mode: 'edit', group: g })}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger-outline btn--small"
                      aria-label={`Excluir grupo ${g.name}`}
                      disabled={busyDeleteIds.has(g.id)}
                      onClick={() => void handleDeleteGroup(g)}
                    >
                      Excluir
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {deletedGroups.length > 0 ? (
            <div className="group-deleted">
              <Accordion
                id="groups-deleted"
                title="Grupos excluídos"
                count={deletedGroups.length}
              >
                <ul className="restore-list">
                  {deletedGroups.map((g) => (
                    <li key={g.id} className="restore-row group-row">
                      <span>
                        <strong>{g.name}</strong> · {peopleLabel(g.memberCount)}
                      </span>
                      <button
                        type="button"
                        className="btn btn--secondary btn--small"
                        aria-label={`Restaurar grupo ${g.name}`}
                        disabled={busyRestoreIds.has(g.id)}
                        onClick={() => void handleRestoreGroup(g)}
                      >
                        Restaurar
                      </button>
                    </li>
                  ))}
                </ul>
              </Accordion>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
