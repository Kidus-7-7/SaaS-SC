'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/components/language-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export function NewTopicForm({ loggedIn }: { loggedIn: boolean }) {
  const router = useRouter();
  const t = useT().community;
  const CATEGORIES = [
    ['general', t.general],
    ['buying', t.buyingAndSelling],
    ['neighbourhoods', t.neighbourhoods],
    ['renting', t.renting],
    ['finance', t.financeAndPaperwork],
  ];
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!loggedIn) {
    return (
      <div className="rounded-lg border p-4 text-sm text-gray-600">
        <a href="/login" className="font-medium underline">{t.logInToStart}</a>
      </div>
    );
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await fetch('/api/forum/topics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(json.error || t.couldNotPost);
      return;
    }
    setOpen(false);
    router.push(`/community/${json.id}`);
    router.refresh();
  };

  if (!open) {
    return <Button onClick={() => setOpen(true)}>{t.startDiscussion}</Button>;
  }

  return (
    <form onSubmit={submit} className="rounded-lg border p-5 space-y-3 bg-white">
      <h3 className="font-semibold">{t.newDiscussion}</h3>
      <div>
        <Label htmlFor="title">{t.topicTitle}</Label>
        <Input id="title" name="title" required placeholder={t.titlePlaceholder} />
      </div>
      <div>
        <Label htmlFor="category">{t.topicCategory}</Label>
        <select id="category" name="category" defaultValue="general" className="mt-1 rounded-md border p-2 w-full">
          {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div>
        <Label htmlFor="body">{t.details}</Label>
        <Textarea id="body" name="body" rows={4} required />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={loading}>{loading ? t.posting : t.post}</Button>
        <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t.cancel}</Button>
      </div>
    </form>
  );
}

export function ReplyForm({ topicId, loggedIn }: { topicId: string; loggedIn: boolean }) {
  const router = useRouter();
  const t = useT().community;
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!loggedIn) {
    return <p className="text-sm text-gray-600"><a href="/login" className="underline">{t.logInToReply}</a></p>;
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await fetch(`/api/forum/topics/${topicId}/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(json.error || t.couldNotSendReply);
      return;
    }
    setBody('');
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder={t.addAnswer} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={loading || !body.trim()}>{loading ? t.sending : t.postReply}</Button>
    </form>
  );
}
