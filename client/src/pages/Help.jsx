import { useEffect, useLayoutEffect } from 'react'
import { Link } from 'react-router-dom'
import '../styles/help.css'

const sections = [
  ['using-the-site', 'Using the website'],
  ['subletting-basics', 'Subletting basics'],
  ['finding-a-good-fit', 'Finding a good fit'],
  ['avoid-scams', 'Avoiding scams'],
  ['address-verification', 'Address verification'],
  ['resources', 'Resources & support'],
]

export default function Help() {
  useLayoutEffect(() => {
    // Route navigation retains the previous page's scroll position by default.
    // Leave explicit topic fragments to the browser's native anchor navigation.
    if (!window.location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [])

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Help · Nittany Leasing'
    return () => { document.title = previousTitle }
  }, [])

  return (
    <main className="help-page">
      <header className="help-header">
        <h1>Your Subletting Guide</h1>
        <p>From your first search to your next set of keys. Learn how to use the site, find a good fit, and make a more informed move.</p>
      </header>

      <div className="help-layout">
        <nav className="help-topics" aria-label="Help topics">
          <p>ON THIS PAGE</p>
          {sections.map(([id, title], index) => <a key={id} href={`#${id}`}><span aria-hidden="true">0{index + 1}</span>{title}</a>)}
        </nav>

        <div className="help-content">
          <section id="using-the-site" aria-labelledby="using-title">
            <p className="help-eyebrow">01 / GET STARTED</p>
            <h2 id="using-title">Using the website</h2>
            <div className="help-two-column">
              <article className="help-card">
                <h3>Looking for a place?</h3>
                <ol>
                  <li><Link to="/login">Create an account or sign in.</Link> Choose <strong>Find a sublet</strong> at signup to contact posters.</li>
                  <li>Open <Link to="/browse">Browse</Link>. Search by location or property name, then narrow by rent, room or entire place, dates, and amenities under <strong>Filters</strong>.</li>
                  <li>Compare listings and map pins. Open a listing for photos, availability, deposit, utilities, and lease details.</li>
                  <li>Use <strong>Message subleaser</strong> to ask questions. Continue the conversation in <Link to="/messages">Messages</Link> and arrange a tour.</li>
                </ol>
              </article>
              <article className="help-card">
                <h3>Subletting your place?</h3>
                <ol>
                  <li>Check your lease and get any required landlord approval before advertising.</li>
                  <li>Choose <strong>Sublet my place</strong> when creating your account. Then use <strong>Post a Listing</strong>.</li>
                  <li>Enter the full address, rent, exact dates, description, and required details. Add at least one clear photo; explain included utilities and any extra costs.</li>
                  <li>Reply in <strong>Messages</strong>. From <strong>Profile → My Properties</strong>, open your listing and choose <strong>Edit Listing</strong> to update it, mark it taken, or delete it.</li>
                </ol>
              </article>
            </div>
            <p className="help-note">Nittany Leasing helps you discover listings and contact posters. Applications, landlord approval, signed agreements, deposits, and rent payments are arranged separately with the appropriate parties.</p>
            <details className="help-faq"><summary>Why can’t I find a listing or post my place?</summary><p>Try <strong>Clear filters</strong> or remove the search text. Your move-in and move-out dates must fit within a listing’s availability. Posting is available to subleaser accounts; check your role on Profile. If an address is rejected, check its spelling and ZIP code. If the verification service is unavailable, try again later.</p></details>
          </section>

          <section id="subletting-basics" aria-labelledby="basics-title">
            <p className="help-eyebrow">02 / KNOW THE ARRANGEMENT</p>
            <h2 id="basics-title">How subletting works</h2>
            <p>A sublet lets someone rent all or part of a home from an existing tenant for an agreed period, often while that tenant is away for summer, an internship, or study abroad. The original tenant is the <strong>subleaser</strong>; the incoming renter is the <strong>sublessee</strong>.</p>
            <div className="help-two-column">
              <article className="help-card"><h3>Sublease</h3><p>You rent from the original tenant, who generally remains responsible to the landlord under the original lease. If rent goes unpaid or damage occurs, the original tenant may still be liable.</p></article>
              <article className="help-card"><h3>Lease transfer or assignment</h3><p>You take over an existing lease through the landlord’s process. Ask for written confirmation of who is responsible afterward; a transfer only releases the outgoing tenant if the agreement provides for it.</p></article>
            </div>
            <h3>Before anyone hands over the keys</h3>
            <ul>
              <li>Read the original lease and confirm whether subletting is allowed, whose consent is needed, and whether screening or transfer fees apply.</li>
              <li>Confirm the exact unit, occupants, move-in/out dates, monthly rent, deposit, utilities, furniture, and who receives each payment.</li>
              <li>Put the terms and required approvals in writing. Keep signed copies and payment receipts.</li>
              <li>At move-in and move-out, take dated condition photos and agree on keys, cleaning, and the deposit return process.</li>
            </ul>
            <p className="help-note">The lease and signed agreements control your obligations. For advice about your situation, ask <a href="https://studentaffairs.psu.edu/support-safety/legal">Penn State Student Legal Services</a> about eligibility and lease review. Conflicts involving two students can limit their assistance.</p>
          </section>

          <section id="finding-a-good-fit" aria-labelledby="fit-title">
            <p className="help-eyebrow">03 / SEARCH SMARTER</p>
            <h2 id="fit-title">Find a good sublet, beyond the photos</h2>
            <div className="help-tip-grid">
              <article><h3>Compare the total cost</h3><p>Ask whether rent is per person, per room, or for the whole unit. Add utilities, internet, parking, fees, and moving costs. Check partial-month charges and any advertised discount in writing.</p></article>
              <article><h3>Check the whole calendar</h3><p>Match the actual key handoff and move-out dates to your plans. Ask about gaps between leases and whether an extension is possible before relying on one.</p></article>
              <article><h3>Test your commute</h3><p>The site shows straight-line miles to Old Main, not walking time. Check your route to classes, groceries, and bus stops, including evening and weekend service.</p></article>
              <article><h3>Meet your future roommates</h3><p>Confirm whether you have a private bedroom or share one. Ask about guests, noise, cleaning, pets, and shared bills. Tour the actual unit and ask what furniture stays.</p></article>
            </div>
            <details className="help-faq"><summary>Any tips for summer or a one-semester stay?</summary><p>Search with your exact dates and contact several suitable posters. Student discussions often describe competition among summer subleasers, so it can be worth asking whether price or dates are flexible. Availability varies; a discount or replacement renter is never guaranteed. If you’re posting, start early and be clear about dates, costs, and approval steps.</p></details>
            <div className="help-question"><h3>A useful first message</h3><blockquote>“Hi! Is your sublet available for my dates? Is the listed rent per person, and what costs are extra? Who would I live with, can I tour the unit, and what approval does the landlord require?”</blockquote></div>
            <p className="help-source">Planning guidance: <a href="https://psu.helpscoutdocs.com/article/1147-starting-your-search">Penn State’s Starting Your Search</a>. Seasonal perspective: <a href="https://www.reddit.com/r/PennStateUniversity/comments/1bo9b1h/">student summer-sublet discussion</a> (personal experiences, not market guarantees).</p>
          </section>

          <section id="avoid-scams" aria-labelledby="scams-title">
            <p className="help-eyebrow">04 / PAUSE BEFORE YOU PAY</p>
            <h2 id="scams-title">Spot rental scams</h2>
            <p>A real address, convincing photos, or a familiar company name can appear in a fake listing. Verify who you’re dealing with.</p>
            <div className="help-two-column">
              <article className="help-card help-caution"><h3>Red flags to investigate</h3><ul><li>Pressure to pay immediately or before a tour.</li><li>Unusually low rent with evasive answers.</li><li>Copied listings with conflicting contacts.</li><li>Requests for gift cards, crypto, or wire transfers.</li><li>Unfamiliar application links requesting sensitive data.</li></ul></article>
              <article className="help-card"><h3>Checks before committing</h3><ul><li>Call management using contact details you find independently.</li><li>Confirm the unit, poster’s authority, and approval process.</li><li>Tour in person or ask someone you trust. A tour alone is not proof.</li><li>Search the address, photos, and company for inconsistencies.</li><li>Confirm the contract and payee before sharing money or documents.</li></ul></article>
            </div>
            <p>Keep passwords, Social Security numbers, banking details, and ID documents out of listing chats. Use the verified landlord’s secure application process when sensitive information is required.</p>
            <details className="help-faq"><summary>What if I already sent money or information?</summary><p>Stop sending money. Save the listing, messages, and receipts. Contact your bank or payment provider immediately about recovery, report to local law enforcement and <a href="https://reportfraud.ftc.gov/">the FTC</a>, and use <a href="https://www.identitytheft.gov/">IdentityTheft.gov</a> if personal information was exposed.</p></details>
            <p className="help-source">Safety guidance: <a href="https://consumer.ftc.gov/articles/rental-listing-scams">FTC Rental Listing Scams</a>. A <a href="https://www.reddit.com/r/PennStateUniversity/comments/1l7yrcy/offcampus_housing_spam_be_aware_of_facebook_group/">Penn State student’s reported experience</a> illustrates why company contact details should be checked independently; it is an anecdotal account.</p>
          </section>

          <section id="address-verification" className="help-verification" aria-labelledby="verification-title">
            <p className="help-eyebrow">05 / UNDERSTAND THE CHECK</p>
            <h2 id="verification-title">What address verification means here</h2>
            <p>Nittany Leasing includes an address verification step when a listing is posted or its address is changed. The current check matches the submitted address to a known building or amenity location.</p>
            <p><strong>This is a geographic address check.</strong> Postal deliverability is not currently checked. It does not verify the poster’s identity, occupancy, permission to sublet, availability, or the listing’s overall legitimacy.</p>
            <p>A matching address is one useful check. Still confirm the person, unit, and agreement with the landlord before committing. A map pin is not a safety guarantee.</p>
          </section>

          <section id="resources" aria-labelledby="resources-title">
            <p className="help-eyebrow">06 / KEEP THESE HANDY</p>
            <h2 id="resources-title">Resources & support</h2>
            <div className="help-resource-list">
              <a href="https://studentaffairs.psu.edu/support-safety/care-concern/off-campus-student"><span><strong>Penn State Off-Campus Student Support</strong><small>Housing guidance and resources for living off campus.</small></span><span aria-hidden="true">↗</span></a>
              <a href="https://studentaffairs.psu.edu/support-safety/legal"><span><strong>Penn State Student Legal Services</strong><small>Ask about lease review, eligibility, and legal referrals.</small></span><span aria-hidden="true">↗</span></a>
              <a href="https://livingoffcampus.psu.edu/"><span><strong>Penn State Off-Campus Housing Search</strong><small>Another place to explore housing and sublet options.</small></span><span aria-hidden="true">↗</span></a>
              <a href="https://consumer.ftc.gov/articles/rental-listing-scams"><span><strong>FTC rental scam guidance</strong><small>Warning signs, verification steps, and reporting resources.</small></span><span aria-hidden="true">↗</span></a>
            </div>
            <p className="help-source">Research reviewed October 28, 2026. General educational guidance; your lease and circumstances may differ. University links are provided as resources and do not imply Penn State endorsement.</p>
          </section>
        </div>
      </div>
    </main>
  )
}
