const SUPPORT_EMAIL = 'atmarekhasupport@gmail.com';
const INFO_EMAIL = 'atmarekhainfo@gmail.com';
const OFFICIAL_EMAIL = 'atmarekhaoffical@gmail.com';

function Section({ title, children }) {
  return <article className="privacy-policy-section"><h2>{title}</h2>{children}</article>;
}

export default function PrivacyPolicySections() {
  return <>
    <Section title="1. Information we handle">
      <p>When you use Atma Rekha, we may handle the following information:</p>
      <ul>
        <li><strong>Account and profile:</strong> email address, account ID, display name, avatar, profile details, age confirmation and account status.</li>
        <li><strong>Reading and community:</strong> chapters viewed, reading progress, bookmarks, ratings, comments, reports and related activity.</li>
        <li><strong>Pseudonymous reading analytics:</strong> a random browser identifier that is hashed before storage, individual chapter openings, daily unique browser and chapter counts, pages confirmed after a brief visibility period with their timestamps, the highest confirmed page and page open when a visit ends, chapter completion, time while the reader tab is visible and focused, and best-effort exit timestamps and reasons. When a browser does not send an exit event, a visit may be marked inactive after 30 minutes and an estimated end time may be calculated from its last recorded activity; this is not treated as the exact time a reader closed the tab. Broad device and entry-source categories are also stored. Full referring URLs and query strings are not stored in these analytics records. These records are not linked to account names and do not store raw IP addresses. Browsers that send a Do Not Track signal or Global Privacy Control signal are excluded from these reading analytics.</li>
        <li><strong>Website analytics:</strong> when a page is opened, the site may record its path, a hashed random browser identifier, a temporary session identifier, broad device and browser categories, country code supplied by Cloudflare, and the referring website hostname. Query strings, full referring URLs and raw IP addresses are not stored in these first-party analytics records. Sessions end after 30 minutes of inactivity. Administrative pages are excluded. Browsers that send a Do Not Track signal or Global Privacy Control signal are not tracked. Browser identifiers are not linked to account names.</li>
        <li><strong>Historical membership and payment records:</strong> previous plan status, billing period, payment status and payment-provider references may remain in records for support, accounting, security or legal purposes. The website does not currently offer new paid memberships.</li>
        <li><strong>Email and preferences:</strong> verification events, delivery records, reader update preferences and unsubscribe status.</li>
        <li><strong>Technical and usage information:</strong> page and chapter views, basic performance metrics, and technical request information such as browser or IP data where provided by the site or its services.</li>
        <li><strong>Media:</strong> profile images, comic pages and chapter covers stored or displayed by the website.</li>
      </ul>
    </Section>

    <Section title="2. How we use your information">
      <ul>
        <li>To create and manage accounts, verify email addresses and help users recover access.</li>
        <li>To display comic pages and save reading progress, bookmarks and reader preferences.</li>
        <li>To display comments and ratings, review reports and manage community content.</li>
        <li>To maintain historical membership and payment records and respond to related support requests.</li>
        <li>To send account, verification and security emails.</li>
        <li>To send chapter announcements and reader updates according to your preferences.</li>
        <li>To understand chapter views, improve site performance and investigate technical issues.</li>
      </ul>
      <p>Atma Rekha does not sell personal information.</p>
    </Section>

    <Section title="3. Services used by Atma Rekha">
      <p><strong>Supabase</strong> provides account sign in and backend data services. <strong>Cloudflare</strong> provides website infrastructure, first-party analytics and media storage. <strong>Resend</strong> delivers email. Razorpay may retain records of previous payment or subscription activity.</p>
      <p>These services receive information needed to perform their functions. Atma Rekha does not currently initiate new membership payments through the website. Do not send passwords, OTPs, UPI PINs, CVVs or full card details to Atma Rekha by email.</p>
    </Section>

    <Section title="4. Public content, email and browser storage">
      <p>Comments, ratings and profile details you make public can be seen by other readers. Do not put private information in public posts or comments.</p>
      <p>Reader updates and chapter announcements are enabled by default for new accounts. Turn them off in More &amp; Settings → Notification preferences or use the unsubscribe link in an update email. Essential account, verification and security emails may still be sent.</p>
      <p>The website uses browser storage for sign in, preferences and reader features. Blocking it may prevent some features from working.</p>
      <p>No third-party advertising network is currently integrated into the website code. This policy will be updated if advertising is introduced.</p>
    </Section>

    <Section title="5. Retention and account deletion">
      <p>We keep information while it is needed to run the account or feature, maintain historical records, manage community reports or address technical issues. Different services may keep their own logs or backups for different periods.</p>
      <p>To request account deletion, use the Privacy Center, confirm your password and verify the request by email OTP. A recovery window of 14 days starts after email verification. After that window, the request is reviewed and eligible information is processed for deletion. The request is not an instant erase, and some historical payment, security, moderation or backup records may remain for a period.</p>
    </Section>

    <Section title="6. Your choices">
      <ul>
        <li>Update available profile details in your account settings.</li>
        <li>Change reader update preferences in More &amp; Settings or unsubscribe from an update email.</li>
        <li>Use the Privacy Center to request an available data export, withdraw consent or request account deletion.</li>
        <li>Contact support to ask about correcting information or a privacy request. We may ask you to verify account ownership before acting on it.</li>
      </ul>
    </Section>

    <Section title="7. Age and policy updates">
      <p>Atma Rekha is intended for readers aged 17 and above. Account registration asks you to confirm that you are at least 17. This declaration is not independently checked using an identity document.</p>
      <p>This policy may change when the website or its features change. The date at the top of the page shows the current version date.</p>
    </Section>

    <Section title="8. Contact">
      <p>For account, privacy or previous payment questions, email <a href="mailto:atmarekhasupport@gmail.com">{SUPPORT_EMAIL}</a>.</p>
      <p>For general questions, email <a href="mailto:atmarekhainfo@gmail.com">{INFO_EMAIL}</a>. For official correspondence, email <a href="mailto:atmarekhaoffical@gmail.com">{OFFICIAL_EMAIL}</a>.</p>
      <p>Account emails are sent from <a href="mailto:no-reply@atmarekha.in">no-reply@atmarekha.in</a>. This address is used for sending messages, not as the support contact.</p>
    </Section>
  </>;
}
