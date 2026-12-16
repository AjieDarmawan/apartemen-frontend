import { SessionGate } from '@/components/SessionGate';
import { ExpensesPage } from '@/features/building/ExpensesPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['expense.manage']}><ExpensesPage /></SessionGate>;
}
