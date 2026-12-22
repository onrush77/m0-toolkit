/** Pagina sintetica con la stessa struttura DOM del sito (22 dicembre 2026). */
const comment = (id: number, author: string, body: string, branch = '') =>
  `<article class="comment" id="c${id}" data-seq="${id}"><div class="comment-row"><div class="score "><b>1</b></div><div class="comment-content"><div class="comment-heading"><div class="meta"><a class="author" href="/u/${author}"><svg></svg> <span>${author}</span><span class="mod-badge">MOD</span></a><span class="comment-links"><a class="comment-time" href="#c${id}" title="22 Dec 2026, 19:27 UTC">2h ago</a></span></div><button type="button" class="fold link">[−]</button></div><div class="body">${body}</div></div></div>${branch ? `<div class="branch">${branch}</div>` : ''}</article>`;

export const THREAD_URL = 'https://macchinazero.com/item/42/ciao_mondo';

export const threadHtml = (composer = '') => `<!doctype html><html><head>
<title>Ciao &lt;mondo&gt; · Macchina Zero</title><link rel="canonical" href="${THREAD_URL}"></head><body>
<div class="shell"><header class="community-header"><nav><div class="tabs"><a href="/s/ai">Top</a><a href="/communities">Communities</a></div></nav></header>
<main id="main"><section class="lead"><article class="story" id="i42"><div class="story-main">
<h1><a class="headline" href="https://example.com/x">Ciao &lt;mondo&gt;</a></h1>
<a class="story-source" href="https://example.com/x"><span>https://example.com/x</span><b>Open ↗</b></a>
<div class="meta"><a class="author" href="/u/ada"><svg></svg> <span>ada</span></a><span class="dot">·</span>
<a href="/item/42/ciao_mondo" title="22 Dec 2026, 14:54 UTC">7h ago</a></div></div></article>
<div class="body">Prima riga
seconda <strong>forte</strong> e <a rel="ugc" href="/u/ada">@ada</a>
<q>citazione
su due righe</q>
Lista:<ul><li>uno<ul><li>annidato</li></ul></li><li>due</li></ul><pre><code>const a = "\`\`\`";
</code></pre><script>alert(1)</script></div></section>
<div id="comments" class="bar thread-tabs" data-thread="42"><h2>3 comments</h2></div>
<div class="thread-compose">${composer}</div>
<section class="comments" data-discussion>${comment(100, 'bob', 'Primo', comment(101, 'eve', 'Risposta <a href="javascript:alert(1)">x</a>'))}${comment(102, 'ada', 'Secondo')}</section>
</main></div></body></html>`;

export const parsePage = (html: string): Document => new DOMParser().parseFromString(html, 'text/html');
