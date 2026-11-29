import { inflateSync, unzlibSync } from 'fflate';

import { createDecryptor, type Decryptor } from '@/lib/pdf-crypt';

// (claude) Minimal PDF text extractor for machine-generated filings (House Clerk PTRs):
// FlateDecode streams, Type0/Identity-H fonts with ToUnicode CMaps, and simple 1-byte fonts.
// RC4 encryption with an empty user password is handled; no object streams or OCR, so
// scanned paper filings yield no text.

type PdfObject = { dict: string; stream?: Uint8Array };
type Objects = Map<number, PdfObject>;
type Font = { twoByte: boolean; map: Map<number, string> };
type TextItem = { x: number; y: number; text: string; order: number };
type Matrix = [number, number, number, number, number, number];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[1] * n[2],
  m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2],
  m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4],
  m[4] * n[1] + m[5] * n[3] + n[5],
];

function latin1(bytes: Uint8Array) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 0x2000) {
    out += String.fromCharCode(...bytes.subarray(i, i + 0x2000));
  }
  return out;
}

function decode(dict: string, raw: Uint8Array) {
  if (!dict.includes('/FlateDecode')) return raw;
  try {
    return unzlibSync(raw);
  } catch {
    return inflateSync(raw);
  }
}

function parseObjects(bytes: Uint8Array, text: string, decrypt: Decryptor | null, skip: number | null) {
  const objects: Objects = new Map();
  const header = /(\d+)\s+(\d+)\s+obj\b/g;
  let match: RegExpExecArray | null;

  while ((match = header.exec(text))) {
    const num = Number(match[1]);
    const gen = Number(match[2]);
    const start = match.index + match[0].length;
    const end = text.indexOf('endobj', start);
    if (end === -1) break;
    const body = text.slice(start, end);
    const streamAt = body.search(/\bstream\r?\n/);
    if (streamAt === -1) {
      objects.set(num, { dict: body });
    } else {
      const dict = body.slice(0, streamAt);
      let dataStart = start + streamAt + 'stream'.length;
      if (text[dataStart] === '\r') dataStart++;
      if (text[dataStart] === '\n') dataStart++;
      let dataEnd = text.lastIndexOf('endstream', end);
      if (text[dataEnd - 1] === '\n') dataEnd--;
      if (text[dataEnd - 1] === '\r') dataEnd--;
      let raw = bytes.subarray(dataStart, dataEnd);
      if (decrypt && num !== skip && !/\/Type\s*\/XRef/.test(dict)) raw = decrypt(num, gen, raw);
      try {
        objects.set(num, { dict, stream: decode(dict, raw) });
      } catch {
        objects.set(num, { dict });
      }
    }
    header.lastIndex = end;
  }
  return objects;
}

function decryptorFor(text: string) {
  const encryptId = [...text.matchAll(/\/Encrypt\s+(\d+)\s+\d+\s+R/g)].pop()?.[1];
  if (!encryptId) return { decrypt: null, encryptId: null };
  const at = text.search(new RegExp(`(^|\\s)${encryptId}\\s+\\d+\\s+obj\\b`));
  const dict = at === -1 ? '' : text.slice(at, text.indexOf('endobj', at));
  const firstId = text.match(/\/ID\s*\[\s*<([0-9a-fA-F]+)>/)?.[1] ?? '';
  const decrypt = createDecryptor(dict, firstId);
  if (!decrypt) throw new Error('Unsupported PDF encryption');
  return { decrypt, encryptId: Number(encryptId) };
}

const ref = (dict: string, key: string) => {
  const m = dict.match(new RegExp(`/${key}\\s+(\\d+)\\s+\\d+\\s+R`));
  return m ? Number(m[1]) : null;
};

/** (claude) Returns the inline `<< ... >>` value of `key`, or the referenced object's dict. */
function subDict(objects: Objects, dict: string, key: string) {
  const at = dict.search(new RegExp(`/${key}\\s*<<`));
  if (at !== -1) {
    let depth = 0;
    const open = dict.indexOf('<<', at);
    for (let i = open; i < dict.length - 1; i++) {
      if (dict.startsWith('<<', i)) depth++, i++;
      else if (dict.startsWith('>>', i)) {
        depth--, i++;
        if (depth === 0) return dict.slice(open + 2, i - 1);
      }
    }
  }
  const id = ref(dict, key);
  return id === null ? '' : (objects.get(id)?.dict ?? '');
}

const utf16 = (hex: string) => {
  let out = '';
  for (let i = 0; i + 4 <= hex.length; i += 4) out += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
  return out;
};

function parseCMap(cmap: string) {
  const map = new Map<number, string>();
  for (const block of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const [, src, dst] of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) {
      map.set(parseInt(src, 16), utf16(dst));
    }
  }
  for (const block of cmap.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const [, lo, hi, dst, list] of block[1].matchAll(
      /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F]+)>|\[([^\]]*)\])/g
    )) {
      const from = parseInt(lo, 16);
      const to = parseInt(hi, 16);
      if (list) {
        [...list.matchAll(/<([0-9a-fA-F]+)>/g)].forEach(([, d], i) => map.set(from + i, utf16(d)));
      } else {
        const base = utf16(dst);
        const last = base.charCodeAt(base.length - 1);
        for (let code = from; code <= to; code++) {
          map.set(code, base.slice(0, -1) + String.fromCharCode(last + code - from));
        }
      }
    }
  }
  return map;
}

function loadFonts(objects: Objects, resources: string) {
  const fonts = new Map<string, Font>();
  const fontDict = subDict(objects, resources, 'Font');
  for (const [, name, id] of fontDict.matchAll(/\/([^\s/<>[\]()]+)\s+(\d+)\s+\d+\s+R/g)) {
    const font = objects.get(Number(id))?.dict ?? '';
    const cmapId = ref(font, 'ToUnicode');
    const cmap = cmapId !== null ? objects.get(cmapId)?.stream : undefined;
    fonts.set(name, { twoByte: font.includes('/Type0'), map: cmap ? parseCMap(latin1(cmap)) : new Map() });
  }
  return fonts;
}

function decodeString(raw: string, font: Font | undefined) {
  if (!font) return raw;
  let out = '';
  const step = font.twoByte ? 2 : 1;
  for (let i = 0; i + step <= raw.length; i += step) {
    const code = step === 2 ? (raw.charCodeAt(i) << 8) | raw.charCodeAt(i + 1) : raw.charCodeAt(i);
    out += font.map.get(code) ?? (font.twoByte ? '' : String.fromCharCode(code));
  }
  return out;
}

const ESCAPES: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };

type Token = { op?: string; num?: number; str?: string; name?: string; arr?: Token[] };

function tokenize(src: string) {
  const tokens: Token[] = [];
  const stack: Token[][] = [tokens];
  const push = (t: Token) => stack[stack.length - 1].push(t);
  let i = 0;

  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) i++;
    else if (ch === '%') i = src.indexOf('\n', i) === -1 ? src.length : src.indexOf('\n', i);
    else if (ch === '(') {
      let depth = 1;
      let s = '';
      i++;
      while (i < src.length && depth > 0) {
        const c = src[i];
        if (c === '\\') {
          const n = src[i + 1];
          if (/[0-7]/.test(n)) {
            const oct = src.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)![0];
            s += String.fromCharCode(parseInt(oct, 8));
            i += 1 + oct.length;
            continue;
          }
          s += ESCAPES[n] ?? (n === '\n' || n === '\r' ? '' : n);
          i += 2;
          continue;
        }
        if (c === '(') depth++;
        if (c === ')' && --depth === 0) break;
        s += c;
        i++;
      }
      push({ str: s });
      i++;
    } else if (ch === '<' && src[i + 1] === '<') {
      i += 2;
      let depth = 1;
      while (i < src.length && depth > 0) {
        if (src.startsWith('<<', i)) depth++, (i += 2);
        else if (src.startsWith('>>', i)) depth--, (i += 2);
        else i++;
      }
    } else if (ch === '<') {
      const end = src.indexOf('>', i);
      const hex = src.slice(i + 1, end).replace(/\s/g, '');
      let s = '';
      for (let j = 0; j < hex.length; j += 2) s += String.fromCharCode(parseInt(hex.slice(j, j + 2).padEnd(2, '0'), 16));
      push({ str: s });
      i = end + 1;
    } else if (ch === '[') {
      const arr: Token[] = [];
      push({ arr });
      stack.push(arr);
      i++;
    } else if (ch === ']') {
      if (stack.length > 1) stack.pop();
      i++;
    } else if (ch === '/') {
      const m = src.slice(i + 1).match(/^[^\s/<>[\]()%]*/)![0];
      push({ name: m });
      i += 1 + m.length;
    } else {
      const m = src.slice(i).match(/^[^\s/<>[\]()%]+/);
      if (!m) {
        i++;
        continue;
      }
      const word = m[0];
      i += word.length;
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) push({ num: Number(word) });
      else if (word === 'BI') i = src.indexOf('EI', i) + 2;
      else push({ op: word });
    }
  }
  return tokens;
}

type RunState = { items: TextItem[]; order: number };

function runContent(objects: Objects, content: string, resources: string, startCtm: Matrix, state: RunState, depth = 0) {
  const fonts = loadFonts(objects, resources);
  const operands: Token[] = [];
  const ctmStack: Matrix[] = [];
  let ctm = startCtm;
  let tm = IDENTITY;
  let tlm = IDENTITY;
  let leading = 0;
  let font: Font | undefined;

  const nums = () => operands.map((t) => t.num ?? 0);
  const emit = (text: string) => {
    const [, , , , x, y] = multiply(tm, ctm);
    if (text.trim()) state.items.push({ x, y, text, order: state.order++ });
  };
  const nextLine = (tx: number, ty: number) => {
    tlm = multiply([1, 0, 0, 1, tx, ty], tlm);
    tm = tlm;
  };

  for (const token of tokenize(content)) {
    if (!token.op) {
      operands.push(token);
      continue;
    }
    const n = nums();
    switch (token.op) {
      case 'q':
        ctmStack.push(ctm);
        break;
      case 'Q':
        ctm = ctmStack.pop() ?? startCtm;
        break;
      case 'cm':
        ctm = multiply(n.slice(0, 6) as Matrix, ctm);
        break;
      case 'BT':
        tm = tlm = IDENTITY;
        break;
      case 'Tf':
        font = fonts.get(operands[0]?.name ?? '');
        break;
      case 'TL':
        leading = n[0];
        break;
      case 'Tm':
        tm = tlm = n.slice(0, 6) as Matrix;
        break;
      case 'Td':
        nextLine(n[0], n[1]);
        break;
      case 'TD':
        leading = -n[1];
        nextLine(n[0], n[1]);
        break;
      case 'T*':
        nextLine(0, -leading);
        break;
      case 'Tj':
        emit(decodeString(operands[0]?.str ?? '', font));
        break;
      case "'":
      case '"':
        nextLine(0, -leading);
        emit(decodeString(operands[operands.length - 1]?.str ?? '', font));
        break;
      case 'TJ': {
        let text = '';
        for (const part of operands[0]?.arr ?? []) {
          if (part.str !== undefined) text += decodeString(part.str, font);
          else if ((part.num ?? 0) < -200) text += ' ';
        }
        emit(text);
        break;
      }
      case 'Do': {
        const id = ref(subDict(objects, resources, 'XObject'), operands[0]?.name ?? '');
        const xobject = id === null ? undefined : objects.get(id);
        if (xobject?.stream && /\/Subtype\s*\/Form/.test(xobject.dict) && depth < 8) {
          const matrix = xobject.dict.match(/\/Matrix\s*\[([^\]]*)\]/)?.[1].trim().split(/\s+/).map(Number);
          const formCtm = matrix?.length === 6 ? multiply(matrix as Matrix, ctm) : ctm;
          const formResources = subDict(objects, xobject.dict, 'Resources') || resources;
          runContent(objects, latin1(xobject.stream), formResources, formCtm, state, depth + 1);
        }
        break;
      }
    }
    operands.length = 0;
  }
}

/** (claude) Text of each page, as lines ordered top to bottom and items left to right. */
/** (claude) Pages in /Kids order (object numbers don't follow reading order). */
function pageOrder(objects: Objects) {
  const isPage = (o: PdfObject | undefined) => !!o && /\/Type\s*\/Page\b/.test(o.dict);
  const root = [...objects.values()].find((o) => /\/Type\s*\/Pages\b/.test(o.dict) && !/\/Parent\s/.test(o.dict));
  const ordered: PdfObject[] = [];
  const walk = (node: PdfObject, depth: number) => {
    const kids = node.dict.match(/\/Kids\s*\[([^\]]*)\]/)?.[1].match(/\d+(?=\s+\d+\s+R)/g) ?? [];
    for (const id of kids) {
      const kid = objects.get(Number(id));
      if (isPage(kid)) ordered.push(kid!);
      else if (kid && depth < 16) walk(kid, depth + 1);
    }
  };
  if (root) walk(root, 0);
  return ordered.length ? ordered : [...objects.values()].filter(isPage);
}

export function extractPdfLines(bytes: Uint8Array): string[][] {
  const text = latin1(bytes);
  const { decrypt, encryptId } = decryptorFor(text);
  const objects = parseObjects(bytes, text, decrypt, encryptId);
  const pages = pageOrder(objects);

  return pages.map((page) => {
    const contentIds = (page.dict.match(/\/Contents\s*(\[[^\]]*\]|\d+\s+\d+\s+R)/)?.[1] ?? '')
      .match(/\d+(?=\s+\d+\s+R)/g) ?? [];
    const content = contentIds
      .map((id) => objects.get(Number(id))?.stream)
      .filter((s): s is Uint8Array => !!s)
      .map(latin1)
      .join('\n');

    const state: RunState = { items: [], order: 0 };
    runContent(objects, content, subDict(objects, page.dict, 'Resources'), IDENTITY, state);
    const items = state.items.sort((a, b) => b.y - a.y || a.x - b.x || a.order - b.order);
    const lines: TextItem[][] = [];
    for (const item of items) {
      const line = lines[lines.length - 1];
      if (line && Math.abs(line[0].y - item.y) < 2) line.push(item);
      else lines.push([item]);
    }
    return lines.map((line) => line.sort((a, b) => a.x - b.x || a.order - b.order).map((i) => i.text.replace(/\u0000/g, '').trim()).filter(Boolean).join(' '));
  });
}
