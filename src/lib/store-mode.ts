// CLIENT-SAFE: books sold only as the printed copy (client, 2 Jan 2027): their
// e-book (PDF) is hidden from visitors and can't be bought. Every other book
// sells its e-book and printed copy as before.
//
// To sell a book's e-book again, take its line out of this list — nothing else to change.
//
// Nothing is deleted: past e-book buyers keep My Books, downloads and WhatsApp
// delivery, a payment already started is still completed and delivered, and the
// dashboard keeps all e-book orders.
const PRINT_ONLY_BOOKS: Readonly<Record<number, string>> = {
  4: "malmatta-vatap-kayadeshir-hakka", // मालमत्ता वाटप
  16: "rti-brahmastra-3in1", // RTI ब्रह्मास्त्र (Marathi)
  32: "book-32", // ग्रामपंचायत
};

/** Can visitors see and buy this book's e-book? */
export const ebookOnSale = (productId: number) => !(productId in PRINT_ONLY_BOOKS);

/** Is this address (/combos/<slug>) the page of a book sold only in print? */
export const isPrintOnlyPath = (pathname: string) =>
  Object.values(PRINT_ONLY_BOOKS).includes(pathname.split("/")[2] ?? "");
