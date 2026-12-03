// Figures for posts/fingerprinting-chess-players-by-their-move-timings.md
//
// Embed in the post with:  <div className="chess" id="f-train" caption="..."></div>
//
// Each figure is public/chess-figs/fig.html?fig=<id> in an iframe (all figures share one figs.js and one data.js, so
// the browser fetches them once, prefetched after page load): loaded ~2500px before it scrolls into view, kept, and sized to
// its content by a postMessage from the page. heights.json holds starting heights at desktop and phone widths.

import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import HEIGHTS from './heights.json';
import ASSETS from './assets.json';

const BASE = '/chess-figs/fig.html?fig=';
const H = HEIGHTS as Record<string, { h: number; m: number }>;

// After the page has loaded, fetch the shared script + data in the background so the first figure only has to draw.
let prefetched = false;
function prefetchShared() {
    if (prefetched) return; prefetched = true;
    const go = () => (ASSETS as string[]).forEach((href) => {
        const l = document.createElement('link'); l.rel = 'prefetch'; l.href = href; document.head.appendChild(l);
    });
    const idle = () => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(go, { timeout: 3000 }) : setTimeout(go, 1000));
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
}

export function ChessVisual({ id, caption }: { id: string; caption?: string }) {
    const fig = H[id];
    const wrap = useRef<HTMLDivElement>(null);
    const frame = useRef<HTMLIFrameElement>(null);
    const [live, setLive] = useState(false);
    const [shown, setShown] = useState(false);
    const [height, setHeight] = useState(fig ? fig.h : 300);

    useEffect(() => {
        if (!wrap.current) return;
        if (fig && wrap.current.clientWidth < 600) setHeight(fig.m);
        prefetchShared();
        // load ~3 phone screens ahead; once loaded a figure stays (SVG only, and it animates only while on screen)
        const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setLive(true); near.disconnect(); } }, { rootMargin: '2500px 0px' });
        near.observe(wrap.current);
        const onMessage = (m: MessageEvent) => {
            if (m.data && m.data.chessFig && frame.current && m.source === frame.current.contentWindow) setHeight(m.data.h);
        };
        window.addEventListener('message', onMessage);
        return () => { near.disconnect(); window.removeEventListener('message', onMessage); };
    }, [id]);

    return (
        <div style={{ margin: '28px 0' }}>
            {/* iOS Safari would otherwise turn long numbers in captions (e.g. a game id) into phone links */}
            <Head><meta key="format-detection" name="format-detection" content="telephone=no" /></Head>
            <div ref={wrap} style={{ height, overflow: 'hidden' }}>
                {live ? (
                    <iframe
                        ref={frame}
                        src={BASE + id}
                        title={caption || 'Figure'}
                        scrolling="no"
                        onLoad={() => setShown(true)}
                        style={{ width: '100%', height: '100%', border: 0, display: 'block', overflow: 'hidden', opacity: shown ? 1 : 0, transition: 'opacity 0.2s' }}
                    />
                ) : null}
            </div>
            {caption ? <p className="chess-cap" style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--light-text)', margin: '8px 0 0' }}>{caption}</p> : null}
        </div>
    );
}
