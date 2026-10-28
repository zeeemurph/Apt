# Listing conversations

## Motion and spacing update (October 28, 2026)

Interface copy should be limited to necessary instructions, useful status and
meaningful context. The sidebar slogan and promotional empty-state copy were
removed; empty states now say Select a conversation or No messages yet, with
instructions only where they explain how to start messaging.

The page heading now contains only Messages; the Browse sublets button, eyebrow,
subtitle and sentence beneath the conversation frame were removed. The composer
has six pixels of bottom padding in the inbox, mobile thread and listing popup.

Page navigation fades/slides in over 240ms. Changing chats animates only the new
thread over 260ms, keeping the inbox/sidebar mounted. New sent/received bubbles
use separate 480ms spring curves and smoothly expand their space over 380ms.
Only new messages animate: opening history, loading earlier messages, repeated
polls and duplicate send responses do not replay arrivals. A pinned thread follows
the expanding bubble; reading older history disables this following. The popup
also has a short entrance animation. `prefers-reduced-motion: reduce` disables
these effects and uses immediate scrolling. No backend contracts changed.

Client lint, production build and all ten client tests pass, including arrival
deduplication/history behavior. Chrome review with synthetic accounts confirmed
outgoing/incoming animation styles, bottom-pinned scrolling, thread switching
without resetting sidebar search, and no animations on loaded history. Header
and composer-spacing changes were reviewed in the actual browser. Reduced-motion
CSS is implemented; the OS preference was not changed during browser review.
Reference: [MDN reduced-motion media feature](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion).

## Feature contract (October 28, 2026)

Purpose: let a signed-in sublessee ask a listing's account owner about a sublet,
and let that subleaser reply. `/messages` lists the user's separate conversations
and opens each in a bubble-style thread. A listing's Message subleaser button
opens a small chat dialog with the same thread and a link to the full inbox.

Inputs: authenticated account, listing ID, plain-text message (1–2,000 characters
after trimming), and a client-generated UUID identifying a send attempt.
Outputs: a persistent conversation for that listing/owner/sublessee combination,
participant display names, listing context, paged messages and last activity.
Opening the popup opens or resumes a conversation; sending remains a separate
explicit action. Reopening a listing must reuse the same conversation.

Only the two participants can read or send in a conversation. Identity and role
come from the existing bearer token, never the request body. The recipient is
the listing's account owner, not the free-text lease-owner field. Subleasers
reply to inquiries; only sublessees initiate them. New threads require an
available listing and existing accounts. Owners cannot message themselves.
Missing/legacy listing owners cannot be contacted. Existing threads remain
readable/replyable if a listing is removed or taken, with its saved title for
context and a visible unavailable label. No listing-write contract changes.

Messages are plain text, escaped by React. Failed sends preserve the draft and
show a retryable error; the same send UUID cannot duplicate a message. Blank or
oversize content is rejected. Sign-out/expired sessions use existing login
handling. Nonparticipants receive 404; invalid inputs receive 400; initiation
by the wrong role receives 403; unavailable listings receive 409. Database errors
show a generic retry message without logging message bodies or credentials.

Scope: authenticated HTTP endpoints, MongoDB persistence, five-second polling
while the thread is open, responsive inbox, listing popup, timestamps and
loading/empty/error states. No attachments, typing/online indicators, push/email
notifications, read receipts, message deletion or moderation are included.
Delivery means saved to this application's database, not read by the recipient.
Shared deployment, retention and abuse controls need team follow-up before a
public rollout. Tests and browser review use synthetic conversations locally.

## Interface and setup

The feature uses the existing Express, JWT, Mongoose and React packages; no new
runtime dependency or external messaging service is required. Models live in
`server/models/Conversation.js`, in the `Messages` database on the configured
MongoDB server, alongside the existing `Users` and `Properties` databases.
Deployment credentials need read/write and collection/index creation access to
`Messages`. The router waits for its unique indexes before accepting writes.
No account or listing migration is needed. Existing listing location checks and
posting policy remain unchanged.

| Authenticated endpoint | Request | Response |
| --- | --- | --- |
| `POST /api/conversations` | JSON `{listingId}` | Opens/reuses a thread; summary with `_id`, listing context and other participant. Does not send a message. |
| `GET /api/conversations?page=1` | Page number, 1–9999 | `{items,total,page,totalPages}`, 30 threads/page, newest activity first. Each summary has `lastMessage` or null. |
| `GET /api/conversations/:id/messages` | Optional `before=<message ID>` | `{conversation,items,nextCursor}`; newest 50 messages in chronological order. The cursor loads earlier messages. |
| `POST /api/conversations/:id/messages` | JSON `{body,clientMessageId}` | 201 with saved message `{_id,body,createdAt,isMine}`. Same sender/thread/UUID replays the original; different text with that UUID returns 409. |

Message timestamps use server time. Pagination uses timestamp plus ID so equal
timestamps do not skip messages. UUIDs must be v4. Sender/recipient IDs and roles
in client payloads are ignored. Initiation returns 200 for both new and reused
threads. Conversation and message uniqueness are enforced by MongoDB indexes.
Message save and conversation activity update are separate writes; a retry with
the same UUID repairs activity metadata after an interrupted response without
duplicating the saved message. Starting a conversation and sending its first
message are separate operations, so an empty thread can appear in the inbox.
Malformed/oversize JSON is handled inside the messaging router before the app's
generic parser/logger, with a sanitized 400 response. Other database failures
receive a sanitized 503 response. No error handler logs message content.

Consumers: `server/index.js` mounts the new router; `Messages.jsx` renders the
new `/messages` and `/messages/:conversationId` routes; `Navbar.jsx` links to the
inbox; `Property.jsx` mounts `ListingChat.jsx`. The popup and inbox share
`MessageThread.jsx`. Existing live-listing and disposable-listing review servers
also mount the router. No existing property/auth response shape changes.

The thread loads recent history, merges repeated polling/send responses by ID,
keeps loaded older messages, and preserves a failed send's current draft. Enter
sends, Shift+Enter inserts a line break, and whitespace-only sends are disabled.
Drafts are in component memory, not saved across closing, switching threads or
reloading. Search filters name/listing context on the current inbox page. Mobile
navigation shows either the conversation list or selected thread, with a Back
to conversations button. The listing dialog traps focus through native modal
behavior; Close/Escape returns to the listing trigger. Owners see View messages
instead of a self-contact popup. Owners of legacy listings without an account
record cannot receive new inquiries.

## Local verification (October 28, 2026)

From `Apt/`:

```sh
npm test --prefix server
npm test --prefix client
npm run lint --prefix client
npm run build --prefix client
npm run dev:messaging-demo --prefix server
```

Open `http://127.0.0.1:5183/messages`. Synthetic accounts `chat-renter`,
`chat-owner`, `chat-owner-2` and `chat-new` all use password `local-demo-only`.
The first renter has three seeded conversations; `chat-new` starts empty. The
demo prints a listing URL for the popup. Use `localhost:5183` in another browser
tab for a separate local-storage login to reply as an owner while keeping the
renter signed in on `127.0.0.1`. Stop the demo to discard its database. It does
not read `.env`, contact providers, write shared records or upload photos.

**Module evidence:** 60 backend tests, including 10 messaging route tests, pass
with disposable MongoDB. Coverage includes concurrent start/reuse, two-way
persistence and sender identity, nonparticipant and wrong-role access, removed
accounts, missing/taken/legacy/self-contact cases, distinct listing/renter threads,
concurrent send deduplication, validation, malformed requests, equal-timestamp
pagination, retained history after listing deletion and database failure/retry.
Nine client utility tests pass, including polling/send/history merging without
duplicates or lost sends. Client lint and production build pass.

**Local application evidence:** Chrome review confirmed the three-chat inbox,
search and switching, listing-popup history, a renter inquiry sent from that
popup, the owner's matching inbox and reply, reception by the renter through
polling, and persistence on reload. Escape/reopen reused the same conversation.
A separate new renter saw an empty inbox, opened a new listing conversation and
sent a multiline inquiry with the keyboard. Whitespace-only send stayed disabled.
The narrow in-app browser reported 520 CSS pixels with no horizontal overflow;
the popup, thread, Back to conversations and list selection all worked. Chrome
warning/error logs were empty during the normal messaging review. No real
users were contacted. Backend malformed-input changes were subsequently covered
by the route suite; these do not alter the reviewed frontend.

References checked: [Mongoose atomic updates/upserts](https://mongoosejs.com/docs/tutorials/findoneandupdate.html)
and [native modal dialog behavior](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal).

**Limits:** This is module and local application integration evidence. The shared
database, team deployment, database permissions, real recipient accounts, mobile
keyboards and other browsers remain unverified. Updates poll about every five
seconds rather than using sockets. There are no read/unread receipts, attachment,
retention, blocking/reporting, moderation or rate-limiting features. These need
team decisions before public rollout. Opening an empty thread contacts no one
outside this application. Messages survive normal app restarts when used with a
persistent database; this disposable demo intentionally discards them on stop.
