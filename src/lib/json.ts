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

  // 1. Initial cleanup: strip trailing noise that isn't part of JSON
  repaired = repaired.replace(/[^}\]"}\w\s]+$/, '');

  // 2. Aggressive Backtracking
  // If we can't parse it, keep removing the last character until we find a state
  // that can be "closed" into a valid object.
  const attemptRepair = (str: string) => {
    let current = str;
    // We try to backtrack up to 500 characters to find a valid "cut"
    for (let i = 0; i < 500 && current.length > 0; i++) {
      try {
        const candidate = closeBrackets(current);
        JSON.parse(candidate);
        return candidate;
      } catch {
        current = current.slice(0, -1).trim();
        // Skip trailing commas or colons after slicing
        current = current.replace(/[:,\s]+$/, '');
      }
    }
    return null;
  };

  const finalResult = attemptRepair(repaired);
  if (finalResult) return finalResult;

  // Fallback to the original logic if backtracking failed completely
  return closeBrackets(repaired);
}

function closeBrackets(str: string): string {
  let repaired = str.trim();
  let stack: string[] = [];
  let inString = false;
  let escaped = false;

  for (let i = 0; i < repaired.length; i++) {
    const char = repaired[i];
    if (escaped) { escaped = false; continue; }
    if (char === '\\') { escaped = true; continue; }
    if (char === '"') { inString = !inString; continue; }

    if (!inString) {
      if (char === '{') stack.push('}');
      if (char === '[') stack.push(']');
      if (char === '}') { if (stack[stack.length - 1] === '}') stack.pop(); }
      if (char === ']') { if (stack[stack.length - 1] === ']') stack.pop(); }
    }
  }

  if (inString) repaired += '"';
  
  // Clean trailing commas before closing
  repaired = repaired.replace(/,\s*$/, '');

  while (stack.length > 0) {
    repaired += stack.pop();
  }

  return repaired;
}
