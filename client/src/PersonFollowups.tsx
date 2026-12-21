import { useState, useEffect, useCallback, useRef } from 'react';
import type { PushToast } from './ui';
import {
  fetchPersonFollowups,
  STATUS_LABEL,
  FollowupItem,
} from './lib/followupsApi';
import { errorMessage, InlineReadError } from './ui';
import { FollowupForm } from './FollowupForm';

export interface PersonFollowupsProps {
  personId: number;
  personName: string;
  pushToast: PushToast;
}

export function PersonFollowups(_props: PersonFollowupsProps) {
  const { personId, personName, pushToast } = _props;
  const [followups, setFollowups] = useState<FollowupItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editItem, setEditItem] = useState<FollowupItem | null>(null);

  const seqRef = useRef(0);
  const newBtnRef = useRef<HTMLButtonElement>(null);
  const voltarFoco = useRef(false);
  useEffect(() => {
    if (!formOpen && voltarFoco.current) { voltarFoco.current = false; newBtnRef.current?.focus(); }
  }, [formOpen]);
  const loadFollowups = useCallback(async () => {
    const token = ++seqRef.current;
    setLoading(true);
    setError(null);
    try {
      const items = await fetchPersonFollowups(personId);
      if (seqRef.current === token) setFollowups(items);
    } catch (err) {
      if (seqRef.current === token) setError(errorMessage(err, 'Não foi possível carregar os acompanhamentos.'));
    } finally {
      if (seqRef.current === token) setLoading(false);
    }
  }, [personId]);

  useEffect(() => {
    void loadFollowups();
  }, [loadFollowups]);

  const handleSave = async (item: FollowupItem) => {
    try {
      await loadFollowups();
      voltarFoco.current = true;
      setFormOpen(false);
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível salvar o acompanhamento.'));
    }
  };

  const handleCancel = () => {
    voltarFoco.current = true;
    setFormOpen(false);
  };

  return (
    <section className="person-followups">
      <h3>Acompanhamentos</h3>
      {!formOpen ? (
        <button ref={newBtnRef} type="button" className="btn btn--primary" onClick={() => setFormOpen(true)}>
          Novo acompanhamento
        </button>
      ) : null}
      {loading && (
        <p className="empty-note" role="status">Carregando acompanhamentos…</p>
      )}
      {error && (
        <InlineReadError 
          message={error} 
          onRetry={() => void loadFollowups()}
        />
      )}
      {!loading && !error && followups.length > 0 ? (
        <ul>
          {followups.map((item) => (
            <li key={item.id} className="followup-item" aria-label={`Acompanhamento: ${item.title}`}>
              <div className="followup-content">
                <h4 className="followup-title">{item.title}</h4>
                <span className={`status-${item.status}`}>
                  {STATUS_LABEL[item.status]}
                </span>
                {item.dueDate ? (
                  <span className="return-date">
                    Retorno: {new Date(item.dueDate).toLocaleDateString('pt-BR')}
                  </span>
                ) : item.overdue ? (
                  <span className="row-chip row-chip--pending">Atrasado</span>
                ) : null}
              </div>
              <div className="followup-actions">
                <button 
                  type="button" 
                  className="btn btn--secondary" 
                  onClick={() => { setEditItem(item); setFormOpen(true); }}
                  aria-label={`Editar ${item.title}`}
                >
                  Editar
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p>Nenhum acompanhamento.</p>
      )}
      {formOpen && (
        <FollowupForm 
          initial={editItem ?? undefined} 
          fixedPerson={{ id: personId, name: personName }} 
          pushToast={pushToast} 
          onSaved={handleSave} 
          onCancel={handleCancel}
          onRestored={() => void loadFollowups()}
        />
      )}
    </section>
  );
}
