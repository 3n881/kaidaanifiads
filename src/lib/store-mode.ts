// CLIENT-SAFE: is a book's e-book (PDF) on sale, or only its printed copy?
// Set per book in Dashboard → Products ("E-book" switch; `products.print_only`,
// migration 025). Off = visitors see and can order only the printed copy.
//
// Nothing is deleted: past e-book buyers keep My Books, downloads and WhatsApp
// delivery, a payment already started is still completed and delivered, and the
// dashboard keeps all e-book orders.

/** Can visitors see and buy this book's e-book? */
export const ebookOnSale = (product: { printOnly?: boolean }) => !product.printOnly;
