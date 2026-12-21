import React, { useEffect, useMemo, useState } from 'react';
import { Advertisement, User } from '../types';
import { saveUserToD1 } from '../lib/api';
import { X, Plus, Trash2, Download, ArrowRight, MessageCircle, Save } from 'lucide-react';

type Entry = { title: string; organization: string; location: string; dates: string; details: string };
type CV = {
  fullName: string; phone: string; email: string; location: string; summary: string;
  education: Entry[]; experience: Entry[]; skills: string; certifications: Entry[];
  projects: Entry[]; languages: string; achievements: string; volunteer: Entry[]; training: Entry[]; referees: string;
};
const blankEntry = (): Entry => ({ title: '', organization: '', location: '', dates: '', details: '' });
const blankCV = (): CV => ({ fullName: '', phone: '', email: '', location: '', summary: '', education: [blankEntry()], experience: [blankEntry()], skills: '', certifications: [blankEntry()], projects: [blankEntry()], languages: '', achievements: '', volunteer: [blankEntry()], training: [blankEntry()], referees: '' });
const esc = (v: string) => String(v || '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]!));
const lines = (s: string) => esc(s).replace(/\n/g, '<br>');
const section = (title: string, body: string) => body.trim() ? `<h2>${title}</h2>${body}` : '';
const entriesHtml = (items: Entry[]) => items.filter(x => Object.values(x).some(Boolean)).map(x => `<div class="entry"><strong>${esc(x.title)}</strong>${x.organization ? ' — ' + esc(x.organization) : ''}<div class="muted">${[x.location,x.dates].filter(Boolean).map(esc).join(' • ')}</div>${x.details ? '<p>'+lines(x.details)+'</p>' : ''}</div>`).join('');
const documentHtml = (title: string, body: string) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:11pt Arial,sans-serif;color:#17202a;line-height:1.45;margin:36px}h1{font-size:22pt;margin:0 0 5px}h2{font-size:12pt;text-transform:uppercase;border-bottom:1px solid #777;padding-bottom:4px;margin:18px 0 8px}.muted{color:#555;font-size:9pt}.entry{margin:0 0 10px}p{margin:5px 0}ul{margin:5px 0;padding-left:20px}</style></head><body>${body}</body></html>`;
const makeFile = (name: string, html: string) => new File([html], name, { type: 'application/msword' });
const download = (file: File) => { const url = URL.createObjectURL(file); const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1500); };

export const JobApplicationFlow: React.FC<{ listing: Advertisement; currentUser: User | null; onClose: () => void }> = ({ listing, currentUser, onClose }) => {
  const storageKey = `kmu_cv_${currentUser?.id || 'guest'}`;
  const [step, setStep] = useState<'cv'|'letter'>('cv');
  const [cv, setCV] = useState<CV>(() => { try { const saved = (currentUser as any)?.cvProfile; if (saved) return { ...blankCV(), ...saved }; const raw = localStorage.getItem(storageKey); return raw ? { ...blankCV(), ...JSON.parse(raw) } : blankCV(); } catch { return blankCV(); } });
  const [interest, setInterest] = useState('');
  const [letter, setLetter] = useState('');
  const [showFormats, setShowFormats] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => { let active = true; const timer = window.setTimeout(async () => { try { localStorage.setItem(storageKey, JSON.stringify(cv)); if (currentUser) await saveUserToD1({ ...(currentUser as any), cvProfile: cv } as User); } finally { if (active) setSaving(false); } }, 650); setSaving(true); return () => { active = false; window.clearTimeout(timer); }; }, [cv, storageKey, currentUser]);
  const cvHtml = useMemo(() => documentHtml('Curriculum Vitae', `<h1>${esc(cv.fullName || 'Curriculum Vitae')}</h1><div class="muted">${[cv.phone,cv.email,cv.location].filter(Boolean).map(esc).join(' • ')}</div>${section('Professional Summary', '<p>'+lines(cv.summary)+'</p>')}${section('Education', entriesHtml(cv.education))}${section('Work Experience', entriesHtml(cv.experience))}${section('Skills', '<p>'+lines(cv.skills)+'</p>')}${section('Certifications', entriesHtml(cv.certifications))}${section('Projects', entriesHtml(cv.projects))}${section('Languages', '<p>'+lines(cv.languages)+'</p>')}${section('Achievements', '<p>'+lines(cv.achievements)+'</p>')}${section('Volunteer Experience', entriesHtml(cv.volunteer))}${section('Professional Training', entriesHtml(cv.training))}${section('Referees', '<p>'+lines(cv.referees)+'</p>')}`), [cv]);
  const cvFile = () => makeFile(`${(cv.fullName || 'Applicant').replace(/[^a-z0-9_-]+/gi,'_')}_CV.doc`, cvHtml);
  const generatedLetter = [
    cv.fullName, cv.location, cv.phone, cv.email, '',
    new Date().toLocaleDateString('en-GB'), '',
    listing.attributes?.employerName || listing.sellerName || 'Hiring Manager',
    listing.district || '', '',
    `RE: APPLICATION FOR ${listing.title.toUpperCase()}`, '',
    'Dear Hiring Manager,', '',
    `I am writing to apply for the ${listing.title} position. ${interest.trim()}`,
    cv.summary.trim(),
    cv.skills.trim() ? `My relevant skills include ${cv.skills.trim()}.` : '',
    'My education and experience are detailed in my attached CV. I would welcome the opportunity to discuss my suitability for this role.',
    '', 'Thank you for considering my application.', '',
    'Yours faithfully,', cv.fullName, cv.phone, cv.email
  ].filter((line, index, all) => line !== '' || (index > 0 && all[index - 1] !== '')).join('\\n');
  const letterHtml = documentHtml('Application Letter', `<div>${lines(letter.trim() || generatedLetter)}</div>`);
  const update = (key: keyof CV, value: any) => setCV(prev => ({ ...prev, [key]: value }));
  const input = (label: string, key: keyof CV, type = 'text') => <label className="block text-xs font-semibold text-slate-700">{label}<input type={type} value={String(cv[key] || '')} onChange={e => update(key,e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal" /></label>;
  const textarea = (label: string, key: keyof CV) => <label className="block text-xs font-semibold text-slate-700">{label}<textarea value={String(cv[key] || '')} onChange={e => update(key,e.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal" /></label>;
  const group = (label: string, key: 'education'|'experience'|'certifications'|'projects'|'volunteer'|'training') => <section className="space-y-2 rounded-xl border border-slate-200 p-3"><div className="flex items-center justify-between"><h3 className="font-bold text-sm">{label}</h3><button type="button" onClick={() => update(key,[...cv[key],blankEntry()])} className="text-emerald-700 text-xs font-bold flex items-center gap-1"><Plus size={14}/> Add another</button></div>{cv[key].map((item,index)=><div key={index} className="rounded-lg bg-slate-50 p-2.5 space-y-2"><div className="flex justify-between"><span className="text-[11px] text-slate-500">Entry {index+1}</span>{cv[key].length>1&&<button type="button" onClick={()=>update(key,cv[key].filter((_,i)=>i!==index))} aria-label="Remove entry"><Trash2 size={14}/></button>}</div><input placeholder="Qualification / role / project" value={item.title} onChange={e=>update(key,cv[key].map((x,i)=>i===index?{...x,title:e.target.value}:x))} className="w-full rounded border p-2 text-sm"/><input placeholder="Institution / employer" value={item.organization} onChange={e=>update(key,cv[key].map((x,i)=>i===index?{...x,organization:e.target.value}:x))} className="w-full rounded border p-2 text-sm"/><div className="grid grid-cols-2 gap-2"><input placeholder="Location" value={item.location} onChange={e=>update(key,cv[key].map((x,i)=>i===index?{...x,location:e.target.value}:x))} className="min-w-0 rounded border p-2 text-sm"/><input placeholder="Dates" value={item.dates} onChange={e=>update(key,cv[key].map((x,i)=>i===index?{...x,dates:e.target.value}:x))} className="min-w-0 rounded border p-2 text-sm"/></div><textarea placeholder="Details / responsibilities / results" rows={2} value={item.details} onChange={e=>update(key,cv[key].map((x,i)=>i===index?{...x,details:e.target.value}:x))} className="w-full rounded border p-2 text-sm"/></div>)}</section>;
  const saveAndDownload = (format: 'pdf'|'word') => {
    if (format === 'word') download(cvFile());
    else { const w=window.open('', '_blank'); if (!w) return; w.document.write(cvHtml); w.document.close(); w.focus(); w.print(); }
    setShowFormats(false);
  };
  const submitWhatsApp = async () => {
    const cvDoc=cvFile();
    const letterDoc=makeFile(`${(cv.fullName || 'Applicant').replace(/[^a-z0-9_-]+/gi,'_')}_Application_Letter.doc`,letterHtml);
    const message=`Hello, I am applying for ${listing.title}. Please find my CV and application letter attached as two separate documents.`;
    try {
      if (navigator.share && navigator.canShare?.({ files: [cvDoc,letterDoc] })) {
        await navigator.share({ files:[cvDoc,letterDoc], title:`Application: ${listing.title}`, text:message });
        return;
      }
    } catch (error:any) { if (error?.name === 'AbortError') return; }
    download(cvDoc); download(letterDoc);
    const phone=String(listing.sellerWhatsapp || listing.sellerPhone || '').replace(/\D/g,'');
    const url=phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url,'_blank','noopener,noreferrer');
  };
  const valid = cv.fullName.trim() && cv.phone.trim() && cv.email.trim() && cv.location.trim();
  return <div className="fixed inset-0 z-[160] bg-black/60 flex items-center justify-center p-2 sm:p-5"><div className="bg-white w-full max-w-2xl max-h-[96dvh] rounded-2xl shadow-2xl flex flex-col overflow-hidden"><header className="p-4 border-b flex items-center justify-between"><div><h2 className="font-extrabold text-lg">{step==='cv'?'Professional CV Maker':'Application Letter'}</h2><p className="text-xs text-slate-500">{listing.title}</p></div><button onClick={onClose} aria-label="Close"><X/></button></header><div className="p-4 overflow-y-auto space-y-3">
  {step==='cv'?<><div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900 flex items-center gap-2"><Save size={15}/> Your CV draft is saved automatically{saving?'…':'.'}</div><h3 className="font-bold">Personal information</h3><div className="grid sm:grid-cols-2 gap-2">{input('Full name *','fullName')}{input('Phone *','phone','tel')}{input('Email *','email','email')}{input('Location *','location')}</div>{textarea('Professional summary','summary')}{group('Education','education')}{group('Work experience','experience')}{textarea('Skills (separate with commas)','skills')}{group('Certifications','certifications')}{group('Projects','projects')}{textarea('Languages','languages')}{textarea('Achievements','achievements')}{group('Volunteer experience','volunteer')}{group('Professional training','training')}{textarea('Referees (optional)','referees')}</>:<><div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Review and edit your generated letter before submitting. The CV will be attached separately.</div><label className="block text-xs font-bold">Why are you interested in this job? *<textarea rows={4} value={interest} onChange={e=>setInterest(e.target.value)} className="mt-1 w-full rounded-lg border p-3 text-sm" placeholder="Explain briefly why this role interests you."/></label><label className="block text-xs font-bold">Application letter<textarea rows={15} value={letter || `Dear Hiring Manager,\n\nI am writing to apply for the ${listing.title} position. ${interest}\n\n${cv.summary}\n\nMy relevant skills include ${cv.skills}. Please find my CV attached for further details.\n\nThank you for considering my application.\n\nYours faithfully,\n${cv.fullName}\n${cv.phone}\n${cv.email}`} onChange={e=>setLetter(e.target.value)} className="mt-1 w-full rounded-lg border p-3 text-sm"/></label></>}
  </div><footer className="border-t p-3 flex flex-wrap gap-2 justify-end">{step==='cv'?<><button disabled={!valid} onClick={()=>setShowFormats(v=>!v)} className="rounded-lg border px-4 py-2 text-sm font-bold disabled:opacity-40"><Download size={15} className="inline mr-1"/> Download CV</button>{showFormats&&<><button onClick={()=>saveAndDownload('pdf')} className="rounded-lg border px-3 py-2 text-sm">PDF</button><button onClick={()=>saveAndDownload('word')} className="rounded-lg border px-3 py-2 text-sm">Word</button></>}<button disabled={!valid} onClick={()=>{setLetter(generatedLetter);setStep('letter')}} className="rounded-lg bg-emerald-700 text-white px-5 py-2 text-sm font-bold disabled:opacity-40">Continue <ArrowRight size={15} className="inline ml-1"/></button></>:<><button onClick={()=>setStep('cv')} className="rounded-lg border px-4 py-2 text-sm">Back</button><button disabled={!interest.trim()||!cv.fullName.trim()} onClick={submitWhatsApp} className="rounded-lg bg-[#25D366] text-white px-5 py-2 text-sm font-extrabold disabled:opacity-40"><MessageCircle size={15} className="inline mr-1"/> Submit on WhatsApp</button></>}</footer></div></div>;
};
