import { calculateReverseGst } from "./reverseGst";

test("reverse GST split matches the inclusive 270000 example", () => {
    const portionA = calculateReverseGst(189000, 5);
    const portionB = calculateReverseGst(81000, 18);

    expect(portionA).toEqual({
        basePrice: 180000,
        cgst: 4500,
        sgst: 4500,
        subtotal: 189000
    });
    expect(portionB).toEqual({
        basePrice: 68644.07,
        cgst: 6177.97,
        sgst: 6177.96,
        subtotal: 81000
    });
    expect(portionA.basePrice + portionB.basePrice).toBe(248644.07);
    expect(portionA.cgst + portionA.sgst + portionB.cgst + portionB.sgst).toBe(21355.93);
    expect(portionA.subtotal + portionB.subtotal).toBe(270000);
});
