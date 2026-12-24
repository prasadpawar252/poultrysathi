# Administration guide

## Users and roles
**Settings → Users.** A person can have different roles on different farms. *All farms* gives the role for the whole business.

| Role | Can do |
|---|---|
| Business owner | Everything, including users and settings |
| Farm owner | Everything on their farms, except users and settings |
| Farm manager | Birds, workers, tasks, stock, purchases, health and deliveries. No salary or profit. |
| Shed supervisor | Daily records, attendance and tasks |
| Farm employee | Daily records, own tasks, own attendance and salary, report sick birds |
| Hatchery manager, hatchery employee | Hatchery work; the manager also tasks, attendance and deliveries |
| Veterinarian | Approves health programmes and releases stock held back after a cold-chain problem. **Only this role can.** |
| Accountant | Money, salary and reports |
| Feed store or inventory manager | Stock and purchases |
| Delivery manager, driver | Deliveries; a driver sees only assigned ones |
| Auditor | Reads everything, changes nothing |

- A business always keeps at least one active owner.
- To stop someone's access, switch the user off. They lose access at once, on every phone, and their past records stay.
- Connect a login to a worker under **Workers → the worker → Login for this worker**. They can then mark their own arrival and see their own salary.

## First settings
1. **Settings → Business:** name, GST number, currency, time zone, invoice prefix, overtime rule, and the largest share of salary that may be recovered for an advance. Check pay rules against the labour law of your state.
2. **Settings → Lists:** breeds, breed targets with their source, alert limits for sheds, and health programmes. PoultrySaathi ships none of these numbers. A health programme makes tasks only after a veterinarian approves it.
3. **Feed and stock:** add products and storage places, then the opening stock.

## Corrections and history
Records of birds, eggs, stock and money are never overwritten. A correction adds an opposite entry and asks for a reason. **Settings → Change history** shows who changed what. Approved salary closes attendance for that month.

## Cold chain
Log the refrigerator temperature under **Feed and stock → Fridge temperature**. A reading outside the limits holds every vaccine lot in that place. A veterinarian checks the maker's advice, then releases or rejects it with a note.

## Messages
Each user chooses channels in **Settings**. The delivery status shows *sent*, *failed* or *skipped*. Failed messages are tried again with growing pauses. The same reminder is not sent twice.

## Platform administrator
Sees the list of businesses and their size, never their records. There is no screen to give this right; the database owner runs:
```sql
update "User" set "isSuperAdmin" = true where phone = '…';
```

## Common problems
| Problem | What to do |
|---|---|
| "Account locked" | 8 wrong passwords lock the account for 15 minutes. Wait, or use *Forgot password*. |
| A phone shows *Sync failed* | Open **Saved records**, read the reason, correct the entry and send again. Never clear the browser first. |
| *Two records differ* | Two people filled the same day. Compare and choose. The choice is audited. |
| Weather missing | The farm needs its location. |
| Speaking does not work | Use Chrome or Edge with internet and allow the microphone. Writing always works. |
| A server error with a request number | Search the logs for that `requestId`. |
