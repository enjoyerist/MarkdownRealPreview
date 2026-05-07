/**
 * Markdown Real Preview — Vditor WYSIWYG 引擎集成
 */
(function () {
    'use strict';

    var vscodeApi = typeof acquireVsCodeApi !== 'undefined' ? acquireVsCodeApi() : { postMessage: function () { } };

    var vditor    = null;
    var vditorEl  = document.getElementById('vditor');  // çĽ“ĺ­ DOM
    var isExternalUpdate = false;
    var syncTimer;
    var lastSyncedText = '';
    var initialized = false;
    var docDir     = window.__DOC_DIR__ || '';
    var docDirBase = docDir.replace(/\/$/, '');          // é˘„č®ˇç®—ďĽŚéżĺ…Ť regex ĺ›žč°ĺ†…é‡Ťĺ¤Ť
    var IMG_REX    = /<img\s+src="(?!https?:\/\/|data:|vscode-webview-resource:\/\/)([^"]+)"/gi;

    // ===== ĺ›ľç‰‡č·Żĺľ„ =====
    function resolveImageSrc(html) {
        return html && docDir ? html.replace(IMG_REX, function (_, src) {
            return '<img src="' + docDirBase + '/' + src.replace(/^\.\/?/, '') + '"';
        }) : html;
    }

    // ===== ĺŚć­Ąĺ° VS Code (é˛ćŠ– 300ms) =====
    function scheduleSync() {
        clearTimeout(syncTimer);
        syncTimer = setTimeout(function () {
            if (!vditor) return;
            try {
                var md = vditor.getValue();
                if (typeof md === 'string' && md !== lastSyncedText) {
                    lastSyncedText = md;
                    vscodeApi.postMessage({ type: 'edit', content: md });
                }
            } catch (_) { }
        }, 300);
    }

    // ===== ĺťĺ§‹ĺŚ– Vditor =====
    lastSyncedText = window.__INITIAL_CONTENT__ || '';

    vditor = new Vditor('vditor', {
        mode: 'wysiwyg',
        theme: 'classic',
        placeholder: 'ĺĽ€ĺ§‹čľ“ĺ…Ą Markdown...',
        height: window.innerHeight,
        width: '100%',
        value: lastSyncedText,
        cache: { enable: false },
        toolbar: [],
        undoDelay: 0,
        preview: { markdown: { after: resolveImageSrc } },
        input: function () {
            if (isExternalUpdate) return;
            scheduleSync();
        },
        after: function () {
            initialized = true;
            vscodeApi.postMessage({ type: 'ready' });
        },
    });

    // ===== ćŽĄć”¶ VS Code ć¶ćŻ =====
    var norm = function (s) { return (s || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n'); };

    window.addEventListener('message', function (e) {
        var m = e.data;
        if (!m || m.type !== 'update' || !vditor || !initialized) return;
        var t = m.content || '';
        if (norm(t) === norm(lastSyncedText)) return;
        isExternalUpdate = true;
        lastSyncedText = t;
        try { vditor.setValue(t); } catch (_) { }
        setTimeout(function () { isExternalUpdate = false; }, 600);
    });

    // ===== çŞ—ĺŹŁĺ¤§ĺ°Ź =====
    window.addEventListener('resize', function () {
        if (vditorEl) vditorEl.style.height = window.innerHeight + 'px';
    });
})();

