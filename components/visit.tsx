'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Mic, Sparkles } from 'lucide-react';
import { checks } from '@/lib/domain';
import type { Checklist } from '@/lib/ai/provider';
import type { z } from 'zod';
import type { report } from '@/lib/validation';
import { Choice, ConfirmButton, Feedback, TextArea } from './form-fields';
import { useRequest } from './request';

type Report = z.infer<typeof report>;
type Recognition = {
  lang: string; start: () => void; onerror: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
};
const emptyReport = { summary: '', observations: '', concerns: '', recommendation: '' };
const reportFields = ['summary', 'observations', 'concerns', 'recommendation'] as const;

async function compress(file: File) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 15_000_000) throw new Error('invalid image');
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 800 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('no canvas');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = canvas.toDataURL('image/jpeg', 0.7);
    if (jpeg.length > 380000) throw new Error('too large');
    return jpeg;
  } finally { image.close(); }
}
export function VisitForm({ id, version, onSaved }: { id: string; version: number; onSaved: () => void }) {
  const t = useTranslations();
  const request = useRequest();
  const [startedAt] = useState(() => new Date().toISOString());
  const [checklist, setChecklist] = useState<Checklist>({ found: 'UNSURE', alone: 'UNSURE', face: 'UNSURE', originals: 'UNSURE', neighbor: 'UNSURE' });
  const [photoUrl, setPhoto] = useState<string | null>(null);
  const [rawNote, setNote] = useState('');
  const [finalReport, setReport] = useState<Report>(emptyReport);
  const [token, setToken] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string>();
  const [compressing, setCompressing] = useState(false);
  function dictate() {
    const browser = window as Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const RecognitionClass = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    try {
      if (!RecognitionClass) throw new Error('unsupported');
      setMediaError(undefined);
      const recognition = new RecognitionClass();
      recognition.lang = 'hi-IN';
      recognition.onerror = () => setMediaError('voiceFallback');
      recognition.onresult = event => setNote(note => (note + ' ' + event.results[0][0].transcript).trim().slice(0, 3000));
      recognition.start();
    } catch { setMediaError('voiceFallback'); }
  }
  return <form className="stack" onSubmit={async event => {
    event.preventDefault();
    if (await request.send('change/' + id, { task: 'visit', version, checklist, photoUrl, rawNote, finalReport, startedAt, token })) onSaved();
  }}>
    <div className="panel stack"><h2>{t('FIELD_VISIT')}</h2><p className="muted">{t('visitIntro')}</p>
      <div className="form-grid">{checks.map(key => <Choice label={key} key={key} options={['YES', 'NO', 'UNSURE']} value={checklist[key]}
        change={value => setChecklist(before => ({ ...before, [key]: value as Checklist[typeof key] }))}/>)}</div>
      <label>{t('photo')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async event => {
        const file = event.target.files?.[0];
        setPhoto(null);
        if (!file) return;
        setCompressing(true);
        try { setPhoto(await compress(file)); setMediaError(undefined); }
        catch { setMediaError('tooLarge'); }
        finally { setCompressing(false); }
      }}/></label>
      {photoUrl && <span role="status">{t('photoReady')}</span>}
      <TextArea label="rawNote" value={rawNote} change={setNote}/>
      <button type="button" className="secondary" onClick={dictate}><Mic size={19}/>{t('voice')}</button>
      <button type="button" className="secondary" disabled={request.pending || !rawNote.trim()} onClick={async () => {
        const answer = await request.send<{ data: Report | null; token: string | null }>('assist/' + id, { task: 'report', rawNote, checklist }, true);
        if (answer?.data) { setReport(answer.data); setToken(answer.token); }
      }}><Sparkles size={18}/>{t(request.pending ? 'loading' : 'report')}</button>
    </div>
    <div className="panel form-grid">{reportFields.map(key => <TextArea key={key} label={key} value={finalReport[key]} change={value => setReport(before => ({ ...before, [key]: value }))}/>)}</div>
    <Feedback error={request.error ?? mediaError} degraded={request.degraded}/>
    <ConfirmButton pending={request.pending || compressing}/>
  </form>;
}
