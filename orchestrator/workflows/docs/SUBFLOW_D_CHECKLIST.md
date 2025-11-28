# Sub-flujo D - Implementation Checklist

## Pre-Deployment Configuration

### 1. Environment Variables Setup ✓
- [ ] Go to n8n Settings → Variables
- [ ] Add `SUPABASE_URL` = `https://your-project.supabase.co`
- [ ] Add `SUPABASE_ANON_KEY` = your anon key
- [ ] Add `GITHUB_TOKEN` = your personal access token
- [ ] Verify variables appear in n8n dashboard

### 2. File Imports ✓
- [ ] Download `wf_followup_subflow_D.json`
- [ ] Import into n8n: Dashboard → Import from file
- [ ] Verify "wf_followup_subflow_d" appears in Workflows list
- [ ] Check main `wf_followup.json` is updated with Sub-flujo D node

### 3. Database Schema Verification ✓
- [ ] Verify `reservations` table exists in Supabase
  - Required columns: id, status, created_at, event_at, customer_id
- [ ] Verify `payments` table exists
  - Required columns: id, reservation_id, created_at
- [ ] Verify `reservation_logs` table exists
  - Required columns: reservation_id, type, payload, result, created_at
- [ ] Check table RLS (Row Level Security) policies allow SELECT/INSERT operations

### 4. Configuration Customization ✓
- [ ] Edit `D0_CheckDailyReconciliationSchedule` function
  - Set `executionHour` to your desired UTC hour (0-23)
  - Example: 15 for 3 PM UTC, 2 for 2 AM UTC
- [ ] Optional: Edit `D8_CalcArchiveThreshold`
  - Change `archiveThreshold = 90` if needed
- [ ] Optional: Edit `D1_SplitBatch_Reconciliation`
  - Change `batchSize = 50` if hitting rate limits

### 5. Integration Verification ✓
- [ ] Confirm parent workflow `wf_followup.json` is updated
- [ ] Check Schedule Trigger connects to all 4 sub-flows (A, B, C, D)
- [ ] Verify D0_IfReconciliationScheduled creates two branches:
  - TRUE: Reconciliation path
  - FALSE: Archive path

---

## Testing Phase (Manual)

### Test 1: Scheduled Execution Skip ✓
**Objective**: Verify reconciliation doesn't run outside scheduled hour

**Steps**:
1. Current time should NOT be your configured execution hour
2. Set `forceExecution = false` in D0 function
3. Run Sub-flujo D (Test → Execute)
4. Expected: D1_HTTP_GetReservationsForReconciliation NOT called
5. Verify: Workflow completes with only archive operations

**Success Criteria**:
- ✓ D1_SplitBatch_Reconciliation shows no outputs
- ✓ D8_ArchiveOldReservations executes normally

---

### Test 2: Manual Reconciliation (Force Mode) ✓
**Objective**: Verify reconciliation executes when forced

**Steps**:
1. Create test data in Supabase:
   - Insert reservation with `status='awaiting_payment'` and `created_at` = now
   - Do NOT insert matching payment record
2. Edit D0 function: Set `forceExecution = true`
3. Run Sub-flujo D
4. Expected: Reconciliation path executes, detects discrepancy

**Verification Checklist**:
- [ ] D1_HTTP_GetReservationsForReconciliation returns test reservation
- [ ] D1_SplitBatch_Reconciliation processes the batch
- [ ] D2_HTTP_CheckPaymentProof returns empty (no payment found)
- [ ] D3_AnalyzeDiscrepancy: `hasDiscrepancy = true`
- [ ] D4_InsertReconciliationLog: Check Supabase for new log entry
- [ ] D4_IfDiscrepancyFound: Routes to D5 (TRUE branch)
- [ ] D5_CreateDiscrepancyTask_GitHub: Check GitHub for new issue
  - Title should contain your test reservation ID
  - Labels should include "reconciliation" and "warning"

**Success Criteria**:
- ✓ `reservation_logs` table has entry with `type='reconciliation_check'`
- ✓ GitHub issue created with correct title and labels
- ✓ Issue body contains reservation ID and status

---

### Test 3: Critical Discrepancy (Completed Without Payment) ✓
**Objective**: Verify critical severity for completed events without payment

**Steps**:
1. Create test data:
   - Insert reservation with `status='completed'` and `event_at` = 2 days ago
   - Do NOT insert payment record
2. Keep `forceExecution = true`
3. Run Sub-flujo D
4. Expected: Critical severity discrepancy

**Verification**:
- [ ] D4_InsertReconciliationLog shows `discrepancy_severity='critical'`
- [ ] GitHub issue created with label `critical` (red priority)
- [ ] Issue body shows "Severidad: critical"

**Success Criteria**:
- ✓ GitHub issue labeled with "critical" (not just "warning")
- ✓ Audit log records severity level correctly

---

### Test 4: Successful Payment Verification (No Discrepancy) ✓
**Objective**: Verify no issue created when payment exists

**Steps**:
1. Create test data:
   - Insert reservation with `status='awaiting_payment'`
   - Insert matching payment record with same `reservation_id`
2. Keep `forceExecution = true`
3. Run Sub-flujo D
4. Expected: No discrepancy, no GitHub issue

**Verification**:
- [ ] D2_HTTP_CheckPaymentProof returns payment record
- [ ] D3_AnalyzeDiscrepancy: `hasDiscrepancy = false`
- [ ] D4_IfDiscrepancyFound: Routes to FALSE branch (skip D5)
- [ ] No GitHub issue created for this reservation
- [ ] Audit log still created with `has_discrepancy=false`

**Success Criteria**:
- ✓ No new GitHub issue
- ✓ Audit log entry shows `has_discrepancy: false`

---

### Test 5: Archive Operation ✓
**Objective**: Verify old reservations are automatically archived

**Steps**:
1. Create test data:
   - Insert completed reservation with `completed_at` = 100 days ago
2. Run Sub-flujo D (can be in any time, archival always runs)
3. Expected: Reservation marked as archived

**Verification**:
- [ ] Query Supabase: `SELECT * FROM reservations WHERE archived=true`
- [ ] Find your test reservation with:
  - `archived = true`
  - `archive_date` = recent timestamp

**Success Criteria**:
- ✓ Old completed reservations have `archived=true`
- ✓ `archive_date` populated with current timestamp

---

## Production Deployment

### Pre-Production Checklist ✓
- [ ] All 5 manual tests completed successfully
- [ ] No errors in test execution logs
- [ ] GitHub issue creation verified working
- [ ] Supabase logging verified working
- [ ] Batch size appropriate for data volume
- [ ] Execution hour matches your timezone
- [ ] Team notified about daily reconciliation schedule

### Deployment Steps ✓

**1. Reset Test Configuration**
```javascript
// In D0_CheckDailyReconciliationSchedule, change:
const forceExecution = false;  // ← Back to false for production
```

**2. Activate Workflow**
- [ ] Go to Sub-flujo D → Activate (toggle ON)
- [ ] Go to main workflow `wf_followup` → Activate (toggle ON)
- [ ] Verify both show green checkmark (active)

**3. Monitor Deployment**
- [ ] Set alert for execution hour (e.g., 02:00 UTC)
- [ ] Watch n8n execution logs for first 3 cycles
- [ ] Check Supabase `reservation_logs` for entries at execution time
- [ ] Check GitHub for any issues created

---

## Post-Deployment Verification

### 24 Hours After Deployment ✓
- [ ] Sub-flujo D executed at least once
- [ ] Check `reservation_logs` table:
  - Entries with `type='reconciliation_check'` exist
  - Entries with `type='daily_reconciliation_report'` exist
- [ ] Check GitHub issues:
  - Any created issues have "reconciliation" label
  - Issue descriptions include reservation IDs
- [ ] Monitor execution time:
  - First execution: Note total time
  - Should complete within 1-2 minutes for typical data

### One Week After Deployment ✓
- [ ] Verify daily schedule: Entry every 24 hours at execution hour
- [ ] Check for any errors in n8n logs
- [ ] Verify archival working:
  - Old reservations marked as archived
  - Count of archived records growing
- [ ] Review GitHub issues created:
  - Validate severity levels accurate
  - Check any patterns in discrepancies
- [ ] Team feedback: Any issues or unexpected behavior?

---

## Monitoring & Maintenance

### Weekly Monitoring ✓
- [ ] Review n8n execution logs for errors
- [ ] Check GitHub issues for recurring patterns
- [ ] Verify batch processing efficient (no timeouts)
- [ ] Monitor Supabase API quota usage

### Monthly Maintenance ✓
- [ ] Review reconciliation report summaries
- [ ] Analyze discrepancy patterns (are they increasing?)
- [ ] Check archived count (growing as expected?)
- [ ] Review and close resolved GitHub issues
- [ ] Validate GitHub API token still valid

### Quarterly Review ✓
- [ ] Adjust execution hour if needed
- [ ] Optimize batch size based on performance data
- [ ] Review and update discrepancy severity thresholds
- [ ] Consider enhancements (Slack notifications, email reports, etc.)

---

## Troubleshooting Quick Reference

### Problem: Workflow doesn't execute at scheduled time
**Solution**:
- Verify `executionHour` matches your timezone (it's UTC)
- Check main workflow `wf_followup` is active
- Look at n8n logs for trigger errors

### Problem: "401 Unauthorized" from GitHub
**Solution**:
- Verify `GITHUB_TOKEN` environment variable set
- Check token hasn't expired
- Ensure token has `repo` scope permission

### Problem: "403 Forbidden" from Supabase
**Solution**:
- Check RLS policies on `reservations` table
- Verify `SUPABASE_ANON_KEY` is correct
- Ensure anon user has SELECT/INSERT permissions

### Problem: Timeout errors from HTTP requests
**Solution**:
- Reduce `batchSize` from 50 to 20
- Check Supabase instance performance
- Increase n8n node timeout setting

### Problem: No audit logs being created
**Solution**:
- Verify `reservation_logs` table exists
- Check Supabase credentials have INSERT permission
- Look at Supabase logs for any errors

---

## Completion Checklist

### Setup Complete ✓
- [ ] All 5 manual tests passed
- [ ] GitHub integration working
- [ ] Supabase integration working
- [ ] Environment variables set
- [ ] Workflows activated

### Documentation Review ✓
- [ ] Read SUBFLOW_D_IMPLEMENTATION_GUIDE.md (setup)
- [ ] Read SUBFLOW_D_VALIDATION_REPORT.md (architecture)
- [ ] Understood reconciliation logic and schedule
- [ ] Understood customization options

### Production Ready ✓
- [ ] All checklist items above completed
- [ ] Team trained on new workflow
- [ ] Escalation contacts documented
- [ ] Monitoring configured
- [ ] Backup plan in place

### Sign-Off ✓
- **Deployed By**: _______________
- **Date**: _______________
- **Verified By**: _______________
- **Production Status**: [ ] READY [ ] ON HOLD [ ] REQUIRES FIXES

---

## Support & Documentation

- **Questions about setup?** → See SUBFLOW_D_IMPLEMENTATION_GUIDE.md
- **Questions about architecture?** → See SUBFLOW_D_VALIDATION_REPORT.md
- **General overview?** → See SUBFLOW_D_DELIVERY_SUMMARY.md
- **Workflow file?** → `orchestrator/workflows/wf_followup_subflow_D.json`

---

**Last Updated**: 2024-11-28 | **Version**: 1.0
