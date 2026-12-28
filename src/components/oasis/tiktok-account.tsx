import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { startTikTokConnect, completeTikTokConnect, getTikTokAccount, disconnectTikTok, publishTikTokVideo, publishTikTokPhotos, checkTikTokVideo } from '@/lib/tiktok.functions';

export function TikTokAccount() {
  const start = useServerFn(startTikTokConnect);
  const complete = useServerFn(completeTikTokConnect);
  const read = useServerFn(getTikTokAccount);
  const disconnect = useServerFn(disconnectTikTok);
  const publish = useServerFn(publishTikTokVideo);
  const check = useServerFn(checkTikTokVideo);
  const publishPhotos = useServerFn(publishTikTokPhotos);
  const [kind, setKind] = useState<'video' | 'photo'>('video');
  const [imageText, setImageText] = useState('');
  const imageUrls = imageText.split(/\s+/).map((u) => u.trim()).filter((u) => u.startsWith('https://'));
  const [account, setAccount] = useState<Awaited<ReturnType<typeof getTikTokAccount>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [privacy, setPrivacy] = useState('');
  const [consent, setConsent] = useState(false);
  const [comment, setComment] = useState(false);
  const [duet, setDuet] = useState(false);
  const [stitch, setStitch] = useState(false);
  const [branded, setBranded] = useState(false);
  const [ownBrand, setOwnBrand] = useState(false);
  const refresh = async () => { try { setAccount(await read()); setError(''); } catch (e) { setError(e instanceof Error ? e.message : 'Could not load TikTok.'); } };
  useEffect(() => { void refresh(); }, [read]);
  const connect = async () => {
    const popup = window.open('', 'knl-tiktok', 'width=620,height=760');
    if (!popup) { toast.error('Allow popups and try again.'); return; }
    setBusy(true);
    let cleanup = () => {};
    try {
      const { authorizationUrl } = await start();
      const completion = new Promise<string>((resolve, reject) => {
        const onMessage = (event: MessageEvent) => {
          if (event.origin !== window.location.origin || event.source !== popup || event.data?.type !== 'knl-tiktok-complete' || event.data?.connectorId !== 'tiktok') return;
          cleanup();
          if (event.data.success && typeof event.data.code === 'string') resolve(event.data.code);
          else reject(new Error(event.data.error ?? 'TikTok connection failed.'));
        };
        const poll = window.setInterval(() => { if (popup.closed) { cleanup(); reject(new Error('TikTok connection window closed.')); } }, 500);
        const timeout = window.setTimeout(() => { cleanup(); reject(new Error('TikTok connection timed out. Please try again.')); }, 300000);
        cleanup = () => { window.removeEventListener('message', onMessage); window.clearInterval(poll); window.clearTimeout(timeout); };
        window.addEventListener('message', onMessage);
      });
      popup.location.href = authorizationUrl;
      const code = await completion;
      await complete({ data: { code } });
      toast.success(account?.connected || account?.reconnectRequired ? 'Reconnected to TikTok' : 'Connected to TikTok');
      await refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'TikTok connection failed.'); }
    finally { cleanup(); popup.close(); setBusy(false); }
  };
  const send = async () => {
    setBusy(true);
    try {
      const result = kind === 'photo'
        ? await publishPhotos({ data: { imageUrls, title: caption.slice(0, 90), caption, privacy, consent: true, allowComment: comment, branded, ownBrand } })
        : await publish({ data: { videoUrl, caption, privacy, consent: true, allowComment: comment, allowDuet: duet, allowStitch: stitch, branded, ownBrand } });
      if (result.reconnectRequired) toast.error('Your TikTok access needs to be renewed.');
      else if (result.ok) { toast.success(kind === 'photo' ? 'Photos sent to TikTok for processing' : 'Video sent to TikTok for processing'); setConsent(false); }
      await refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not publish video.'); }
    finally { setBusy(false); }
  };
  const creator = account?.creator;
  return <section className="min-w-0 border-b border-border pb-5">
    <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <h2 className="min-w-0 break-words text-sm font-semibold">TikTok {creator ? `· ${creator.nickname || creator.username}` : ''}</h2>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy || (!!account && !account.configured)} onClick={() => void connect()}>{busy ? 'Please wait…' : account?.connected || account?.reconnectRequired ? 'Reconnect TikTok' : 'Connect TikTok'}</Button>
        {account?.connected && <Button size="sm" variant="outline" disabled={busy} onClick={() => { if (!window.confirm('Disconnect your TikTok account?')) return; setBusy(true); void disconnect().then(refresh).catch((e: Error) => toast.error(e.message)).finally(() => setBusy(false)); }}>Disconnect</Button>}
      </div>
    </div>
    {!account && !error && <p className="mt-2 text-xs text-muted-foreground">Checking connection…</p>}
    {account && !account.configured && <p className="mt-2 text-xs text-muted-foreground">Setup required</p>}
    {account?.configured && !account.connected && !account.reconnectRequired && <p className="mt-2 text-xs text-muted-foreground">Not connected</p>}
    {error && <p role="alert" className="mt-2 break-words text-xs text-destructive">{error}</p>}
    {account?.reconnectRequired && <p className="mt-2 text-xs text-destructive">Your TikTok access needs to be renewed.</p>}
    {creator && <div className="mt-3 grid gap-3">
      {creator.username && <p className="text-xs text-muted-foreground">@{creator.username}</p>}
      <div className="flex gap-2 text-xs" role="group" aria-label="Post type">
        <Button size="sm" variant={kind === 'video' ? 'default' : 'outline'} onClick={() => { setKind('video'); setConsent(false); }}>Video</Button>
        <Button size="sm" variant={kind === 'photo' ? 'default' : 'outline'} onClick={() => { setKind('photo'); setConsent(false); }}>Photos</Button>
      </div>
      {kind === 'video' ? <>
      <label className="grid gap-1 text-xs">Video URL<Input type="url" value={videoUrl} onChange={(e) => { setVideoUrl(e.target.value); setConsent(false); }} placeholder="https://…/video.mp4" /></label>
      {videoUrl.startsWith('https://') && <video controls src={videoUrl} className="max-h-64 w-full bg-background" />}
      </> : <>
      <label className="grid gap-1 text-xs">Image links (one per line, up to 35, JPG or WEBP)<Textarea value={imageText} onChange={(e) => { setImageText(e.target.value); setConsent(false); }} placeholder="https://…/photo1.jpg" /></label>
      {imageUrls.length > 0 && <div className="grid grid-cols-4 gap-2">{imageUrls.slice(0, 8).map((u) => <img key={u} src={u} alt="" className="aspect-square w-full object-cover" />)}</div>}
      </>}
      <label className="grid gap-1 text-xs">Caption<Textarea value={caption} maxLength={2200} onChange={(e) => { setCaption(e.target.value); setConsent(false); }} /></label>
      <label className="grid gap-1 text-xs">Audience<select className="h-9 border border-border bg-background px-2" value={privacy} onChange={(e) => { setPrivacy(e.target.value); setConsent(false); }}><option value="">Choose audience</option>{creator.privacyOptions.map((p) => <option key={p} value={p}>{({ SELF_ONLY: 'Only me', PUBLIC_TO_EVERYONE: 'Everyone', MUTUAL_FOLLOW_FRIENDS: 'Friends', FOLLOWER_OF_CREATOR: 'Followers' } as Record<string, string>)[p] ?? p}</option>)}</select></label>
      <div className="flex flex-wrap gap-3 text-xs">
        <label><input type="checkbox" checked={comment} disabled={creator.commentDisabled} onChange={(e) => setComment(e.target.checked)} /> Allow comments</label>
        <label><input type="checkbox" checked={duet} disabled={creator.duetDisabled} onChange={(e) => setDuet(e.target.checked)} /> Allow Duet</label>
        <label><input type="checkbox" checked={stitch} disabled={creator.stitchDisabled} onChange={(e) => setStitch(e.target.checked)} /> Allow Stitch</label>
      </div>
      <div className="flex flex-wrap gap-3 text-xs"><label><input type="checkbox" checked={ownBrand} onChange={(e) => setOwnBrand(e.target.checked)} /> Promoting my own brand</label><label><input type="checkbox" checked={branded} onChange={(e) => setBranded(e.target.checked)} /> Paid partnership / branded content</label></div>
      {creator.maxDuration > 0 && <p className="text-xs text-muted-foreground">Maximum video length: {creator.maxDuration} seconds</p>}
      <label className="text-xs"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> I consent to send this {kind === 'photo' ? 'post' : 'video'} to TikTok and agree to TikTok’s <a className="underline" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">Music Usage Confirmation</a>{branded && <> and <a className="underline" href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer">Branded Content Policy</a></>}.</label>
      <Button className="justify-self-start" disabled={busy || !consent || (kind === 'video' ? !videoUrl : imageUrls.length === 0) || !privacy || (branded && privacy === 'SELF_ONLY')} onClick={() => void send()}>{kind === 'photo' ? 'Publish photos to TikTok' : 'Publish video to TikTok'}</Button>
    </div>}
    {!!account?.jobs?.length && <div className="mt-4 border-t border-border pt-2"><h3 className="text-xs font-medium">Recent TikTok videos</h3>{account.jobs.map((job) => <div key={job.id} className="flex flex-wrap items-center gap-2 border-b border-border py-2 text-xs"><span>{new Date(job.created_at).toLocaleString()}</span><span>{job.status.replaceAll('_', ' ')}</span>{job.detail && <span className="text-destructive">{job.detail}</span>}<Button className="ml-auto" size="sm" variant="outline" disabled={busy} onClick={() => { setBusy(true); void check({ data: { id: job.id } }).then(refresh).catch((e: Error) => toast.error(e.message)).finally(() => setBusy(false)); }}>Check status</Button></div>)}</div>}
  </section>;
}