"use client";
import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";

type TurnstileAPI = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileAPI;
  }
}
export function HumanCheck({
  action,
  onToken,
  attempt = 0,
}: {
  action: "inquiry" | "booking";
  onToken: (token: string) => void;
  attempt?: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onToken);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // "Try again" draws the check afresh without reloading the page. If the
  // script itself never arrived it is requested again; the fragment only gives
  // the loader a new name for the same file, since it remembers a failed one.
  const [retry, setRetry] = useState(0);
  const [scriptRetry, setScriptRetry] = useState(0);
  const onReady = useCallback(() => setReady(true), []);
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  useEffect(() => {
    callback.current = onToken;
  }, [onToken]);
  useEffect(() => {
    if (!ready || !container.current || !window.turnstile || !sitekey) return;
    callback.current("");
    const id = window.turnstile.render(container.current, {
      sitekey,
      action,
      theme: "light",
      size: "flexible",
      callback: (token: string) => callback.current(token),
      "expired-callback": () => callback.current(""),
      "error-callback": () => {
        callback.current("");
        setFailed(true);
      },
    });
    return () => window.turnstile?.remove(id);
  }, [ready, sitekey, action, attempt, retry]);
  if (!sitekey) return null;
  return (
    <div>
      <Script
        key={scriptRetry}
        src={`https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit${scriptRetry ? `#retry-${scriptRetry}` : ""}`}
        onReady={onReady}
        onError={() => setFailed(true)}
      />
      <div ref={container} />
      {failed && (
        <p role="alert" className="text-sm text-red-800">
          The security check did not load.{" "}
          <button
            type="button"
            className="underline font-medium min-h-11"
            onClick={() => {
              setFailed(false);
              setRetry((n) => n + 1);
              if (!ready) setScriptRetry((n) => n + 1);
            }}
          >
            Try again
          </button>{" "}
          or call (314) 843-4321. What you have entered stays in place.
        </p>
      )}
    </div>
  );
}
