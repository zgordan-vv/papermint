// /tmp/test-enrich.ts
import { processPapersQueue } from '../src/lib/enrichment/pipeline';

async function test() {
  console.log('Testing DeepSeek enrichment (2 items test-batch)...');
  try {
    await processPapersQueue(2); // Just 2 to verify
    console.log('Test batch complete!');
  } catch (err) {
    console.error('Test failed:', err);
  }
}

test();
