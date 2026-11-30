import { redirect } from 'next/navigation';

/** Legacy route for a savings product's detail screen. */
export default async function SavingsProductPage({
 params,
}: {
 params: Promise<{ productId: string }>;
}) {
 const { productId } = await params;
 redirect(`/assets/savings/products/${productId}`);
}
