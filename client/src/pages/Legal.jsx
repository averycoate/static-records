// TODO before launch: real contact email, and have a lawyer look at this
import { Link } from 'react-router-dom';

const CONTACT = 'hello@staticrecords.test';
const UPDATED = 'November 25, 2026';

const PAGES = {
  privacy: {
    title: 'Privacy Policy',
    intro:
      "We collect very little: your email if you join the newsletter, and what's needed to ship an order if you buy merch. No ads, no trackers, no analytics. We never sell your info.",
    sections: [
      [
        'What we keep',
        'Newsletter: your email. Orders: your name, email, what you bought and the total, so we can fill the order and you can look it up.',
        'Card details and shipping addresses go to Stripe (payments) and Printful (printing and shipping). Card numbers never touch our server. Your IP is kept in memory for a few minutes to slow down bots, then dropped. Play counts are just numbers, not tied to you. Your cart stays in your browser.',
      ],
      [
        'Cookies',
        "No ad or analytics cookies, so no cookie banner. Stripe may set cookies on checkout to stop fraud. Our only cookie is the admin login. Forms use Cloudflare Turnstile to check for bots. We honor Global Privacy Control, though there's nothing to opt out of.",
      ],
      [
        'Who else sees it',
        'Only the services that run the site: Stripe, Printful, Cloudflare, our host, and our email service once the newsletter starts. Spotify, Apple Music and social links are plain links. We may share info if the law requires it.',
      ],
      [
        'How long',
        'Newsletter emails stay until you unsubscribe. Order records stay up to 7 years for tax reasons. Logins expire after 7 days.',
      ],
      [
        'Your rights',
        `Wherever you live, you can ask to see, fix, delete or get a copy of your info. Email ${CONTACT} with "Privacy request" as the subject. We'll reply within 30 days, free, and won't treat you differently for asking.`,
      ],
      [
        'Emails and kids',
        `Every newsletter has a one-click unsubscribe. The site isn't for kids under 13. If a child sent us their info, email us and we'll delete it.`,
      ],
      [
        'Security and changes',
        "Passwords are hashed, admin logins use two-step codes, and photo uploads are stripped of location data. No site is perfectly safe. If a breach affects you, we'll email you. If this policy changes, so does the date up top.",
      ],
      ['Contact', CONTACT],
    ],
  },
  terms: {
    title: 'Terms of Service',
    intro: 'By using the site, joining the mailing list or buying something, you agree to these.',
    sections: [
      ['Age', '13+ to use the site, 18+ to buy (or have a parent do it). Some songs have explicit lyrics.'],
      [
        "Don't be a problem",
        'No breaking the law, harassing people, pretending to be someone else, hacking, scraping, overloading the site or using stolen cards. If you do, we can cancel your orders and block you.',
      ],
      [
        'Our stuff',
        `The music, lyrics, art, designs, logo and the name "Static Records" belong to Static Records and its artists. Listen and share links all you want, but don't download, copy, remix, sell or reuse any of it (AI training included) without written permission. Buying merch gets you the item, not the design rights. Ask at ${CONTACT}.`,
      ],
      [
        'Stuff you send us',
        'Fan art, messages and ideas stay yours, but you let us show them on the site and our socials. We can take anything down.',
      ],
      [
        'Copyright complaints',
        `Email ${CONTACT} with "Copyright complaint" as the subject. Include the work, where it shows up here, your contact info, a good-faith statement that the use isn't allowed, a statement under penalty of perjury that you own the work (or act for the owner), and your signature.`,
      ],
      [
        'Buying merch',
        "Prices are in USD. Shipping and tax get added at checkout. Most merch is printed to order, so it takes a few business days to ship, and delivery dates are estimates. US and Canada only. If a price is wrong or an item can't be made, we can cancel and refund. Returns are covered by the Refund Policy.",
      ],
      [
        'Downloads (if we sell them)',
        'Personal listening only. No sharing or reselling. No refunds once downloaded unless the file is broken.',
      ],
      [
        'No guarantees',
        "The site is \"as is\". It might go down or have bugs, and we can change or remove things. As far as the law allows, we're not on the hook for indirect losses, and the most we'll owe you is what you paid us in the last 12 months or $100, whichever is more. This doesn't take away any rights you have by law. Spotify, Stripe, Printful and other sites have their own terms.",
      ],
      [
        'Disputes and changes',
        `Email ${CONTACT} first and we'll try to sort it out. US law applies. Small claims court is always an option. If these terms change, the date up top changes. Orders follow the terms from when you ordered.`,
      ],
    ],
  },
  refunds: {
    title: 'Refund Policy',
    intro: 'Most merch is printed after you order, so it works a little differently than a normal shop.',
    sections: [
      [
        'Wrong size or changed your mind',
        "Since it's made to order, we can't take those back. Check the size chart first.",
      ],
      [
        'Damaged, misprinted, wrong or lost',
        `We'll fix it. Email ${CONTACT} within 30 days of delivery (or the expected date, if it never came) with your order number and a photo. You get a free replacement or a refund. No need to send it back.`,
      ],
      ['Cancelling', "Email us within a few hours and we'll cancel it if it hasn't gone to print."],
      ['Wrong address', "If it bounces back because of a bad address, we'll help, but reshipping may cost extra."],
      [
        'Vinyl, CDs and downloads',
        'Sealed records and CDs: returnable within 30 days. Opened: only if defective. Downloads: no refunds unless the file is broken.',
      ],
    ],
  },
};

export default function Legal({ page }) {
  const { title, intro, sections } = PAGES[page];
  return (
    <section className="page legal">
      <h1 className="page-title">{title}</h1>
      <p className="page-sub">Last updated {UPDATED}</p>
      <div className="panel legal__body">
        <p className="legal__note">
          Portfolio project, not a real store. Payments run in Stripe test mode, so nothing gets charged, printed or
          shipped.
        </p>
        <p>{intro}</p>
        {sections.map(([h, ...paragraphs]) => (
          <div key={h}>
            <h2>{h}</h2>
            {paragraphs.map((text, i) => (
              <p key={i}>{text}</p>
            ))}
          </div>
        ))}
      </div>
      <p className="legal__links">
        {page !== 'terms' && <Link to="/terms">Terms</Link>}
        {page !== 'privacy' && <Link to="/privacy">Privacy</Link>}
        {page !== 'refunds' && <Link to="/refunds">Refunds</Link>}
      </p>
    </section>
  );
}
