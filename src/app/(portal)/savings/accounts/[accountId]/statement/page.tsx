import { redirect } from 'next/navigation';

/** Legacy route for an account statement. */
export default async function SavingsStatementPage({
 params,
}: {
 params: Promise<{ accountId: string }>;
}) {
 const { accountId } = await params;
 redirect(`/assets/savings/accounts/${accountId}/statement`);
}
