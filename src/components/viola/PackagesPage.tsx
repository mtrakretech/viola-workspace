import { BackIcon } from '../common/BackIcon';


const shared = [
  'Product & interior\nStyling direction',
  'Monthly content planning\nand captions',
  'Moodboard & seasonal theme',
  'Targeted Ads Management',
];
const packages = [
  { name: 'STANDARD', items: ['4 Posts\n(Realistic Photo/Graphic)', '2 Reels', 'Social Media Grid', ...shared] },
  { name: 'PLUS', items: ['6 Posts\n(Realistic Photo/Graphic)', '3 Videos\n(Reel/Motion Visual/3D CGI)', 'Social Media Grid\nand Story Design', ...shared] },
  { name: 'PREMIUM', items: ['Unlimited Posts\n(Realistic Photo/Graphic)', 'Unlimited Videos\n(Reel/Motion Visual/3D CGI)', 'Social Media Grid\nand Story Design', ...shared] },
];

export function PackagesPage({ back }: { back: () => void }) {
  return <section className="packages-page">
    <button type="button" onClick={back} aria-label="Back to Tools" className="packages-back"><BackIcon size={20}/></button>
    <div className="packages-sheet">
      <header className="packages-title">
        <span className="packages-logo"><img src="/viola-logo.png" alt="Viola"/></span>
        <h1>INVESTMENT &amp; PACKAGES</h1>
      </header>
      <div className="packages-columns">
        {packages.map((plan, index) => <article key={plan.name} className="packages-plan">
          <h2 className={index === 1 ? 'packages-featured' : ''}>{plan.name}</h2>
          <div className="packages-deliverables glass-surface">
            <p>Deliverables:</p>
            <ul>{plan.items.map(item => <li key={item}>{item.startsWith('Unlimited') ? <><strong>Unlimited</strong>{item.slice('Unlimited'.length)}</> : item}</li>)}</ul>
          </div>
          {index === 2 && <p className="packages-tailored">Tailored Plans<br/>Available Upon<br/>Request</p>}
        </article>)}
      </div>
    </div>
  </section>;
}
