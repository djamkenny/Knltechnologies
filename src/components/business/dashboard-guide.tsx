import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Compass, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import "./dashboard-guide.css";

type Step = { target: string; title: string; text: string };
const allSteps: Step[] = [
  { target: "overview", title: "Your business at a glance", text: "Welcome to KnL Business OS. Your business type, location and current status appear here. The next-step banner points you towards your next action." },
  { target: "setup", title: "Start with Business Setup", text: "Open Business Setup to complete your account, business stage, industry and documents. Your progress is saved so you can return later." },
  { target: "stats", title: "Keep an eye on your numbers", text: "Quick Stats shows your recorded sales, customers, products and leads. These figures reflect the records in your account." },
  { target: "channels", title: "Connect your own social accounts", text: "Choose Manage to open Social Media and connect your own accounts. A logo does not mean an account is connected. Check the connection status beside each channel." },
  { target: "actions", title: "Follow your next actions", text: "Recommended Actions comes from your business plan. Choose an action to open the relevant tool. Your roadmap tracks progress through the plan." },
  { target: "tools", title: "Choose the tools you need", text: "Your dashboard shows the tools available to your business. Open Settings and Your tools to request additional tools. An administrator reviews your request. Use the bell for notifications and your account menu to change your password or log out." },
];

export function DashboardGuide() {
  const [active, setActive] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [audio, setAudio] = useState(false);
  const [speechAvailable, setSpeechAvailable] = useState(false);
  const [speechError, setSpeechError] = useState(false);
  const [storageKey, setStorageKey] = useState<string>();
  const [steps, setSteps] = useState<Step[]>(allSteps);
  const [index, setIndex] = useState(0);
  const step = steps[index];

  useEffect(() => {
    let mounted = true;
    setSpeechAvailable("speechSynthesis" in window);
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted || !data.session?.user.id) return;
      const key = `knl-dashboard-guide-v1:${data.session.user.id}`;
      setStorageKey(key);
      try { setWelcome(localStorage.getItem(key) !== "seen"); } catch { /* Storage may be disabled. */ }
    });
    return () => { mounted = false; };
  }, []);

  function dismiss() {
    setWelcome(false);
    if (storageKey) try { localStorage.setItem(storageKey, "seen"); } catch { /* Optional preference. */ }
  }
  function start() {
    dismiss();
    setSteps(allSteps.filter(s => document.querySelector(`[data-guide="${s.target}"]`)));
    setIndex(0);
    setActive(true);
  }
  function stop() { setActive(false); setAudio(false); dismiss(); }

  useEffect(() => {
    if (!active || !step) return;
    const element = document.querySelector(`[data-guide="${step.target}"]`);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element?.classList.add("dashboard-guide-focus");
    element?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "center" });
    return () => element?.classList.remove("dashboard-guide-focus");
  }, [active, step]);

  useEffect(() => {
    if (!speechAvailable) return;
    window.speechSynthesis.cancel();
    if (active && audio && step) {
      const speech = new SpeechSynthesisUtterance(`${step.title}. ${step.text}`);
      speech.lang = "en-GB";
      speech.rate = 0.95;
      speech.onerror = (event) => {
        if (event.error === "canceled" || event.error === "interrupted") return;
        setAudio(false);
        setSpeechError(true);
      };
      window.speechSynthesis.speak(speech);
    }
    return () => window.speechSynthesis.cancel();
  }, [active, audio, step, speechAvailable]);

  useEffect(() => {
    if (!active && !welcome) return;
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { setActive(false); setAudio(false); setWelcome(false); } };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [active, welcome]);

  return <>
    <div className="flex items-center justify-end gap-2 text-xs text-shop-muted">
      <Compass className="size-4" /><label htmlFor="dashboard-guide">Guided tour</label>
      <Switch id="dashboard-guide" checked={active} onCheckedChange={on => on ? start() : stop()} aria-label="Guided tour" />
    </div>
    {(welcome || active) && <section aria-label="Dashboard guided tour" className="dashboard-guide-panel fixed bottom-3 right-3 z-[60] max-h-[70vh] w-[calc(100%-1.5rem)] max-w-sm overflow-y-auto rounded-lg border border-shop-line bg-shop-surface p-4 text-shop-ink shadow-lg sm:bottom-5 sm:right-5">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-xs font-semibold text-shop-muted"><Compass className="size-4" />{active ? `Step ${index + 1} of ${steps.length}` : "Welcome to KnL Business OS"}</span>
        <Button variant="ghost" size="icon" aria-label="Close guided tour" onClick={stop}><X /></Button>
      </div>
      <div aria-live="polite">
        <h2 className="mt-2 text-base font-semibold">{active ? step?.title : "Let's get you started"}</h2>
        <p className="mt-2 text-sm leading-relaxed text-shop-muted">{active ? step?.text : "Take a short guided tour of your business dashboard. You can turn on spoken guidance at any time."}</p>
      </div>
      {active ? <>
        <div className="mt-3 flex items-center justify-between border-t border-shop-line pt-3">
          <label htmlFor="guide-audio" className="flex items-center gap-2 text-xs">{audio ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}Spoken guidance</label>
          <Switch id="guide-audio" checked={audio} disabled={!speechAvailable} onCheckedChange={on => { setSpeechError(false); setAudio(on); }} aria-label="Spoken guidance" />
        </div>
        <p className="mt-1 text-[11px] text-shop-muted">{speechError || !speechAvailable ? "Voice is unavailable in this browser. Follow the written steps." : "Browser voice · no credits used"}</p>
        <div className="mt-3 flex justify-between gap-2">
          <Button variant="outline" size="sm" disabled={index === 0} onClick={() => setIndex(i => i - 1)}><ArrowLeft />Back</Button>
          <Button size="sm" onClick={() => index === steps.length - 1 ? stop() : setIndex(i => i + 1)}>{index === steps.length - 1 ? "Finish" : "Next"}<ArrowRight /></Button>
        </div>
      </> : <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" size="sm" onClick={stop}>Not now</Button><Button size="sm" onClick={start}>Start tour<ArrowRight /></Button></div>}
    </section>}
  </>;
}