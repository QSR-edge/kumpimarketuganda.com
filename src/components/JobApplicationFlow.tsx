import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { createPortal } from 'react-dom';
import { Advertisement, User } from '../types';
import { saveUserToD1 } from '../lib/api';
import { X, Plus, Trash2, Download, ArrowRight, MessageCircle, Save } from 'lucide-react';

type Entry = { title: string; organization: string; dates: string; details: string };
type CV = {
  fullName: string; phone: string; email: string; location: string;
  professionalSummary: string; dateOfBirth: string; nationality: string;
  linkedin: string; portfolio: string; availability: string; drivingPermit: string;
  education: Entry[]; experience: Entry[]; certifications: Entry[]; projects: Entry[]; volunteering: Entry[]; memberships: Entry[];
  skills: string; languages: string; achievements: string; interests: string; references: string; publications: string; additionalTraining: string;
};
type EntryListKey = 'education'|'experience'|'certifications'|'projects'|'volunteering'|'memberships';
const blankEntry = (): Entry => ({ title: '', organization: '', dates: '', details: '' });
const blankCV = (): CV => ({
  fullName: '', phone: '', email: '', location: '', professionalSummary: '',
  dateOfBirth: '', nationality: '', linkedin: '', portfolio: '', availability: '', drivingPermit: '',
  education: [blankEntry()], experience: [], certifications: [], projects: [], volunteering: [], memberships: [],
  skills: '', languages: '', achievements: '', interests: '', references: '', publications: '', additionalTraining: ''
});
const esc = (v: string) => String(v || '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]!));
const lines = (s: string) => esc(s).split(String.fromCharCode(10)).join('<br>');
const section = (title: string, body: string) => body.trim() ? `<h2>${title}</h2>${body}` : '';
const entriesHtml = (items: Entry[]) => items.filter(x => Object.values(x).some(Boolean)).map(x => `<div class="entry"><strong>${esc(x.title)}</strong>${x.organization ? ' — ' + esc(x.organization) : ''}<div class="muted">${esc(x.dates)}</div>${x.details ? '<p>'+lines(x.details)+'</p>' : ''}</div>`).join('');
const documentHtml = (title: string, body: string) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:11pt Arial,sans-serif;color:#17202a;line-height:1.45;margin:36px}h1{font-size:22pt;margin:0 0 5px}h2{font-size:12pt;text-transform:uppercase;border-bottom:1px solid #777;padding-bottom:4px;margin:18px 0 8px}.muted{color:#555;font-size:9pt}.entry{margin:0 0 10px}p{margin:5px 0}</style></head><body>${body}</body></html>`;
const makeFile = (name: string, html: string) => new File([html], name, { type: 'application/msword' });
const makePdfFile = (name: string, title: string, content: string) => {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 18;
  const usableWidth = pageWidth - margin * 2;
  let y = 22;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.text(title, margin, y);
  y += 12;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10.5);
  const paragraphs = content.split('\n');
  for (const paragraph of paragraphs) {
    const wrapped = pdf.splitTextToSize(paragraph || ' ', usableWidth);
    for (const line of wrapped) {
      if (y > pageHeight - 18) {
        pdf.addPage();
        y = 20;
      }
      pdf.text(line, margin, y);
      y += 5.5;
    }
    y += 1.5;
  }
  return new File([pdf.output('blob')], name, { type: 'application/pdf', lastModified: Date.now() });
};
const makeProfessionalCvPdf = (name: string, cv: CV) => {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const left = 18, right = 18, usable = width - left - right;
  let y = 20;
  const ensure = (space = 8) => { if (y + space > height - 17) { pdf.addPage(); y = 20; } };
  const write = (value: string, size = 9.5, bold = false) => {
    if (!value?.trim()) return;
    pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(size);
    const wrapped = pdf.splitTextToSize(value, usable);
    wrapped.forEach((line: string) => { ensure(5); pdf.text(line, left, y); y += 4.7; });
  };
  const sectionPdf = (heading: string, values: string[]) => {
    const clean = values.filter(v => !!String(v || '').trim());
    if (!clean.length) return;
    ensure(13); y += 3;
    pdf.setFillColor(18, 78, 68); pdf.rect(left, y - 3.5, 2, 6, 'F');
    pdf.setTextColor(18, 78, 68); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10);
    pdf.text(heading.toUpperCase(), left + 5, y + 1); y += 7;
    pdf.setTextColor(35, 42, 48);
    clean.forEach(v => write(v));
  };
  const entries = (items: Entry[]) => items.filter(x => Object.values(x).some(Boolean)).map(x =>
    [x.title, x.organization, x.dates].filter(Boolean).join(' | ') + (x.details ? '\n' + x.details : '')
  );
  pdf.setFillColor(18, 78, 68); pdf.rect(0, 0, width, 39, 'F');
  pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold'); pdf.setFontSize(21);
  pdf.text(pdf.splitTextToSize(cv.fullName || 'Curriculum Vitae', usable), left, 17);
  pdf.setFont('helvetica','normal'); pdf.setFontSize(8.5);
  const contact = [cv.phone,cv.email,cv.location,cv.linkedin,cv.portfolio].filter(Boolean).join('  |  ');
  pdf.text(pdf.splitTextToSize(contact, usable), left, 29);
  y = 48; pdf.setTextColor(35,42,48);
  sectionPdf('Professional Profile', [cv.professionalSummary]);
  sectionPdf('Work Experience', entries(cv.experience));
  sectionPdf('Education', entries(cv.education));
  sectionPdf('Key Skills', [cv.skills]);
  sectionPdf('Languages', [cv.languages]);
  sectionPdf('Certifications & Training', [...entries(cv.certifications), cv.additionalTraining]);
  sectionPdf('Projects', entries(cv.projects));
  sectionPdf('Volunteering & Community Involvement', entries(cv.volunteering));
  sectionPdf('Professional Memberships', entries(cv.memberships));
  sectionPdf('Achievements & Awards', [cv.achievements]);
  sectionPdf('Publications & Presentations', [cv.publications]);
  sectionPdf('Additional Details', [
    cv.dateOfBirth && 'Date of birth: ' + cv.dateOfBirth,
    cv.nationality && 'Nationality: ' + cv.nationality,
    cv.availability && 'Availability: ' + cv.availability,
    cv.drivingPermit && 'Driving permit: ' + cv.drivingPermit,
    cv.interests && 'Interests: ' + cv.interests
  ].filter(Boolean) as string[]);
  sectionPdf('References', [cv.references]);
  for (let page = 1; page <= pdf.getNumberOfPages(); page++) {
    pdf.setPage(page); pdf.setTextColor(120,130,135); pdf.setFontSize(8);
    pdf.text('Curriculum Vitae', left, height - 8);
    pdf.text(String(page) + ' / ' + pdf.getNumberOfPages(), width - right, height - 8, { align: 'right' });
  }
  return new File([pdf.output('blob')], name, { type: 'application/pdf', lastModified: Date.now() });
};
const download = (file: File) => { const url = URL.createObjectURL(file); const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1500); };

export const JobApplicationFlow: React.FC<{ listing: Advertisement; currentUser: User | null; onClose: () => void }> = ({ listing, currentUser, onClose }) => {
  const storageKey = `kmu_cv_${currentUser?.id || 'guest'}`;
  const [step, setStep] = useState<'cv'|'letter'>('cv');
  const [cv, setCV] = useState<CV>(() => { try { const raw = localStorage.getItem(storageKey); if (raw) return { ...blankCV(), ...JSON.parse(raw) }; const saved = (currentUser as any)?.cvProfile; return saved ? { ...blankCV(), ...saved } : blankCV(); } catch { return blankCV(); } });
  const [letter, setLetter] = useState('');
  const [showFormats, setShowFormats] = useState(false);
  const [saving, setSaving] = useState(false);
  const [overlayTop, setOverlayTop] = useState(0);
  useEffect(() => {
    const syncPreviewHeader = () => {
      const header = document.querySelector('[data-listing-preview-header]');
      const bottom = header?.getBoundingClientRect().bottom;
      setOverlayTop(typeof bottom === 'number' ? Math.max(0, Math.min(bottom, window.innerHeight)) : 0);
    };
    syncPreviewHeader();
    window.addEventListener('resize', syncPreviewHeader);
    window.addEventListener('scroll', syncPreviewHeader, true);
    return () => {
      window.removeEventListener('resize', syncPreviewHeader);
      window.removeEventListener('scroll', syncPreviewHeader, true);
    };
  }, []);
  useEffect(() => { let active = true; const timer = window.setTimeout(async () => { try { localStorage.setItem(storageKey, JSON.stringify(cv)); if (currentUser) await saveUserToD1({ ...(currentUser as any), cvProfile: cv } as User); } finally { if (active) setSaving(false); } }, 650); setSaving(true); return () => { active = false; window.clearTimeout(timer); }; }, [cv, storageKey, currentUser]);
  const cvHtml = useMemo(() => documentHtml('Curriculum Vitae', `<h1>${esc(cv.fullName || 'Curriculum Vitae')}</h1><div class="muted">${[cv.phone,cv.email,cv.location,cv.linkedin,cv.portfolio].filter(Boolean).map(esc).join(' • ')}</div>${section('Professional Profile', '<p>'+lines(cv.professionalSummary)+'</p>')}${section('Personal Details', '<p>'+[['Date of birth',cv.dateOfBirth],['Nationality',cv.nationality],['Availability',cv.availability],['Driving permit',cv.drivingPermit]].filter(x=>x[1]).map(x=>'<strong>'+x[0]+':</strong> '+esc(String(x[1]))).join('<br>')+'</p>')}${section('Work Experience', entriesHtml(cv.experience))}${section('Education', entriesHtml(cv.education))}${section('Skills', '<p>'+lines(cv.skills)+'</p>')}${section('Languages', '<p>'+lines(cv.languages)+'</p>')}${section('Certifications & Training', entriesHtml(cv.certifications))}${section('Projects', entriesHtml(cv.projects))}${section('Volunteering & Community Involvement', entriesHtml(cv.volunteering))}${section('Professional Memberships', entriesHtml(cv.memberships))}${section('Achievements', '<p>'+lines(cv.achievements)+'</p>')}${section('Publications & Presentations', '<p>'+lines(cv.publications)+'</p>')}${section('Additional Training', '<p>'+lines(cv.additionalTraining)+'</p>')}${section('Interests', '<p>'+lines(cv.interests)+'</p>')}${section('References', '<p>'+lines(cv.references)+'</p>')}`), [cv]);
  const cvFile = () => makeFile(`${(cv.fullName || 'Applicant').replace(/[^a-z0-9_-]+/gi,'_')}_CV.doc`, cvHtml);
  const generatedLetter = [
    cv.fullName, cv.location, cv.phone, cv.email, '',
    new Date().toLocaleDateString('en-GB'), '',
    listing.attributes?.employerName || listing.sellerName || 'Hiring Manager',
    listing.district || '', '',
    `RE: APPLICATION FOR ${listing.title.toUpperCase()}`, '',
    'Dear Hiring Manager,', '',
    `I am applying for the ${listing.title} position. I am interested in this job and would be happy to discuss how I can help your team.`,
    cv.education.some(x => x.title || x.organization) ? `My education: ${cv.education.filter(x => x.title || x.organization).map(x => [x.title,x.organization,x.dates].filter(Boolean).join(', ')).join('; ')}.` : '',
    cv.experience.some(x => x.title || x.organization) ? `My work experience: ${cv.experience.filter(x => x.title || x.organization).map(x => [x.title,x.organization,x.dates].filter(Boolean).join(', ')).join('; ')}.` : '',
    cv.skills.trim() ? `My skills include ${cv.skills.trim()}.` : '',
    'Please see my CV for more information.',
    '', 'Thank you for considering my application.', '',
    'Yours faithfully,', cv.fullName, cv.phone, cv.email
  ].filter((line, index, all) => line !== '' || (index > 0 && all[index - 1] !== '')).join('\n');
  const update = (key: keyof CV, value: any) => setCV(prev => ({ ...prev, [key]: value }));
  const input = (label: string, key: keyof CV, type = 'text', placeholder = '') => <label className="block text-xs font-semibold text-slate-700">{label}<input type={type} placeholder={placeholder} value={String(cv[key] || '')} onChange={e => update(key,e.target.value)} className="mt-0.5 w-full min-w-0 rounded-md border border-slate-300 px-2 py-1.5 text-xs font-normal" /></label>;
  const textarea = (label: string, key: keyof CV, placeholder = '') => <label className="block text-xs font-semibold text-slate-700">{label}<textarea placeholder={placeholder} value={String(cv[key] || '')} onChange={e => update(key,e.target.value)} rows={2} className="mt-0.5 w-full min-w-0 rounded-md border border-slate-300 px-2 py-1.5 text-xs font-normal" /></label>;
  const group = (label: string, key: EntryListKey, optional = false) => <section className="min-w-0 space-y-1 rounded-md border border-slate-200 p-2"><div className="flex items-center justify-between gap-2"><div><h3 className="font-bold text-sm">{label}</h3>{optional && <p className="text-xs text-slate-500">Optional — skip this if you have no experience yet.</p>}</div><button type="button" onClick={() => update(key,[...cv[key],blankEntry()])} className="text-emerald-700 text-xs font-bold flex items-center gap-1"><Plus size={14}/> Add</button></div>{cv[key].map((item,index)=><div key={index} className="min-w-0 rounded-md bg-slate-50 p-1.5 space-y-1"><div className="flex justify-between"><span className="text-[11px] text-slate-500">{label} {index+1}</span><button type="button" onClick={()=>update(key,cv[key].filter((_,i)=>i!==index))} aria-label={`Remove ${label}`}><Trash2 size={14}/></button></div><input aria-label={key==='education'?'Course or qualification':key==='experience'?'Job title':key==='certifications'?'Certificate or training':key==='volunteering'?'Volunteer role':key==='memberships'?'Professional membership':'Project name'} placeholder={key==='education'?'Course or qualification':'Job title'} value={item.title} onChange={e=>update(key,cv[key].map((x,i)=>i===index?{...x,title:e.target.value}:x))} className="block w-full min-w-0 max-w-full rounded border px-2 py-1.5 text-xs box-border"/><input aria-label={key==='education'?'School or college':key==='experience'?'Company or employer':key==='certifications'?'Issuing institution':key==='volunteering'?'Organization':'Professional body / association'} placeholder={key==='education'?'School or college':'Company or employer'} value={item.organization} onChange={e=>update(key,cv[key].map((x,i)=>i===index?{...x,organization:e.target.value}:x))} className="block w-full min-w-0 max-w-full rounded border px-2 py-1.5 text-xs box-border"/><input aria-label="Year or dates" placeholder={key==='education'?'Year (e.g. 2024)':key==='experience'?'When did you work there?':'Date or duration'} value={item.dates} onChange={e=>update(key,cv[key].map((x,i)=>i===index?{...x,dates:e.target.value}:x))} className="w-full rounded border p-2 text-sm"/><textarea aria-label={`${label} details`} placeholder="Describe responsibilities, subjects, results, skills gained or project outcomes (optional)" value={item.details} onChange={e=>update(key,cv[key].map((x,i)=>i===index?{...x,details:e.target.value}:x))} rows={2} className="block w-full min-w-0 rounded border px-2 py-1.5 text-xs"/></div>)}</section>;
  const saveAndDownload = (format: 'pdf'|'word') => {
    if (format === 'word') download(cvFile());
    else { const w=window.open('', '_blank'); if (!w) return; w.document.write(cvHtml); w.document.close(); w.focus(); w.print(); }
    setShowFormats(false);
  };
  const letterHtml = documentHtml('Application Letter', `<div>${lines(letter || generatedLetter)}</div>`);
  const submitWhatsApp = async () => {
    const safeName = (cv.fullName || 'Applicant').replace(/[^a-z0-9_-]+/gi, '_');
    const cvContent = [
      cv.fullName,
      [cv.phone, cv.email, cv.location].filter(Boolean).join(' | '),
      '', 'PROFESSIONAL PROFILE', cv.professionalSummary,
      '', 'PERSONAL DETAILS',
      ...[['Date of birth',cv.dateOfBirth],['Nationality',cv.nationality],['Availability',cv.availability],['Driving permit',cv.drivingPermit]].filter(x=>x[1]).map(x=>x[0]+': '+x[1]),
      '', 'WORK EXPERIENCE',
      ...cv.experience.filter(x => Object.values(x).some(Boolean)).flatMap(x => [[x.title,x.organization,x.dates].filter(Boolean).join(' — '),x.details].filter(Boolean)),
      '', 'EDUCATION',
      ...cv.education.filter(x => Object.values(x).some(Boolean)).flatMap(x => [[x.title,x.organization,x.dates].filter(Boolean).join(' — '),x.details].filter(Boolean)),
      '', 'SKILLS', cv.skills,
      '', 'LANGUAGES', cv.languages,
      '', 'CERTIFICATIONS & TRAINING',
      ...cv.certifications.filter(x => Object.values(x).some(Boolean)).flatMap(x => [[x.title,x.organization,x.dates].filter(Boolean).join(' — '),x.details].filter(Boolean)),
      '', 'PROJECTS',
      ...cv.projects.filter(x => Object.values(x).some(Boolean)).flatMap(x => [[x.title,x.organization,x.dates].filter(Boolean).join(' — '),x.details].filter(Boolean)),
      '', 'VOLUNTEERING & COMMUNITY INVOLVEMENT',
      ...cv.volunteering.filter(x => Object.values(x).some(Boolean)).flatMap(x => [[x.title,x.organization,x.dates].filter(Boolean).join(' — '),x.details].filter(Boolean)),
      '', 'PROFESSIONAL MEMBERSHIPS',
      ...cv.memberships.filter(x => Object.values(x).some(Boolean)).flatMap(x => [[x.title,x.organization,x.dates].filter(Boolean).join(' — '),x.details].filter(Boolean)),
      '', 'ACHIEVEMENTS', cv.achievements,
      '', 'PUBLICATIONS & PRESENTATIONS', cv.publications,
      '', 'ADDITIONAL TRAINING', cv.additionalTraining,
      '', 'INTERESTS', cv.interests,
      '', 'REFERENCES', cv.references,
      '', 'ONLINE PROFILES', [cv.linkedin,cv.portfolio].filter(Boolean).join(' | ')
    ].filter((line, index, all) => line !== '' || (index > 0 && all[index - 1] !== '')).join('\n');
    const cvPdf = makeProfessionalCvPdf(`${safeName}_CV.pdf`, cv);
    const letterPdf = makePdfFile(`${safeName}_Application_Letter.pdf`, 'Application Letter', letter || generatedLetter);
    const files = [cvPdf, letterPdf];
    const message = 'Hello, I am applying for ' + listing.title + '. Please find my CV and application letter attached as two separate PDF documents.';
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files }))) {
        await navigator.share({
          files,
          title: 'Job application - ' + listing.title,
          text: message
        });
        return;
      }
      throw new Error('File sharing is not supported by this browser.');
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') return;
      // Keep the application usable if Android or the browser refuses file sharing.
      download(cvPdf);
      window.setTimeout(() => download(letterPdf), 700);
      const fallbackMessage = message + ' The two PDF files have been downloaded separately; please attach both files in this WhatsApp chat.';
      window.setTimeout(() => {
        window.location.href = 'https://wa.me/?text=' + encodeURIComponent(fallbackMessage);
      }, 1100);
    }
  };
  const valid = cv.fullName.trim() && cv.phone.trim() && cv.email.trim() && cv.location.trim();
  return createPortal(<div className="fixed inset-x-0 bottom-0 z-[9999] bg-black/60 flex items-center justify-center p-2" style={{ top: `${overlayTop}px` }}><div className="bg-white w-[calc(100vw-16px)] max-w-sm h-full max-h-full rounded-lg shadow-xl flex flex-col min-h-0 overflow-hidden"><header className="px-3 py-2 border-b flex items-center justify-between gap-2 shrink-0"><div><h2 className="font-extrabold text-lg">{step==='cv'?'Make your CV':'Application Letter'}</h2><p className="text-xs text-slate-500">{listing.title}</p></div><button onClick={onClose} aria-label="Close"><X/></button></header><div className="px-3 py-2 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2">
  {step==='cv'?<><div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900 flex items-center gap-2"><Save size={15}/> Your CV is saved automatically{saving?'…':'.'}</div><p className="text-sm text-slate-600">Fill in the details below. You can leave work experience blank if this is your first job.</p><h3 className="font-bold">Contact details</h3><div className="grid grid-cols-1 gap-1.5">{input('Full name *','fullName','text','Enter your full name')}{input('Phone number *','phone','tel','Enter your phone number')}{input('Email address *','email','email','Enter your email address')}{input('Location / address *','location','text','Town, district or address')}{input('LinkedIn profile (optional)','linkedin','url','https://linkedin.com/in/...')}{input('Portfolio / website (optional)','portfolio','url','https://...')}</div><h3 className="font-bold pt-2">Professional profile</h3>{textarea('Professional summary or career objective (optional)','professionalSummary','Briefly introduce yourself, your strengths and the role you are seeking.')}<h3 className="font-bold pt-2">Personal details (optional)</h3><div className="grid grid-cols-1 gap-1.5">{input('Date of birth','dateOfBirth','text','e.g. 12 March 2002')}{input('Nationality','nationality','text','e.g. Ugandan')}{input('Availability / notice period','availability','text','e.g. Immediately / 2 weeks')}{input('Driving permit','drivingPermit','text','e.g. Class B')}</div><h3 className="font-bold pt-2">Employment and education</h3>{group('Work experience','experience',true)}{group('Education','education')}{group('Certifications and training','certifications',true)}{group('Projects','projects',true)}{group('Volunteering and community involvement','volunteering',true)}{group('Professional memberships','memberships',true)}<h3 className="font-bold pt-2">Additional information</h3>{textarea('Key skills (optional)','skills','Technical skills, software, tools and personal strengths.')}{textarea('Languages (optional)','languages','List each language and your proficiency, e.g. English — fluent.')}{textarea('Achievements and awards (optional)','achievements','Awards, measurable results, leadership or volunteering achievements.')}{textarea('Interests (optional)','interests','Relevant hobbies or professional interests.')}{textarea('Achievements and awards (optional)','achievements','Awards, measurable results, leadership or volunteering achievements.')}{textarea('Publications and presentations (optional)','publications','Research, articles, talks or presentations relevant to the role.')}{textarea('Additional courses and workshops (optional)','additionalTraining','Other short courses, workshops or professional development.')}{textarea('References (optional)','references','Usually provide 2 referees: full name, role, organization, phone and email. Obtain their permission first.')}</>:<><div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Check your application letter. You can make changes before sending it.</div><label className="block text-xs font-bold">Application letter<textarea rows={15} value={letter} onChange={e=>setLetter(e.target.value)} className="mt-1 block w-full min-w-0 max-w-full rounded-md border p-2 text-xs box-border"/></label></>}
  </div><footer className="border-t px-3 py-2 flex flex-wrap gap-1.5 justify-end shrink-0 bg-white">{step==='cv'?<><button disabled={!valid} onClick={()=>setShowFormats(v=>!v)} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40"><Download size={15} className="inline mr-1"/> Download CV</button>{showFormats&&<><button onClick={()=>saveAndDownload('pdf')} className="rounded-lg border px-3 py-2 text-xs">PDF</button><button onClick={()=>saveAndDownload('word')} className="rounded-lg border px-3 py-2 text-sm">Word</button></>}<button disabled={!valid} onClick={()=>{setLetter(generatedLetter);setStep('letter')}} className="rounded-lg bg-emerald-700 text-white px-4 py-2 text-xs font-bold disabled:opacity-40">Continue <ArrowRight size={15} className="inline ml-1"/></button></>:<><button onClick={()=>setStep('cv')} className="rounded-lg border px-3 py-2 text-xs">Back</button><button disabled={!letter.trim()||!cv.fullName.trim()} onClick={submitWhatsApp} className="rounded-lg bg-[#25D366] text-white px-4 py-2 text-xs font-extrabold disabled:opacity-40"><MessageCircle size={15} className="inline mr-1"/> Submit on WhatsApp</button></>}</footer></div></div>, document.body);
};
