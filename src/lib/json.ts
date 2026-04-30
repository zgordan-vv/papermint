/**
 * Safely parses JSON from a potentially messy or truncated string.
 */
export function safeJsonParse<T = any>(input: string): T {
  let cleaned = input.trim();
  
  // 1. Try to extract the JSON block if it's wrapped in markdown code blocks or has extra text
  // We look for the FIRST '{' and the LAST '}'
  const startIdx = cleaned.indexOf('{');
  const endIdx = cleaned.lastIndexOf('}');
  
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    cleaned = cleaned.substring(startIdx, endIdx + 1);
  }

  // 2. Handle unescaped newlines in strings which are common in LLM outputs
  // This regex looks for newlines inside double quotes and replaces them with \n
  // It's a bit naive but handles the most common case.
  const sanitized = cleaned.replace(/"([^"]*)"/g, (match, content) => {
    return '"' + content.replace(/\n/g, '\\n').replace(/\r/g, '\\r') + '"';
  });

  try {
    return JSON.parse(sanitized) as T;
  } catch (err: any) {
    console.warn('JSON parse failed, attempting repair...', err.message);
    
    try {
      const repaired = repairTruncatedJson(sanitized);
      return JSON.parse(repaired) as T;
    } catch (repairErr: any) {
      console.error('JSON repair also failed:', repairErr.message);
      // Last resort: try the original cleaned string with repair
      try {
        const repairedOriginal = repairTruncatedJson(cleaned);
        return JSON.parse(repairedOriginal) as T;
      } catch (finalErr) {
        throw err; // Throw the original error if all else fails
      }
    }
  }
}

/**
 * Very basic attempt to close open strings, arrays, and objects in truncated JSON.
 */
function repairTruncatedJson(json: string): string {
  let repaired = json.trim();

  // 1. Remove trailing noise: if it doesn't end with a "closing-like" character, 
  // try to backtrack to the last meaningful position.
  // This helps when it's cut off mid-key like: "ideas": [{"conc
  const lastBrace = repaired.lastIndexOf('}');
  const lastBracket = repaired.lastIndexOf(']');
  const lastQuote = repaired.lastIndexOf('"');
  const lastComma = repaired.lastIndexOf(',');
  
  // If we're really messy at the end, try to strip back to the last valid separator
  const lastValidIndex = Math.max(lastBrace, lastBracket, lastQuote, lastComma);
  if (lastValidIndex > 0 && lastValidIndex < repaired.length - 1) {
    // If the trailing part looks like a partial key or value (no closing char)
    const trailing = repaired.substring(lastValidIndex + 1);
    if (!/^[}\]\s]*$/.test(trailing)) {
      repaired = repaired.substring(0, lastValidIndex + 1);
    }
  }

  // 2. Remove trailing comma
  repaired = repaired.trim().replace(/,$/, '');

  // 3. Track open structures
  let stack: string[] = [];
  let inString = false;
  let escaped = false;

  for (let i = 0; i < repaired.length; i++) {
    const char = repaired[i];
    
    if (escaped) {
      escaped = false;
      continue;
    }

    if (char === '\\') {
      escaped = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (!inString) {
      if (char === '{') stack.push('}');
      if (char === '[') stack.push(']');
      if (char === '}') {
        if (stack[stack.length - 1] === '}') stack.pop();
      }
      if (char === ']') {
        if (stack[stack.length - 1] === ']') stack.pop();
      }
    }
  }

  // 4. Close all open structures
  if (inString) {
    repaired += '"';
  }

  // If the last character is a colon, we need to add a placeholder value
  if (repaired.trim().endsWith(':')) {
    repaired += ' ""';
  }

  while (stack.length > 0) {
    const closingChar = stack.pop();
    repaired += closingChar;
  }

  return repaired;
}
