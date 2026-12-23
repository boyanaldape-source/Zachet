import {
  backupSchema, newDeck, newOption, newQuestion,
  type Data, type Question
} from './domain';

export type Draft = {
  mode: 'append' | 'replace';
  data: Data;
  warnings: string[];
};

type Pending = { q: Question; number: string; labels: string[] };

const ru = 'абвгдежзийклмнопрстуфхцчшщэюя';
const en = 'abcdefghijklmnopqrstuvwxyz';
const normalize = (s: string) => s.trim().toLowerCase().replace(/ё/g, 'е');
const marker = /^(?:\[\+\]|[+*](?![+*]))\s*/;
const bullet = /^(?:[-–—]\s+|-\)\s*)/;

function bold(s: string) {
  for (const delimiter of ['**', '__']) {
    const inner = s.slice(2, -2);
    if (s.length > 4 && s.startsWith(delimiter) &&
        s.endsWith(delimiter) && !inner.includes(delimiter)) {
      return { text: inner.trim(), marked: true };
    }
  }
  return { text: s, marked: false };
}

function parseOption(line: string) {
  const prefix = line.match(marker);
  const outer = bold(prefix ? line.slice(prefix[0].length).trim() : line);
  let text = outer.text;
  const isBullet = bullet.test(text);
  if (isBullet) text = text.replace(bullet, '').trim();
  text = text.replace(/^(?:\*\*([а-яёa-z][).:])\*\*|__([а-яёa-z][).:])__)\s*/i, '$1$2 ');
  const label = text.match(/^([а-яёa-z])\s*[).:]\s*(.*)$/i);
  if (!prefix && !isBullet && !label) return undefined;
  if (label) text = label[2].trim();

  const inline = text.match(marker);
  if (inline) text = text.slice(inline[0].length).trim();
  const suffix = text.match(/(?:\s*\[\+\]|\s+[+*]|(?<!\*)\*)$/);
  if (suffix && !text.endsWith('**')) {
    text = text.slice(0, -suffix[0].length).trim();
  }
  const inner = bold(text);
  return {
    text: inner.text,
    label: label ? normalize(label[1]) : '',
    correct: !!prefix || !!inline || (!!suffix && !text.endsWith('**')) ||
      outer.marked || inner.marked
  };
}

export function parseText(text: string, title = 'Импортированный набор'): Draft {
  const deck = newDeck(title);
  const records: Pending[] = [];
  const warnings: string[] = [];
  const answerLines: string[] = [];
  let current: Pending | undefined;
  let inAnswers = false;
  let inExplanation = false;
  let ignored = false;

  for (const raw of text.replace(/^\uFEFF/, '').split(/\r\n?|\n/)) {
    const line = raw.trim().replace(/^#{1,6}\s+/, '');
    if (!line) continue;
    const plain = bold(line).text;

    if (inAnswers) {
      answerLines.push(plain);
      continue;
    }
    const heading = plain.match(/^(?:ключ\s+)?ответы(?:\s*[:.—-]\s*(.*))?$/i);
    if (heading) {
      inAnswers = true;
      answerLines.push(heading[1] ?? '');
      continue;
    }

    const question = plain.match(/^(?:вопрос\s*(?:№\s*)?(\d+)\s*[.):—-]?\s*|(\d+)[.)]\s*)(.*)$/i);
    if (question) {
      current = {
        q: newQuestion(bold(question[3].trim()).text),
        number: question[1] ?? question[2],
        labels: []
      };
      records.push(current);
      inExplanation = false;
      continue;
    }

    if (!current) {
      ignored = true;
      continue;
    }
    const explanation = plain.match(/^(?:пояснение|объяснение)\s*:\s*(.*)$/i);
    if (explanation) {
      current.q.explanation = explanation[1];
      inExplanation = true;
      continue;
    }
    if (inExplanation) {
      current.q.explanation += '\n' + plain;
      continue;
    }

    const option = parseOption(line);
    if (option) {
      const entry = newOption(option.text);
      current.labels.push(option.label);
      current.q.options.push(entry);
      if (option.correct) current.q.correct.push(entry.id);
    } else {
      const last = current.q.options.at(-1);
      if (last) last.text += ' ' + plain;
      else current.q.text = (current.q.text + ' ' + plain).trim();
    }
  }

  const keys = new Map<string, string>();
  const entries = answerLines.join(' ').matchAll(
    /(?:^|[\s,;])(\d+)\s*[-–—:.)=]\s*(.*?)(?=(?:[\s,;]+\d+\s*[-–—:.)=])|$)/g
  );
  for (const [, number, value] of entries) {
    if (keys.has(number)) warnings.push(`В ключе повторяется номер ${number}.`);
    else keys.set(number, value);
    if (!records.some(record => record.number === number)) {
      warnings.push(`В ключе есть номер ${number}, но такого вопроса нет.`);
    }
  }
  if (inAnswers && !keys.size) warnings.push('Не удалось распознать ключ в блоке «Ответы».');

  for (const { q, number, labels } of records) {
    const value = keys.get(number);
    if (value !== undefined) {
      const tokens = normalize(value).split(/[\s,;+/]+/).filter(Boolean);
      const positions = tokens.map(token => {
        const exact = labels.indexOf(token);
        if (exact >= 0) return exact === labels.lastIndexOf(token) ? exact : -1;
        if (/^\d+$/.test(token)) return Number(token) - 1;
        if (!/^[а-яa-z]$/.test(token)) return -1;
        const index = Math.max(ru.indexOf(token), en.indexOf(token));
        return !labels[index] || /^[a-z]$/.test(token) !== /^[a-z]$/.test(labels[index])
          ? index : -1;
      });

      const repeatedNumber = records.filter(record => record.number === number).length > 1;
      if (repeatedNumber || !positions.length || positions.some(i => !q.options[i])) {
        warnings.push(`Вопрос ${number}: не удалось применить ключ однозначно.`);
      } else {
        const fromKey = [...new Set(positions.map(i => q.options[i].id))];
        if (q.correct.length && (q.correct.length !== fromKey.length ||
            q.correct.some(id => !fromKey.includes(id)))) {
          warnings.push(`Вопрос ${number}: выделение и ключ расходятся. Проверьте выбранный ключ.`);
        }
        q.correct = fromKey;
      }
    }
    if (q.options.length < 2) warnings.push(`Вопрос ${number}: нужно не менее двух вариантов.`);
    if (!q.correct.length) warnings.push(`Вопрос ${number}: отметьте верный ответ вручную.`);
  }

  if (ignored) warnings.push('Строки перед первым вопросом пропущены как заголовок.');
  if (!records.length) warnings.push('Вопросы не распознаны. Проверьте нумерацию или добавьте их вручную.');

  deck.questions = records.map(record => record.q);
  return {
    mode: 'append',
    warnings,
    data: {
      version: 1,
      decks: [deck],
      progress: {},
      settings: { shuffleQuestions: true, shuffleOptions: false }
    }
  };
}

export function parseBackup(raw: string): Draft {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error('Не удалось прочитать JSON. Проверьте файл резервной копии.');
  }
  const result = backupSchema.safeParse(value);
  if (!result.success) throw new Error('Этот JSON не соответствует формату резервной копии.');
  return {
    mode: 'replace',
    data: result.data,
    warnings: ['После подтверждения резервная копия заменит локальные колоды, настройки и прогресс.']
  };
}

function docxToText(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html;

  function walk(node: Node, depth = 0): string {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    if (!(node instanceof Element)) return '';

    const tag = node.tagName.toLowerCase();
    if (['img', 'script', 'style'].includes(tag)) return '';
    if (tag === 'br') return '\n';

    if (tag === 'ol' || tag === 'ul') {
      const start = Number(node.getAttribute('start') ?? 1);
      return '\n' + Array.from(node.children)
        .filter(li => li.tagName === 'LI')
        .map((li, i) => {
          const prefix = tag === 'ul' ? '- ' : depth === 0
            ? `${start + i}. ` : en[i] ? `${en[i]}) ` : '- ';
          return prefix + Array.from(li.childNodes, child => walk(child, depth + 1)).join('').trim();
        }).join('\n') + '\n';
    }

    const body = Array.from(node.childNodes, child => walk(child, depth)).join('');
    if (tag === 'b' || tag === 'strong') {
      if (!body.trim()) return body;
      return body.replace(/\S(?:[\s\S]*\S)?/, middle => `**${middle}**`);
    }
    if (/^(p|h[1-6]|div|tr)$/.test(tag)) return body.trim() + '\n';
    if (tag === 'td' || tag === 'th') return body.trim() + ' ';
    return body;
  }

  return Array.from(template.content.childNodes, node => walk(node)).join('');
}

export async function importFile(file: File): Promise<Draft> {
  const ext = file.name.split('.').at(-1)?.toLowerCase();
  const title = file.name.replace(/\.[^.]+$/, '');
  if (ext === 'json') return parseBackup(await file.text());
  if (ext === 'txt' || ext === 'md') return parseText(await file.text(), title);

  if (ext === 'docx') {
    const { default: mammoth } = await import('mammoth');
    const result = await mammoth.convertToHtml(
      { arrayBuffer: await file.arrayBuffer() },
      { convertImage: mammoth.images.imgElement(async () => ({ src: 'data:,' })) }
    );
    const draft = parseText(docxToText(result.value), title);
    if (result.messages.length) {
      draft.warnings.unshift('Некоторые элементы DOCX не перенесены. Сверьте вопросы с оригиналом.');
    }
    return draft;
  }

  if (ext === 'pdf') {
    const pdfjs = await import('pdfjs-dist');
    const { default: worker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = worker;

    const assets = new URL('pdf-assets/', document.baseURI);
    const task = pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      cMapUrl: new URL('cmaps/', assets).href,
      cMapPacked: true,
      standardFontDataUrl: new URL('standard_fonts/', assets).href,
      isEvalSupported: false
    });

    const pages: string[] = [];
    let empty = 0;
    try {
      const pdf = await task.promise;
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        let text = '';
        let previousY: number | undefined;
        let previousEnd: number | undefined;
        for (const item of content.items) {
          if (!('str' in item)) continue;
          const [x, y] = [item.transform[4], item.transform[5]];
          if (previousY !== undefined && Math.abs(y - previousY) > Math.max(3, item.height * .45)) {
            text += '\n';
          } else if (previousEnd !== undefined && x > previousEnd + 2 && !/\s$/.test(text)) {
            text += ' ';
          }
          text += item.str + (item.hasEOL ? '\n' : '');
          previousY = item.hasEOL ? undefined : y;
          previousEnd = item.hasEOL ? undefined : x + item.width;
        }
        if (!text.trim()) empty++;
        pages.push(text);
        page.cleanup();
      }
    } finally {
      await task.destroy();
    }

    if (!pages.join('').trim()) {
      throw new Error('В PDF нет текстового слоя. Вставьте распознанный текст или загрузите DOCX.');
    }
    const draft = parseText(pages.join('\n'), title);
    if (empty) draft.warnings.unshift('Некоторые страницы PDF не содержат извлекаемого текста.');
    return draft;
  }

  throw new Error('Поддерживаются TXT, MD, DOCX, текстовый PDF и JSON.');
}
