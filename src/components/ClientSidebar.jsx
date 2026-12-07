import { useEffect, useId, useState } from 'react'
import { Plus, Trash2, Settings, Download, LogOut } from 'lucide-react'
import * as api from '../lib/api.js'
import { flush } from '../lib/saveQueue.js'
import { exportClient } from '../lib/exportClient.js'

export function getInitials(name) {
  const words = name.split(' ').filter(Boolean)
  if (words.length >= 2) {
    return words[0][0] + words[1][0]
  }
  return name.substring(0, 2)
}

export default function ClientSidebar({
  activeClientId,
  onClientSelect,
  onSettingsClick,
  userEmail,
  onSignOut,
}) {
  const [clients, setClients] = useState([])
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(null)

  useEffect(() => {
    api
      .getClients()
      .then(setClients)
      .catch((error) => console.error('Failed to load clients:', error))
  }, [])

  const handleSelect = async (clientId) => {
    if (clientId === activeClientId) return
    await flush()
    onClientSelect(clientId)
  }

  const handleCreateClient = async (name, businessName) => {
    try {
      await flush()
      const newClient = await api.createClient(name, businessName)
      setClients((prev) => [newClient, ...prev])
      setShowCreateModal(false)
      onClientSelect(newClient.id)
    } catch (error) {
      console.error('Failed to create client:', error)
    }
  }

  const handleDeleteClient = async (clientId) => {
    try {
      await flush()
      await api.deleteClient(clientId)
      const remaining = clients.filter((c) => c.id !== clientId)
      setClients(remaining)
      setDeleteConfirm(null)
      if (activeClientId === clientId) {
        onClientSelect(remaining[0]?.id ?? null)
      }
    } catch (error) {
      console.error('Failed to delete client:', error)
    }
  }

  const handleExport = async (client) => {
    try {
      await exportClient(client.id, client.name)
    } catch (error) {
      console.error('Failed to export client:', error)
      alert('יצוא הנתונים נכשל')
    }
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="btn-primary w-full"
          style={{ padding: '0.625rem 1rem', fontSize: '0.875rem' }}
        >
          <Plus size={16} />
          לקוח חדש
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {clients.map((client) => {
          const isActive = client.id === activeClientId

          return (
            <div
              key={client.id}
              className={`client-row group ${isActive ? 'client-row--active' : ''}`}
              data-testid="client-row"
            >
              <button
                type="button"
                onClick={() => handleSelect(client.id)}
                aria-current={isActive ? 'true' : undefined}
                className="w-full flex items-center gap-3 px-4 py-3 transition-colors text-right"
              >
                <div className="client-avatar" aria-hidden="true">
                  {getInitials(client.name)}
                </div>

                <div className="flex-1 min-w-0">
                  <div
                    className="text-sm font-semibold truncate"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {client.name}
                  </div>
                  {client.business_name && (
                    <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      {client.business_name}
                    </div>
                  )}
                </div>
              </button>

              <div className="absolute left-2 top-1/2 -translate-y-1/2 flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-all">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleExport(client)
                  }}
                  title="יצוא נתוני לקוח"
                  aria-label={`יצוא נתוני לקוח ${client.name}`}
                  className="p-1.5 rounded-lg"
                  style={{ background: 'var(--accent-dim)', color: 'var(--accent)' }}
                >
                  <Download size={14} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setDeleteConfirm(client.id)
                  }}
                  aria-label={`מחק לקוח ${client.name}`}
                  className="p-1.5 rounded-lg"
                  style={{ background: 'rgba(240, 113, 120, 0.15)', color: 'var(--danger)' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="p-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button type="button" onClick={onSettingsClick} className="btn-secondary w-full">
          <Settings size={16} />
          הגדרות
        </button>
        {userEmail && (
          <div className="mt-3 flex items-center justify-between gap-2">
            <span
              className="text-xs truncate"
              style={{ color: 'var(--text-muted)' }}
              dir="ltr"
              title={userEmail}
            >
              {userEmail}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="btn-secondary"
              style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem' }}
            >
              <LogOut size={14} />
              התנתק
            </button>
          </div>
        )}
      </div>

      {showCreateModal && (
        <CreateClientModal
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreateClient}
        />
      )}

      {deleteConfirm && (
        <DeleteConfirmModal
          clientName={clients.find((c) => c.id === deleteConfirm)?.name || ''}
          onConfirm={() => handleDeleteClient(deleteConfirm)}
          onCancel={() => setDeleteConfirm(null)}
        />
      )}
    </aside>
  )
}

function CreateClientModal({ onClose, onCreate }) {
  const [name, setName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const id = useId()

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim() || isSubmitting) return
    setIsSubmitting(true)
    try {
      await onCreate(name.trim(), businessName.trim())
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id={`${id}-title`}
          className="text-lg font-bold mb-5"
          style={{ color: 'var(--text-primary)' }}
        >
          לקוח חדש
        </h2>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label htmlFor={`${id}-name`} className="field-label">
              שם הלקוח
            </label>
            <input
              id={`${id}-name`}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="שם מלא"
              autoFocus
              className="input-field"
            />
          </div>

          <div className="mb-6">
            <label htmlFor={`${id}-business`} className="field-label">
              שם העסק
            </label>
            <input
              id={`${id}-business`}
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="שם העסק (אופציונלי)"
              className="input-field"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={!name.trim() || isSubmitting}
              className="btn-primary flex-1"
            >
              צור לקוח
            </button>
            <button type="button" onClick={onClose} className="btn-secondary flex-1">
              ביטול
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function DeleteConfirmModal({ clientName, onConfirm, onCancel }) {
  const id = useId()
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id={`${id}-title`}
          className="text-lg font-bold mb-2"
          style={{ color: 'var(--text-primary)' }}
        >
          מחק לקוח?
        </h2>
        <p className="mb-6" style={{ color: 'var(--text-secondary)' }}>
          האם אתה בטוח שברצונך למחוק את <strong>{clientName}</strong>?
          <br />
          כל הנתונים והמסמכים יימחקו לצמיתות.
        </p>

        <div className="flex gap-3">
          <button type="button" onClick={onConfirm} className="btn-primary btn-danger flex-1">
            מחק
          </button>
          <button type="button" onClick={onCancel} className="btn-secondary flex-1">
            ביטול
          </button>
        </div>
      </div>
    </div>
  )
}
