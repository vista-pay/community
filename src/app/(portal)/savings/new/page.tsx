import { redirect } from 'next/navigation';

/** Legacy route for the product creation form; see /assets/savings/new. */
export default function NewSavingsProductPage() {
 redirect('/assets/savings/new');
}
