import { redirect } from 'next/navigation';

/**
 * Savings lives under Assets now. This path stays so existing bookmarks and
 * links into a member's statement keep working.
 */
export default function SavingsPage() {
 redirect('/assets/savings');
}
