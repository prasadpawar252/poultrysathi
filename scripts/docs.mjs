// Rebuilds the documents that come from the code:  node scripts/docs.mjs   (OpenAPI needs a running API with API_DOCS=true)
import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync('apps/api/prisma/schema.prisma', 'utf8'); const models = new Map([...src.matchAll(/^model (\w+) \{\n([\s\S]*?)^\}/gm)].map((m) => [m[1], m[2]]));
const enums = new Set([...src.matchAll(/^enum (\w+)/gm)].map((m) => m[1]));
const groups = {
  'Accounts and safety': 'Tenant User Session PasswordReset BusinessUnit Membership AuditLog IdempotencyKey Attachment',
  'Farms and sheds': 'Farm Shed Equipment CareLog ShedReading WeatherObservation AlertThreshold',
  'Birds and daily records': 'PoultryCategory Breed BreedTarget Batch BirdMovement DailyRecord WeightSample EggCollection',
  'People, pay and tasks': 'Employee Shift ShiftAssignment Attendance LeaveRequest Holiday EmployeeAdvance Payslip TrainingRecord Task ReminderRule',
  'Stock and buying': 'Supplier Product StockLocation StockLot StockBalance StockMovement PurchaseOrder PurchaseOrderLine GoodsReceipt GoodsReceiptLine TemperatureLog',
  Health: 'HealthProgrammeItem HealthAdministration HealthObservation',
  Hatchery: 'Hatchery HatcheryMachine EggLot EggMovement IncubationBatch IncubationEgg IncubationReading Candling HatcherTransfer HatchResult ChickBatch',
  'Selling, delivery and money': 'Customer Vehicle Sale Delivery DeliveryEvent ProofOfDelivery Payment LedgerEntry',
  'Messages, advisor and guides': 'Notification NotificationDelivery PushSubscription AiConversation AiMessage AiRecommendation SopDocument SopCompletion',
};
const seen = new Set(); let out = '# Entity relationship diagrams\n\nGenerated from `apps/api/prisma/schema.prisma` by `node scripts/docs.mjs`. Every table except accounts also belongs to a Tenant (one business); those lines are left out so the drawings stay readable.\n';
for (const [title, list] of Object.entries(groups)) {
  const names = list.split(' '); let body = '', lines = new Set();
  for (const n of names) {
    const text = models.get(n); if (!text) throw new Error(`No model ${n}`); seen.add(n); const cols = [];
    for (const l of text.split('\n')) {
      const m = l.match(/^\s+(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)$/); if (!m || m[1].startsWith('@@')) continue; const [, f, type, many, opt, rest] = m;
      if (models.has(type)) { if (!many && rest.includes('@relation') && type !== 'Tenant') lines.add(`  ${type} ${opt ? '|o' : '||'}--o{ ${n} : "${f}"`); continue; }
      if (many || ['tenantId', 'createdAt', 'updatedAt', 'version', 'createdById', 'updatedById', 'clientId', 'deletedAt'].includes(f)) continue;
      cols.push(`    ${enums.has(type) ? 'enum' : type} ${f}${rest.includes('@id') ? ' PK' : f.endsWith('Id') ? ' FK' : ''}`);
    }
    body += `  ${n} {\n${cols.join('\n')}\n  }\n`;
  }
  out += `\n## ${title}\n\n\`\`\`mermaid\nerDiagram\n${[...lines].join('\n')}\n${body}\`\`\`\n`;
}
const missing = [...models.keys()].filter((m) => !seen.has(m)); if (missing.length) throw new Error(`Add to a group: ${missing}`);
writeFileSync('docs/er-diagram.md', out);
const spec = await fetch(`${process.env.API ?? 'http://localhost:4000'}/api/docs.json`).then((r) => r.json()).catch(() => null);
if (spec) {
  writeFileSync('docs/openapi.json', JSON.stringify(spec));
  const by = {}; for (const [p, ms] of Object.entries(spec.paths)) for (const [m, o] of Object.entries(ms)) (by[o.tags?.[0] ?? 'Other'] ??= []).push(`| ${m.toUpperCase()} | \`${p}\` |`);
  writeFileSync('docs/api.md', `# API\n\nThe full description, with request fields, is in [openapi.json](openapi.json). With \`API_DOCS=true\` the API serves it as a page at \`/api/docs\`.\n\n- Sign in with \`POST /api/v1/auth/login\` and send \`Authorization: Bearer <accessToken>\`. The refresh token stays in an http-only cookie.\n- Errors are \`{ code, message, details, requestId }\`. Codes are stable; the app translates them.\n- Send \`X-Client-Id: <uuid>\` with every POST. Repeating the same id returns the first result and never saves twice.\n- Edits send the \`version\` that was read. A newer version answers 409 with the current record.\n- Dates are \`YYYY-MM-DD\` in the business time zone. Weights are kg unless the name ends in \`G\`. Money is in rupees.\n- \`/api/v1/r/:key\` lists, creates and edits simple registers (farms, sheds, products, customers and others) with the same rules for permission, business separation and audit.\n${Object.entries(by).map(([t, r]) => `\n## ${t}\n\n| Method | Path |\n|---|---|\n${r.join('\n')}\n`).join('')}`);
} else console.log('API not running: openapi.json and api.md not rebuilt');
console.log(`${models.size} tables`);
