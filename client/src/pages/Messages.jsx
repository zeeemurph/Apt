import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApi } from '../hooks/useApi.js'
import { useAuth } from '../context/auth.js'
import ChatIcon from '../components/ChatIcon.jsx'
import MessageThread from '../components/MessageThread.jsx'
import { initials } from '../utils/messages.js'
import '../styles/messages.css'

export default function Messages() {
  const { conversationId } = useParams()
  const api = useApi()
  const { user } = useAuth()
  const isOwner = user.role === 'subleaser'
  const [inbox, setInbox] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [mobileList, setMobileList] = useState(false)
  useEffect(() => {
    const oldTitle = document.title
    document.title = 'Messages · Nittany Leasing'
    return () => { document.title = oldTitle }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function refresh() {
      try {
        const result = await api(`/api/conversations?page=${page}`, { signal: controller.signal })
        if (!controller.signal.aborted) { setInbox(result); setError('') }
      } catch (err) { if (!controller.signal.aborted) setError(err.message) }
      finally { if (!controller.signal.aborted) timer = setTimeout(refresh, 5000) }
    }
    refresh()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [api, page, attempt])
  const current = inbox?.page === page ? inbox : null
  const rows = (current?.items ?? []).filter((chat) => `${chat.otherParticipant.name} ${chat.listing.title}`.toLowerCase().includes(query.toLowerCase()))
  return (
    <main className="messages-page">
      <header className="messages-page-heading"><h1>Messages</h1></header>
      <div className={`messages-layout ${conversationId && !mobileList ? 'messages-show-thread' : ''}`}>
        <aside className="conversation-sidebar" aria-label="Conversations">
          <div className="conversation-sidebar-heading"><h2>Your conversations</h2>{current && <span>{current.total}</span>}</div>
          <label className="conversation-search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10" cy="10" r="6" /><path d="m15 15 5 5" /></svg><input type="search" aria-label="Search conversations on this page" placeholder="Search conversations" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          {error && <div className="chat-error" role="alert"><span>{error}</span><button onClick={() => setAttempt((n) => n + 1)}>Retry</button></div>}
          <div className="conversation-list">
            {!current && !error && <p className="conversation-note" role="status">Loading conversations…</p>}
            {current && !rows.length && <div className="conversation-note"><p>{query ? 'No matches on this page.' : 'No conversations yet.'}</p><p>{query ? 'Try a name or listing address.' : isOwner ? 'Inquiries about your listings will appear here.' : 'Open a listing and choose Message subleaser.'}</p></div>}
            {rows.map((chat) => <Link key={chat._id} to={`/messages/${chat._id}`} className={`conversation-card ${chat._id === conversationId ? 'conversation-card-active' : ''}`} aria-current={chat._id === conversationId ? 'page' : undefined} onClick={() => setMobileList(false)}>
              <span className="chat-avatar" aria-hidden="true">{initials(chat.otherParticipant.name)}</span><div className="conversation-card-copy"><div><strong>{chat.otherParticipant.name}</strong><time dateTime={chat.lastActivityAt}>{new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(chat.lastActivityAt))}</time></div><p className="conversation-property">{chat.listing.title}</p><p className="conversation-preview">{chat.lastMessage ? `${chat.lastMessage.isMine ? 'You: ' : ''}${chat.lastMessage.body}` : 'Start the conversation'}</p></div>
            </Link>)}
          </div>
          {current?.totalPages > 1 && <div className="conversation-pagination"><button disabled={page === 1} onClick={() => setPage((n) => n - 1)}>← Previous</button><span>{page} / {current.totalPages}</span><button disabled={page >= current.totalPages} onClick={() => setPage((n) => n + 1)}>Next →</button></div>}
        </aside>
        <div className="messages-main">
          {conversationId ? <MessageThread key={conversationId} conversationId={conversationId} onBack={() => setMobileList(true)} /> : <div className="chat-inbox-empty"><span className="chat-empty-icon"><ChatIcon size={36} /></span><h2>{current?.total ? 'Select a conversation' : 'No messages yet'}</h2>{current && !current.total && <><p>{isOwner ? 'Inquiries about your listings will appear here.' : 'Open a listing and choose Message subleaser.'}</p>{isOwner && <Link to="/create" className="btn-primary">Post a listing ↗</Link>}</>}</div>}
        </div>
      </div>
    </main>
  )
}
