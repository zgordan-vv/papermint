/**
 * Safely parses JSON from a potentially messy or truncated string.
 */
export function safeJsonParse<T = any>(input: string): T {
  let cleaned = input.trim();
  
  // 1. Try to find the JSON block. We look for the FIRST '{' and try to find its match,
  // or just the last '}' if we suspect truncation.
  let jsonString = cleaned;
  const startIdx = cleaned.indexOf('{');
  if (startIdx !== -1) {
    const endIdx = cleaned.lastIndexOf('}');
    if (endIdx > startIdx) {
      jsonString = cleaned.substring(startIdx, endIdx + 1);
    }
  }

  // 2. Pre-clean: handle unescaped newlines in strings
  const sanitized = jsonString.replace(/"([^"]*)"/g, (match, content) => {
    return '"' + content.replace(/\n/g, '\\n').replace(/\r/g, '\\r') + '"';
  });

  try {
    return JSON.parse(sanitized) as T;
  } catch (err: any) {
    console.warn(`[JSON Parse] Initial failed: ${err.message}. Attempting repair...`);
    
    // 3. Attempt repair
    try {
      const repaired = repairTruncatedJson(sanitized);
      return JSON.parse(repaired) as T;
    } catch (repairErr: any) {
      console.error(`[JSON Repair] Failed: ${repairErr.message}`);
      
      // 4. Emergency fallback: if we have "ideas" but it's broken, try to at least get what we can
      if (sanitized.includes('"ideas"')) {
         console.warn('[JSON Repair] Trying emergency ideas extraction...');
         try {
           return extractPartialIdeas(sanitized) as any;
         } catch (e) {}
      }
      
      // If all fails, throw the original error with a bit more context
      throw new Error(`JSON failed: ${err.message}. Raw head: ${sanitized.substring(0, 100)}...`);
    }
  }
}

/**
 * Specifically targets the "ideas" array and tries to extract any complete objects from it
 * if the overall JSON is too broken to repair.
 */
function extractPartialIdeas(json: string): any {
  const ideasMatch = json.match(/"ideas"\s*:\s*\[([\s\S]*)/);
  if (!ideasMatch) return { ideas: [] };
  
  const ideasContent = ideasMatch[1];
  const objects = [];
  let depth = 0;
  let start = -1;
  
  for (let i = 0; i < ideasContent.length; i++) {
    if (ideasContent[i] === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (ideasContent[i] === '}') {
      depth--;
      if (depth === 0 && start !== -1) {
        try {
          objects.push(JSON.parse(ideasContent.substring(start, i + 1)));
        } catch (e) {}
        start = -1;
      }
    }
  }
  
  return { ideas: objects };
}

function repairTruncatedJson(json: string): string {
  let repaired = json.trim();

  // Strip trailing noise until we hit a character that could be part of JSON
  while (repaired.length > 0 && !['}', ']', '"', ',', ':', 'e', 'l', 'u', 't', 'f', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].includes(repaired[repaired.length - 1].toLowerCase())) {
    repaired = repaired.slice(0, -1);
  }

  // Remove trailing comma or partial key
  repaired = repaired.replace(/,\s*$/, '').replace(/,\s*"[^"]*$/, '');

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
      if (char === '}' && stack[stack.length - 1] === '}') stack.pop();
      if (char === ']' && stack[stack.length - 1] === ']') stack.pop();
    }
  }

  if (inString) repaired += '"';
  
  // If it ends mid-key/value without a comma, it's often better to just close it
  // But if it ends with a colon, we need a value
  if (repaired.endsWith(':')) repaired += ' ""';

  while (stack.length > 0) {
    repaired += stack.pop();
  }

  return repaired;
}
