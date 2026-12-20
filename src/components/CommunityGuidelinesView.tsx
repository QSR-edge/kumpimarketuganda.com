import React from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export const CommunityGuidelinesView: React.FC = () => {
  const { setCurrentView } = useApp();
  const sections = [
    { title: '1. Genuine and honest advertisements', items: ['Post genuine products and services you are authorised to sell.', 'Use accurate descriptions, prices and photographs.', 'Do not post fake, duplicated, misleading or unavailable listings.'] },
    { title: '2. Prohibited products and services', items: ['Illegal drugs and controlled substances.', 'Firearms, ammunition, explosives and prohibited weapons.', 'Stolen goods, counterfeit products and forged documents.', 'Human trafficking, exploitation, illegal wildlife products and services facilitating crime.', 'Pornographic material, sexual exploitation and unlawful gambling.', 'Dangerous chemicals, poisons and prohibited hazardous materials.'] },
    { title: '3. Respectful communication', items: ['Treat buyers, sellers and other users respectfully.', 'Do not threaten, harass, bully, intimidate or discriminate.', 'Do not send spam or repeatedly unwanted messages.', 'Do not impersonate another person or business.'] },
    { title: '4. Fraud and scams', items: ['Do not request payment for products you do not intend to deliver.', 'Do not use fake payment confirmations or false identities.', 'Do not advertise fraudulent investments or deceptive offers.', 'Never ask users for account passwords or wallet PINs.'] },
    { title: '5. Photographs, links and content', items: ['Use photographs that genuinely represent the advertised item.', 'Do not use another person’s photographs without permission.', 'Do not upload explicit, violent, malicious or harmful content.', 'Do not use misleading links or images to deceive users.'] },
    { title: '6. Duplicate and irrelevant advertisements', items: ['Do not repeatedly post the same advertisement to manipulate visibility.', 'Choose the correct category and location.', 'Do not use unrelated keywords, spam or misleading titles.'] },
    { title: '7. Personal information and privacy', items: ['Do not publish another person’s private information without permission or lawful authority.', 'Do not expose private conversations or identification documents.', 'Do not use the platform to stalk, threaten or harass anyone.'] },
    { title: '8. Business and service advertisements', items: ['Provide accurate business details and service information.', 'Do not claim qualifications, licences or certifications you do not hold.', 'Honour advertised prices and descriptions.', 'Comply with applicable Ugandan laws and regulations.'] },
    { title: '9. Reporting violations', items: ['Report suspicious advertisements and accounts using available reporting tools.', 'Do not send money when you suspect a scam.', 'Provide relevant information when reporting a concern.'] },
    { title: '10. Enforcement', items: ['Kumpi Market Uganda may reject or remove advertisements that violate these guidelines.', 'Accounts may be restricted, suspended or terminated for serious or repeated violations.', 'We may cooperate with lawful requests from relevant authorities.', 'Paying for a listing package does not guarantee that a violating advertisement will remain published.'] },
    { title: '11. Legal compliance', items: ['All users must comply with applicable laws and regulations of Uganda. These guidelines do not replace legal obligations.'] }
  ];
  return <main className="w-full max-w-4xl mx-auto px-4 py-5 sm:py-8">
    <button onClick={() => setCurrentView('home')} className="mb-5 inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100"><ArrowLeft className="w-4 h-4"/> Back</button>
    <header className="rounded-2xl bg-slate-900 text-white p-5 sm:p-7 mb-5">
      <div className="flex items-center gap-3 mb-2"><ShieldCheck className="w-7 h-7 text-orange-300"/><h1 className="text-xl sm:text-2xl font-black">Kumpi Market Uganda Community Guidelines</h1></div>
      <p className="text-sm leading-relaxed text-slate-200">Welcome to Kumpi Market Uganda. These rules help keep our marketplace safe, honest and respectful for buyers, sellers and businesses. By using Kumpi Market Uganda, you agree to follow them.</p>
    </header>
    <div className="space-y-4">{sections.map(section => <section key={section.title} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><h2 className="font-extrabold text-slate-900 mb-3">{section.title}</h2><ul className="list-disc pl-5 space-y-2 text-sm leading-relaxed text-slate-700">{section.items.map(item => <li key={item}>{item}</li>)}</ul></section>)}</div>
    <footer className="mt-5 rounded-2xl bg-orange-50 border border-orange-200 p-4"><p className="font-bold text-slate-900">Buy &amp; Sell. Connect. Grow.</p><p className="text-sm text-slate-700 mt-1">Thank you for helping make Kumpi Market Uganda a trustworthy marketplace.</p></footer>
  </main>;
};
