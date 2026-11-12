import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useApi } from '../hooks/useApi.js'
import ChatIcon from './ChatIcon.jsx'
import MessageThread from './MessageThread.jsx'
import '../styles/messages.css'

function ChatPopup({ listing, onClose }) {
  const dialog = useRef(null)
  const api = useApi()
  const [conversation, setConversation] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    api('/api/conversations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ listingId: listing._id }), signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) { setConversation(result); setError('') } })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [api, listing._id, attempt])
  return <dialog ref={dialog} className="listing-chat-dialog" aria-labelledby="listing-chat-title" onCancel={(event) => { event.preventDefault(); onClose() }}>
    <div className="chat-popup-heading"><h2 id="listing-chat-title"><ChatIcon size={18} /> Message subleaser</h2><button type="button" aria-label="Close chat" onClick={onClose}>×</button></div>
    {conversation ? <MessageThread key={conversation._id} conversationId={conversation._id} compact /> : <div className="chat-state" role={error ? 'alert' : 'status'}><p>{error || 'Opening your conversation…'}</p>{error && <button className="btn-outline" onClick={() => setAttempt((n) => n + 1)}>Try again</button>}</div>}
  </dialog>
}

export default function ListingChat({ listing, user }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef(null)
  const isOwner = user.role === 'subleaser' && listing.owner === user.id
  if (isOwner) return <Link className="btn-outline listing-chat-owner" to="/messages"><ChatIcon /> View messages</Link>
  if (user.role !== 'sublessee') return null
  // Keep the floating control outside the animated page’s containing block.
  return createPortal(<>
    <button ref={trigger} type="button" className="listing-chat-trigger" onClick={() => setOpen(true)} aria-haspopup="dialog"><ChatIcon size={22} /><span>Message subleaser</span></button>
    {open && <ChatPopup listing={listing} onClose={() => { setOpen(false); trigger.current?.focus() }} />}
  </>, document.body)
}
