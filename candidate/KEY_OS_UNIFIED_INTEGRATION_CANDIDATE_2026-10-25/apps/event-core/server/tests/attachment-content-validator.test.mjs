import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { validateAttachmentContent } from '../src/attachment-content-validator.mjs';

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zip(entries) {
  const local = [];
  const central = [];
  let offset = 0;
  for (const [name, value] of entries) {
    const nameBytes = Buffer.from(name);
    const raw = Buffer.from(value);
    const compressed = deflateRawSync(raw);
    const crc = crc32(raw);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0, 6);
    header.writeUInt16LE(8, 8);
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(compressed.length, 18);
    header.writeUInt32LE(raw.length, 22);
    header.writeUInt16LE(nameBytes.length, 26);
    local.push(header, nameBytes, compressed);

    const directory = Buffer.alloc(46);
    directory.writeUInt32LE(0x02014b50, 0);
    directory.writeUInt16LE(20, 4);
    directory.writeUInt16LE(20, 6);
    directory.writeUInt16LE(0, 8);
    directory.writeUInt16LE(8, 10);
    directory.writeUInt32LE(crc, 16);
    directory.writeUInt32LE(compressed.length, 20);
    directory.writeUInt32LE(raw.length, 24);
    directory.writeUInt16LE(nameBytes.length, 28);
    directory.writeUInt32LE(offset, 42);
    central.push(directory, nameBytes);
    offset += header.length + nameBytes.length + compressed.length;
  }
  const centralBytes = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBytes.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, centralBytes, end]);
}

const docx = () => zip([
  ['[Content_Types].xml', '<?xml version="1.0"?><Types><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
  ['word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="urn:test"><w:body/></w:document>']
]);

test('accepts PDF bytes only when declared MIME and extension agree', () => {
  const result = validateAttachmentContent({
    bytes: Buffer.from('%PDF-1.7 minimal fixture'),
    filename: 'contract.pdf',
    declaredMediaType: 'application/pdf'
  });
  assert.equal(result.mediaType, 'application/pdf');
  assert.equal(result.byteSize, Buffer.byteLength('%PDF-1.7 minimal fixture'));
  assert.match(result.sha256Hex, /^[a-f0-9]{64}$/);
});

test('rejects spoofed MIME declarations and filename extensions', () => {
  assert.throws(() => validateAttachmentContent({
    bytes: Buffer.from('%PDF-1.7 content'),
    filename: 'contract.png',
    declaredMediaType: 'image/png'
  }), /attachment_content_type_mismatch/);
  assert.throws(() => validateAttachmentContent({
    bytes: Buffer.from('plain text'),
    filename: 'contract.pdf',
    declaredMediaType: 'application/pdf'
  }), /attachment_content_type_mismatch/);
});

test('accepts a structurally valid DOCX package with required OOXML parts', () => {
  const result = validateAttachmentContent({
    bytes: docx(),
    filename: 'contract.docx',
    declaredMediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
  assert.equal(result.mediaType, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
});

test('rejects arbitrary ZIP files and malformed OOXML packages', () => {
  const arbitrary = zip([['readme.txt', 'not a word document']]);
  assert.throws(() => validateAttachmentContent({
    bytes: arbitrary,
    filename: 'contract.docx',
    declaredMediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }), /invalid_ooxml_zip/);
  const malformed = Buffer.from(docx());
  malformed[0] = 0;
  assert.throws(() => validateAttachmentContent({
    bytes: malformed,
    filename: 'contract.docx',
    declaredMediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }), /invalid_ooxml_zip/);
});

test('rejects traversal ZIP entries', () => {
  // A central-directory filename containing a parent traversal is rejected.
  const source = zip([
    ['[Content_Types].xml', '<?xml version="1.0"?><Types><Override ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ['../word/document.xml', '<?xml version="1.0"?><w:document/>']
  ]);
  assert.throws(() => validateAttachmentContent({
    bytes: source,
    filename: 'contract.docx',
    declaredMediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }), /invalid_ooxml_zip/);
});


test('accepts a structurally valid XLSX package with required OOXML parts', () => {
  const bytes = zip([
    ['[Content_Types].xml', '<?xml version="1.0"?><Types><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>'],
    ['xl/workbook.xml', '<?xml version="1.0"?><workbook xmlns="urn:test"><sheets/></workbook>']
  ]);
  const result = validateAttachmentContent({
    bytes,
    filename: 'budget.xlsx',
    declaredMediaType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  assert.equal(result.mediaType, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
});

test('rejects OOXML packages with overlapping local entries or Unix symlink entries', () => {
  const overlapping = Buffer.from(docx());
  const eocd = overlapping.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const centralOffset = overlapping.readUInt32LE(eocd + 16);
  const firstNameLength = overlapping.readUInt16LE(centralOffset + 28);
  const firstExtraLength = overlapping.readUInt16LE(centralOffset + 30);
  const firstCommentLength = overlapping.readUInt16LE(centralOffset + 32);
  const secondEntry = centralOffset + 46 + firstNameLength + firstExtraLength + firstCommentLength;
  overlapping.writeUInt32LE(overlapping.readUInt32LE(centralOffset + 42), secondEntry + 42);
  assert.throws(() => validateAttachmentContent({
    bytes: overlapping,
    filename: 'contract.docx',
    declaredMediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }), /invalid_ooxml_zip/);

  const symlink = Buffer.from(docx());
  const symlinkEocd = symlink.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const symlinkCentral = symlink.readUInt32LE(symlinkEocd + 16);
  symlink.writeUInt16LE(0x0314, symlinkCentral + 4);
  symlink.writeUInt32LE(0xa0000000, symlinkCentral + 38);
  assert.throws(() => validateAttachmentContent({
    bytes: symlink,
    filename: 'contract.docx',
    declaredMediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }), /invalid_ooxml_zip/);
});

test('rejects OOXML local-header CRC or size metadata that disagrees with the central directory', () => {
  const bytes = Buffer.from(docx());
  bytes.writeUInt32LE(0, 14);
  assert.throws(() => validateAttachmentContent({
    bytes,
    filename: 'contract.docx',
    declaredMediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }), /invalid_ooxml_zip/);
});
