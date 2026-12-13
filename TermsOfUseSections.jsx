const sections = [
  {
    heading: "1. Using Atma Rekha",
    paragraphs: [
      "Atma Rekha is a fantasy adventure comic website created by Arkesh Kaalvantik. These Terms cover the website, comic reader, reader accounts and community features."
    ]
  },
  {
    heading: "2. Age and accounts",
    paragraphs: [
      "Atma Rekha is intended for readers aged 17 and above. Account registration asks you to confirm that you are at least 17 years old.",
      "Use an email address you control, enter accurate account details, and keep your password and verification codes private. Contact support if you suspect someone has accessed your account."
    ]
  },
  {
    heading: "3. Free comic access",
    paragraphs: [
      "All published Atma Rekha and Pal Do Pal Ke Lamhe chapters are free to read. You do not need to purchase a membership to access published chapters. Unpublished, draft or removed chapters are not available to readers.",
      "A reader account is optional for reading. Some features, such as saving progress, commenting, rating or using profile tools, may require an account."
    ]
  },
  {
    heading: "4. Comic and community",
    paragraphs: [
      "Atma Rekha stories, characters, writing, artwork, comic pages and covers belong to Arkesh Kaalvantik or their respective rights holders. Free access does not transfer ownership or grant permission to reuse the work."
    ],
    bullets: [
      "Do not copy, repost, sell, distribute, translate or adapt comic pages or chapters without permission.",
      "Keep comments respectful. Do not harass, threaten, impersonate or expose another person’s private information.",
      "Only post content you have the right to share. Comments and other public profile details may be visible to other readers.",
      "Use the website’s reporting controls for problematic content. Content may be removed and accounts may be restricted when needed to protect the community."
    ]
  },
  {
    heading: "5. Previous memberships and payments",
    paragraphs: [
      "Atma Rekha does not currently offer new paid memberships through the website. Historical membership or payment records may remain in account and service records for support, accounting, security or legal purposes.",
      "If you previously started or purchased a membership, its billing status is separate from the free reading access now provided on the website. Removing the membership interface or deleting an account does not itself cancel a payment mandate held by a payment provider. Contact support if you need help checking a previous transaction or subscription."
    ]
  },
  {
    heading: "6. Emails and reader updates",
    paragraphs: [
      "Atma Rekha may send account and service emails such as verification, password reset, account recovery and security messages.",
      "Chapter announcements and reader updates are enabled by default for new accounts. Turn them off in More & Settings → Notification preferences or use the unsubscribe link in an update email. Turning updates off does not stop essential account or security messages.",
      "Account emails are sent from no-reply@atmarekha.in. For help, contact atmarekhasupport@gmail.com."
    ]
  },
  {
    heading: "7. Account deletion",
    paragraphs: [
      "Use the Privacy Center to request deletion. The flow asks for password confirmation and an email OTP, and a recovery window of 14 days starts after email verification.",
      "A deletion request is reviewed after the recovery window; it is not an instant erase. Some historical payment, security, moderation or backup records may remain for a period."
    ]
  },
  {
    heading: "8. Website changes",
    paragraphs: [
      "Chapters, release dates and website features may change or be temporarily unavailable as the project develops. These Terms may also be updated; the current version date appears above."
    ]
  },
  {
    heading: "9. Contact",
    links: [
      { label: "atmarekhasupport@gmail.com", href: "mailto:atmarekhasupport@gmail.com" },
      { label: "atmarekhainfo@gmail.com", href: "mailto:atmarekhainfo@gmail.com" },
      { label: "atmarekhaoffical@gmail.com", href: "mailto:atmarekhaoffical@gmail.com" }
    ],
    paragraphs: [
      "For account, previous payment or privacy questions, contact support. For general questions, use the information address. For official correspondence, use the official Atma Rekha address.",
      "Do not send passwords, OTPs, UPI PINs, CVVs or full payment card details by email."
    ]
  }
];

function Section({ section }) {
  return (
    <article className="info-section">
      <h3>{section.heading}</h3>
      {section.paragraphs?.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      {section.bullets?.length > 0 && <ul>{section.bullets.map(item => <li key={item}>{item}</li>)}</ul>}
      {section.tail?.map((paragraph, index) => <p key={"tail-" + index}>{paragraph}</p>)}
      {section.links?.length > 0 && <div className="info-links">{section.links.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</div>}
    </article>
  );
}

export default function TermsOfUseSections() {
  return <div className="info-sections terms-of-use-sections">{sections.map(section => <Section key={section.heading} section={section} />)}</div>;
}
