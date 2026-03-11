import fs from 'fs';
import path from 'path';

const files1 = [
    'src/lib/utils.ts',
    'src/services/mood.service.ts',
    'src/services/challenges.service.ts',
    'src/services/auth.service.ts',
    'src/services/ai.service.ts',
    'src/hooks/useMood.ts',
    'src/hooks/useChallenges.ts',
    'src/hooks/useAI.ts',
    'src/hooks/useAuth.ts',
    'src/store/auth.store.ts',
    'src/app/(app)/layout.tsx',
    'src/app/(app)/dashboard/page.tsx',
];

const files2 = [
    'src/app/(app)/mood/page.tsx',
    'src/app/(app)/challenges/page.tsx',
    'src/app/(app)/ai/page.tsx',
    'src/app/(app)/questions/page.tsx',
    'src/app/(app)/profile/page.tsx',
    'src/app/api/ai/conflict/route.ts',
    'src/app/api/ai/advice/route.ts',
    'src/app/api/ai/question/route.ts',
    'src/middleware.ts',
    'src/types/challenge.types.ts',
    'src/types/mood.types.ts',
    'src/types/ai.types.ts',
    'src/types/auth.types.ts',
];

const readf = (p) => {
    const fullPath = path.join(process.cwd(), p);
    try {
        const ext = path.extname(p).slice(1) || 'ts';
        return `\n\n## FILE: ${p}\n\`\`\`${ext}\n${fs.readFileSync(fullPath, 'utf-8')}\n\`\`\`\n`;
    } catch (e) {
        return `\n\n## FILE: ${p}\n**NOT FOUND OR ERROR:** ${e.message}\n`;
    }
};

let part1 = '# System Audit Part 1\n';
for (const f of files1) part1 += readf(f);
fs.writeFileSync('full_system_audit_part1.md', part1);

let part2 = '# System Audit Part 2\n';
for (const f of files2) part2 += readf(f);
fs.writeFileSync('full_system_audit_part2.md', part2);

let envOutput = 'Not found';
try {
    const envRaw = fs.readFileSync(path.join(process.cwd(), '.env.local'), 'utf-8');
    envOutput = envRaw.split('\n').map(line => {
        if (!line.includes('=')) return line;
        const [key, ...rest] = line.split('=');
        const val = rest.join('=');
        if (val.length <= 8) return `${key}=********`;
        return `${key}=${val.substring(0, 8)}********`;
    }).join('\n');
} catch (e) {
    envOutput = e.message;
}

let nextConfigOutput = readf('next.config.ts') || readf('next.config.js');
let pkgJson = readf('package.json');

let dbAudit = 'Not found';
try { dbAudit = fs.readFileSync(path.join(process.cwd(), 'db_audit.txt'), 'utf-8'); } catch (e) { }

let apiAudit = 'Not found';
try { apiAudit = fs.readFileSync(path.join(process.cwd(), 'api_audit.txt'), 'utf-8'); } catch (e) { }

let tscAudit = 'No output/Error';
try { tscAudit = fs.readFileSync(path.join(process.cwd(), 'tsc_audit.txt'), 'utf-8'); } catch (e) { }

let part3 = `# System Audit Part 3

## Environment & Config
### .env.local (Masked)
\`\`\`env
${envOutput}
\`\`\`

${pkgJson}
${nextConfigOutput}

## TSC Check Output
\`\`\`
${tscAudit}
\`\`\`

## Database State
\`\`\`
${dbAudit}
\`\`\`

## API Tests
\`\`\`
${apiAudit}
\`\`\`
`;

fs.writeFileSync('full_system_audit_part3.md', part3);
