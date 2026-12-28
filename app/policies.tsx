export const privacyPolicy = {
  path: '/privacy-policy',
  title: 'Privacy policy',
  description: 'How NC Safaris handles your information when you visit the website or ask us to plan a trip.',
  image: '7ac4a7411832fc62-v2.webp',
}

export const bookingTerms = {
  path: '/terms-and-conditions',
  title: 'Terms and conditions',
  description: 'Booking, payment and cancellation terms for trips with NC Safaris.',
  image: '30e75395bae835ac-v2.webp',
}

export function PrivacyPolicy() {
  return <>
    <section>
      <h2>Who we are</h2>
      <p>
        NC Safaris Limited is based in Kisongo, Arusha, Tanzania. This policy explains how we handle information
        when you use this website, contact our team or prepare a trip enquiry.
      </p>
    </section>
    <section>
      <h2>What you share with us</h2>
      <p>
        When you contact us or send an enquiry, we receive the details you choose to provide. This can include
        your name, email address, country of residence, phone number, preferred contact method and travel plans.
        The trip planner can also include your dates, party size and age groups, budget, accommodation
        preferences and notes.
      </p>
      <p>We use these details to reply, plan your trip, prepare a quote and follow up on the arrangements you request.</p>
    </section>
    <section>
      <h2>Saved trip drafts</h2>
      <p>
        The planner uses your browser’s session storage to keep your trip preferences, notes and current step
        in the same tab. Your contact fields are held in the open form and are kept out of the saved browser
        draft. Downloading a trip summary creates a PDF on your device.
      </p>
    </section>
    <section>
      <h2>How your enquiry reaches us</h2>
      <p>
        When the website offers a draft, you decide whether to open it in your email app or WhatsApp and send it.
        If you choose to send through the website when direct delivery is available, Resend processes the
        enquiry email for delivery to our team. The form uses short-lived rate-limit records in Upstash to
        help prevent repeated or abusive submissions.
      </p>
    </section>
    <section>
      <h2>Website hosting and maps</h2>
      <p>
        Our hosting provider receives technical information such as your IP address as it serves the site.
        When an itinerary map loads, your browser requests map tiles from OpenStreetMap. If you follow a link
        to WhatsApp, social media or another service, that service handles information under its own policies.
      </p>
    </section>
    <section>
      <h2>Contact us about your information</h2>
      <p>
        Email <a href="mailto:info@ncsafaris.com">info@ncsafaris.com</a> with privacy questions or to ask about
        access to, correction or deletion of information you have shared with us.
      </p>
    </section>
  </>
}

// Booking conditions from https://ncsafaris.com/payment-cancellation/.
export function BookingTerms() {
  return <>
    <p>
      At NC Safaris, we aim to make your Tanzania travel experience clear and straightforward from the moment
      you book. The following terms explain our payment requirements, cancellation charges, refunds, and changes
      to confirmed bookings.
    </p>
    <section>
      <h2>1. Booking &amp; Deposit</h2>
      <p>
        A booking is confirmed once NC Safaris receives a <strong>50% deposit of the total trip cost</strong>{' '}
        and provides written confirmation of the booking.
      </p>
      <p>
        The deposit allows us to secure the accommodation, transportation, park fees, permits, activities, and
        other services included in your itinerary.
      </p>
      <p>Until the required deposit has been received, all arrangements remain subject to availability.</p>
    </section>
    <section>
      <h2>2. Final Payment</h2>
      <p>The remaining <strong>50% balance is due 30 days before the safari departure date</strong>.</p>
      <p>
        For bookings made within 30 days of departure, <strong>full payment is required at the time of
        booking</strong>.
      </p>
      <p>
        If the final balance is not received by the agreed due date, NC Safaris reserves the right to cancel the
        booking and apply the applicable cancellation terms.
      </p>
    </section>
    <section>
      <h2>3. Payment Methods</h2>
      <p>Payment instructions will be provided with your quotation, invoice, or booking confirmation.</p>
      <p>
        Any bank charges, transaction fees, or currency conversion costs associated with a payment may be
        payable by the traveller.
      </p>
      <p>
        Travellers should confirm payment details directly with NC Safaris before making any transfer or
        payment.
      </p>
    </section>
    <section>
      <h2>4. Cancellation by the Traveller</h2>
      <p>
        If you need to cancel your safari, cancellation must be submitted to NC Safaris in writing. The
        cancellation will take effect from the date the written notice is received.
      </p>
      <p>The following cancellation charges apply:</p>
      <table className="policy-table" aria-label="Cancellation charges">
        <thead>
          <tr><th scope="col">Cancellation Period</th><th scope="col">Amount Retained</th></tr>
        </thead>
        <tbody>
          <tr><td>30 days or more before departure</td><td>50% of total trip cost</td></tr>
          <tr><td>15–29 days before departure</td><td>75% of total trip cost</td></tr>
          <tr><td>0–14 days before departure</td><td>100% of total trip cost</td></tr>
          <tr><td>No-show or cancellation after departure</td><td>100% of total trip cost</td></tr>
        </tbody>
      </table>
    </section>
    <section>
      <h2>5. Refunds</h2>
      <p>
        Where a refund is applicable, the refundable amount will be calculated after deducting the relevant
        cancellation charges and any non-refundable costs already committed to third-party suppliers.
      </p>
      <p>
        Refundable amounts will be processed after NC Safaris has received any applicable refunds from
        suppliers.
      </p>
      <p>
        Some services may have separate cancellation conditions and may be partially or fully non-refundable
        once confirmed.
      </p>
    </section>
    <section>
      <h2>6. Non-Refundable Services</h2>
      <p>
        Certain services may become non-refundable or subject to separate cancellation charges after they have
        been booked or paid for.
      </p>
      <p>These may include:</p>
      <ul>
        <li>Accommodation deposits</li>
        <li>Domestic or international flights</li>
        <li>Park and conservation fees</li>
        <li>Kilimanjaro permits</li>
        <li>Balloon safaris</li>
        <li>Private charters</li>
        <li>Special activities</li>
        <li>Other prepaid third-party services</li>
      </ul>
      <p>
        Where special supplier conditions apply, these will be communicated as part of your booking
        arrangements.
      </p>
    </section>
    <section>
      <h2>7. Changes to Your Booking</h2>
      <p>If your travel plans change, please contact NC Safaris as early as possible.</p>
      <p>
        We will make reasonable efforts to accommodate changes to your travel dates, itinerary, accommodation,
        or other arrangements, subject to availability and any additional costs imposed by suppliers.
      </p>
      <p>
        A request to change your travel dates is not automatically treated as a cancellation. Where possible, NC
        Safaris may assist with rescheduling your trip.
      </p>
    </section>
    <section>
      <h2>8. Last-Minute Bookings</h2>
      <p>
        Bookings made within <strong>30 days of departure require full payment at the time of
        confirmation</strong>.
      </p>
      <p>
        Last-minute bookings are subject to availability and may be subject to additional supplier-specific
        payment or cancellation conditions.
      </p>
    </section>
    <section>
      <h2>9. Cancellation or Changes by NC Safaris</h2>
      <p>
        If NC Safaris needs to cancel or significantly change a confirmed trip due to circumstances within our
        control, we will communicate with the traveller as soon as reasonably possible and work toward an
        appropriate alternative arrangement.
      </p>
      <p>
        Where a cancellation or significant change results from circumstances beyond our reasonable control, the
        Force Majeure provisions below will apply.
      </p>
    </section>
    <section>
      <h2>10. Force Majeure</h2>
      <p>
        NC Safaris is not responsible for losses or disruptions resulting from circumstances beyond our
        reasonable control. These may include natural disasters, severe weather, government restrictions, major
        transportation disruptions, civil unrest, pandemics, or other extraordinary events.
      </p>
      <p>
        Where such circumstances affect a confirmed trip, NC Safaris will work with the traveller to explore
        reasonable alternatives, including postponement, itinerary changes, or applicable refunds after
        unrecoverable supplier costs have been considered.
      </p>
    </section>
    <section>
      <h2>11. Travel Insurance</h2>
      <p>We strongly recommend that all travellers obtain comprehensive travel insurance before departure.</p>
      <p>
        Travel insurance should ideally cover trip cancellation and interruption, medical emergencies,
        evacuation, baggage loss or delay, and other relevant travel risks.
      </p>
    </section>
    <section>
      <h2>12. Changes in Group Size</h2>
      <p>
        If one or more travellers cancel or the number of people travelling changes, the cost per person may be
        recalculated.
      </p>
      <p>
        This is because accommodation, transportation, and other services may have been priced according to the
        original number of travellers.
      </p>
      <p>
        Any applicable cancellation charges or additional costs will be communicated before revised arrangements
        are confirmed.
      </p>
    </section>
    <section>
      <h2>13. Acceptance of Terms</h2>
      <p>
        By confirming a booking with NC Safaris, the traveller acknowledges and accepts these Payment &amp;
        Cancellation Terms.
      </p>
      <p>
        Where specific supplier conditions apply, the terms stated in the traveller’s quotation, invoice,
        or booking confirmation may take precedence for those particular services.
      </p>
    </section>
  </>
}
