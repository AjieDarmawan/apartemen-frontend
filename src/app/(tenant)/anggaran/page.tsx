import { SessionGate } from '@/components/SessionGate';
import { BudgetsPage } from '@/features/budgets/BudgetsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['budget.manage', 'budget.approve', 'accounting.view', 'report.financial']}><BudgetsPage /></SessionGate>;
}
