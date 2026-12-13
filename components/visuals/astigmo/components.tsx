// Figures for posts/evolving-a-coding-font-for-astigmatism.md
//
// Embed in the post with:  <div className="astigmo" id="psf" caption="..."></div>
//
// Each figure is public/astigmo-figs/<page>.html?only=<id> in an iframe (the figures of one page share its scripts, so
// the browser fetches them once): loaded ~2500px before it scrolls into view, kept, and sized to its content by a
// postMessage from the page. figs.json holds each figure's page and starting heights at desktop and phone widths.

import React, { useEffect, useRef, useState } from 'react';
import FIGS from './figs.json';
import ASSETS from './assets.json';

const F = FIGS as Record<string, { page: string; h: number; m: number }>;

// After the page has loaded, fetch the shared script + stylesheet in the background so the first figure only has to draw.
let prefetched = false;
function prefetchShared() {
    if (prefetched) return; prefetched = true;
    const go = () => (ASSETS as string[]).forEach((href) => {
        const l = document.createElement('link'); l.rel = 'prefetch'; l.href = href; document.head.appendChild(l);
    });
    const idle = () => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(go, { timeout: 3000 }) : setTimeout(go, 1000));
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
}

export function AstigmoVisual({ id, caption }: { id: string; caption?: string }) {
    const fig = F[id];
    const wrap = useRef<HTMLDivElement>(null);
    const frame = useRef<HTMLIFrameElement>(null);
    const [live, setLive] = useState(false);
    const [shown, setShown] = useState(false);
    const [height, setHeight] = useState(fig ? fig.h : 300);

    useEffect(() => {
        if (!wrap.current) return;
        if (fig && wrap.current.clientWidth < 600) setHeight(fig.m);
        prefetchShared();
        const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setLive(true); near.disconnect(); } }, { rootMargin: '2500px 0px' });
        near.observe(wrap.current);
        const onMessage = (m: MessageEvent) => {
            if (m.data && m.data.nbOnly === id && frame.current && m.source === frame.current.contentWindow) { setHeight(m.data.h); setShown(true); }
        };
        window.addEventListener('message', onMessage);
        return () => { near.disconnect(); window.removeEventListener('message', onMessage); };
    }, [id]);

    if (!fig) return null;
    return (
        <div style={{ margin: '28px 0' }}>
            <div ref={wrap} style={{ height, overflow: 'hidden' }}>
                {live ? (
                    <iframe
                        ref={frame}
                        src={`/astigmo-figs/${fig.page}?only=${id}`}
                        title={caption || 'Figure'}
                        scrolling="no"
                        style={{ width: '100%', height: '100%', border: 0, display: 'block', overflow: 'hidden', opacity: shown ? 1 : 0, transition: 'opacity 0.2s' }}
                    />
                ) : null}
            </div>
            {caption ? <p style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--light-text)', margin: '8px 0 0' }}>{caption}</p> : null}
        </div>
    );
}
