import { backupSchema, newDeck, newOption, newQuestion, type Data, type Question } from './domain';

export type Draft = {
  mode: 'append' | 'replace';
  data: Data;
  warnings: string[];
};

type Pending = { q: Question; number: string; labels: string[] };

const ru = 'абвгдежзийклмнопрстуфхцчшщэюя';
const en = 'abcdefghijklmnopqrstuvwxyz';
const normalize = (s: string) => s.trim().toLowerCase().replace(/ё/g, 'е');
const mark = /^(?:\[\+\]\s*|[+*]\s*)/;

function unwrapBold(s: string) {
  for (const delimiter of ['**', '__']) {
    if (s.startsWith(delimiter) && s.endsWith(delimiter) && s.length > 4) {
      return { text: s.slice(2, -2).trim(), bold: true };
    }
  }
  return { text: s, bold: false };
}

function parseOption(raw: string) {
  let text = raw.trim();
  let correct = false;

  const prefix = text.match(mark);
  if (prefix) {
    correct = true;
    text = text.slice(prefix[0].length).trim();
  }

  const bold = unwrapBold(text);
  text = bold.text;

  const label = text.match(/^([а-яёa-z])\s*[).:]\s*(.*)$/i);
  const bullet = /^[-–—]\s+|^-\)\s*/.test(text);

  if (!label && !bullet) return undefined;
  if (label) text = label[2].trim();
  else text = text.replace(/^[-–—]\s+|^-\)\s*/, '');

  const inlineMark = text.match(mark);
  if (inlineMark) {
    correct = true;
    text = text.slice(inlineMark[0].length).trim();
  }

  const innerBold = unwrapBold(text);
  return {
    text: innerBold.text,
    label: label ? normalize(label[1]) : '',
    correct: correct || bold.bold || innerBold.bold
  };
}

export function parseText(text: string, title = 'Импортированный набор'): Draft {
  const deck = newDeck(title);
  const records: Pending[] = [];
  const warnings: string[] = [];
  const answerLines: string[] = [];
  let current: Pending | undefined;
  let answerSection = false;
  let ignored = 0;

  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim().replace(/^#{1,6}\s+/, '');
    if (!line) continue;

    const plain = unwrapBold(line).text;
    if (/^(?:ключ\s+)?ответы\s*:/i.test(plain)) {
      answerSection = true;
      answerLines.push(plain.replace(/^(?:ключ\s+)?ответы\s*:/i, ''));
      continue;
    }

    if (answerSection) {
      answerLines.push(plain);
      continue;
    }

    const qMatch = plain.match(/^(?:вопрос\s*(?:№\s*)?(\d+)\s*[.):—-]?\s*|(\d+)[.)]\s*)(.*)$/i);
    if (qMatch) {
      current = {
        q: newQuestion(unwrapBold(qMatch[3].trim()).text),
        number: qMatch[1] ?? qMatch[2],
        labels: []
      };
      records.push(current);
      continue;
    }

    if (!current) {
      ignored++;
      continue;
    }

    const explanation = plain.match(/^(?:пояснение|объяснение)\s*:\s*(.*)$/i);
    if (explanation) {
      current.q.explanation = explanation[1];
      continue;
    }

    const option = parseOption(line);
    if (option) {
      const entry = newOption(option.text);
      current.labels.push(option.label);
      current.q.options.push(entry);
      if (option.correct) current.q.correct.push(entry.id);
    } else if (current.q.options.length) {
      const last = current.q.options.length - 1;
      current.q.options[last].text += ` ${plain}`;
    } else {
      current.q.text = `${current.q.text} ${plain}`.trim();
    }
  }

  const keyText = answerLines.join(' ');
  const keyEntries = [...keyText.matchAll(
    /(\d+)\s*[-–—:.)=]\s*([а-яёa-z0-9,\s]+)/gi
  )];

  if (answerLines.length && !keyEntries.length) {
    warnings.push('Блок «Ответы» найден, но его ключ не распознан.');
  }

  for (const record of records) {
    const { q, number, labels } = record;
    const entry = keyEntries.find(match => match[1] === number);

    if (entry) {
      const tokens = entry[2].match(/[а-яёa-z]|\d+/gi) ?? [];
      const indexes = tokens.map(token => {
        const normalized = normalize(token);
        const labelIndex = labels.indexOf(normalized);
        if (labelIndex >= 0) return labelIndex;

        const letterIndex = ru.indexOf(normalized);
        if (letterIndex >= 0 && letterIndex < q.options.length) return letterIndex;

        const latinIndex = en.indexOf(normalized);
        if (latinIndex >= 0 && latinIndex < q.options.length) return latinIndex;

        if (/^\d+$/.test(normalized)) {
          const index = Number(normalized) - 1;
          return index >= 0 && index < q.options.length ? index : -1;
        }
        return -1;
      });

      if (!indexes.length || indexes.some(index => index < 0)) {
        warnings.push(`Вопрос ${number}: не удалось применить ключ однозначно.`);
      } else {
        q.correct = [...new Set(indexes)].map(index => q.options[index].id);
      }
    }

    if (q.options.length < 2) {
      warnings.push(`Вопрос ${number}: нужно не менее двух вариантов ответа.`);
    }
    if (!q.correct.length) {
      warnings.push(`Вопрос ${number}: отметьте верный ответ вручную.`);
    }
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
    throw
