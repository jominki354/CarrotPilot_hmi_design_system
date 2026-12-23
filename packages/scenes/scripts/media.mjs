/* 영상과 사진에서 화면과 상관없는 부가 정보를 지운다. */

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'dinf']);
const METADATA = new Set(['udta', 'meta', 'uuid']);
/** 만든 시각·고친 시각이 들어가는 상자 */
const TIMED = new Set(['mvhd', 'tkhd', 'mdhd']);

/** mp4 상자를 차례로 방문한다. */
export function* mp4Boxes(buffer, start = 0, end = buffer.length) {
  let offset = start;
  while (offset + 8 <= end) {
    let size = buffer.readUInt32BE(offset);
    let header = 8;
    if (size === 1) {
      size = Number(buffer.readBigUInt64BE(offset + 8));
      header = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    if (size < header || offset + size > end) throw new Error('mp4 구조를 읽을 수 없습니다');
    const type = buffer.toString('latin1', offset + 4, offset + 8);
    yield { type, offset, header, size };
    if (CONTAINERS.has(type)) yield* mp4Boxes(buffer, offset + header, offset + size);
    offset += size;
  }
}

/** 영상 안에 남은 부가 정보 목록. 비어 있어야 한다. */
export function findVideoMetadata(buffer) {
  const found = [];
  for (const { type, offset, header, size } of mp4Boxes(buffer)) {
    if (METADATA.has(type)) found.push(type);
    if (TIMED.has(type)) {
      const long = buffer[offset + header] === 1;
      const times = buffer.subarray(offset + header + 4, offset + header + (long ? 20 : 12));
      if (times.some(Boolean)) found.push(`${type} time`);
    }
    if (type === 'free' && buffer.subarray(offset + header, offset + size).some(Boolean)) found.push('free data');
    if (type === 'mdat') found.push(...findUserData(buffer, offset + header, offset + size));
  }
  return found;
}

/** H.264 SEI 안의 사용자 데이터(인코더 설정, 기기 정보가 들어갈 수 있는 자리) */
function findUserData(buffer, start, end) {
  const found = new Set();
  let offset = start;
  while (offset + 5 <= end) {
    const size = buffer.readUInt32BE(offset);
    if (size === 0 || offset + 4 + size > end) break;
    const isSei = (buffer[offset + 4] & 0x1f) === 6;
    const payloadType = buffer[offset + 5];
    if (isSei && (payloadType === 4 || payloadType === 5)) found.add(`sei ${payloadType}`);
    offset += 4 + size;
  }
  return found;
}

/** 부가 정보 상자를 같은 크기의 빈 상자로 바꾼다. 크기가 그대로라 영상 자료의 위치가 바뀌지 않는다. */
export function stripVideo(source) {
  const buffer = Buffer.from(source);
  for (const { type, offset, header, size } of mp4Boxes(source)) {
    if (METADATA.has(type) || type === 'free') {
      buffer.write('free', offset + 4, 'latin1');
      buffer.fill(0, offset + header, offset + size);
    }
    if (TIMED.has(type)) {
      const long = source[offset + header] === 1;
      buffer.fill(0, offset + header + 4, offset + header + (long ? 20 : 12));
    }
  }
  return buffer;
}

/** JPEG 의 앞쪽 구간(그림 자료가 시작되기 전) */
function* jpegSegments(buffer) {
  let offset = 2;
  while (offset + 4 <= buffer.length && buffer[offset] === 0xff) {
    const marker = buffer[offset + 1];
    const size = buffer.readUInt16BE(offset + 2) + 2;
    yield { marker, offset, size };
    if (marker === 0xda) return;
    offset += size;
  }
}

/** 설명(COM)과 카메라 정보(APP1~APP15) */
const isPhotoMetadata = (marker) => marker === 0xfe || (marker >= 0xe1 && marker <= 0xef);

export function findPhotoMetadata(buffer) {
  return [...jpegSegments(buffer)]
    .filter(({ marker }) => isPhotoMetadata(marker))
    .map(({ marker }) => `jpeg ${marker.toString(16)}`);
}

export function stripPhoto(buffer) {
  const parts = [buffer.subarray(0, 2)];
  for (const { marker, offset, size } of jpegSegments(buffer)) {
    if (marker === 0xda) parts.push(buffer.subarray(offset));
    else if (!isPhotoMetadata(marker)) parts.push(buffer.subarray(offset, offset + size));
  }
  return Buffer.concat(parts);
}
