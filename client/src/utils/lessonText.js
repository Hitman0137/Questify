export function parseInlineSegments(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return []
  }

  const segments = []
  let index = 0

  while (index < text.length) {
    const openTick = text.indexOf('`', index)
    if (openTick === -1) {
      segments.push({ type: 'text', text: text.slice(index) })
      break
    }

    const closeTick = text.indexOf('`', openTick + 1)
    if (closeTick === -1) {
      segments.push({ type: 'text', text: text.slice(index) })
      break
    }

    if (openTick > index) {
      segments.push({ type: 'text', text: text.slice(index, openTick) })
    }

    const codeText = text.slice(openTick + 1, closeTick)
    if (codeText.length > 0) {
      segments.push({ type: 'code', text: codeText })
    } else {
      segments.push({ type: 'text', text: '``' })
    }

    index = closeTick + 1
  }

  return segments
}

export function parseLessonBody(body) {
  if (typeof body !== 'string') {
    return []
  }

  const trimmed = body.trim()
  if (trimmed.length === 0) {
    return []
  }

  const lines = body.replace(/\r\n/g, '\n').split('\n')
  const blocks = []

  let i = 0
  while (i < lines.length) {
    const line = lines[i]

    if (line.trim().length === 0) {
      i += 1
      continue
    }

    if (line.trimStart().startsWith('```')) {
      const language = line.trimStart().slice(3).trim() || 'js'
      const codeLines = []
      i += 1
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      if (i < lines.length && lines[i].trimStart().startsWith('```')) {
        i += 1
      }
      blocks.push({
        type: 'code',
        language,
        code: codeLines.join('\n'),
      })
      continue
    }

    if (line.startsWith('- ')) {
      const items = []
      while (i < lines.length && lines[i].startsWith('- ')) {
        items.push(parseInlineSegments(lines[i].slice(2).trim()))
        i += 1
      }
      blocks.push({ type: 'list', items })
      continue
    }

    const paragraphLines = []
    while (
      i < lines.length &&
      lines[i].trim().length > 0 &&
      !lines[i].trimStart().startsWith('```') &&
      !lines[i].startsWith('- ')
    ) {
      paragraphLines.push(lines[i].trim())
      i += 1
    }
    blocks.push({
      type: 'paragraph',
      segments: parseInlineSegments(paragraphLines.join(' ')),
    })
  }

  return blocks
}
