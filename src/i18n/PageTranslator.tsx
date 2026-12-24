import {useEffect, useRef} from 'react';
import {useLanguage} from './LanguageContext.tsx';
import {getCachedTranslation, translateTextsBatch} from './dynamicTranslate.ts';
import type {AppLanguageCode} from './translations.ts';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE', 'SVG', 'PATH']);

const SKIP_EXACT = new Set([
  'EmploiRadar',
  'LinkedIn',
  'Indeed',
  'Glassdoor',
  'Optioncarriere',
  'Monster',
  'Welcome to the Jungle',
  'France Travail',
  'HelloWork',
  'Apec',
  'Eurojobs',
  'Emploi.ci',
  'Emploi.sn',
  'Emploi.cm',
  'ReKrute',
  'Jobberman',
  'Bayt',
  'Careerjet',
  'UNjobs',
  'ReliefWeb',
  'Malt',
  'We Work Remotely',
  'RemoteOK',
  'Remotive',
  'Arbeitnow',
  'Jobicy',
  'Himalayas',
  'Working Nomads',
  'DevITjobs UK',
  'FUN-MOOC',
  'Coursera',
  'edX',
  'Microsoft Learn',
  'Intercarif-Oref',
  'Parcoursup (ESR)',
  'MIT Open Learning',
  'MSF Academy',
  'MSF Tembo',
  'UNICEF Agora',
  'Duolingo',
  'Onisep',
  'IFRC',
  'CDI',
  'CDD',
  'CSV',
  'HTTPS',
  'API',
  'URL',
  'GPS',
  'FR',
  'EN',
  'ES',
  'PT',
  'AR',
  'DE',
  'IT',
  'ZH',
  'RU',
  'HI',
  'TR',
  'SW',
  '·',
  '—',
  '-',
]);

function shouldTranslateString(raw: string, lang: AppLanguageCode): boolean {
  const s = raw.trim();
  if (!s || s.length < 2) return false;
  if (SKIP_EXACT.has(s)) return false;
  // Skip URLs, emails, pure numbers/dates/punctuation
  if (/^https?:\/\//i.test(s)) return false;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return false;
  if (!/[a-zA-ZÀ-ÿ\u0600-\u06FF\u4E00-\u9FFF\u0400-\u04FF\u0900-\u097F]/.test(s)) return false;
  // Skip short acronyms/codes (<=3 uppercase letters)
  if (/^[A-Z0-9\s./-]{1,3}$/.test(s)) return false;

  // When UI is French, only translate English-looking dynamic results (job titles/summaries from global boards)
  if (lang === 'fr') {
    if (/[éèêëàâîïôùûüçœÉÈÊÀÂÎÏÔÙÛÇŒ]/.test(s)) return false;
    const words = s.split(/\s+/).length;
    if (words < 2 && s.length < 14) return false;
    return /\b(the|and|for|with|from|your|our|senior|junior|developer|engineer|software|manager|remote|worldwide|anywhere|full-time|full time|part-time|hiring|experience|team|build|design|product|marketing|sales|data|analyst|support|customer|company|role|jobs?|course|learn|training|global|apply|skills|looking|years|week|month|webinar|preparedness|management|disease|health|clinical|leadership|director|account|executive|operations|specialist|architect|frontend|backend|fullstack|full-stack|devops|cloud|security|lead|head|staff|writer|content|growth|humanitarian|projects|online|english|international|business)\b/i.test(
      s,
    );
  }

  return true;
}

function preserveWhitespace(original: string, translated: string): string {
  const lead = original.match(/^\s*/)?.[0] ?? '';
  const trail = original.match(/\s*$/)?.[0] ?? '';
  return `${lead}${translated}${trail}`;
}

/**
 * Safely translates all visible text nodes, input placeholders, and option labels
 * WITHOUT inserting wrapper elements — mutating only nodeValue so React's virtual DOM
 * never crashes during reconciliation.
 */
export default function PageTranslator() {
  const {lang, setTranslating} = useLanguage();
  const originalTextMapRef = useRef<WeakMap<Text, string>>(new WeakMap());
  const lastTranslatedRef = useRef<WeakMap<Text, string>>(new WeakMap());
  const originalPlaceholderMapRef = useRef<WeakMap<HTMLInputElement, string>>(new WeakMap());
  const originalAriaMapRef = useRef<WeakMap<HTMLElement, string>>(new WeakMap());
  const timerRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const activeLangRef = useRef<AppLanguageCode>(lang);
  activeLangRef.current = lang;

  useEffect(() => {
    const root = document.body;
    const origTextMap = originalTextMapRef.current;
    const lastTrMap = lastTranslatedRef.current;
    const origPhMap = originalPlaceholderMapRef.current;
    const origAriaMap = originalAriaMapRef.current;

    const collectAndTranslate = async () => {
      if (runningRef.current) return;
      const targetLang = activeLangRef.current;
      runningRef.current = true;

      try {
        // 1. Collect all visible Text nodes inside <main>
        const textNodes: Array<{node: Text; original: string}> = [];
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
          acceptNode(node) {
            const parent = node.parentElement;
            if (!parent) return NodeFilter.FILTER_REJECT;
            if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
            // Do not translate inside the language selector dropdown
            if (parent.closest('[data-no-translate="true"]')) return NodeFilter.FILTER_REJECT;
            const val = node.nodeValue ?? '';
            if (!val.trim()) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
          },
        });

        let current: Node | null = walker.nextNode();
        while (current) {
          const textNode = current as Text;
          const domVal = textNode.nodeValue ?? '';
          const lastWritten = lastTrMap.get(textNode);

          // If React updated the text node content externally, refresh stored original
          if (!origTextMap.has(textNode) || (lastWritten !== undefined && domVal !== lastWritten)) {
            origTextMap.set(textNode, domVal);
          }

          const orig = origTextMap.get(textNode) ?? domVal;
          textNodes.push({node: textNode, original: orig});
          current = walker.nextNode();
        }

        // 2. Collect input placeholders
        const inputs = Array.from(
          root.querySelectorAll<HTMLInputElement>('input[placeholder]'),
        );
        const placeholderItems: Array<{el: HTMLInputElement; original: string}> = [];
        for (const el of inputs) {
          if (!origPhMap.has(el)) {
            origPhMap.set(el, el.placeholder);
          }
          const orig = origPhMap.get(el) ?? '';
          if (orig) placeholderItems.push({el, original: orig});
        }

        // 3. Collect aria-label on buttons inside main
        const ariaEls = Array.from(root.querySelectorAll<HTMLElement>('[aria-label]'));
        const ariaItems: Array<{el: HTMLElement; original: string}> = [];
        for (const el of ariaEls) {
          if (el.closest('[data-no-translate="true"]')) continue;
          if (!origAriaMap.has(el)) {
            origAriaMap.set(el, el.getAttribute('aria-label') ?? '');
          }
          const orig = origAriaMap.get(el) ?? '';
          if (orig) ariaItems.push({el, original: orig});
        }

        // 4. Restore originals immediately if something should NOT be translated in current language
        const toFetchSet = new Set<string>();

        for (const item of textNodes) {
          const trimmed = item.original.trim();
          if (!shouldTranslateString(trimmed, targetLang)) {
            if (item.node.nodeValue !== item.original) {
              item.node.nodeValue = item.original;
              lastTrMap.set(item.node, item.original);
            }
            continue;
          }
          const cached = getCachedTranslation(targetLang, trimmed);
          if (cached) {
            const nextVal = preserveWhitespace(item.original, cached);
            if (item.node.nodeValue !== nextVal) {
              item.node.nodeValue = nextVal;
              lastTrMap.set(item.node, nextVal);
            }
          } else {
            toFetchSet.add(trimmed);
          }
        }

        for (const item of placeholderItems) {
          const trimmed = item.original.trim();
          if (!shouldTranslateString(trimmed, targetLang)) {
            if (item.el.placeholder !== item.original) item.el.placeholder = item.original;
            continue;
          }
          const cached = getCachedTranslation(targetLang, trimmed);
          if (cached) {
            if (item.el.placeholder !== cached) item.el.placeholder = cached;
          } else {
            toFetchSet.add(trimmed);
          }
        }

        for (const item of ariaItems) {
          const trimmed = item.original.trim();
          if (!shouldTranslateString(trimmed, targetLang)) {
            if (item.el.getAttribute('aria-label') !== item.original) {
              item.el.setAttribute('aria-label', item.original);
            }
            continue;
          }
          const cached = getCachedTranslation(targetLang, trimmed);
          if (cached) {
            if (item.el.getAttribute('aria-label') !== cached) {
              item.el.setAttribute('aria-label', cached);
            }
          } else {
            toFetchSet.add(trimmed);
          }
        }

        if (toFetchSet.size === 0) return;

        setTranslating(true);
        const translatedMap = await translateTextsBatch(targetLang, Array.from(toFetchSet));
        if (activeLangRef.current !== targetLang) return;

        // Apply fetched translations safely in-place
        for (const item of textNodes) {
          const trimmed = item.original.trim();
          const tr = translatedMap.get(trimmed);
          if (tr && item.node.isConnected) {
            const nextVal = preserveWhitespace(item.original, tr);
            item.node.nodeValue = nextVal;
            lastTrMap.set(item.node, nextVal);
          }
        }
        for (const item of placeholderItems) {
          const tr = translatedMap.get(item.original.trim());
          if (tr && item.el.isConnected) {
            item.el.placeholder = tr;
          }
        }
        for (const item of ariaItems) {
          const tr = translatedMap.get(item.original.trim());
          if (tr && item.el.isConnected) {
            item.el.setAttribute('aria-label', tr);
          }
        }
      } finally {
        runningRef.current = false;
        setTranslating(false);
      }
    };

    const scheduleRun = (delay = 180) => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        void collectAndTranslate();
      }, delay);
    };

    scheduleRun(60);

    const observer = new MutationObserver(() => {
      scheduleRun(280);
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [lang, setTranslating]);

  return null;
}
