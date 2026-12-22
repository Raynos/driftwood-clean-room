// Where everything stands, to a file: the way to see what a change to the land moved.
//
//   npx tsx tools/land/where.ts before.tsv      (then change the world)
//   npx tsx tools/land/where.ts after.tsv && diff before.tsv after.tsv
//
// An empty diff proves a refactor moved nothing. After growing an island, the diff is the list of what moved.
import { writeFileSync } from 'node:fs';
import { everything } from './everything';

const out = await everything();
writeFileSync(process.argv[2] ?? 'where.tsv', out.join('\n') + '\n');
console.log(`${out.length} things`);
