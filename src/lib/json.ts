/**
 * Safely parses JSON from a potentially messy or truncated string.
 */
export function safeJsonParse<T = any>(input: string): T {
  let cleaned = input.trim();
  
  // 1. Try to extract the JSON block if it's wrapped in markdown code blocks
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    cleaned = jsonMatch[0];
  }

  try {
    return JSON.parse(cleaned) as T;
  } catch (err: any) {
    // 2. If it fails, it might be truncated. Try to repair common truncation issues.
    console.warn('JSON parse failed, attempting repair...', err.message);
    
    try {
      const repaired = repairTruncatedJson(cleaned);
      return JSON.parse(repaired) as T;
    } catch (repairErr) {
      console.error('JSON repair also failed:', cleaned);
      throw err; // Throw the original error
    }
  }
}

/**
 * Very basic attempt to close open strings, arrays, and objects in truncated JSON.
 */
function repairTruncatedJson(json: string): string {
  let repaired = json;

  // If it ends with a comma, remove it
  repaired = repaired.trim().replace(/,$/, '');

  // Track open structures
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
      if (char === '}') stack.pop();
      if (char === ']') stack.pop();
    }
  }

  // If we're inside a string, close it
  if (inString) {
    repaired += '"';
  }

  // Close all open braces/brackets in reverse order
  while (stack.length > 0) {
    const closingChar = stack.pop();
    repaired += closingChar;
  }

  return repaired;
}
