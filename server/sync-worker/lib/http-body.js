// HTTP 응답 조각(Buffer)을 모두 모은 뒤 한 번에 UTF-8로 변환.
// 조각마다 문자열로 이어 붙이면(data += chunk) 3바이트 한글이 조각 경계에서 잘려 '�'로 깨진다.
function decodeBody(chunks) {
  return Buffer.concat(chunks).toString('utf8')
}

module.exports = { decodeBody }
