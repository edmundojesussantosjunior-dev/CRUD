// Formulário de criar e editar acompanhamento (micro-tarefa K6).
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { errorMessage, type PushToast } from './ui';
import { listPersons } from './lib/api';
import type { PersonListItem } from './lib/types';
import {
  createFollowup,
  deleteFollowup,
  restoreFollowup,
  updateFollowup,
  type FollowupItem,
} from './lib/followupsApi';

export interface FollowupFormProps {
  /** Editar: o cartão atual. Criar: ausente. */
  initial?: FollowupItem;
  /** Criar a partir da ficha: pessoa já escolhida, sem busca. */
  fixedPerson?: { id: number; name: string };
  pushToast: PushToast;
  onSaved: (item: FollowupItem) => void;
  onCancel: () => void;
  /** Chamado quando o Desfazer da exclusão restaura o cartão. */
  onRestored?: () => void;
}

const SEARCH_DEBOUNCE_MS = 250;
const MAX_RESULTS = 8;

export function FollowupForm({ initial, fixedPerson, pushToast, onSaved, onCancel, onRestored }: FollowupFormProps) {
  const isEdit = initial != null;
  const showPersonSearch = !isEdit && !fixedPerson;

  const [title, setTitle] = useState(initial?.title ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? '');

  const [personQuery, setPersonQuery] = useState('');
  const [personResults, setPersonResults] = useState<PersonListItem[]>([]);
  const [personSearching, setPersonSearching] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<PersonListItem | null>(null);

  const [titleError, setTitleError] = useState<string | null>(null);
  const [personError, setPersonError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const savingRef = useRef(false);
  const deletingRef = useRef(false);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const personInputRef = useRef<HTMLInputElement | null>(null);
  const personTimerRef = useRef<number | null>(null);
  const personSeqRef = useRef(0);

  const personDisplayName = isEdit ? initial?.personName : showPersonSearch ? selectedPerson?.name : fixedPerson?.name;

  useEffect(() => {
    (showPersonSearch ? personInputRef : titleRef).current?.focus();
  }, []);

  // Busca de pessoa com espera de 250 ms (somente no modo criar sem fixedPerson).
  useEffect(() => {
    if (!showPersonSearch) return;
    personSeqRef.current += 1;
    if (personTimerRef.current !== null) {
      window.clearTimeout(personTimerRef.current);
      personTimerRef.current = null;
    }
    if (personQuery === '') {
      setPersonResults([]);
      setPersonSearching(false);
      return;
    }
    personTimerRef.current = window.setTimeout(() => {
      personTimerRef.current = null;
      const token = personSeqRef.current;
      setPersonSearching(true);
      listPersons(personQuery)
        .then((raw: unknown) => {
          if (personSeqRef.current !== token) return;
          const list = Array.isArray(raw) ? raw : (raw as { items?: PersonListItem[] } | null | undefined)?.items;
          setPersonResults((list ?? []).slice(0, MAX_RESULTS));
          setPersonSearching(false);
        })
        .catch(() => {
          if (personSeqRef.current !== token) return;
          setPersonResults([]);
          setPersonSearching(false);
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      if (personTimerRef.current !== null) {
        window.clearTimeout(personTimerRef.current);
        personTimerRef.current = null;
      }
    };
  }, [personQuery, showPersonSearch]);

  const selectPerson = (person: PersonListItem) => {
    personSeqRef.current += 1;
    if (personTimerRef.current !== null) {
      window.clearTimeout(personTimerRef.current);
      personTimerRef.current = null;
    }
    setSelectedPerson(person);
    setPersonQuery('');
    setPersonResults([]);
    setPersonError(null);
  };

  const handleDelete = async () => {
    if (!isEdit || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await deleteFollowup(initial.id);
      pushToast('success', 'Acompanhamento excluído.', {
        label: 'Desfazer',
        onClick: () => {
          void (async () => {
            try {
              await restoreFollowup(initial.id);
              onRestored?.();
            } catch (err) {
              pushToast('error', errorMessage(err, 'Não foi possível desfazer a exclusão do acompanhamento.'));
            }
          })();
        },
      });
      onCancel();
    } catch (err) {
      pushToast('error', errorMessage(err, 'Não foi possível excluir o acompanhamento.'));
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  const handleSubmit = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (savingRef.current) return;
    const trimmedTitle = title.trim();
    const needsPerson = showPersonSearch;
    if (trimmedTitle === '') {
      setTitleError('Informe o título.');
      titleRef.current?.focus();
      return;
    }
    if (needsPerson && !selectedPerson) {
      setPersonError('Escolha a pessoa.');
      personInputRef.current?.focus();
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setTitleError(null);
    setPersonError(null);
    const input = {
      title: trimmedTitle,
      notes: notes.trim() === '' ? null : notes.trim(),
      dueDate: dueDate === '' ? null : dueDate,
    };
    try {
      if (isEdit) {
        const item = await updateFollowup(initial.id, input);
        onSaved(item);
        pushToast('success', 'Acompanhamento atualizado.');
      } else {
        const personId = fixedPerson ? fixedPerson.id : selectedPerson!.id;
        const item = await createFollowup(personId, input);
        onSaved(item);
        pushToast('success', 'Acompanhamento criado.');
      }
    } catch (err) {
      const message = errorMessage(err, 'Não foi possível salvar o acompanhamento.');
      if (message.startsWith('Informe o título') || message.startsWith('O título')) {
        setTitleError(message);
        titleRef.current?.focus();
      } else {
        pushToast('error', message);
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    // Não é <form>: a seção vive dentro do formulário da ficha, e um form aninhado enviaria a ficha.
    <div
      className="person-form followup-form"
      role="group"
      aria-label={isEdit ? 'Editar acompanhamento' : 'Novo acompanhamento'}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); void handleSubmit(e); }
      }}
    >
      {showPersonSearch ? (
        <div className="field">
          <label htmlFor="followup-person">Pessoa *</label>
          <input
            id="followup-person"
            ref={personInputRef}
            type="search"
            required
            aria-required="true"
            value={personQuery}
            placeholder="Buscar pessoa por nome ou CPF"
            aria-invalid={personError ? true : false}
            aria-autocomplete="list"
            aria-controls="followup-person-listbox"
            aria-describedby={personError ? 'followup-person-error followup-person-listbox' : 'followup-person-listbox'}
            onChange={(e) => {
              setPersonQuery(e.target.value);
              if (selectedPerson) setSelectedPerson(null);
              if (personError) setPersonError(null);
            }}
          />
          {selectedPerson ? (
            <p className="followup-person-selected">
              <strong>{selectedPerson.name}</strong> — {selectedPerson.cpf}
            </p>
          ) : null}
          {!selectedPerson && (personSearching || personResults.length > 0) ? (
            <ul role="listbox" id="followup-person-listbox" className="followup-person-listbox">
              {personResults.map((p) => (
                <li
                  key={p.id}
                  role="option"
                  aria-selected={false}
                  tabIndex={0}
                  className="followup-person-option"
                  onClick={() => selectPerson(p)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectPerson(p); }
                  }}
                >
                  <strong>{p.name}</strong> — {p.cpf}
                </li>
              ))}
            </ul>
          ) : null}
          {personSearching && personResults.length === 0 ? (
            <p className="empty-note">Buscando pessoas…</p>
          ) : null}
          {personError ? (
            <p id="followup-person-error" className="field__error" role="alert">
              {personError}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="field">
          <label htmlFor="followup-person-fixed">Pessoa</label>
          <input id="followup-person-fixed" type="text" value={personDisplayName ?? ''} readOnly />
        </div>
      )}

      <div className="field">
        <label htmlFor="followup-title">Título *</label>
        <input
          id="followup-title"
          ref={titleRef}
          type="text"
          required
          aria-required="true"
          value={title}
          aria-invalid={titleError ? true : false}
          aria-describedby={titleError ? 'followup-title-error' : undefined}
          onChange={(e) => {
            setTitle(e.target.value);
            if (titleError) setTitleError(null);
          }}
        />
        {titleError ? (
          <p id="followup-title-error" className="field__error" role="alert">
            {titleError}
          </p>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="followup-notes">Observação</label>
        <textarea
          id="followup-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="followup-due">Data de retorno</label>
        <input
          id="followup-due"
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
      </div>

      <div className="form-footer">
        <button type="button" className="btn btn--secondary" disabled={saving} onClick={onCancel}>
          Cancelar
        </button>
        {isEdit ? (
          <button
            type="button"
            className="btn btn--danger-outline"
            disabled={saving || deleting}
            onClick={() => void handleDelete()}
          >
            Excluir acompanhamento
          </button>
        ) : null}
        <button type="button" className="btn btn--primary" disabled={saving} onClick={(e) => void handleSubmit(e)}>
          Salvar acompanhamento
        </button>
      </div>
    </div>
  );
}
