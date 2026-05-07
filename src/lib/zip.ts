function buildCrc32Table() {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
}

const CRC32_TABLE = buildCrc32Table();

function crc32(data: Uint8Array) {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    const index = (crc ^ data[i]) & 0xff;
    crc = (crc >>> 8) ^ CRC32_TABLE[index];
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16LE(target: Uint8Array, offset: number, value: number) {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
}

function writeUint32LE(target: Uint8Array, offset: number, value: number) {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
}

export function createZipBase64FromTextFiles(files: Array<{ name: string; content: string }>) {
  const encoder = new TextEncoder();
  const prepared = files.map((file) => {
    const fileNameBytes = encoder.encode(file.name);
    const contentBytes = encoder.encode(file.content);
    return {
      fileNameBytes,
      contentBytes,
      crc: crc32(contentBytes),
      size: contentBytes.length,
    };
  });

  let localPartSize = 0;
  for (const file of prepared) {
    localPartSize += 30 + file.fileNameBytes.length + file.size;
  }

  let centralPartSize = 0;
  for (const file of prepared) {
    centralPartSize += 46 + file.fileNameBytes.length;
  }

  const totalSize = localPartSize + centralPartSize + 22;
  const output = new Uint8Array(totalSize);

  let offset = 0;
  let localOffset = 0;
  const centralEntries: Array<{ fileNameBytes: Uint8Array; crc: number; size: number; localHeaderOffset: number }> = [];

  for (const file of prepared) {
    const headerOffset = offset;
    writeUint32LE(output, offset, 0x04034b50); // local file header signature
    writeUint16LE(output, offset + 4, 20); // version needed
    writeUint16LE(output, offset + 6, 0); // flags
    writeUint16LE(output, offset + 8, 0); // compression (store)
    writeUint16LE(output, offset + 10, 0); // mod time
    writeUint16LE(output, offset + 12, 0); // mod date
    writeUint32LE(output, offset + 14, file.crc);
    writeUint32LE(output, offset + 18, file.size);
    writeUint32LE(output, offset + 22, file.size);
    writeUint16LE(output, offset + 26, file.fileNameBytes.length);
    writeUint16LE(output, offset + 28, 0); // extra length
    offset += 30;
    output.set(file.fileNameBytes, offset);
    offset += file.fileNameBytes.length;
    output.set(file.contentBytes, offset);
    offset += file.size;

    centralEntries.push({
      fileNameBytes: file.fileNameBytes,
      crc: file.crc,
      size: file.size,
      localHeaderOffset: localOffset,
    });
    localOffset = offset;
    const _unused = headerOffset;
    void _unused;
  }

  const centralStart = offset;
  for (const entry of centralEntries) {
    writeUint32LE(output, offset, 0x02014b50); // central header signature
    writeUint16LE(output, offset + 4, 20); // version made by
    writeUint16LE(output, offset + 6, 20); // version needed
    writeUint16LE(output, offset + 8, 0); // flags
    writeUint16LE(output, offset + 10, 0); // compression
    writeUint16LE(output, offset + 12, 0); // mod time
    writeUint16LE(output, offset + 14, 0); // mod date
    writeUint32LE(output, offset + 16, entry.crc);
    writeUint32LE(output, offset + 20, entry.size);
    writeUint32LE(output, offset + 24, entry.size);
    writeUint16LE(output, offset + 28, entry.fileNameBytes.length);
    writeUint16LE(output, offset + 30, 0); // extra len
    writeUint16LE(output, offset + 32, 0); // comment len
    writeUint16LE(output, offset + 34, 0); // disk number
    writeUint16LE(output, offset + 36, 0); // internal attrs
    writeUint32LE(output, offset + 38, 0); // external attrs
    writeUint32LE(output, offset + 42, entry.localHeaderOffset);
    offset += 46;
    output.set(entry.fileNameBytes, offset);
    offset += entry.fileNameBytes.length;
  }

  const centralSize = offset - centralStart;
  writeUint32LE(output, offset, 0x06054b50); // end of central dir signature
  writeUint16LE(output, offset + 4, 0); // disk number
  writeUint16LE(output, offset + 6, 0); // central dir start disk
  writeUint16LE(output, offset + 8, centralEntries.length);
  writeUint16LE(output, offset + 10, centralEntries.length);
  writeUint32LE(output, offset + 12, centralSize);
  writeUint32LE(output, offset + 16, centralStart);
  writeUint16LE(output, offset + 20, 0); // comment length

  return Buffer.from(output).toString("base64");
}
