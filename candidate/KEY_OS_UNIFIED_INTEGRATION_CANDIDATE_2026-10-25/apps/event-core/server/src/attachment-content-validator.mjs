import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';

const MAX_BYTES = 50 * 1024 * 1024;
const MAX_ENTRIES = 2048;
const MAX_EXPANDED_BYTES = 100 * 1024 * 1024;
const MAX_ENTRY_BYTES = 50 * 1024 * 1024;
const MAX_XML_PART_BYTES = 10 * 1024 * 1024;
const EXTENSIONS = new Map([
  ['.pdf','application/pdf'],['.jpg','image/jpeg'],['.jpeg','image/jpeg'],
  ['.png','image/png'],['.txt','text/plain'],['.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
]);
const MIME_EXTENSIONS = new Map([
  ['application/pdf',['.pdf']],['image/jpeg',['.jpg','.jpeg']],['image/png',['.png']],
  ['text/plain',['.txt']],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document',['.docx']],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',['.xlsx']]
]);

function invalid(reason='attachment_content_invalid') {
  return Object.assign(new Error(reason), { status: 422 });
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function safeZipName(name) {
  if (!name || name.includes('\\') || name.startsWith('/') || /^[a-z]:/i.test(name)) return false;
  const parts = name.split('/');
  return parts.every(part => part !== '..' && part !== '.');
}

function findEocd(buffer) {
  const minimum = Math.max(0, buffer.length - 65557);
  for (let offset = buffer.length - 22; offset >= minimum; offset--) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) {
      const commentLength = buffer.readUInt16LE(offset + 20);
      if (offset + 22 + commentLength === buffer.length) return offset;
    }
  }
  throw invalid('invalid_ooxml_zip');
}

function parseOoxml(buffer, kind) {
  const eocd = findEocd(buffer);
  const disk = buffer.readUInt16LE(eocd + 4);
  const centralDisk = buffer.readUInt16LE(eocd + 6);
  const diskEntries = buffer.readUInt16LE(eocd + 8);
  const entryCount = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  if (disk || centralDisk || diskEntries !== entryCount || entryCount < 2 || entryCount > MAX_ENTRIES ||
      entryCount === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff ||
      centralOffset + centralSize > eocd) throw invalid('invalid_ooxml_zip');

  const seen = new Set();
  const localOffsets = new Set();
  const localRanges = [];
  const requiredParts = new Map();
  const requiredNames = new Set(['[Content_Types].xml', kind === 'docx' ? 'word/document.xml' : 'xl/workbook.xml']);
  let cursor = centralOffset;
  let expandedTotal = 0;
  for (let index = 0; index < entryCount; index++) {
    if (cursor + 46 > eocd || buffer.readUInt32LE(cursor) !== 0x02014b50) throw invalid('invalid_ooxml_zip');
    const madeBy = buffer.readUInt16LE(cursor + 4);
    const flags = buffer.readUInt16LE(cursor + 8);
    const method = buffer.readUInt16LE(cursor + 10);
    const expectedCrc = buffer.readUInt32LE(cursor + 16);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const expandedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const diskStart = buffer.readUInt16LE(cursor + 34);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const next = cursor + 46 + nameLength + extraLength + commentLength;
    if (next > centralOffset + centralSize || !nameLength || diskStart !== 0 ||
        (flags & ~0x0808) !== 0 || ![0,8].includes(method) ||
        compressedSize === 0xffffffff || expandedSize === 0xffffffff || localOffset === 0xffffffff ||
        expandedSize > MAX_ENTRY_BYTES) throw invalid('invalid_ooxml_zip');
    const nameBytes = buffer.subarray(cursor + 46, cursor + 46 + nameLength);
    let name;
    try { name = new TextDecoder('utf-8', { fatal: true }).decode(nameBytes); }
    catch { throw invalid('invalid_ooxml_zip'); }
    if (!safeZipName(name) || seen.has(name) || localOffsets.has(localOffset)) throw invalid('invalid_ooxml_zip');
    // Reject Unix symbolic links and other non-regular filesystem entries.
    const hostSystem = madeBy >>> 8;
    const unixMode = buffer.readUInt32LE(cursor + 38) >>> 16;
    const unixType = unixMode & 0xf000;
    if (hostSystem === 3 && unixType !== 0 && unixType !== 0x8000 && unixType !== 0x4000) {
      throw invalid('invalid_ooxml_zip');
    }
    seen.add(name);
    localOffsets.add(localOffset);
    expandedTotal += expandedSize;
    if (expandedTotal > MAX_EXPANDED_BYTES || (compressedSize === 0 && expandedSize > 0) ||
        (compressedSize > 0 && expandedSize / compressedSize > 200)) throw invalid('ooxml_expansion_limit_exceeded');

    if (localOffset + 30 > centralOffset || buffer.readUInt32LE(localOffset) !== 0x04034b50) throw invalid('invalid_ooxml_zip');
    const localFlags = buffer.readUInt16LE(localOffset + 6);
    const localMethod = buffer.readUInt16LE(localOffset + 8);
    const localCrc = buffer.readUInt32LE(localOffset + 14);
    const localCompressedSize = buffer.readUInt32LE(localOffset + 18);
    const localExpandedSize = buffer.readUInt32LE(localOffset + 22);
    if (localFlags !== flags || localMethod !== method ||
        ((flags & 0x0008) === 0 &&
          (localCrc !== expectedCrc || localCompressedSize !== compressedSize || localExpandedSize !== expandedSize))) {
      throw invalid('invalid_ooxml_zip');
    }
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataStart > centralOffset || dataEnd > centralOffset) throw invalid('invalid_ooxml_zip');
    const localName = buffer.subarray(localOffset + 30, localOffset + 30 + localNameLength);
    if (!localName.equals(nameBytes)) throw invalid('invalid_ooxml_zip');
    localRanges.push([localOffset, dataEnd]);
    const compressed = buffer.subarray(dataStart, dataEnd);
    let expanded;
    try {
      expanded = compressedSize === 0 && expandedSize === 0
        ? Buffer.alloc(0)
        : method === 0 ? Buffer.from(compressed) : inflateRawSync(compressed, { maxOutputLength: MAX_ENTRY_BYTES });
    } catch { throw invalid('invalid_ooxml_zip'); }
    if (expanded.length !== expandedSize || crc32(expanded) !== expectedCrc) throw invalid('invalid_ooxml_zip');
    if (requiredNames.has(name)) {
      if (expanded.length > MAX_XML_PART_BYTES) throw invalid('ooxml_xml_part_too_large');
      requiredParts.set(name, expanded);
    }
    cursor = next;
  }
  if (cursor !== centralOffset + centralSize) throw invalid('invalid_ooxml_zip');
  localRanges.sort((a, b) => a[0] - b[0]);
  for (let index = 1; index < localRanges.length; index++) {
    if (localRanges[index][0] < localRanges[index - 1][1]) throw invalid('invalid_ooxml_zip');
  }

  const contentTypes = requiredParts.get('[Content_Types].xml');
  const mainPart = requiredParts.get(kind === 'docx' ? 'word/document.xml' : 'xl/workbook.xml');
  if (!contentTypes || !mainPart) throw invalid('invalid_ooxml_document');
  for (const xmlBytes of [contentTypes, mainPart]) {
    let xml;
    try { xml = new TextDecoder('utf-8', { fatal: true }).decode(xmlBytes); }
    catch { throw invalid('invalid_ooxml_document'); }
    if (/<!DOCTYPE|<!ENTITY/i.test(xml) || !/<\?xml|<[A-Za-z_][\w:.-]*[\s>]/.test(xml)) throw invalid('invalid_ooxml_document');
  }
  const typesXml = new TextDecoder('utf-8', { fatal: true }).decode(contentTypes);
  const mainXml = new TextDecoder('utf-8', { fatal: true }).decode(mainPart);
  const expectedType = kind === 'docx'
    ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'
    : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml';
  const expectedPart = kind === 'docx' ? '/word/document.xml' : '/xl/workbook.xml';
  const expectedRoot = kind === 'docx' ? /<(?:[A-Za-z_][\w.-]*:)?document\b/ : /<(?:[A-Za-z_][\w.-]*:)?workbook\b/;
  if (!/<(?:[A-Za-z_][\w.-]*:)?Types\b/.test(typesXml) ||
      !typesXml.includes('PartName="' + expectedPart + '"') ||
      !typesXml.includes(expectedType) || !expectedRoot.test(mainXml)) throw invalid('invalid_ooxml_document');
}

function detectMime(buffer) {
  if (buffer.length >= 5 && buffer.subarray(0,5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (buffer.length >= 8 && buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 4 && buffer.readUInt32LE(0) === 0x04034b50) return 'application/zip';
  if (buffer.length > 0 && !buffer.includes(0)) {
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      if (!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) return 'text/plain';
    } catch {}
  }
  return 'application/octet-stream';
}

export function validateAttachmentContent({ bytes, filename, declaredMediaType } = {}) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 1 || bytes.length > MAX_BYTES) throw invalid('invalid_attachment_bytes');
  if (typeof filename !== 'string' || typeof declaredMediaType !== 'string') throw invalid('invalid_attachment_metadata');
  const match = filename.toLowerCase().match(/(\.[a-z0-9]{1,10})$/);
  const extension = match?.[1] || '';
  const actual = detectMime(bytes);
  if ((extension === '.docx' || extension === '.xlsx') && actual !== 'application/zip') {
    throw invalid('invalid_ooxml_zip');
  }
  let normalized = actual;

  if (actual === 'application/zip' && extension === '.docx') {
    parseOoxml(bytes, 'docx');
    normalized = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  } else if (actual === 'application/zip' && extension === '.xlsx') {
    parseOoxml(bytes, 'xlsx');
    normalized = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }

  if (normalized !== declaredMediaType || EXTENSIONS.get(extension) !== normalized ||
      !MIME_EXTENSIONS.get(normalized)?.includes(extension)) throw invalid('attachment_content_type_mismatch');
  return Object.freeze({
    mediaType: normalized,
    byteSize: bytes.length,
    sha256Hex: createHash('sha256').update(bytes).digest('hex')
  });
}

export async function collectAttachmentStream(source, { maxBytes = MAX_BYTES } = {}) {
  if (!source || typeof source[Symbol.asyncIterator] !== 'function') throw invalid('attachment_stream_required');
  const chunks = [];
  let size = 0;
  for await (const chunkValue of source) {
    const chunk = Buffer.isBuffer(chunkValue) ? chunkValue : Buffer.from(chunkValue);
    size += chunk.length;
    if (size > maxBytes) throw invalid('invalid_attachment_bytes');
    chunks.push(chunk);
  }
  if (!size) throw invalid('invalid_attachment_bytes');
  return Buffer.concat(chunks, size);
}
