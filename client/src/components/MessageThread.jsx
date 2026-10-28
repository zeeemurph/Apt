import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../hooks/useApi.js'
import { initials, mergeMessages, messageDate, messageTime } from '../utils/messages.js'

// Shared by the full inbox and listing popup. Mount with key={conversationId}.
export default function MessageThread({ conversationId, compact = false, onBack }) {
  const api = useApi()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [sendError, setSendError] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const sendAttempt = useRef(null)
  const sendLock = useRef(false)
  const scroller = useRef(null)
  const stickToBottom = useRef(true)
  const initialized = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function refresh() {
      try {
        const result = await api(`/api/conversations/${conversationId}/messages`, { signal: controller.signal })
        if (controller.signal.aborted) return
        const first = !initialized.current
        initialized.current = true
        setData((previous) => ({ conversation: result.conversation, items: mergeMessages(previous?.items ?? [], result.items, { animateNew: !first }), nextCursor: first ? result.nextCursor : previous?.nextCursor ?? null }))
        setError('')
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message)
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(() => {
          if (document.visibilityState === 'visible') refresh()
          else timer = setTimeout(refresh, 5000)
        }, 5000)
      }
    }
    refresh()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [api, conversationId, attempt])

  const lastMessageId = data?.items.at(-1)?._id
  const lastMessageAnimated = !!data?.items.at(-1)?.animateIn
  useLayoutEffect(() => {
    const element = scroller.current
    if (!element || !stickToBottom.current) return
    element.scrollTop = element.scrollHeight
    if (!lastMessageAnimated || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Follow the bubble's expanding space, without pulling a reader off history.
    let frame
    const end = performance.now() + 520
    function follow(now) {
      if (!stickToBottom.current) return
      element.scrollTop = element.scrollHeight
      if (now < end) frame = requestAnimationFrame(follow)
    }
    frame = requestAnimationFrame(follow)
    return () => cancelAnimationFrame(frame)
  }, [lastMessageId, lastMessageAnimated])

  async function send(event) {
    event.preventDefault()
    const body = draft.trim()
    if (!body || body.length > 2000 || sendLock.current) return
    sendLock.current = true
    setSending(true)
    setSendError('')
    if (sendAttempt.current?.body !== body) sendAttempt.current = { body, clientMessageId: crypto.randomUUID() }
    try {
      const message = await api(`/api/conversations/${conversationId}/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sendAttempt.current) })
      stickToBottom.current = true
      setData((previous) => ({ ...previous, items: mergeMessages(previous.items, [message], { animateNew: true }) }))
      setDraft('')
      sendAttempt.current = null
    } catch (err) {
      setSendError(`${err.message} Your draft is kept; try sending again.`)
    } finally {
      sendLock.current = false
      setSending(false)
    }
  }

  async function loadOlder() {
    if (loadingOlder || !data.nextCursor) return
    setLoadingOlder(true)
    const oldHeight = scroller.current.scrollHeight
    const oldTop = scroller.current.scrollTop
    try {
      const result = await api(`/api/conversations/${conversationId}/messages?before=${data.nextCursor}`)
      setData((previous) => ({ ...previous, items: mergeMessages(result.items, previous.items), nextCursor: result.nextCursor }))
      requestAnimationFrame(() => {
        if (scroller.current) scroller.current.scrollTop = oldTop + scroller.current.scrollHeight - oldHeight
      })
    } catch (err) { setError(err.message) }
    finally { setLoadingOlder(false) }
  }

  if (!data) return <div className="chat-state" role={error ? 'alert' : 'status'}>{error ? <><p>{error}</p><button className="btn-outline" onClick={() => setAttempt((n) => n + 1)}>Try again</button>{onBack && <button className="btn-outline" onClick={onBack}>Back to conversations</button>}</> : <p>Loading conversation…</p>}</div>
  const { conversation, items } = data
  return (
    <section className={`message-thread ${compact ? 'message-thread-compact' : ''}`} aria-label={`Conversation with ${conversation.otherParticipant.name}`}>
      <header className="thread-header">
        {onBack && <button type="button" className="chat-back" onClick={onBack} aria-label="Back to conversations">←</button>}
        <span className="chat-avatar" aria-hidden="true">{initials(conversation.otherParticipant.name)}</span>
        <div><h2>{conversation.otherParticipant.name}</h2><p>{conversation.otherParticipant.role === 'subleaser' ? 'Subleaser' : 'Looking for a sublet'}</p></div>
        {compact && <Link className="chat-full-link" to={`/messages/${conversationId}`}>Open inbox ↗</Link>}
      </header>
      <div className="thread-listing">
        <span className="thread-listing-icon" aria-hidden="true">⌂</span>
        <div><span>About this sublet</span>{conversation.listing.exists ? <Link to={`/properties/${conversation.listing._id}`}>{conversation.listing.title}</Link> : <strong>{conversation.listing.title}</strong>}
          {!conversation.listing.available && <small>{conversation.listing.exists ? 'This listing is marked taken.' : 'This listing has been removed.'} You can still message here.</small>}
        </div>
      </div>
      {error && <div className="chat-error" role="alert"><span>{error}</span><button onClick={() => setAttempt((n) => n + 1)}>Retry</button></div>}
      <div className="thread-history" ref={scroller} onScroll={(event) => { const el = event.currentTarget; stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 70 }}>
        {data.nextCursor && <button className="chat-load-older" onClick={loadOlder} disabled={loadingOlder}>{loadingOlder ? 'Loading…' : 'Load earlier messages'}</button>}
        {!items.length && <div className="chat-thread-empty"><h3>No messages yet</h3></div>}
        <div className="message-log" role="log" aria-label="Messages" aria-live="polite" aria-relevant="additions">
          {items.map((message, index) => {
            const date = messageDate(message.createdAt)
            const showDate = !index || date !== messageDate(items[index - 1].createdAt)
            return <div key={message._id}>
              {showDate && <p className="chat-date">{date}</p>}
              <div className={`message-arrival ${message.animateIn ? 'message-arrival-new' : ''}`}>
                <div className="message-arrival-content">
                  <div className={`message-row ${message.isMine ? 'message-row-mine' : ''}`}>
                    <div className="message-bubble"><span className="chat-sr-only">{message.isMine ? 'You' : conversation.otherParticipant.name}: </span><p>{message.body}</p><time dateTime={message.createdAt} title={new Date(message.createdAt).toLocaleString()}>{messageTime(message.createdAt)}</time></div>
                  </div>
                </div>
              </div>
            </div>
          })}
        </div>
      </div>
      <form className="chat-composer" onSubmit={send}>
        {sendError && <p className="chat-send-error" role="alert">{sendError}</p>}
        <label className="chat-sr-only" htmlFor={`message-${conversationId}`}>Your message</label>
        <div className="chat-compose-row"><textarea id={`message-${conversationId}`} placeholder="Write a message…" rows="2" maxLength={2000} value={draft} onChange={(event) => setDraft(event.target.value)} disabled={sending} onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(event) }
        }} /><button className="btn-primary chat-send" type="submit" disabled={sending || !draft.trim()} aria-label={sending ? 'Sending message' : 'Send message'}>{sending ? 'Sending…' : <>Send <span aria-hidden="true">↗</span></>}</button></div>
        <div className="chat-compose-hint"><span>Enter to send · Shift + Enter for a new line</span><span>{draft.length}/2,000</span></div>
      </form>
    </section>
  )
}
